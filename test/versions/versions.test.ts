import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { report } from '../../src/input/issues.ts';
import { readVersions, validateVersions } from '../../src/versions/versions.ts';
import { examples, schemaValidator } from '../schemas.ts';

const schemaAccepts = schemaValidator('versions/v1');

function issuePaths(value: unknown): string[] {
  const checked = validateVersions(value);
  return checked.ok ? [] : checked.issues.list.map((issue) => issue.path);
}

// Valida con los dos validadores, comprueba que coinciden y devuelve si el fichero es válido.
function bothAccept(value: unknown): boolean {
  const own = validateVersions(value).ok;
  assert.equal(schemaAccepts(value), own, `Ajv dice ${!own} y el validador propio ${own}`);
  return own;
}

function withDocument(document: Record<string, unknown>, project = 'Portal de pedidos'): unknown {
  return { contract: 1, project, documents: { 'documento-funcional': document } };
}

function withChange(change: Record<string, unknown>): unknown {
  return withDocument({ version: 2, date: '2026-12-02', changes: [change] });
}

describe('ejemplos válidos del contrato del fichero de versiones v1', () => {
  for (const { name, value } of examples('versions/v1', 'valid')) {
    test(name, () => {
      assert.deepEqual(issuePaths(value), []);
      assert.equal(schemaAccepts(value), true);
    });
  }
});

describe('ejemplos no válidos del contrato del fichero de versiones v1', () => {
  const document = '/documents/documento-funcional';
  const change = `${document}/changes/0`;
  // El único fallo que tiene que dar cada ejemplo.
  const expected: Record<string, string> = {
    'change-decision-zero': `${change}/decision`,
    'change-text-line-break': `${change}/text`,
    'change-text-outer-space': `${change}/text`,
    'change-text-too-long': `${change}/text`,
    'change-unknown-by': `${change}/by`,
    'change-unknown-field': change,
    'change-unknown-kind': `${change}/kind`,
    'date-format': `${document}/date`,
    'empty-changes': `${document}/changes`,
    'first-version-with-changes': `${document}/changes`,
    'impossible-date': `${document}/date`,
    'invalid-key': '/documents',
    'key-too-long': '/documents',
    'missing-changes': `${document}/changes`,
    'missing-date': `${document}/date`,
    'missing-project': '/project',
    'no-documents': '/documents',
    'project-outer-space': '/project',
    'project-too-long': '/project',
    'too-many-changes': `${document}/changes`,
    'too-many-documents': '/documents',
    'unsupported-contract': '/contract',
    'version-not-integer': `${document}/version`,
    'version-too-high': `${document}/version`,
    'version-zero': `${document}/version`,
  };
  const invalid = examples('versions/v1', 'invalid');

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

describe('versiones y cambios de un documento, con Ajv', () => {
  test('la versión 1 no lleva cambios, y las siguientes llevan de 1 a 20', () => {
    const changes = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ text: `Cambio ${index + 1}.`, kind: 'product', by: 'client' }));
    assert.equal(bothAccept(withDocument({ version: 1, date: '2026-12-02' })), true);
    assert.equal(bothAccept(withDocument({ version: 1, date: '2026-12-02', changes: [] })), false);
    assert.equal(bothAccept(withDocument({ version: 1, date: '2026-12-02', changes: changes(1) })), false);
    assert.equal(bothAccept(withDocument({ version: 2, date: '2026-12-02' })), false);
    assert.equal(bothAccept(withDocument({ version: 2, date: '2026-12-02', changes: changes(1) })), true);
    assert.equal(bothAccept(withDocument({ version: 9999, date: '2026-12-02', changes: changes(20) })), true);
    assert.equal(bothAccept(withDocument({ version: 2, date: '2026-12-02', changes: changes(21) })), false);
  });

  test('las fechas son fechas reales', () => {
    for (const [date, valid] of [
      ['2024-02-29', true],
      ['2000-02-29', true],
      ['1900-02-29', false],
      ['2100-02-29', false],
      ['2026-04-31', false],
      ['2026-12-31', true],
      ['2026-13-01', false],
      ['2026-00-10', false],
      ['2026-01-00', false],
      ['2026-1-01', false],
      ['2026-01-01T00:00:00Z', false],
    ] as const) {
      assert.equal(bothAccept(withDocument({ version: 1, date })), valid, date);
    }
  });

  test('los textos de los cambios se cuentan en puntos de código, como el área de clientes', () => {
    assert.equal(bothAccept(withChange({ text: '😀'.repeat(200), kind: 'product', by: 'client' })), true);
    assert.equal(bothAccept(withChange({ text: '😀'.repeat(201), kind: 'product', by: 'client' })), false);
    assert.equal(bothAccept(withChange({ text: 'a\u0085b', kind: 'product', by: 'client' })), false);
    assert.equal(bothAccept(withChange({ text: 'a ', kind: 'product', by: 'client' })), false);
    assert.equal(bothAccept(withChange({ text: 'x', kind: 'product', by: 'client', decision: 9999 })), true);
    assert.equal(bothAccept(withChange({ text: 'x', kind: 'product', by: 'client', decision: 10000 })), false);
    assert.equal(bothAccept(withChange({ text: 'x', kind: 'product', by: 'client', decision: 1.5 })), false);
  });

  test('una key tiene como mucho 40 caracteres', () => {
    const file = (key: string) => ({
      contract: 1,
      project: 'P',
      documents: { [key]: { version: 1, date: '2026-12-02' } },
    });
    assert.equal(bothAccept(file(`d${'-x'.repeat(19)}y`)), true);
    assert.equal(bothAccept(file('1')), true);
    for (const invalid of ['-a', 'a--b', 'a.b', 'Doc', 'documento_funcional']) {
      assert.equal(bothAccept(file(invalid)), false, invalid);
    }
  });

  // La única regla que el esquema no puede expresar: el área de clientes cuenta los caracteres en NFC, y en NFC algunos
  // caracteres, como U+0958 (devanagari), ocupan dos puntos de código.
  test('un cambio que en NFC pasa de 200 caracteres lo rechaza el validador propio, aunque el esquema lo admita', () => {
    const value = withChange({ text: 'क़'.repeat(101), kind: 'product', by: 'client' });
    assert.equal('क़'.normalize('NFC').length, 2);
    assert.equal(schemaAccepts(value), true);
    assert.deepEqual(issuePaths(value), ['/documents/documento-funcional/changes/0/text']);
  });
});

describe('versión del contrato del fichero de versiones', () => {
  test('una versión posterior pide actualizar retama-docs', () => {
    const checked = validateVersions({ contract: 2 });
    assert.equal(checked.ok, false);
    if (checked.ok) return;
    assert.match(
      report('versiones.json', checked.issues).join('\n'),
      /^versiones\.json: \/contract: .*actualiza retama-docs$/,
    );
  });

  test('el fichero tiene que ser un objeto', () => {
    assert.deepEqual(issuePaths('documento-funcional'), ['']);
  });
});

describe('mensajes de error del fichero de versiones', () => {
  test('ningún mensaje copia un valor del fichero', () => {
    const secret = 'SECRETO-1234';
    const value = {
      contract: 1,
      project: ` ${secret}`,
      [secret]: 1,
      documents: {
        [secret]: { version: 1, date: '2026-12-02' },
        'documento-funcional': {
          version: secret,
          date: secret,
          [secret]: 1,
          changes: [{ text: `${secret}\n`, kind: secret, by: secret, decision: secret, [secret]: 1 }, secret],
        },
      },
    };
    const checked = validateVersions(value);
    assert.equal(checked.ok, false);
    if (checked.ok) return;
    assert.ok(checked.issues.list.length >= 10);
    assert.doesNotMatch(report('versiones.json', checked.issues).join('\n'), /secreto/i);
  });
});

describe('lectura del fichero de versiones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'retama-docs-versions-'));
  after(() => rmSync(dir, { recursive: true, force: true }));

  test('una key repetida no se pierde en silencio', () => {
    const file = join(dir, 'repetida.json');
    const document = '{ "version": 1, "date": "2026-12-02" }';
    writeFileSync(
      file,
      `{\n  "contract": 1,\n  "project": "P",\n  "documents": {\n    "psa": ${document},\n    "psa": ${document}\n  }\n}\n`,
    );
    assert.deepEqual(readVersions(file, 'versiones.json'), {
      ok: false,
      problems: ['versiones.json: la línea 6 repite una clave de su objeto'],
    });
  });

  test('lee un fichero válido', () => {
    const file = join(dir, 'valido.json');
    writeFileSync(file, JSON.stringify(withDocument({ version: 1, date: '2026-12-02' })));
    assert.equal(readVersions(file).ok, true);
  });
});
