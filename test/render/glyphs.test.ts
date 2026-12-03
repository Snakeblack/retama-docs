import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { FONT_FILES, loadCoverage, missingCharacter } from '../../src/render/glyphs.ts';
import { FONT_DIR } from '../../src/render/render.ts';

const coverage = loadCoverage(FONT_DIR);
const SPANISH = 'ÁÉÍÓÚÜÑáéíóúüñ¿¡«»“”‘’€ºª—–…·•→';

describe('fuentes de la plantilla', () => {
  test('fonts/ tiene solo las fuentes que usa la plantilla y sus licencias', () => {
    const expected = [...FONT_FILES.headline, ...FONT_FILES.text, ...FONT_FILES.mono, 'OFL-JetBrainsMono.txt'];
    expected.push('OFL-StackSans.txt', 'README.md');
    assert.deepEqual(readdirSync(FONT_DIR).sort(), expected.sort());
  });

  test('cada licencia es la OFL 1.1 con el copyright de su fuente', () => {
    const stack = readFileSync(`${FONT_DIR}/OFL-StackSans.txt`, 'utf8');
    const mono = readFileSync(`${FONT_DIR}/OFL-JetBrainsMono.txt`, 'utf8');
    assert.match(stack, /^Copyright 2025 The Stack Sans Project Authors/);
    assert.match(mono, /^Copyright 2020 The JetBrains Mono Project Authors/);
    for (const license of [stack, mono]) assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/);
  });

  test('los tres tipos de letra tienen el español y la tipografía de la plantilla', () => {
    for (const role of ['headline', 'text', 'mono'] as const) {
      assert.equal(missingCharacter(SPANISH, coverage[role]), null, role);
      assert.equal(missingCharacter('ABCXYZabcxyz0123456789 .,;:!?()[]{}@#%&/\\|+-*=<>"\'_~^$', coverage[role]), null);
    }
  });

  test('Stack Sans no tiene emojis, griego ni chino, y JetBrains Mono tiene griego', () => {
    assert.equal(missingCharacter('Hecho ✅', coverage.text), 'U+2705');
    assert.equal(missingCharacter('α', coverage.text), 'U+03B1');
    assert.equal(missingCharacter('中', coverage.headline), 'U+4E2D');
    assert.equal(missingCharacter('α', coverage.mono), null);
  });

  test('los saltos de línea y los tabuladores del código no cuentan, y un carácter fuera del plano básico sí', () => {
    assert.equal(missingCharacter('a\n\tb', coverage.mono), null);
    assert.equal(missingCharacter('a\u{1F600}', coverage.mono), 'U+1F600');
  });
});
