import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import {
  cleanMessages,
  compile,
  ensureTypst,
  Failure,
  releaseUrl,
  TYPST_VERSION,
  type TypstRelease,
  typstRelease,
} from '../../src/render/typst.ts';

const temp = mkdtempSync(join(tmpdir(), 'retama-docs-typst-'));
after(() => rmSync(temp, { recursive: true, force: true }));

function sha256(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

// Un binario de prueba: un script que escribe por stderr lo que se le pida y termina con un código.
function fakeTypst(name: string, stderr: string, code = 0): { path: string; sha256: string } {
  const path = join(temp, name);
  writeFileSync(path, `#!/bin/sh\nprintf '%s' '${stderr}' >&2\nexit ${code}\n`);
  chmodSync(path, 0o755);
  return { path, sha256: sha256(readFileSync(path)) };
}

const release: TypstRelease = { asset: 'typst-prueba', archive: sha256('archivo bueno'), binary: sha256('binario') };

describe('plataforma y descarga de Typst', () => {
  test('solo admite Linux x86_64 y lo dice en las demás', () => {
    assert.equal(typstRelease('linux', 'x64').asset, 'typst-x86_64-unknown-linux-musl');
    assert.throws(
      () => typstRelease('darwin', 'arm64'),
      (error: unknown) => {
        assert.ok(error instanceof Failure);
        assert.match(error.message, /solo ejecuta Typst en linux-x64, y esta máquina es darwin-arm64/);
        return true;
      },
    );
  });

  test('descarga la versión fijada de la publicación oficial, por HTTPS', () => {
    assert.equal(
      releaseUrl(typstRelease('linux', 'x64')),
      `https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/typst-x86_64-unknown-linux-musl.tar.xz`,
    );
  });

  test('no ejecuta ni guarda un archivo descargado con otra huella', async () => {
    const cacheDir = join(temp, 'otra-huella');
    const urls: string[] = [];
    await assert.rejects(
      ensureTypst({
        cacheDir,
        release,
        download: async (url) => {
          urls.push(url);
          return new TextEncoder().encode('archivo alterado');
        },
      }),
      (error: unknown) => error instanceof Failure && /no tiene el SHA-256 fijado: no se ejecuta/.test(error.message),
    );
    assert.equal(urls.length, 1);
    assert.equal(existsSync(join(cacheDir, 'typst', TYPST_VERSION, 'typst')), false);
  });

  test('descarta un binario de la caché con otra huella y lo vuelve a descargar una sola vez', async () => {
    const cacheDir = join(temp, 'cache-alterada');
    const binary = join(cacheDir, 'typst', TYPST_VERSION, 'typst');
    mkdirSync(join(cacheDir, 'typst', TYPST_VERSION), { recursive: true });
    writeFileSync(binary, 'binario alterado');
    let downloads = 0;
    await assert.rejects(
      ensureTypst({
        cacheDir,
        release,
        download: async () => {
          downloads++;
          return new TextEncoder().encode('archivo alterado');
        },
      }),
      Failure,
    );
    assert.equal(downloads, 1);
    assert.equal(existsSync(binary), false);
  });

  // Un archivo .tar.xz como el de Typst, con un binario de prueba dentro.
  function archive(name: string, binary: string): { release: TypstRelease; bytes: Uint8Array } {
    const dir = join(temp, name);
    mkdirSync(join(dir, 'typst-prueba'), { recursive: true });
    writeFileSync(join(dir, 'typst-prueba', 'typst'), binary);
    execFileSync('tar', ['-cJf', 'typst.tar.xz', 'typst-prueba'], { cwd: dir });
    const bytes = readFileSync(join(dir, 'typst.tar.xz'));
    return { release: { asset: 'typst-prueba', archive: sha256(bytes), binary: sha256(binary) }, bytes };
  }

  test('extrae el binario del archivo comprobado y lo guarda ejecutable si su huella coincide', async () => {
    const { release: good, bytes } = archive('extraer', '#!/bin/sh\n');
    const cacheDir = join(temp, 'cache-extraer');
    const typst = await ensureTypst({ cacheDir, release: good, download: async () => bytes });
    assert.equal(typst.path, join(cacheDir, 'typst', TYPST_VERSION, 'typst'));
    assert.equal(sha256(readFileSync(typst.path)), good.binary);
    assert.equal(statSync(typst.path).mode & 0o777, 0o755);
  });

  test('no guarda un binario extraído con otra huella, aunque el archivo coincida', async () => {
    const { release: archived, bytes } = archive('binario-alterado', '#!/bin/sh\n# alterado\n');
    const cacheDir = join(temp, 'cache-binario-alterado');
    await assert.rejects(
      ensureTypst({ cacheDir, release: { ...archived, binary: sha256('otro') }, download: async () => bytes }),
      (error: unknown) =>
        error instanceof Failure && /el binario de Typst .* no tiene el SHA-256 fijado/.test(error.message),
    );
    assert.equal(existsSync(join(cacheDir, 'typst', TYPST_VERSION, 'typst')), false);
  });

  test('usa el binario de la caché sin descargar nada si su huella coincide', async () => {
    const cacheDir = join(temp, 'cache-buena');
    mkdirSync(join(cacheDir, 'typst', TYPST_VERSION), { recursive: true });
    writeFileSync(join(cacheDir, 'typst', TYPST_VERSION, 'typst'), 'binario');
    const typst = await ensureTypst({
      cacheDir,
      release,
      download: async () => assert.fail('no tiene que descargar nada'),
    });
    assert.equal(typst.sha256, release.binary);
  });
});

describe('ejecución de Typst', () => {
  const options = {
    root: temp,
    input: 'retama.typ',
    output: join(temp, 'salida.pdf'),
    fontDir: temp,
    timestamp: 0,
    format: 'pdf' as const,
  };

  test('no ejecuta un binario que ha cambiado desde que se comprobó', async () => {
    const typst = fakeTypst('cambiado', '');
    await assert.rejects(
      compile({ ...typst, sha256: sha256('otro') }, options),
      (error: unknown) => error instanceof Failure && /ha cambiado desde que se comprobó/.test(error.message),
    );
  });

  test('cualquier aviso es un fallo, aunque Typst termine bien', async () => {
    const typst = fakeTypst('aviso', 'retama.typ:3:9: warning: unknown font family: "secreto"\n');
    const compiled = await compile(typst, options);
    assert.deepEqual(compiled, { ok: false, messages: ['retama.typ:3:9: warning: unknown font family: "…"'] });
  });

  test('un intento de descargar un paquete es un fallo', async () => {
    const typst = fakeTypst('paquete', 'downloading @preview/cetz:0.3.0\n');
    const compiled = await compile(typst, options);
    assert.equal(compiled.ok, false);
  });

  test('un error sin mensaje da el código con el que termina', async () => {
    const compiled = await compile(fakeTypst('error', '', 3), options);
    assert.deepEqual(compiled, { ok: false, messages: ['Typst terminó con el código 3'] });
  });

  test('si Typst termina por una señal, el fallo no copia lo que escribió', async () => {
    const path = join(temp, 'senal');
    writeFileSync(path, "#!/bin/sh\nprintf 'texto secreto' >&2\nkill -KILL $$\n");
    chmodSync(path, 0o755);
    await assert.rejects(compile({ path, sha256: sha256(readFileSync(path)) }, options), (error: unknown) => {
      assert.ok(error instanceof Failure);
      assert.equal(error.message, 'senal terminó por la señal SIGKILL');
      return true;
    });
  });

  test('ejecuta Typst sin ninguna variable del entorno', async () => {
    const path = join(temp, 'entorno');
    writeFileSync(path, '#!/bin/sh\nexport -p >&2\necho fin >&2\n');
    chmodSync(path, 0o755);
    process.env.RETAMA_DOCS_PRUEBA = 'no tiene que llegar';
    try {
      const compiled = await compile({ path, sha256: sha256(readFileSync(path)) }, options);
      assert.equal(compiled.ok, false);
      if (!compiled.ok) assert.equal(compiled.messages.join('\n').includes('RETAMA_DOCS_PRUEBA'), false);
    } finally {
      delete process.env.RETAMA_DOCS_PRUEBA;
    }
  });
});

describe('mensajes de Typst', () => {
  test('quitan lo que citan entre acentos graves o comillas y la carpeta temporal', () => {
    const stderr = [
      '/tmp/raiz/retama.typ:12:5: error: PDF/UA-1 error: the text `"✅"` could not be displayed with font `"Stack Sans Text"`',
      'retama.typ:4:1: warning: «secreto» y "otro secreto"',
      '',
    ].join('\n');
    assert.deepEqual(cleanMessages(stderr, '/tmp/raiz'), [
      'retama.typ:12:5: error: PDF/UA-1 error: the text `…` could not be displayed with font `…`',
      'retama.typ:4:1: warning: «…» y "…"',
    ]);
  });

  test('quitan el detalle entre paréntesis, llaves o corchetes, y cortan en uno sin cerrar', () => {
    const stderr = [
      'retama.typ:116:26: error: failed to decode image (Format error: ChunkType { type: ZZZZ } (anidado) before IHDR)',
      'retama.typ:1:1: error: valores [ZZZZ, 1] y {ZZZZ}',
      'retama.typ:2:2: error: sin cerrar (ZZZZ',
    ].join('\n');
    assert.deepEqual(cleanMessages(stderr, '/tmp/raiz'), [
      'retama.typ:116:26: error: failed to decode image …',
      'retama.typ:1:1: error: valores … y …',
      'retama.typ:2:2: error: sin cerrar …',
    ]);
  });

  test('dan 10 líneas como mucho, de 300 caracteres', () => {
    const lines = cleanMessages(`${'x'.repeat(400)}\n`.repeat(20), '/tmp/raiz');
    assert.equal(lines.length, 10);
    assert.equal(lines[0]?.length, 301);
  });
});
