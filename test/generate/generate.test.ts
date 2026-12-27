// Pruebas de la generación con el Typst real (ADR 0006): o se preparan todos los documentos, o ninguno.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import type { Manifest } from '../../src/artifact/manifest.ts';
import { type DocumentDefinition, FUNCTIONAL } from '../../src/compose/documents.ts';
import { generate } from '../../src/generate.ts';

const FIXTURES = new URL('../fixtures/functional/', import.meta.url).pathname;
const GENERATE = new URL('../../src/generate.ts', import.meta.url).pathname;
const content = join(FIXTURES, 'content.json');
const versions = join(FIXTURES, 'versions.json');
const fixtureContent = JSON.parse(readFileSync(content, 'utf8'));
const fixtureVersions = JSON.parse(readFileSync(versions, 'utf8'));

const temp = mkdtempSync(join(tmpdir(), 'retama-docs-generate-'));
after(() => rmSync(temp, { recursive: true, force: true }));

let count = 0;
function workspace(): string {
  const dir = join(temp, String(++count));
  mkdirSync(dir);
  return dir;
}

function json(dir: string, name: string, value: unknown): string {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
}

// Lo que queda en la carpeta de un espacio de trabajo, para comprobar que no se crea nada a medias.
function leftovers(dir: string, inputs: string[]): string[] {
  return readdirSync(dir).filter((name) => !inputs.includes(name));
}

describe('generación de los documentos', () => {
  test('crea el PDF y el manifiesto con lo que necesita la publicación', async () => {
    const out = join(workspace(), 'salida');
    const result = await generate({ content, versions, out });
    assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
    assert.deepEqual(readdirSync(out).sort(), ['documento-funcional.pdf', 'manifest.json']);
    const pdf = readFileSync(join(out, 'documento-funcional.pdf'));
    assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8')) as Manifest;
    assert.deepEqual(manifest, result.manifest);
    assert.deepEqual(manifest, {
      manifest: 1,
      documents: [
        {
          key: 'documento-funcional',
          title: 'Documento funcional',
          summary: 'Qué hace el sistema, para quién y con qué reglas',
          position: 1,
          version: 2,
          changes: fixtureVersions.documents['documento-funcional'].changes,
          file: 'documento-funcional.pdf',
          bytes: pdf.byteLength,
          sha256: createHash('sha256').update(pdf).digest('hex'),
        },
      ],
    });
  });

  test('crea un PDF por documento declarado, cada uno en su posición', async () => {
    const dir = workspace();
    const all = json(dir, 'versiones.json', {
      ...fixtureVersions,
      documents: {
        ...fixtureVersions.documents,
        psa: { version: 1, date: '2026-12-10' },
        'casos-de-uso': { version: 1, date: '2026-12-09' },
        'guia-de-usuario': { version: 1, date: '2026-12-09' },
        'datos-y-tratamiento': { version: 1, date: '2026-12-09' },
        'guia-de-mantenimiento': { version: 1, date: '2026-12-09' },
      },
    });
    const out = join(dir, 'salida');
    const result = await generate({ content, versions: all, out });
    assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
    assert.deepEqual(readdirSync(out).sort(), [
      'casos-de-uso.pdf',
      'datos-y-tratamiento.pdf',
      'documento-funcional.pdf',
      'guia-de-mantenimiento.pdf',
      'guia-de-usuario.pdf',
      'manifest.json',
      'psa.pdf',
    ]);
    assert.deepEqual(
      result.manifest.documents.map(({ key, title, summary, position, version, file }) => ({
        key,
        title,
        summary,
        position,
        version,
        file,
      })),
      [
        {
          key: 'documento-funcional',
          title: 'Documento funcional',
          summary: 'Qué hace el sistema, para quién y con qué reglas',
          position: 1,
          version: 2,
          file: 'documento-funcional.pdf',
        },
        {
          key: 'psa',
          title: 'Planificación técnica (PSA)',
          summary: 'La planificación técnica inicial: arquitectura, diagramas y tecnologías',
          position: 2,
          version: 1,
          file: 'psa.pdf',
        },
        {
          key: 'casos-de-uso',
          title: 'Casos de uso',
          summary: 'Cómo usa el sistema cada actor',
          position: 3,
          version: 1,
          file: 'casos-de-uso.pdf',
        },
        {
          key: 'guia-de-usuario',
          title: 'Guía de usuario',
          summary: 'Cómo se maneja el sistema en el día a día',
          position: 4,
          version: 1,
          file: 'guia-de-usuario.pdf',
        },
        {
          key: 'datos-y-tratamiento',
          title: 'Base de datos y tratamiento de datos',
          summary: 'Qué datos guarda el sistema y cómo los trata',
          position: 5,
          version: 1,
          file: 'datos-y-tratamiento.pdf',
        },
        {
          key: 'guia-de-mantenimiento',
          title: 'Guía de mantenimiento',
          summary: 'Lo que necesita saber quien mantenga el sistema',
          position: 6,
          version: 1,
          file: 'guia-de-mantenimiento.pdf',
        },
      ],
    );
    for (const document of result.manifest.documents) {
      const pdf = readFileSync(join(out, document.file));
      assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-', document.key);
      assert.equal(document.sha256, createHash('sha256').update(pdf).digest('hex'), document.key);
    }
  });

  test('la versión 1 no lleva cambios en el manifiesto', async () => {
    const dir = workspace();
    const first = json(dir, 'versiones.json', {
      ...fixtureVersions,
      documents: { 'documento-funcional': { version: 1, date: '2026-11-20' } },
    });
    const result = await generate({ content, versions: first, out: join(dir, 'salida') });
    assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
    assert.equal(Object.hasOwn(result.manifest.documents[0] ?? {}, 'changes'), false);
  });

  test('crea un documento a medida con sus secciones y avisa de los del mínimo recomendado que faltan', async () => {
    const dir = workspace();
    const custom = { title: 'Informe de SEO', summary: 'Cómo encuentran la web los buscadores', position: 7 };
    const withReport = structuredClone(fixtureContent);
    withReport.sections['custom.informe-seo.resultados'] = {
      title: 'Resultados del trimestre',
      blocks: [{ type: 'paragraph', content: [{ text: 'La web aparece en más búsquedas.' }] }],
    };
    const contentPath = json(dir, 'contenido.json', withReport);
    const versionsPath = json(dir, 'versiones.json', {
      ...fixtureVersions,
      contract: 2,
      type: 'landing-cms',
      documents: {
        ...fixtureVersions.documents,
        'informe-seo': { version: 1, date: '2026-12-15', custom },
      },
    });
    const result = await generate({ content: contentPath, versions: versionsPath, out: join(dir, 'salida') });
    assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
    assert.deepEqual(
      result.manifest.documents.map(({ key, title, summary, position }) => ({ key, title, summary, position })),
      [
        {
          key: 'documento-funcional',
          title: 'Documento funcional',
          summary: 'Qué hace el sistema, para quién y con qué reglas',
          position: 1,
        },
        { key: 'informe-seo', ...custom },
      ],
    );
    const pdf = readFileSync(join(dir, 'salida', 'informe-seo.pdf'));
    assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
    assert.deepEqual(
      result.warnings,
      ['psa', 'guia-de-usuario', 'datos-y-tratamiento', 'guia-de-mantenimiento'].map(
        (key) =>
          `${versionsPath}: /type: aviso: el mínimo recomendado para una landing o web con CMS incluye ${key}, que no está declarado`,
      ),
    );
  });

  test('un carácter que no tienen las fuentes en un documento a medida da su título o su sección', async () => {
    const dir = workspace();
    const withReport = structuredClone(fixtureContent);
    withReport.sections['custom.informe-seo.resultados'] = {
      title: 'Resultados ✅',
      blocks: [{ type: 'paragraph', content: [{ text: 'Más búsquedas.' }] }],
    };
    const contentPath = json(dir, 'contenido.json', withReport);
    const versionsPath = json(dir, 'versiones.json', {
      ...fixtureVersions,
      contract: 2,
      type: 'web-app',
      documents: {
        'informe-seo': {
          version: 1,
          date: '2026-12-15',
          custom: { title: 'Informe ✅', summary: 'Resumen', position: 7 },
        },
      },
    });
    const result = await generate({
      content: contentPath,
      versions: versionsPath,
      out: join(dir, 'salida'),
      typst: { cacheDir: join(dir, 'cache'), download: async () => assert.fail('no tiene que preparar Typst') },
    });
    const missing = 'tiene un carácter que no está en las fuentes de la plantilla (U+2705)';
    assert.deepEqual(result, {
      ok: false,
      problems: [
        `${contentPath}: /sections/custom.informe-seo.resultados/title: ${missing}`,
        `${versionsPath}: /documents/informe-seo/custom/title: ${missing}`,
      ],
    });
  });

  test('no escribe en una carpeta que ya existe', async () => {
    const out = join(workspace(), 'salida');
    mkdirSync(out);
    writeFileSync(join(out, 'anterior.txt'), 'se queda');
    const result = await generate({ content, versions, out });
    assert.deepEqual(result, { ok: false, problems: [`${out}: ya existe: indica una carpeta nueva`] });
    assert.deepEqual(readdirSync(out), ['anterior.txt']);
  });

  test('da los fallos de los dos ficheros y no crea nada si alguno no es válido', async () => {
    const dir = workspace();
    const badContent = json(dir, 'contenido.json', { ...fixtureContent, contract: 2 });
    const badVersions = json(dir, 'versiones.json', { ...fixtureVersions, project: ' Portal' });
    const result = await generate({ content: badContent, versions: badVersions, out: join(dir, 'salida') });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.deepEqual(
        result.problems.map((problem) => problem.split(': ').slice(0, 2).join(': ')),
        [`${badContent}: /contract`, `${badVersions}: /project`],
      );
    }
    assert.deepEqual(leftovers(dir, ['contenido.json', 'versiones.json']), []);
  });

  test('un carácter que no tienen las fuentes detiene la generación antes de llamar a Typst', async () => {
    const dir = workspace();
    const withEmoji = structuredClone(fixtureContent);
    withEmoji.sections['brief.problem'].blocks[0].content[0].text = 'Pedido secreto ✅';
    const path = json(dir, 'contenido.json', withEmoji);
    const result = await generate({
      content: path,
      versions,
      out: join(dir, 'salida'),
      typst: { cacheDir: join(dir, 'cache'), download: async () => assert.fail('no tiene que preparar Typst') },
    });
    assert.deepEqual(result, {
      ok: false,
      problems: [
        `${path}: /sections/brief.problem/blocks/0/content/0/text: tiene un carácter que no está en las fuentes de la plantilla (U+2705)`,
      ],
    });
    assert.deepEqual(leftovers(dir, ['contenido.json']), []);
  });

  test('una figura con metadatos detiene la generación antes de llamar a Typst, sin copiar sus valores', async () => {
    const dir = workspace();
    // Un JPEG mínimo con un segmento EXIF que nombra a su autor.
    const exif = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from('Autora secreta')]);
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2]),
      exif,
      Buffer.from([0xff, 0xd9]),
    ]);
    const withExif = structuredClone(fixtureContent);
    withExif.sections['brief.problem'].blocks.push({
      type: 'figure',
      format: 'jpeg',
      data: jpeg.toString('base64'),
      alt: 'Una foto',
    });
    const path = json(dir, 'contenido.json', withExif);
    const index = withExif.sections['brief.problem'].blocks.length - 1;
    const result = await generate({
      content: path,
      versions,
      out: join(dir, 'salida'),
      typst: { cacheDir: join(dir, 'cache'), download: async () => assert.fail('no tiene que preparar Typst') },
    });
    assert.deepEqual(result, {
      ok: false,
      problems: [
        `${path}: /sections/brief.problem/blocks/${index}/data: lleva metadatos EXIF: una figura solo puede llevar lo necesario para dibujarla`,
      ],
    });
    assert.deepEqual(leftovers(dir, ['contenido.json']), []);
  });

  test('no escribe la salida dentro de un repositorio de git', async () => {
    const dir = workspace();
    mkdirSync(join(dir, 'proyecto', '.git'), { recursive: true });
    const out = join(dir, 'proyecto', 'documentos');
    const result = await generate({
      content,
      versions,
      out,
      typst: { cacheDir: join(dir, 'cache'), download: async () => assert.fail('no tiene que preparar Typst') },
    });
    assert.deepEqual(result, {
      ok: false,
      problems: [
        `${out}: está dentro de un repositorio de git: indica una carpeta fuera de él, porque los PDF llevan textos del cliente`,
      ],
    });
    assert.deepEqual(readdirSync(join(dir, 'proyecto')), ['.git']);
  });

  test('un documento que Typst no puede crear impide preparar los demás', async () => {
    const dir = workspace();
    // Un segundo documento con una figura que Typst no puede leer.
    const broken: DocumentDefinition = {
      key: 'guia-de-usuario',
      title: 'Guía de usuario',
      summary: 'Cómo se usa',
      position: 4,
      sections: [{ id: 'guide.start', title: 'Primeros pasos', required: true }],
    };
    // Un PNG con los trozos en orden, que retama-docs recorre, pero con datos que Typst no puede decodificar.
    const chunk = (type: string, data: Buffer): Buffer => {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(data.length);
      return Buffer.concat([length, Buffer.from(type), data, Buffer.alloc(4)]);
    };
    const header = Buffer.from([0, 0, 0, 8, 0, 0, 0, 8, 8, 2, 0, 0, 0]);
    const png = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', Buffer.from('roto')),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    const twoContent = structuredClone(fixtureContent);
    twoContent.sections['guide.start'] = {
      title: 'Inicio',
      blocks: [{ type: 'figure', format: 'png', data: png.toString('base64'), alt: 'Una figura rota' }],
    };
    const twoVersions = structuredClone(fixtureVersions);
    twoVersions.documents['guia-de-usuario'] = { version: 1, date: '2026-12-02' };
    const result = await generate({
      content: json(dir, 'contenido.json', twoContent),
      versions: json(dir, 'versiones.json', twoVersions),
      out: join(dir, 'salida'),
      definitions: [FUNCTIONAL, broken],
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.problems.join('\n'), /^guia-de-usuario: Typst: .*failed to decode image/m);
    assert.deepEqual(leftovers(dir, ['contenido.json', 'versiones.json']), []);
  });

  test('si Typst termina por una señal, falla sin copiar lo que escribió y sin crear la carpeta de salida', async () => {
    const dir = workspace();
    // Un Typst de prueba en una caché propia, con la huella que se le declara.
    const binary = "#!/bin/sh\nprintf 'texto secreto' >&2\nkill -KILL $$\n";
    const cacheDir = join(dir, 'cache');
    mkdirSync(join(cacheDir, 'typst', '0.15.1'), { recursive: true });
    writeFileSync(join(cacheDir, 'typst', '0.15.1', 'typst'), binary, { mode: 0o755 });
    const release = { asset: 'typst-prueba', archive: '', binary: createHash('sha256').update(binary).digest('hex') };
    await assert.rejects(generate({ content, versions, out: join(dir, 'salida'), typst: { cacheDir, release } }), {
      name: 'Error',
      message: 'typst terminó por la señal SIGKILL',
    });
    assert.deepEqual(leftovers(dir, ['cache']), []);
  });
});

describe('comando', () => {
  function run(args: string[]): { code: number | null; stdout: string; stderr: string } {
    const result = spawnSync(process.execPath, [GENERATE, ...args], { encoding: 'utf8' });
    return { code: result.status, stdout: result.stdout, stderr: result.stderr };
  }

  test('genera con --content, --versions y --out y dice qué ha creado', () => {
    const out = join(workspace(), 'salida');
    const result = run(['--content', content, '--versions', versions, '--out', out]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(result.stderr, '');
    assert.match(result.stdout, /documento-funcional\.pdf: versión 2, \d+ bytes\n$/);
    assert.ok(existsSync(join(out, 'manifest.json')));
  });

  test('da los avisos del mínimo recomendado en la salida de error y termina con 0', () => {
    const dir = workspace();
    const typed = json(dir, 'versiones.json', { ...fixtureVersions, contract: 2, type: 'automation' });
    const result = run(['--content', content, '--versions', typed, '--out', join(dir, 'salida')]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(
      result.stderr,
      ['psa', 'datos-y-tratamiento', 'guia-de-mantenimiento']
        .map(
          (key) =>
            `${typed}: /type: aviso: el mínimo recomendado para una automatización o flujo agéntico incluye ${key}, que no está declarado\n`,
        )
        .join(''),
    );
    assert.match(result.stdout, /documento-funcional\.pdf: versión 2, \d+ bytes\n$/);
  });

  test('sin todos los argumentos, o con uno que no conoce, termina con 2 y explica el uso', () => {
    for (const args of [
      ['--content', content],
      ['--content', content, '--versions', versions, '--out', 'x', '--y'],
    ]) {
      const result = run(args);
      assert.equal(result.code, 2);
      assert.match(
        result.stderr,
        /uso: node src\/generate\.ts --content <fichero> --versions <fichero> --out <carpeta>/,
      );
    }
  });

  test('con un fallo termina con 1 y da un fallo por línea', () => {
    const dir = workspace();
    const result = run([
      '--content',
      join(dir, 'no-existe.json'),
      '--versions',
      versions,
      '--out',
      join(dir, 'salida'),
    ]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /^.*no-existe\.json: .+\n$/);
  });
});

test('la revisión local no es publicable y un cambio posterior detiene el lote v3', async () => {
  const dir = workspace();
  const preview = join(dir, 'preview');
  const draft = { ...fixtureVersions, contract: 2, type: 'web-app' };
  const file = json(dir, 'versions.json', draft);
  const cmd = spawnSync(
    process.execPath,
    [GENERATE, '--content', content, '--versions', file, '--out', preview, '--review'],
    { encoding: 'utf8' },
  );
  assert.equal(cmd.status, 0, cmd.stderr);
  assert.deepEqual(readdirSync(preview).sort(), ['documento-funcional.pdf', 'review.json']);
  const key = 'documento-funcional';
  const hash = JSON.parse(readFileSync(join(preview, 'review.json'), 'utf8'))[key];
  assert.match(hash, /^[0-9a-f]{64}$/);
  const entry = draft.documents[key];
  entry.reviewedSha256 = hash;
  draft.contract = 3;
  entry.changes = entry.changes.map((c: object) => Object.fromEntries(Object.entries(c).reverse()));
  json(dir, 'versions.json', draft);
  const out = join(dir, 'out');
  const good = await generate({ content, versions: file, out });
  assert.ok(good.ok);
  assert.equal(good.manifest.documents[0]?.reviewedSha256, hash);
  const changed = structuredClone(fixtureContent);
  for (const section of Object.values<{ blocks: unknown[] }>(changed.sections))
    section.blocks.push({ type: 'paragraph', content: [{ text: 'Texto posterior' }] });
  const other = json(dir, 'other.json', changed);
  const bad = await generate({ content: other, versions: file, out: join(dir, 'bad') });
  assert.ok(!bad.ok);
  assert.match(bad.problems.join(' '), /reviewedSha256/);
  assert.equal(existsSync(join(dir, 'bad')), false);
});
