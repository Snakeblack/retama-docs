// La entrada del job que genera: valida el contenido y el fichero de versiones, compone los documentos, crea sus PDF y
// los guarda con su manifiesto. Si algo falla en cualquier documento, no crea la carpeta de salida (ADR 0006).
//
//   node src/generate.ts --content <fichero> --versions <fichero> --out <carpeta>
import { existsSync, realpathSync } from 'node:fs';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MANIFEST_FILE, type Manifest, manifestEntry } from './artifact/manifest.ts';
import { compose } from './compose/compose.ts';
import type { DocumentDefinition } from './compose/documents.ts';
import { minimumWarnings } from './compose/minimum.ts';
import { readContent } from './contract/content.ts';
import { checkFigures } from './render/figures.ts';
import { loadCoverage } from './render/glyphs.ts';
import { checkCharacters, FONT_DIR, type RenderOptions, renderDocument } from './render/render.ts';
import { type EnsureOptions, ensureTypst, Failure } from './render/typst.ts';
import { reviewHash } from './review.ts';
import { readVersions } from './versions/versions.ts';

export interface GenerateOptions {
  content: string;
  versions: string;
  out: string;
  review?: boolean;
  /** Solo para las pruebas: otra caché o descarga de Typst, otros documentos u otras fuentes o plantilla. */
  typst?: EnsureOptions;
  definitions?: readonly DocumentDefinition[];
  render?: Omit<RenderOptions, 'typst'>;
}

/** `warnings` son los avisos del mínimo recomendado, que no detienen la generación. */
export type Generated = { ok: true; manifest: Manifest; warnings: string[] } | { ok: false; problems: string[] };

// Si la carpeta está dentro de un repositorio de git: ella o alguna de las que la contienen tiene `.git`, como lo busca
// git. Parte de la carpeta existente más cercana, con los enlaces simbólicos resueltos.
function insideGitRepository(path: string): boolean {
  let dir = path;
  while (!existsSync(dir) && dirname(dir) !== dir) dir = dirname(dir);
  dir = realpathSync(dir);
  for (;;) {
    if (existsSync(join(dir, '.git'))) return true;
    const parent = dirname(dir);
    if (parent === dir) return false;
    dir = parent;
  }
}

/** Genera los documentos que declara el fichero de versiones. Un fallo de Typst o de la red llega como `Failure`. */
export async function generate(options: GenerateOptions): Promise<Generated> {
  const out = resolve(options.out);
  if (existsSync(out)) return { ok: false, problems: [`${options.out}: ya existe: indica una carpeta nueva`] };
  if (insideGitRepository(dirname(out))) {
    return {
      ok: false,
      problems: [
        `${options.out}: está dentro de un repositorio de git: indica una carpeta fuera de él, porque los PDF llevan textos del cliente`,
      ],
    };
  }

  const content = readContent(options.content);
  const versions = readVersions(options.versions);
  if (!content.ok || !versions.ok) {
    return {
      ok: false,
      problems: [...(content.ok ? [] : content.problems), ...(versions.ok ? [] : versions.problems)],
    };
  }
  const names = { content: options.content, versions: options.versions };
  const composed = compose(content.value, versions.value, names, options.definitions);
  if (!composed.ok) return composed;
  const documents = composed.value;

  const checked = [
    ...checkCharacters(documents, loadCoverage(options.render?.fontDir ?? FONT_DIR), names),
    ...checkFigures(documents, names),
  ];
  if (checked.length > 0) return { ok: false, problems: checked };

  const problems: string[] = [];
  const reviews: Record<string, string> = Object.create(null);
  if (options.review || versions.value.contract === 3) {
    for (const document of documents) {
      const digest = reviewHash(document);
      reviews[document.key] = digest;
      if (
        !options.review &&
        versions.value.contract === 3 &&
        versions.value.documents[document.key]?.reviewedSha256 !== digest
      ) {
        problems.push(
          document.key +
            ': el contenido o el generador ha cambiado. Revisa el PDF con --review y actualiza reviewedSha256',
        );
      }
    }
    if (problems.length) return { ok: false, problems };
  }
  const typst = await ensureTypst(options.typst);
  const pdfs: { document: (typeof documents)[number]; pdf: Buffer }[] = [];
  for (const document of documents) {
    const rendered = await renderDocument(document, { ...options.render, typst });
    if (rendered.ok) pdfs.push({ document, pdf: rendered.pdf });
    else problems.push(...rendered.problems);
  }
  if (problems.length > 0) return { ok: false, problems };

  const manifest: Manifest = {
    manifest: 1,
    documents: pdfs.map(({ document, pdf }) => {
      const entry = manifestEntry(document, pdf);
      const digest = reviews[document.key];
      if (digest && !options.review) entry.reviewedSha256 = digest;
      return entry;
    }),
  };
  const work = await mkdtemp(join(dirname(out), '.retama-docs-'));
  try {
    for (const { document, pdf } of pdfs) await writeFile(join(work, `${document.key}.pdf`), pdf);
    await writeFile(
      join(work, options.review ? 'review.json' : MANIFEST_FILE),
      `${JSON.stringify(options.review ? reviews : manifest, null, 2)}\n`,
    );
    if (existsSync(out)) return { ok: false, problems: [`${options.out}: ya existe: indica una carpeta nueva`] };
    await rename(work, out);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  return { ok: true, manifest, warnings: minimumWarnings(versions.value, options.versions) };
}

const USAGE = 'uso: node src/generate.ts --content <fichero> --versions <fichero> --out <carpeta> [--review]';

async function main(): Promise<number> {
  let values: {
    content?: string | undefined;
    versions?: string | undefined;
    out?: string | undefined;
    review?: boolean | undefined;
  };
  try {
    ({ values } = parseArgs({
      options: {
        content: { type: 'string' },
        versions: { type: 'string' },
        out: { type: 'string' },
        review: { type: 'boolean' },
      },
      strict: true,
    }));
  } catch (error) {
    console.error(`${(error as Error).message}\n${USAGE}`);
    return 2;
  }
  const { content, versions, out } = values;
  if (!content || !versions || !out) {
    console.error(USAGE);
    return 2;
  }
  try {
    const result = await generate({ content, versions, out, review: values.review === true });
    if (!result.ok) {
      for (const problem of result.problems) console.error(problem);
      return 1;
    }
    for (const warning of result.warnings) console.error(warning);
    for (const document of result.manifest.documents) {
      console.log(`${join(out, document.file)}: versión ${document.version}, ${document.bytes} bytes`);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Failure ? error.message : `fallo inesperado: ${(error as Error).message}`);
    return 1;
  }
}

if (import.meta.main) process.exitCode = await main();
