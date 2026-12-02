import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Issues, MAX_ISSUES, pointer, report } from '../../src/input/issues.ts';

describe('fallos de un fichero de entrada', () => {
  test('las rutas son JSON Pointer, con ~ y / escapados', () => {
    assert.equal(pointer('', 'sections'), '/sections');
    assert.equal(pointer('/sections', 'a~b/c'), '/sections/a~0b~1c');
    assert.equal(pointer('/blocks', 3), '/blocks/3');
  });

  test('cada fallo lleva el fichero y su ruta, y el del fichero entero solo el fichero', () => {
    const issues = new Issues();
    issues.add('', 'debe ser un objeto JSON');
    issues.add('/contract', 'es obligatorio');
    assert.deepEqual(report('contenido.json', issues), [
      'contenido.json: debe ser un objeto JSON',
      'contenido.json: /contract: es obligatorio',
    ]);
  });

  test(`guarda ${MAX_ISSUES} fallos y cuenta los demás`, () => {
    const issues = new Issues();
    for (let index = 0; index < MAX_ISSUES + 7; index++) issues.add(`/blocks/${index}`, 'falla');
    const lines = report('contenido.json', issues);
    assert.equal(lines.length, MAX_ISSUES + 1);
    assert.equal(lines.at(-2), `contenido.json: /blocks/${MAX_ISSUES - 1}: falla`);
    assert.equal(lines.at(-1), 'contenido.json: y 7 fallos más');
  });

  test('un solo fallo omitido va en singular', () => {
    const issues = new Issues();
    for (let index = 0; index <= MAX_ISSUES; index++) issues.add('', 'falla');
    assert.equal(report('versiones.json', issues).at(-1), 'versiones.json: y 1 fallo más');
  });
});
