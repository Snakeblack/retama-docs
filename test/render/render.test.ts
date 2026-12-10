// Pruebas con el Typst real (ADR 0004). La primera vez lo descargan y lo comprueban en la caché de retama-docs.
//
// Las páginas de referencia se vuelven a crear con UPDATE_REFERENCES=1 node --test test/render/render.test.ts, y se
// aprueban al revisar los PNG en el PR.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { type ComposedDocument, compose } from '../../src/compose/compose.ts';
import { DOCUMENTS } from '../../src/compose/documents.ts';
import { readContent } from '../../src/contract/content.ts';
import type { Block } from '../../src/contract/v1.ts';
import { FONT_FILES, loadCoverage, missingCharacter } from '../../src/render/glyphs.ts';
import { checkCharacters, FONT_DIR, longDate, renderDocument, renderPages } from '../../src/render/render.ts';
import { ensureTypst, type Typst } from '../../src/render/typst.ts';
import { readVersions } from '../../src/versions/versions.ts';

const FIXTURES = new URL('../fixtures/functional/', import.meta.url).pathname;
const REFERENCES = new URL('references/documento-funcional/', import.meta.url).pathname;
const TEMPLATES = new URL('../../templates/', import.meta.url).pathname;
const names = { content: 'contenido.json', versions: 'versiones.json' };

const temp = mkdtempSync(join(tmpdir(), 'retama-docs-render-'));
after(() => rmSync(temp, { recursive: true, force: true }));

let typst: Typst;
before(async () => {
  typst = await ensureTypst();
});

function fixture(): ComposedDocument {
  const content = readContent(join(FIXTURES, 'content.json'));
  const versions = readVersions(join(FIXTURES, 'versions.json'));
  assert.ok(content.ok && versions.ok);
  const composed = compose(content.value, versions.value, names);
  assert.ok(composed.ok);
  const [document] = composed.value;
  assert.ok(document);
  return document;
}

function withBlocks(blocks: Block[]): ComposedDocument {
  return { ...fixture(), sections: [{ id: 'brief.problem', title: 'El problema', blocks }] };
}

describe('PDF del documento funcional', () => {
  test('crea un PDF/UA-1 con el ejemplo completo', async () => {
    const rendered = await renderDocument(fixture(), { typst });
    assert.ok(rendered.ok, rendered.ok ? '' : rendered.problems.join('\n'));
    assert.equal(rendered.pdf.subarray(0, 5).toString('latin1'), '%PDF-');
    assert.match(rendered.pdf.toString('latin1'), /<pdfuaid:part>1<\/pdfuaid:part>/);
  });

  test('las páginas son iguales a las de referencia', async () => {
    const pages = join(temp, 'paginas');
    mkdirSync(pages);
    const rendered = await renderPages(fixture(), pages, { typst });
    assert.ok(rendered.ok, rendered.ok ? '' : rendered.problems.join('\n'));
    const produced = readdirSync(pages).sort();
    if (process.env.UPDATE_REFERENCES === '1') {
      rmSync(REFERENCES, { recursive: true, force: true });
      mkdirSync(REFERENCES, { recursive: true });
      for (const page of produced) copyFileSync(join(pages, page), join(REFERENCES, page));
    }
    assert.deepEqual(produced, readdirSync(REFERENCES).sort(), 'cambia el número de páginas');
    const changed = produced.filter(
      (page) => !readFileSync(join(pages, page)).equals(readFileSync(join(REFERENCES, page))),
    );
    assert.deepEqual(changed, [], 'cambia el aspecto: revísalo y aprueba las páginas nuevas con UPDATE_REFERENCES=1');
  });

  test('el contenido se muestra como texto y nunca se interpreta como código ni marcado', async () => {
    const texts = ['#panic("evaluado")', '#import "@preview/cetz:0.3.0"', '*fuerte* _énfasis_ $x$ <etiqueta> @ref ]['];
    const rendered = await renderDocument(
      withBlocks([
        ...texts.map((text): Block => ({ type: 'paragraph', content: [{ text }] })),
        { type: 'code', text: texts.join('\n') },
        { type: 'subsection', title: texts[0] ?? '', blocks: [{ type: 'paragraph', content: [{ text: '#{1/0}' }] }] },
      ]),
      { typst },
    );
    assert.ok(rendered.ok, rendered.ok ? '' : rendered.problems.join('\n'));
  });

  test('una fuente ausente detiene la generación', async () => {
    const fonts = join(temp, 'sin-mono');
    mkdirSync(fonts);
    for (const file of [...FONT_FILES.headline, ...FONT_FILES.text])
      copyFileSync(join(FONT_DIR, file), join(fonts, file));
    const rendered = await renderDocument(fixture(), { typst, fontDir: fonts });
    assert.equal(rendered.ok, false);
    if (!rendered.ok) assert.match(rendered.problems.join('\n'), /^documento-funcional: Typst: .*unknown font family/m);
  });

  test('una figura que Typst no puede leer detiene la generación sin copiar el contenido', async () => {
    // Un PNG con un bloque ZZZZ antes de la cabecera: Typst cita su tipo al decir por qué no lo puede leer.
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    const broken = Buffer.concat([Buffer.from(signature), Buffer.from([0, 0, 0, 7]), Buffer.from('ZZZZsecreto....')]);
    const rendered = await renderDocument(
      withBlocks([
        { type: 'figure', format: 'png', data: broken.toString('base64'), alt: 'Texto alternativo secreto' },
      ]),
      { typst },
    );
    assert.equal(rendered.ok, false);
    if (!rendered.ok) {
      assert.match(rendered.problems[0] ?? '', /^documento-funcional: Typst: retama\.typ:\d+:\d+: error: /);
      assert.equal(/ZZZZ|secreto/.test(rendered.problems.join('\n')), false);
    }
  });

  test('un PDF mayor que el máximo detiene la generación', async () => {
    const rendered = await renderDocument(fixture(), { typst, maxBytes: 1024 });
    assert.equal(rendered.ok, false);
    if (!rendered.ok) {
      assert.match(
        rendered.problems[0] ?? '',
        /^documento-funcional: el PDF ocupa \d+ bytes y el área de clientes admite /,
      );
    }
  });

  test('la plantilla no importa paquetes ni lee ficheros fuera de su carpeta', () => {
    for (const file of readdirSync(TEMPLATES)) {
      const template = readFileSync(join(TEMPLATES, file), 'utf8');
      assert.doesNotMatch(template, /@preview|@local|#import|#include|plugin\(/, file);
    }
  });

  test('escribe la fecha de la versión en español', () => {
    assert.equal(longDate('2026-12-02'), '2 de diciembre de 2026');
    assert.equal(longDate('2027-01-31'), '31 de enero de 2027');
  });
});

describe('PDF del PSA', () => {
  function psa(): ComposedDocument {
    const content = readContent(join(FIXTURES, 'content.json'));
    assert.ok(content.ok);
    const composed = compose(
      content.value,
      { contract: 1, project: 'Portal de pedidos', documents: { psa: { version: 1, date: '2026-12-10' } } },
      names,
    );
    assert.ok(composed.ok, composed.ok ? '' : composed.problems.join('\n'));
    const [document] = composed.value;
    assert.ok(document);
    return document;
  }

  test('crea un PDF/UA-1 con el ejemplo, sus diagramas y sus ADR, también con títulos hasta el nivel 5', async () => {
    const document = psa();
    const deep: Block = {
      type: 'subsection',
      title: 'Uno',
      blocks: [{ type: 'subsection', title: 'Dos', blocks: [{ type: 'subsection', title: 'Tres', blocks: [] }] }],
    };
    const sections = document.sections.map((section) =>
      section.decisions
        ? {
            ...section,
            decisions: section.decisions.map((adr) => ({ ...adr, blocks: [...adr.blocks, deep] })),
          }
        : section,
    );
    const rendered = await renderDocument({ ...document, sections }, { typst });
    assert.ok(rendered.ok, rendered.ok ? '' : rendered.problems.join('\n'));
    assert.match(rendered.pdf.toString('latin1'), /<pdfuaid:part>1<\/pdfuaid:part>/);
  });

  test('el ejemplo no tiene caracteres que falten en las fuentes', () => {
    assert.deepEqual(checkCharacters([psa()], loadCoverage(FONT_DIR), names), []);
  });
});

describe('caracteres que no tienen las fuentes', () => {
  const coverage = loadCoverage(FONT_DIR);

  test('da el fichero, la ruta del texto y el código del carácter, sin copiar el texto', () => {
    const document: ComposedDocument = {
      ...withBlocks([
        { type: 'paragraph', content: [{ text: 'Bien' }, { text: 'Hecho secreto ✅' }] },
        { type: 'code', text: 'código secreto 中' },
        {
          type: 'table',
          caption: 'Tabla α',
          header: [[{ text: 'Sí' }]],
          rows: [[[{ text: 'x', link: 'https://example.com/π' }]]],
        },
        {
          type: 'subsection',
          title: 'Título ✅',
          blocks: [{ type: 'figure', format: 'png', data: '', alt: 'Alt ✅' }],
        },
      ]),
      project: 'Proyecto ✅',
      changes: [{ text: 'Cambio secreto ✅', kind: 'product', by: 'client' }],
    };
    const problems = checkCharacters([document], coverage, names);
    const section = '/sections/brief.problem/blocks';
    assert.deepEqual(problems, [
      `contenido.json: ${section}/0/content/1/text: tiene un carácter que no está en las fuentes de la plantilla (U+2705)`,
      `contenido.json: ${section}/1/text: tiene un carácter que no está en las fuentes de la plantilla (U+4E2D)`,
      `contenido.json: ${section}/2/caption: tiene un carácter que no está en las fuentes de la plantilla (U+03B1)`,
      `contenido.json: ${section}/2/rows/0/0/0/link: tiene un carácter que no está en las fuentes de la plantilla (U+03C0)`,
      `contenido.json: ${section}/3/title: tiene un carácter que no está en las fuentes de la plantilla (U+2705)`,
      'versiones.json: /project: tiene un carácter que no está en las fuentes de la plantilla (U+2705)',
      'versiones.json: /documents/documento-funcional/changes/0/text: tiene un carácter que no está en las fuentes de la plantilla (U+2705)',
    ]);
    assert.equal(/secreto|Hecho|Título|Proyecto|Cambio/.test(problems.join('\n')), false);
  });

  test('el ejemplo completo y los textos fijos de la composición no tienen ninguno', () => {
    assert.deepEqual(checkCharacters([fixture()], coverage, names), []);
    for (const definition of DOCUMENTS) {
      const texts = [definition.title, definition.summary, ...definition.sections.map((section) => section.title)];
      for (const text of texts) {
        assert.equal(missingCharacter(text, coverage.headline) ?? missingCharacter(text, coverage.text), null, text);
      }
    }
  });

  test('señala el título y los bloques de un ADR en su sección del contenido', () => {
    const document: ComposedDocument = {
      ...withBlocks([]),
      sections: [
        {
          id: 'adr',
          title: 'Decisiones de arquitectura',
          blocks: [],
          decisions: [
            {
              id: 'adr.0004',
              title: 'ADR 4. Título ✅',
              blocks: [{ type: 'paragraph', content: [{ text: 'Texto ✅' }] }],
            },
          ],
        },
      ],
    };
    assert.deepEqual(checkCharacters([document], coverage, names), [
      'contenido.json: /sections/adr.0004/title: tiene un carácter que no está en las fuentes de la plantilla (U+2705)',
      'contenido.json: /sections/adr.0004/blocks/0/content/0/text: tiene un carácter que no está en las fuentes de la plantilla (U+2705)',
    ]);
  });

  test('una sección que comparten dos documentos se comprueba una vez', () => {
    const document = withBlocks([{ type: 'paragraph', content: [{ text: '✅' }] }]);
    const problems = checkCharacters([document, { ...document, key: 'otro' }], coverage, names);
    assert.equal(problems.length, 1);
  });
});
