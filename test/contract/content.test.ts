import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { readContent, validateContent } from '../../src/contract/content.ts';
import { report } from '../../src/input/issues.ts';
import { examples, schemaValidator } from '../schemas.ts';

const schemaAccepts = schemaValidator('content/v1');

function issuePaths(value: unknown): string[] {
  const checked = validateContent(value);
  return checked.ok ? [] : checked.issues.list.map((issue) => issue.path);
}

// Valida con los dos validadores, comprueba que coinciden y devuelve si el contenido es válido.
function bothAccept(value: unknown): boolean {
  const own = validateContent(value).ok;
  assert.equal(schemaAccepts(value), own, `Ajv dice ${!own} y el validador propio ${own}`);
  return own;
}

function withSection(blocks: unknown[], title = 'Sección'): unknown {
  return { contract: 1, language: 'es', sections: { 'brief.problema': { title, blocks } } };
}

function paragraph(run: Record<string, unknown>): unknown {
  return { type: 'paragraph', content: [run] };
}

function pngFigure(data: string, alt = 'Figura de muestra.'): unknown {
  return { type: 'figure', format: 'png', data, alt };
}

describe('ejemplos válidos del contrato de contenido v1', () => {
  for (const { name, value } of examples('content/v1', 'valid')) {
    test(name, () => {
      assert.deepEqual(issuePaths(value), []);
      assert.equal(schemaAccepts(value), true);
    });
  }
});

describe('ejemplos no válidos del contrato de contenido v1', () => {
  const section = '/sections/brief.problema';
  const deep = `${section}/blocks/1/blocks`;
  const adr = '/sections/adr.0002/blocks';
  const figure = '/sections/functional-scope.pantallas/blocks/0';
  // El único fallo que tiene que dar cada ejemplo.
  const expected: Record<string, string> = {
    'blank-section-title': `${section}/title`,
    'block-without-type': `${section}/blocks/0/type`,
    'code-carriage-return': `${adr}/1/text`,
    'code-invalid-language': `${adr}/1/language`,
    'contract-as-text': '/contract',
    'empty-blocks': `${section}/blocks`,
    'empty-paragraph': `${section}/blocks/0/content`,
    'figure-blank-alt': `${figure}/alt`,
    'figure-line-breaks': `${figure}/data`,
    'figure-svg': `${figure}/format`,
    'figure-without-alt': `${figure}/alt`,
    'figure-without-padding': `${figure}/data`,
    'figure-wrong-signature': `${figure}/data`,
    'invalid-section-id': '/sections',
    'link-not-https': `${section}/blocks/0/content/0/link`,
    'link-without-host': `${section}/blocks/0/content/0/link`,
    'list-too-deep': `${deep}/0/items/0/list/items/0/list/items/0/list`,
    'list-without-ordered': `${deep}/0/ordered`,
    'missing-contract': '/contract',
    'no-sections': '/sections',
    'other-language': '/language',
    'run-control-character': `${section}/blocks/0/content/0/text`,
    'run-repeated-mark': `${section}/blocks/0/content/0/marks`,
    'run-unknown-mark': `${section}/blocks/0/content/0/marks/0`,
    'section-unknown-field': section,
    'subsection-too-deep': `${deep}/1/blocks/0/blocks/1/type`,
    'table-empty-header-cell': `${adr}/0/header/1`,
    'table-ragged-row': `${adr}/0/rows/1`,
    'table-too-many-columns': `${section}/blocks/0/header`,
    'table-without-rows': `${adr}/0/rows`,
    'unknown-block': `${section}/blocks/0/type`,
    'unsupported-contract': '/contract',
  };
  const invalid = examples('content/v1', 'invalid');

  test('cada ejemplo tiene su fallo esperado', () => {
    assert.deepEqual(
      invalid.map(({ name }) => name),
      Object.keys(expected).sort(),
    );
  });

  for (const { name, value } of invalid) {
    test(name, () => {
      assert.deepEqual(issuePaths(value), [expected[name]]);
      assert.equal(schemaAccepts(value), false);
    });
  }
});

describe('límites del contrato de contenido v1, con Ajv', () => {
  test('una figura de 2 MiB se admite y una de un byte más no', () => {
    const length = 2_796_204;
    const head = 'iVBORw0KGgo';
    assert.equal(bothAccept(withSection([pngFigure(`${head}${'A'.repeat(length - head.length - 1)}=`)])), true);
    assert.equal(bothAccept(withSection([pngFigure(`${head}${'A'.repeat(length - head.length - 2)}==`)])), true);
    assert.equal(bothAccept(withSection([pngFigure(`${head}${'A'.repeat(length - head.length)}`)])), false);
    assert.equal(bothAccept(withSection([pngFigure(`${head}${'A'.repeat(length + 4 - head.length - 1)}=`)])), false);
  });

  test('la firma PNG se comprueba entera, también los bits del octavo byte', () => {
    const signature = (bytes: number[]) => Buffer.from([...bytes, 0, 0, 0, 13]).toString('base64');
    assert.equal(
      bothAccept(withSection([pngFigure(signature([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))])),
      true,
    );
    assert.equal(
      bothAccept(withSection([pngFigure(signature([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0b]))])),
      false,
    );
    assert.equal(bothAccept(withSection([pngFigure('')])), false);
  });

  test('las longitudes se cuentan en puntos de código', () => {
    assert.equal(bothAccept(withSection([paragraph({ text: 'x' })], '😀'.repeat(200))), true);
    assert.equal(bothAccept(withSection([paragraph({ text: 'x' })], '😀'.repeat(201))), false);
    assert.equal(
      bothAccept(withSection([{ type: 'figure', format: 'jpeg', data: '/9j/', alt: 'á'.repeat(1000) }])),
      true,
    );
    assert.equal(
      bothAccept(withSection([{ type: 'figure', format: 'jpeg', data: '/9j/', alt: 'á'.repeat(1001) }])),
      false,
    );
  });

  test('un identificador de sección tiene como mucho 100 caracteres', () => {
    const section = { title: 'Sección', blocks: [paragraph({ text: 'x' })] };
    const id = (length: number) => `a${'.b'.repeat((length - 1) / 2)}`;
    assert.equal(bothAccept({ contract: 1, language: 'es', sections: { [id(99)]: section } }), true);
    assert.equal(bothAccept({ contract: 1, language: 'es', sections: { [`${id(99)}c`]: section } }), true);
    assert.equal(bothAccept({ contract: 1, language: 'es', sections: { [`${id(99)}cd`]: section } }), false);
    for (const invalid of ['1a', 'a..b', 'a-', 'a_b', 'aé', 'A']) {
      assert.equal(bothAccept({ contract: 1, language: 'es', sections: { [invalid]: section } }), false, invalid);
    }
  });

  test('un enlace tiene como mucho 2000 caracteres', () => {
    const link = (length: number) => `https://example.com/${'a'.repeat(length - 'https://example.com/'.length)}`;
    assert.equal(bothAccept(withSection([paragraph({ text: 'x', link: link(2000) })])), true);
    assert.equal(bothAccept(withSection([paragraph({ text: 'x', link: link(2001) })])), false);
    assert.equal(bothAccept(withSection([paragraph({ text: 'x', link: 'https://example.com' })])), true);
    assert.equal(bothAccept(withSection([paragraph({ text: 'x', link: 'https://example.com/a b' })])), false);
  });

  test('los textos no admiten caracteres de control ni surrogates sueltos', () => {
    assert.equal(bothAccept(withSection([paragraph({ text: 'a\u0085b' })])), false);
    assert.equal(bothAccept(withSection([paragraph({ text: 'a\ud800b' })])), false);
    assert.equal(bothAccept(withSection([paragraph({ text: 'a b 😀' })])), true);
    assert.equal(bothAccept(withSection([paragraph({ text: ' ' })])), true);
    assert.equal(bothAccept(withSection([paragraph({ text: 'x' })], ' 　')), false);
    assert.equal(bothAccept(withSection([{ type: 'code', text: 'a\tb\nc' }])), true);
    assert.equal(bothAccept(withSection([{ type: 'code', text: 'a\u000bb' }])), false);
  });

  test('una tabla tiene de 1 a 8 columnas y todas las filas con las mismas celdas', () => {
    const table = (columns: number, cells: number) => ({
      type: 'table',
      header: Array.from({ length: columns }, () => [{ text: 'h' }]),
      rows: [Array.from({ length: cells }, () => [])],
    });
    assert.equal(bothAccept(withSection([table(1, 1)])), true);
    assert.equal(bothAccept(withSection([table(1, 2)])), false);
    assert.equal(bothAccept(withSection([table(8, 7)])), false);
    assert.equal(bothAccept(withSection([table(0, 0)])), false);
  });
});

describe('versión del contrato de contenido', () => {
  function messages(value: unknown): string[] {
    const checked = validateContent(value);
    return checked.ok ? [] : checked.issues.list.map((issue) => `${issue.path}: ${issue.message}`);
  }

  test('una versión posterior pide actualizar retama-docs', () => {
    assert.match(
      messages({ contract: 2, language: 'es', sections: {} }).join('\n'),
      /^\/contract: .*actualiza retama-docs$/,
    );
  });

  test('sin una versión admitida no se valida nada más', () => {
    assert.deepEqual(issuePaths({ contract: 0, sections: 'nada' }), ['/contract']);
    assert.deepEqual(issuePaths({ sections: 'nada' }), ['/contract']);
  });

  test('el contenido tiene que ser un objeto', () => {
    assert.deepEqual(issuePaths([]), ['']);
    assert.deepEqual(issuePaths(null), ['']);
  });
});

describe('mensajes de error del contenido', () => {
  test('ningún mensaje copia un valor del contenido', () => {
    const secret = 'SECRETO-1234';
    const value = {
      contract: 1,
      language: secret,
      [secret]: true,
      sections: {
        [secret]: { title: 'Título', blocks: [] },
        'brief.problema': {
          title: `${secret}\u0007`,
          [secret]: 1,
          blocks: [
            { type: secret },
            { type: 'paragraph', content: [{ text: `${secret}\u0000`, link: `http://${secret}`, marks: [secret] }] },
            { type: 'figure', format: secret, data: secret, alt: `${secret}\n`, caption: `${secret}\u0001` },
            { type: 'code', language: secret, text: `${secret}\r` },
            { type: 'table', caption: `${secret}\u0002`, header: [[{ text: secret, [secret]: 1 }]], rows: [[[], []]] },
          ],
        },
      },
    };
    const checked = validateContent(value);
    assert.equal(checked.ok, false);
    if (checked.ok) return;
    assert.ok(checked.issues.list.length >= 12);
    assert.doesNotMatch(report('contenido.json', checked.issues).join('\n'), /secreto/i);
  });
});

describe('lectura del fichero de contenido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'retama-docs-content-'));
  after(() => rmSync(dir, { recursive: true, force: true }));

  test('lee un contenido válido con BOM', () => {
    const file = join(dir, 'valido.json');
    writeFileSync(file, `﻿${JSON.stringify(withSection([paragraph({ text: 'Hola' })]))}`);
    const read = readContent(file, 'contenido.json');
    assert.equal(read.ok, true);
  });

  test('da los fallos con el nombre del fichero', () => {
    const file = join(dir, 'invalido.json');
    writeFileSync(file, JSON.stringify({ contract: 3, language: 'es', sections: {} }));
    const read = readContent(file, 'contenido.json');
    assert.equal(read.ok, false);
    if (read.ok) return;
    assert.equal(read.problems.length, 1);
    assert.match(read.problems[0] ?? '', /^contenido\.json: \/contract: /);
  });

  test('un fichero que no existe se dice sin más', () => {
    assert.deepEqual(readContent(join(dir, 'no-existe.json'), 'contenido.json'), {
      ok: false,
      problems: ['contenido.json: no existe'],
    });
  });
});
