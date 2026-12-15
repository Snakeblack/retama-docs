// Crea el PDF de un documento compuesto con la plantilla de Retama. Cada documento se compila en una carpeta temporal
// con una copia de la plantilla, el documento en JSON y sus figuras como ficheros: Typst no puede leer nada más.
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_PDF_BYTES } from '../artifact/manifest.ts';
import { type ComposedDocument, type InputNames, sourceSections } from '../compose/compose.ts';
import type { Block, Run } from '../contract/v1.ts';
import { Issues, pointer, report } from '../input/issues.ts';
import { dateParts, longDate } from './dates.ts';
import { type Coverage, missingCharacter } from './glyphs.ts';
import { compile, type Typst } from './typst.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Las fuentes de la plantilla, en el repositorio de retama-docs. */
export const FONT_DIR = join(ROOT, 'fonts');

/** La plantilla de Retama. */
export const TEMPLATE = join(ROOT, 'templates', 'retama.typ');

export { longDate };

// Comprueba que las fuentes tienen cada carácter de un texto. Los títulos usan Stack Sans Headline y Stack Sans Text,
// el texto Stack Sans Text y el código JetBrains Mono.
function checkText(text: string, characters: ReadonlySet<number>[], path: string, issues: Issues): void {
  for (const set of characters) {
    const missing = missingCharacter(text, set);
    if (missing) {
      issues.add(path, `tiene un carácter que no está en las fuentes de la plantilla (${missing})`);
      return;
    }
  }
}

function checkRuns(runs: Run[], coverage: Coverage, path: string, issues: Issues): void {
  runs.forEach((run, index) => {
    const at = pointer(path, index);
    const code = run.marks?.includes('code') ?? false;
    checkText(run.text, [code ? coverage.mono : coverage.text], pointer(at, 'text'), issues);
    if (run.link !== undefined) checkText(run.link, [coverage.text], pointer(at, 'link'), issues);
  });
}

function checkBlocks(blocks: Block[], coverage: Coverage, path: string, issues: Issues): void {
  const title = [coverage.headline, coverage.text];
  blocks.forEach((block, index) => {
    const at = pointer(path, index);
    switch (block.type) {
      case 'paragraph':
        checkRuns(block.content, coverage, pointer(at, 'content'), issues);
        break;
      case 'list': {
        const items = (list: typeof block, listPath: string): void => {
          list.items.forEach((item, itemIndex) => {
            const itemPath = pointer(pointer(listPath, 'items'), itemIndex);
            checkRuns(item.content, coverage, pointer(itemPath, 'content'), issues);
            if (item.list) items({ ...item.list, type: 'list' }, pointer(itemPath, 'list'));
          });
        };
        items(block, at);
        break;
      }
      case 'table':
        if (block.caption !== undefined) checkText(block.caption, [coverage.text], pointer(at, 'caption'), issues);
        block.header.forEach((cell, column) => {
          checkRuns(cell, coverage, pointer(pointer(at, 'header'), column), issues);
        });
        block.rows.forEach((row, rowIndex) => {
          row.forEach((cell, column) => {
            checkRuns(cell, coverage, pointer(pointer(pointer(at, 'rows'), rowIndex), column), issues);
          });
        });
        break;
      case 'code':
        checkText(block.text, [coverage.mono], pointer(at, 'text'), issues);
        break;
      case 'figure':
        if (block.caption !== undefined) checkText(block.caption, [coverage.text], pointer(at, 'caption'), issues);
        break;
      case 'subsection':
        checkText(block.title, title, pointer(at, 'title'), issues);
        checkBlocks(block.blocks, coverage, pointer(at, 'blocks'), issues);
        break;
    }
  });
}

/**
 * Comprueba que las fuentes de la plantilla tienen cada carácter que se va a mostrar, antes de llamar a Typst. Cada
 * fallo da el fichero, el JSON Pointer del texto y el código del carácter, sin copiar el texto.
 */
export function checkCharacters(documents: ComposedDocument[], coverage: Coverage, names: InputNames): string[] {
  const content = new Issues();
  const versions = new Issues();
  const sections = new Set<string>();
  const first = documents[0];
  if (first) checkText(first.project, [coverage.headline, coverage.text], '/project', versions);
  for (const document of documents) {
    if (document.custom) {
      const at = pointer(pointer(pointer('/documents', document.key), 'custom'), 'title');
      checkText(document.title, [coverage.headline, coverage.text], at, versions);
    }
    document.changes.forEach((change, index) => {
      const path = pointer(pointer(pointer(pointer('/documents', document.key), 'changes'), index), 'text');
      checkText(change.text, [coverage.text], path, versions);
    });
    for (const section of sourceSections(document)) {
      if (sections.has(section.id)) continue;
      sections.add(section.id);
      const at = pointer('/sections', section.id);
      if (section.title !== undefined) {
        checkText(section.title, [coverage.headline, coverage.text], pointer(at, 'title'), content);
      }
      checkBlocks(section.blocks, coverage, pointer(at, 'blocks'), content);
    }
  }
  return [...report(names.content, content), ...report(names.versions, versions)];
}

// Lo que lee la plantilla: el documento compuesto, con la fecha en partes y en letra, cada figura como la ruta de su
// fichero en vez de sus datos y los ADR de cada grupo, que la plantilla titula sin número.
function templateData(document: ComposedDocument, figures: { path: string; data: string }[]): unknown {
  const blocks = (list: Block[]): unknown[] =>
    list.map((block) => {
      if (block.type === 'subsection') return { ...block, blocks: blocks(block.blocks) };
      if (block.type !== 'figure') return block;
      const path = `figuras/${figures.length + 1}.${block.format === 'png' ? 'png' : 'jpg'}`;
      figures.push({ path, data: block.data });
      const { data: _data, ...rest } = block;
      return { ...rest, path };
    });
  return {
    title: document.title,
    project: document.project,
    version: document.version,
    date: dateParts(document.date),
    dateText: longDate(document.date),
    changes: document.changes.map((change) => change.text),
    sections: document.sections.map((section) => ({
      title: section.title,
      blocks: blocks(section.blocks),
      ...(section.decisions
        ? { decisions: section.decisions.map((adr) => ({ title: adr.title, blocks: blocks(adr.blocks) })) }
        : {}),
    })),
  };
}

export interface RenderOptions {
  typst: Typst;
  fontDir?: string;
  template?: string;
  maxBytes?: number;
}

export type Rendered = { ok: true; pdf: Buffer } | { ok: false; problems: string[] };

// Prepara la carpeta que lee Typst, ejecuta `work` y la borra siempre.
async function withRoot<T>(document: ComposedDocument, template: string, work: (root: string) => Promise<T>) {
  const root = await mkdtemp(join(tmpdir(), 'retama-docs-'));
  try {
    const figures: { path: string; data: string }[] = [];
    const data = templateData(document, figures);
    await copyFile(template, join(root, 'retama.typ'));
    await writeFile(join(root, 'document.json'), JSON.stringify(data));
    if (figures.length > 0) await mkdir(join(root, 'figuras'));
    for (const figure of figures) await writeFile(join(root, figure.path), Buffer.from(figure.data, 'base64'));
    return await work(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

function timestamp(document: ComposedDocument): number {
  const { year, month, day } = dateParts(document.date);
  return Date.UTC(year, month - 1, day) / 1000;
}

/** Crea el PDF de un documento, en PDF/UA-1, y comprueba que es un PDF y que no pasa del tamaño máximo. */
export async function renderDocument(document: ComposedDocument, options: RenderOptions): Promise<Rendered> {
  const maxBytes = options.maxBytes ?? MAX_PDF_BYTES;
  return withRoot(document, options.template ?? TEMPLATE, async (root) => {
    const compiled = await compile(options.typst, {
      root,
      input: 'retama.typ',
      output: join(root, 'documento.pdf'),
      fontDir: options.fontDir ?? FONT_DIR,
      timestamp: timestamp(document),
      format: 'pdf',
    });
    if (!compiled.ok) {
      return { ok: false, problems: compiled.messages.map((message) => `${document.key}: Typst: ${message}`) };
    }
    const pdf = await readFile(join(root, 'documento.pdf'));
    if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return { ok: false, problems: [`${document.key}: Typst no ha creado un PDF`] };
    }
    if (pdf.byteLength > maxBytes) {
      const limit = `${(maxBytes / (1024 * 1024)).toFixed(maxBytes % (1024 * 1024) === 0 ? 0 : 2)} MiB`;
      return {
        ok: false,
        problems: [`${document.key}: el PDF ocupa ${pdf.byteLength} bytes y el área de clientes admite ${limit}`],
      };
    }
    return { ok: true, pdf };
  });
}

/** Crea las páginas PNG de un documento en una carpeta, como `pagina-01.png`, para compararlas con las de referencia. */
export async function renderPages(
  document: ComposedDocument,
  outDir: string,
  options: RenderOptions & { ppi?: number },
): Promise<{ ok: true } | { ok: false; problems: string[] }> {
  return withRoot(document, options.template ?? TEMPLATE, async (root) => {
    const compiled = await compile(options.typst, {
      root,
      input: 'retama.typ',
      output: join(outDir, 'pagina-{0p}.png'),
      fontDir: options.fontDir ?? FONT_DIR,
      timestamp: timestamp(document),
      format: 'png',
      ppi: options.ppi ?? 72,
    });
    return compiled.ok
      ? { ok: true }
      : { ok: false, problems: compiled.messages.map((message) => `${document.key}: Typst: ${message}`) };
  });
}
