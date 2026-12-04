// Pruebas de límites de la entrada de publicación (ADR 0005): no carga, ni siquiera de forma indirecta, los módulos que
// componen o crean los documentos, no carga lo que lanza procesos o ejecuta código y no usa paquetes de terceros.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const SRC = new URL('src/', ROOT).href;
const PROBE = fileURLToPath(new URL('load-probe.ts', import.meta.url));

// Los módulos de Node que lanzan procesos o hilos, o que cargan o ejecutan código: ningún módulo de retama-docs los
// importa en la publicación.
const FORBIDDEN = ['child_process', 'cluster', 'worker_threads', 'vm', 'module', 'inspector', 'repl', 'wasi'];

// Los que lanzan procesos: tampoco los carga Node por dentro. Los demás sí pueden cargarse así, como worker_threads, que
// carga node:util.
const PROCESSES = ['child_process', 'cluster'];

// Formas de cargar o ejecutar código que el hook de resolución no ve al cargar el módulo.
const DYNAMIC = [
  /\bimport\s*\(/,
  /\brequire\s*\(/,
  /\bcreateRequire\b/,
  /\bgetBuiltinModule\b/,
  /\bprocess\s*\.\s*(?:binding|dlopen)\b/,
  /\beval\s*\(/,
  /\bnew\s+Function\b/,
];

function load(entry: string): { loaded: string[]; internal: string[] } {
  const probe = spawnSync(process.execPath, [PROBE, fileURLToPath(new URL(entry, ROOT))], { encoding: 'utf8' });
  assert.equal(probe.status, 0, probe.stderr);
  return JSON.parse(probe.stdout);
}

function own(urls: string[]): string[] {
  return urls.filter((url) => url.startsWith(SRC)).map((url) => url.slice(SRC.length));
}

describe('límites de la entrada de publicación', () => {
  const publish = load('src/publish.ts');

  test('solo carga módulos propios de src/ y módulos de Node, ningún paquete', () => {
    for (const url of publish.loaded) assert.ok(url.startsWith(SRC) || url.startsWith('node:'), url);
    assert.ok(own(publish.loaded).includes('publish/send.ts'));
  });

  test('no carga los módulos que componen o crean los documentos', () => {
    const forbidden = own(publish.loaded).filter(
      (path) => /^(?:compose|render)\//.test(path) || path === 'generate.ts',
    );
    assert.deepEqual(forbidden, []);
  });

  test('no importa los módulos de Node que lanzan procesos o ejecutan código, y no se cargan los que lanzan procesos', () => {
    for (const module of FORBIDDEN) assert.ok(!publish.loaded.includes(`node:${module}`), module);
    for (const module of PROCESSES) assert.ok(!publish.internal.includes(`NativeModule ${module}`), module);
  });

  test('sus ficheros no cargan ni ejecutan código de otra forma', () => {
    for (const url of publish.loaded.filter((loaded) => loaded.startsWith(SRC))) {
      const source = readFileSync(new URL(url), 'utf8');
      for (const pattern of DYNAMIC) assert.doesNotMatch(source, pattern, url);
    }
  });

  test('la comprobación ve lo que carga la entrada que genera', () => {
    const generate = load('src/generate.ts');
    assert.ok(own(generate.loaded).includes('render/typst.ts'));
    assert.ok(own(generate.loaded).includes('compose/compose.ts'));
    assert.ok(generate.internal.includes('NativeModule child_process'));
  });
});
