import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { parseJson, readJson } from '../../src/input/json.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const parse = (text: string, maxBytes = 1024) => parseJson(bytes(text), maxBytes);

describe('lectura de un JSON de entrada', () => {
  test('interpreta un JSON válido', () => {
    assert.deepEqual(parse('{"a": [1, {"b": "c"}]}'), { ok: true, value: { a: [1, { b: 'c' }] } });
  });

  test('ignora la marca BOM inicial', () => {
    assert.deepEqual(parse('﻿{"a": 1}'), { ok: true, value: { a: 1 } });
  });

  test('rechaza lo que no es UTF-8 válido', () => {
    assert.deepEqual(parseJson(new Uint8Array([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]), 1024), {
      ok: false,
      message: 'no está en UTF-8 válido',
    });
  });

  test('rechaza un fichero que pasa del tamaño máximo, en bytes', () => {
    assert.equal(parse('"ñ"', 4).ok, true);
    assert.deepEqual(parse('"ñ"', 3), { ok: false, message: 'pesa más de 3 bytes' });
    assert.deepEqual(parseJson(new Uint8Array(1024 * 1024 + 1), 1024 * 1024), {
      ok: false,
      message: 'pesa más de 1 MiB',
    });
  });

  test('un JSON no válido da la posición, si la hay, y nunca el contenido', () => {
    assert.deepEqual(parse('{"secreto": 1,\n}'), { ok: false, message: 'no es un JSON válido (línea 2, columna 1)' });
    for (const text of ['{"secreto": tru}', '', '{"secreto"', 'secreto']) {
      const read = parse(text);
      assert.equal(read.ok, false, text);
      if (!read.ok) {
        assert.match(read.message, /^no es un JSON válido/);
        assert.doesNotMatch(read.message, /secreto/);
      }
    }
  });

  describe('claves repetidas', () => {
    test('rechaza una clave repetida en un objeto y da su línea', () => {
      assert.deepEqual(parse('{\n  "a": 1,\n  "b": 2,\n  "a": 3\n}'), {
        ok: false,
        message: 'la línea 4 repite una clave de su objeto',
      });
    });

    test('compara las claves ya interpretadas', () => {
      assert.equal(parse('{"a": 1, "\\u0061": 2}').ok, false);
      assert.equal(parse('{"a\\"b": 1, "a\\u0022b": 2}').ok, false);
    });

    test('encuentra la repetición en objetos anidados y dentro de listas', () => {
      assert.equal(parse('{"x": {"y": {"z": 1, "z": 2}}}').ok, false);
      assert.equal(parse('[{"a": 1}, {"b": 1, "b": 2}]').ok, false);
    });

    test('admite la misma clave en objetos distintos y como valor', () => {
      assert.equal(parse('{"a": {"a": 1}, "b": [{"a": 1}, {"a": 2}], "c": "a"}').ok, true);
      assert.equal(parse('{"a": ["a", "a"], "b": {"c": "a", "d": "a"}}').ok, true);
    });

    test('no se confunde con llaves, comillas y barras dentro de las cadenas', () => {
      assert.equal(parse('{"a": "{\\"a\\": 1, \\"a\\": 2}", "b": "\\\\", "c": "}"}').ok, true);
      assert.equal(parse('{"a": "\\\\", "a": 1}').ok, false);
    });
  });
});

describe('lectura de un fichero JSON', () => {
  const dir = mkdtempSync(join(tmpdir(), 'retama-docs-json-'));
  after(() => rmSync(dir, { recursive: true, force: true }));

  test('lee un fichero válido', () => {
    const file = join(dir, 'valido.json');
    writeFileSync(file, '{"a": 1}');
    assert.deepEqual(readJson(file, 1024), { ok: true, value: { a: 1 } });
  });

  test('no lee un fichero que pasa del tamaño máximo', () => {
    const file = join(dir, 'grande.json');
    writeFileSync(file, `"${'a'.repeat(2 * 1024 * 1024)}"`);
    assert.deepEqual(readJson(file, 1024 * 1024), { ok: false, message: 'pesa más de 1 MiB' });
  });

  test('dice si el fichero no existe o no se puede leer', () => {
    assert.deepEqual(readJson(join(dir, 'no-existe.json'), 1024), { ok: false, message: 'no existe' });
    assert.deepEqual(readJson(dir, 1024 * 1024), { ok: false, message: 'no se puede leer' });
  });
});
