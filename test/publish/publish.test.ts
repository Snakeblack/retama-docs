// Pruebas de la publicación contra el servidor simulado del área de clientes (ADR 0005 y 0006): cada respuesta de la
// API, los reintentos y su límite, los cortes y la repetición, las redirecciones y que la credencial no aparece en lo
// que se escribe.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { generate } from '../../src/generate.ts';
import { RETRIES } from '../../src/publish/send.ts';
import { CREDENTIAL_VARIABLE, type Published, publish, takeCredential } from '../../src/publish.ts';
import type { CustomDocument } from '../../src/versions/v2.ts';
import { type FakeDocument, writeArtifact, writeManifest, writeVersions } from './fixtures.ts';
import { type SimulatedArea, startArea } from './server.ts';

const PUBLISH = new URL('../../src/publish.ts', import.meta.url).pathname;
const FIXTURES = new URL('../fixtures/functional/', import.meta.url).pathname;

const USAGE = 'uso: RETAMA_PUBLISHER=<credencial> node src/publish.ts --artifact <carpeta> --versions <fichero>\n';

const temp = mkdtempSync(join(tmpdir(), 'retama-docs-publish-'));
after(() => rmSync(temp, { recursive: true, force: true }));

let count = 0;
function versionsOf(dir: string): string {
  return `${dir}-versions.json`;
}

// Un artefacto y, junto a su carpeta, el fichero de versiones del proyecto que declara sus documentos, u otros.
function artifact(documents: FakeDocument[], declared: FakeDocument[] = documents): string {
  const dir = join(temp, String(++count));
  writeArtifact(dir, documents);
  writeVersions(versionsOf(dir), declared);
  return dir;
}

const THREE: FakeDocument[] = [
  { key: 'documento-funcional', version: 2 },
  { key: 'casos-de-uso', version: 1 },
  { key: 'guia-de-usuario', version: 1 },
];

const NOT_LISTED = 'no es el del catálogo de retama-docs: genera y publica con la misma versión';
const UNKNOWN = 'no es un documento del catálogo de retama-docs ni uno a medida que declare ';
const REPORT: CustomDocument = {
  title: 'Informe de SEO',
  summary: 'Cómo encuentran la web los buscadores',
  position: 7,
};

interface Run {
  result: Published;
  lines: string[];
  waits: number[];
}

// Publica en el servidor simulado sin esperar de verdad, y comprueba que nada de lo escrito lleva la credencial.
async function run(
  area: SimulatedArea,
  dir: string,
  options: { timeout?: number; credential?: string; versions?: string; onLine?: (line: string) => void } = {},
) {
  const lines: string[] = [];
  const waits: number[] = [];
  const credential = options.credential ?? area.credential;
  const result = await publish({
    artifact: dir,
    versions: options.versions ?? versionsOf(dir),
    credential,
    endpoint: area.endpoint,
    wait: async (milliseconds) => {
      waits.push(milliseconds);
    },
    log: (line) => {
      lines.push(line);
      options.onLine?.(line);
    },
    ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
  });
  for (const line of [...lines, ...(result.ok ? [] : result.problems)]) {
    assert.ok(credential === '' || !line.includes(credential), 'la credencial aparece en lo que se escribe');
  }
  return { result, lines, waits } satisfies Run;
}

async function withArea(body: (area: SimulatedArea) => Promise<void>): Promise<void> {
  const area = await startArea();
  try {
    await body(area);
  } finally {
    await area.close();
  }
}

function problems(result: Published): string[] {
  assert.ok(!result.ok, 'la publicación no debería terminar');
  return result.problems;
}

describe('publicación en el área de clientes', () => {
  test('publica cada documento en el orden del manifiesto, con sus campos y su PDF', async () => {
    await withArea(async (area) => {
      area.current.set('documento-funcional', 1);
      const dir = artifact(THREE);
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
      const { result, lines, waits } = await run(area, dir);
      assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
      assert.deepEqual(result.documents, [
        { key: 'documento-funcional', version: 2, unchanged: false },
        { key: 'casos-de-uso', version: 1, unchanged: false },
        { key: 'guia-de-usuario', version: 1, unchanged: false },
      ]);
      assert.deepEqual(lines, [
        'documento-funcional: versión 2 publicada',
        'casos-de-uso: versión 1 publicada',
        'guia-de-usuario: versión 1 publicada',
      ]);
      assert.deepEqual(waits, []);
      assert.deepEqual(area.saved, [
        { key: 'documento-funcional', version: 2 },
        { key: 'casos-de-uso', version: 1 },
        { key: 'guia-de-usuario', version: 1 },
      ]);
      const [first, second] = area.requests;
      assert.ok(first?.authorized && second?.authorized);
      assert.equal(first.path, '/api/documents/');
      assert.deepEqual(first.fields, {
        key: 'documento-funcional',
        title: 'Documento funcional',
        summary: 'Qué hace el sistema, para quién y con qué reglas',
        position: '1',
        version: '2',
        changes: JSON.stringify(manifest.documents[0].changes),
      });
      assert.equal(first.sha256, manifest.documents[0].sha256);
      assert.equal(second.fields.changes, undefined);
    });
  });

  test('sigue con el siguiente documento si el cliente ya ve esa versión (200 unchanged)', async () => {
    await withArea(async (area) => {
      area.current.set('documento-funcional', 2);
      const { result, lines } = await run(area, artifact(THREE.slice(0, 2)));
      assert.ok(result.ok);
      assert.deepEqual(result.documents, [
        { key: 'documento-funcional', version: 2, unchanged: true },
        { key: 'casos-de-uso', version: 1, unchanged: false },
      ]);
      assert.deepEqual(lines, [
        'documento-funcional: versión 2, que ya ve el cliente',
        'casos-de-uso: versión 1 publicada',
      ]);
      assert.deepEqual(area.saved, [{ key: 'casos-de-uso', version: 1 }]);
    });
  });

  test('se detiene en el primer rechazo, indica el documento y no envía los siguientes', async () => {
    const cases: [string, Parameters<SimulatedArea['force']>[0], string][] = [
      [
        '401',
        { status: 401, body: { ok: false, error: 'credential' } },
        'no acepta la credencial (401): revisa la credencial de publicación del proyecto',
      ],
      [
        '409 version',
        { status: 409, body: { ok: false, error: 'version', current: 4 } },
        'no acepta la versión 1: el cliente ve la 4. Corrige el fichero de versiones',
      ],
      [
        '409 version sin ninguna publicada',
        { status: 409, body: { ok: false, error: 'version', current: 0 } },
        'no acepta la versión 1: el cliente no ve ninguna, y la primera es la 1. Corrige el fichero de versiones',
      ],
      [
        '409 version con current que no vale',
        { status: 409, body: { ok: false, error: 'version', current: 'VALOR' } },
        'no acepta la versión 1: no es la siguiente a la que ve el cliente. Corrige el fichero de versiones',
      ],
      [
        '409 limit',
        { status: 409, body: { ok: false, error: 'limit' } },
        'no acepta más documentos: el proyecto ya tiene 20 que ve el cliente',
      ],
      [
        '409 storage',
        { status: 409, body: { ok: false, error: 'storage' } },
        'no acepta más versiones: el proyecto ya guarda 500, o 500 MB, contando las retiradas',
      ],
      [
        '409 sin motivo',
        { status: 409, body: { ok: false } },
        'rechaza el documento por un conflicto sin motivo conocido (409)',
      ],
      ['413', { status: 413, body: { ok: false, error: 'size' } }, 'rechaza el tamaño del PDF o de la petición (413)'],
      ['415', { status: 415, body: { ok: false, error: 'type' } }, 'no acepta el tipo de la petición (415)'],
      [
        '422 con campos',
        {
          status: 422,
          body: {
            ok: false,
            error: 'fields',
            issues: [
              { path: '/title', message: 'VALOR' },
              { path: '/changes/0/text', message: 'VALOR' },
              { path: '/title', message: 'otra vez' },
              { path: '/VALOR con espacios', message: 'VALOR' },
              { path: '', message: 'VALOR' },
            ],
          },
        },
        'rechaza estos campos (422): /title, /changes/0/text, el cuerpo de la petición y 1 más',
      ],
      ['422 sin campos', { status: 422, body: { ok: false, error: 'fields' } }, 'rechaza algún campo (422)'],
      ['200 sin unchanged', { status: 200, body: { ok: true, version: 1 } }, 'da una respuesta inesperada (200)'],
      [
        '201 de otra versión',
        { status: 201, body: { ok: true, id: 'x', version: 7 } },
        'da una respuesta inesperada (201)',
      ],
      ['404', { status: 404, body: {} }, 'da una respuesta inesperada (404)'],
      ['400', { status: 400, body: {} }, 'da una respuesta inesperada (400)'],
    ];
    for (const [name, response, problem] of cases) {
      await withArea(async (area) => {
        area.force(response);
        const { result, waits } = await run(area, artifact(THREE.slice(1)));
        assert.deepEqual(problems(result), [`casos-de-uso: el área de clientes ${problem}`], name);
        assert.deepEqual(result.documents, [], name);
        assert.equal(area.requests.length, 1, `${name}: no se repite ni se envía el siguiente`);
        assert.deepEqual(waits, [], name);
        for (const line of problems(result)) assert.ok(!line.includes('VALOR'), name);
      });
    }
  });

  test('no sigue una redirección y no la repite', async () => {
    for (const status of [301, 302, 303, 307, 308]) {
      await withArea(async (area) => {
        area.force({ status, headers: { location: `${area.endpoint}otra/` } });
        const { result } = await run(area, artifact(THREE.slice(1)));
        assert.deepEqual(problems(result), [
          `casos-de-uso: el área de clientes responde con una redirección (${status}), que no se sigue`,
        ]);
        assert.deepEqual(
          area.requests.map((request) => request.path),
          ['/api/documents/'],
        );
      });
    }
  });

  test('repite tras un error de red o del servidor, con sus esperas, y sigue si después lo acepta', async () => {
    await withArea(async (area) => {
      area.force('drop', { status: 503, body: {} });
      const { result, lines, waits } = await run(area, artifact(THREE.slice(1, 2)));
      assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
      assert.deepEqual(waits, [10_000, 30_000]);
      assert.deepEqual(lines, [
        'casos-de-uso: el área de clientes no se alcanza por un error de red: se repite dentro de 10 s, intento 2 de 3',
        'casos-de-uso: el área de clientes falla (503): se repite dentro de 30 s, intento 3 de 3',
        'casos-de-uso: versión 1 publicada',
      ]);
      assert.equal(area.requests.length, 3);
      assert.deepEqual(area.saved, [{ key: 'casos-de-uso', version: 1 }]);
    });
  });

  test('se detiene después del último intento, sin enviar los siguientes', async () => {
    await withArea(async (area) => {
      area.force({ status: 500, body: {} }, { status: 502, body: {} }, { status: 504, body: {} });
      const { result, waits } = await run(area, artifact(THREE.slice(1)));
      assert.deepEqual(problems(result), [
        `casos-de-uso: el área de clientes falla (504), y se ha intentado ${RETRIES.attempts} veces`,
      ]);
      assert.deepEqual(waits, [10_000, 30_000]);
      assert.equal(area.requests.length, RETRIES.attempts);
      assert.deepEqual(area.saved, []);
    });
  });

  test('repite cuando la petición tarda demasiado, con un límite', async () => {
    await withArea(async (area) => {
      area.force('hang', 'hang', 'hang');
      const { result, waits } = await run(area, artifact(THREE.slice(1, 2)), { timeout: 100 });
      assert.deepEqual(problems(result), [
        'casos-de-uso: el área de clientes no responde a tiempo, y se ha intentado 3 veces',
      ]);
      assert.deepEqual(waits, [10_000, 30_000]);
      assert.equal(area.requests.length, 3);
    });
  });

  test('tras un 429 espera lo que dice Retry-After, o 60 s si no se entiende, con un límite de intentos', async () => {
    await withArea(async (area) => {
      area.force(
        { status: 429, body: { ok: false, error: 'rate' }, headers: { 'retry-after': '45' } },
        {
          status: 429,
          body: { ok: false, error: 'rate' },
          headers: { 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' },
        },
      );
      const { result, waits, lines } = await run(area, artifact(THREE.slice(1, 2)));
      assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
      assert.deepEqual(waits, [45_000, 60_000]);
      assert.equal(
        lines[0],
        'casos-de-uso: el área de clientes limita los envíos (429): se repite dentro de 45 s, intento 2 de 3',
      );
    });
    await withArea(async (area) => {
      const limited = { status: 429, body: { ok: false, error: 'rate' }, headers: { 'retry-after': '60' } };
      area.force(limited, limited, limited);
      const { result, waits } = await run(area, artifact(THREE.slice(1, 2)));
      assert.deepEqual(problems(result), [
        'casos-de-uso: el área de clientes limita los envíos (429), y se ha intentado 3 veces',
      ]);
      assert.deepEqual(waits, [60_000, 60_000]);
    });
  });

  test('tras un 429 que pide esperar más de 120 s, se detiene sin repetir', async () => {
    await withArea(async (area) => {
      area.force({ status: 429, body: { ok: false, error: 'rate' }, headers: { 'retry-after': '121' } });
      const { result, waits } = await run(area, artifact(THREE.slice(1, 2)));
      assert.deepEqual(problems(result), [
        'casos-de-uso: el área de clientes pide esperar 121 s para repetir (429), más de los 120 s que se esperan',
      ]);
      assert.deepEqual(waits, []);
      assert.equal(area.requests.length, 1);
    });
  });

  test('si se pierde la respuesta de una versión guardada, la repetición no la duplica', async () => {
    await withArea(async (area) => {
      area.force('drop-after-saving');
      const { result } = await run(area, artifact(THREE.slice(1, 2)));
      assert.ok(result.ok);
      assert.deepEqual(result.documents, [{ key: 'casos-de-uso', version: 1, unchanged: true }]);
      assert.deepEqual(area.saved, [{ key: 'casos-de-uso', version: 1 }]);
    });
  });

  test('una publicación cortada después de cada documento publica lo que falta al repetirla, sin duplicar', async () => {
    for (let published = 0; published <= THREE.length; published++) {
      await withArea(async (area) => {
        area.current.set('documento-funcional', 1);
        const dir = artifact(THREE);
        // El corte: después de `published` documentos, el área de clientes deja de responder a los tres intentos.
        const cut = () => area.force('drop', 'drop', 'drop');
        if (published === 0) cut();
        let sent = 0;
        const first = await run(area, dir, {
          onLine: (line) => {
            if (line.endsWith(' publicada') && ++sent === published && published < THREE.length) cut();
          },
        });
        const next = THREE[published];
        if (next) {
          assert.deepEqual(problems(first.result), [
            `${next.key}: el área de clientes no se alcanza por un error de red, y se ha intentado 3 veces`,
          ]);
        } else {
          assert.ok(first.result.ok);
        }
        assert.equal(first.result.documents.length, published);

        const again = await run(area, dir);
        assert.ok(again.result.ok, again.result.ok ? '' : again.result.problems.join('\n'));
        assert.deepEqual(
          again.result.documents.map((document) => document.unchanged),
          THREE.map((_, index) => index < published),
          `corte después de ${published}`,
        );
        assert.deepEqual(area.saved, [
          { key: 'documento-funcional', version: 2 },
          { key: 'casos-de-uso', version: 1 },
          { key: 'guia-de-usuario', version: 1 },
        ]);
      });
    }
  });

  test('no envía nada si el artefacto no es válido', async () => {
    await withArea(async (area) => {
      const dir = artifact(THREE);
      rmSync(join(dir, 'guia-de-usuario.pdf'));
      const { result } = await run(area, dir);
      assert.deepEqual(problems(result), [`${join(dir, 'manifest.json')}: /documents/2/file: no existe`]);
      assert.equal(area.requests.length, 0);
    });
  });

  test('un PDF no declarado en v3 no deja su nombre ni tamaño en los errores ni permite envíos', async () => {
    await withArea(async (area) => {
      const key = 'referencia-privada';
      const dir = artifact(
        [
          { key: 'psa', version: 1 },
          { key, version: 1 },
        ],
        [{ key: 'psa', version: 1 }],
      );
      const file = versionsOf(dir);
      const data = JSON.parse(readFileSync(file, 'utf8'));
      data.contract = 3;
      data.type = 'web-app';
      data.documents.psa.reviewedSha256 = 'a'.repeat(64);
      writeFileSync(file, JSON.stringify(data));
      const path = join(dir, 'manifest.json');
      const manifest = JSON.parse(readFileSync(path, 'utf8'));
      for (const entry of manifest.documents) entry.reviewedSha256 = 'a'.repeat(64);
      writeManifest(dir, manifest);
      const pdf = join(dir, `${key}.pdf`);
      const bytes = readFileSync(pdf);
      async function rejected(reason: string) {
        const { result, lines } = await run(area, dir);
        assert.deepEqual(problems(result), [`${path}: /documents/1/${reason}`]);
        assert.deepEqual(lines, []);
        assert.equal(area.requests.length, 0);
      }
      writeFileSync(pdf, Buffer.alloc(bytes.length));
      await rejected('sha256: su SHA-256 no es el del manifiesto');
      writeFileSync(pdf, '');
      await rejected('bytes: el tamaño del PDF no coincide con el manifiesto');
      rmSync(pdf);
      await rejected('file: no existe');
      mkdirSync(pdf);
      await rejected('file: no es un fichero normal');
    });
  });

  test('no envía nada si un documento del artefacto no es el que declaran el catálogo y el proyecto', async () => {
    const cases: [string, (entry: Record<string, unknown>) => void, string][] = [
      ['otro título', (entry) => Object.assign(entry, { title: 'VALOR' }), `title: ${NOT_LISTED}`],
      ['otro resumen', (entry) => Object.assign(entry, { summary: 'VALOR' }), `summary: ${NOT_LISTED}`],
      ['otra posición', (entry) => Object.assign(entry, { position: 999 }), `position: ${NOT_LISTED}`],
      ['otra versión', (entry) => Object.assign(entry, { version: 3 }), 'version: no es la que declara '],
      [
        'otro cambio',
        (entry) => Object.assign(entry, { changes: [{ text: 'VALOR', kind: 'product', by: 'client' }] }),
        'changes: no son los que declara ',
      ],
      [
        'un cambio de más',
        (entry) =>
          Object.assign(entry, { changes: [...(entry.changes as unknown[]), ...(entry.changes as unknown[])] }),
        'changes: no son los que declara ',
      ],
      [
        'un cambio con otra decisión',
        (entry) =>
          Object.assign(entry, {
            changes: [{ text: 'Cambio de prueba.', kind: 'product', by: 'client', decision: 7 }],
          }),
        'changes: no son los que declara ',
      ],
    ];
    for (const [name, mutate, problem] of cases) {
      await withArea(async (area) => {
        const dir = artifact([...THREE.slice(1), ...THREE.slice(0, 1)]);
        const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
        mutate(manifest.documents[2]);
        writeManifest(dir, manifest);
        const { result } = await run(area, dir);
        const expected = problem.endsWith('declara ') ? `${problem}${versionsOf(dir)}` : problem;
        assert.deepEqual(problems(result), [`${join(dir, 'manifest.json')}: /documents/2/${expected}`], name);
        assert.deepEqual(result.documents, [], name);
        assert.equal(area.requests.length, 0, name);
      });
    }
  });

  test('no envía nada si el artefacto trae un documento de más o le falta uno declarado', async () => {
    const [functional, useCases, userGuide] = THREE as [FakeDocument, FakeDocument, FakeDocument];
    await withArea(async (area) => {
      const extra = artifact([functional, useCases], [functional]);
      const manifest = join(extra, 'manifest.json');
      assert.deepEqual(problems((await run(area, extra)).result), [
        `${manifest}: /documents/1/key: ${versionsOf(extra)} no declara este documento`,
      ]);

      const short = artifact([functional], [functional, useCases, userGuide]);
      assert.deepEqual(problems((await run(area, short)).result), [
        `${versionsOf(short)}: /documents/casos-de-uso: el artefacto no trae este documento`,
        `${versionsOf(short)}: /documents/guia-de-usuario: el artefacto no trae este documento`,
      ]);
      assert.equal(area.requests.length, 0);
    });
  });

  test('no envía un documento que no está en el catálogo, aunque el proyecto lo declare sin custom', async () => {
    await withArea(async (area) => {
      // `constructor` tiene la forma de una key y es una propiedad de Object.
      for (const key of ['otro-documento', 'constructor']) {
        const unknown = { key, version: 1 };
        const declared = artifact([unknown]);
        const problem = `${versionsOf(declared)}: /documents/${key}: retama-docs no conoce este documento`;
        const [only, ...rest] = problems((await run(area, declared)).result);
        assert.ok(only?.startsWith(problem), key);
        assert.deepEqual(rest, [], key);
      }
      const undeclared = artifact([{ key: 'constructor', version: 1 }], THREE.slice(1, 2));
      assert.deepEqual(problems((await run(area, undeclared)).result), [
        `${join(undeclared, 'manifest.json')}: /documents/0/key: ${UNKNOWN}${versionsOf(undeclared)}`,
        `${versionsOf(undeclared)}: /documents/casos-de-uso: el artefacto no trae este documento`,
      ]);
      assert.equal(area.requests.length, 0);
    });
  });

  test('envía un documento a medida con el título, el resumen y la posición que declara el proyecto', async () => {
    await withArea(async (area) => {
      const dir = artifact([
        { key: 'psa', version: 1 },
        { key: 'informe-seo', version: 1, custom: REPORT },
      ]);
      const { result } = await run(area, dir);
      assert.equal(result.ok, true);
      const sent = area.requests.find((request) => request.fields.key === 'informe-seo');
      assert.ok(sent);
      assert.equal(sent.fields.title, REPORT.title);
      assert.equal(sent.fields.summary, REPORT.summary);
      assert.equal(sent.fields.position, String(REPORT.position));
    });
  });

  test('no envía nada si un documento a medida del artefacto no es el que declara el proyecto', async () => {
    for (const [field, value] of [
      ['title', 'VALOR'],
      ['summary', 'VALOR'],
      ['position', 8],
    ] as const) {
      await withArea(async (area) => {
        const dir = artifact([...THREE.slice(0, 1), { key: 'informe-seo', version: 1, custom: REPORT }]);
        const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
        manifest.documents[1][field] = value;
        writeManifest(dir, manifest);
        assert.deepEqual(problems((await run(area, dir)).result), [
          `${join(dir, 'manifest.json')}: /documents/1/${field}: no es el que declara ${versionsOf(dir)}`,
        ]);
        assert.equal(area.requests.length, 0, field);
      });
    }
  });

  test('no envía nada si el fichero de versiones da custom a uno de los seis o repite una posición', async () => {
    await withArea(async (area) => {
      const catalogCustom = artifact([{ key: 'psa', version: 1, custom: REPORT }]);
      assert.deepEqual(problems((await run(area, catalogCustom)).result), [
        `${versionsOf(catalogCustom)}: /documents/psa/custom: es un documento de retama-docs, que da su título, su resumen y su posición: quita custom`,
      ]);
      const repeated = artifact([
        { key: 'informe-seo', version: 1, custom: REPORT },
        { key: 'informe-sem', version: 1, custom: { ...REPORT, title: 'Informe de SEM' } },
        { key: 'informe-ux', version: 1, custom: { ...REPORT, position: 2 } },
      ]);
      const manifest = JSON.parse(readFileSync(join(repeated, 'manifest.json'), 'utf8'));
      assert.deepEqual(problems((await run(area, repeated)).result), [
        `${versionsOf(repeated)}: /documents/informe-sem/custom/position: repite la posición de informe-seo`,
        `${versionsOf(repeated)}: /documents/informe-ux/custom/position: repite la posición de uno de los documentos de retama-docs`,
      ]);
      assert.equal(manifest.documents.length, 3);
      assert.equal(area.requests.length, 0);
    });
  });

  test('no envía nada si el fichero de versiones falta o no es válido', async () => {
    await withArea(async (area) => {
      const dir = artifact(THREE);
      const missing = join(temp, 'sin-versiones.json');
      assert.deepEqual(problems((await run(area, dir, { versions: missing })).result), [`${missing}: no existe`]);
      writeFileSync(versionsOf(dir), '{ "contract": 1, "project": "VALOR", "documents": {} }');
      assert.deepEqual(problems((await run(area, dir)).result), [
        `${versionsOf(dir)}: /documents: debe tener de 1 a 20 documentos`,
      ]);
      assert.equal(area.requests.length, 0);
    });
  });

  test('no envía nada si la credencial no tiene la forma de una, y no la copia', async () => {
    await withArea(async (area) => {
      for (const credential of ['', 'credencial con espacios', 'credencial\nX-Otra: cabecera', 'credencial-ñ']) {
        const { result } = await run(area, artifact(THREE.slice(1, 2)), { credential });
        assert.deepEqual(problems(result), [
          `${CREDENTIAL_VARIABLE}: no tiene la forma de una credencial, de 1 a 4096 caracteres ASCII visibles, sin espacios`,
        ]);
      }
      assert.equal(area.requests.length, 0);
    });
  });

  test('solo envía por HTTPS, salvo al servidor simulado de las pruebas', async () => {
    const dir = artifact(THREE.slice(1, 2));
    await assert.rejects(
      publish({
        artifact: dir,
        versions: versionsOf(dir),
        credential: 'credencial-de-prueba',
        endpoint: 'http://clientes.retama.dev/api/documents/',
      }),
      /solo se envía por HTTPS/,
    );
  });
});

describe('credencial de publicación', () => {
  test('se lee de su variable de entorno y se borra de ella', () => {
    const env: NodeJS.ProcessEnv = { [CREDENTIAL_VARIABLE]: 'credencial-de-prueba', OTRA: 'x' };
    assert.equal(takeCredential(env), 'credencial-de-prueba');
    assert.deepEqual(env, { OTRA: 'x' });
  });

  test('la entrada no admite otra dirección ni la credencial en los argumentos, y no la escribe', () => {
    const secret = 'credencial-secreta-de-prueba-0123456789';
    const missing = join(temp, 'no-existe');
    const inputs = ['--artifact', missing, '--versions', join(FIXTURES, 'versions.json')];
    const env = { ...process.env, [CREDENTIAL_VARIABLE]: secret };
    const failed = spawnSync(process.execPath, [PUBLISH, ...inputs], { env, encoding: 'utf8' });
    assert.equal(failed.status, 1);
    assert.equal(failed.stdout, '');
    assert.equal(failed.stderr, `${missing}: no existe\n`);

    for (const option of ['--endpoint', '--credential']) {
      const refused = spawnSync(process.execPath, [PUBLISH, ...inputs, option, 'x'], {
        env,
        encoding: 'utf8',
      });
      assert.equal(refused.status, 2, option);
      assert.ok(refused.stderr.endsWith(USAGE), refused.stderr);
      assert.ok(!refused.stderr.includes(secret));
    }

    const { [CREDENTIAL_VARIABLE]: _, ...withoutCredential } = env;
    const anonymous = spawnSync(process.execPath, [PUBLISH, ...inputs], {
      env: withoutCredential,
      encoding: 'utf8',
    });
    assert.equal(anonymous.status, 1);
    assert.equal(anonymous.stderr, `falta la credencial: indícala en la variable de entorno ${CREDENTIAL_VARIABLE}\n`);
  });
});

describe('opciones de la entrada', () => {
  test('el artefacto y el fichero de versiones son obligatorios: sin uno de los dos, no hace nada', () => {
    const env = { ...process.env, [CREDENTIAL_VARIABLE]: 'credencial-de-prueba' };
    const dir = artifact(THREE);
    for (const inputs of [[], ['--artifact', dir], ['--versions', versionsOf(dir)]]) {
      const refused = spawnSync(process.execPath, [PUBLISH, ...inputs], { env, encoding: 'utf8' });
      assert.equal(refused.status, 2, inputs.join(' '));
      assert.equal(refused.stdout, '');
      assert.equal(refused.stderr, USAGE);
    }
  });
});

describe('recorrido completo del documento funcional', () => {
  test('se genera con el JSON de ejemplo y se publica en el servidor simulado; repetirlo no cambia nada', async () => {
    const out = join(temp, 'generado');
    const versions = join(FIXTURES, 'versions.json');
    const generated = await generate({
      content: join(FIXTURES, 'content.json'),
      versions,
      out,
    });
    assert.ok(generated.ok, generated.ok ? '' : generated.problems.join('\n'));
    await withArea(async (area) => {
      area.current.set('documento-funcional', 1);
      const first = await run(area, out, { versions });
      assert.ok(first.result.ok, first.result.ok ? '' : first.result.problems.join('\n'));
      assert.deepEqual(first.lines, ['documento-funcional: versión 2 publicada']);
      assert.equal(area.requests[0]?.sha256, generated.manifest.documents[0]?.sha256);

      const again = await run(area, out, { versions });
      assert.deepEqual(again.lines, ['documento-funcional: versión 2, que ya ve el cliente']);
      assert.deepEqual(area.saved, [{ key: 'documento-funcional', version: 2 }]);
    });
  });
});

test('el contrato 3 exige que todas las huellas del manifiesto coincidan con las declaradas', async () => {
  await withArea(async (area) => {
    const dir = artifact(THREE);
    const file = versionsOf(dir);
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    data.contract = 3;
    data.type = 'web-app';
    for (const entry of manifest.documents) {
      data.documents[entry.key].reviewedSha256 = 'a'.repeat(64);
      entry.reviewedSha256 = 'a'.repeat(64);
    }
    writeFileSync(file, JSON.stringify(data));
    for (const hash of [undefined, 'b'.repeat(64), 'no válida']) {
      manifest.documents[2].reviewedSha256 = hash;
      writeManifest(dir, manifest);
      assert.match(problems((await run(area, dir)).result).join(' '), /reviewedSha256/);
      assert.equal(area.requests.length, 0);
    }
    area.current.set('documento-funcional', 1);
    manifest.documents[2].reviewedSha256 = 'a'.repeat(64);
    writeManifest(dir, manifest);
    assert.equal((await run(area, dir)).result.ok, true);
    assert.equal(area.requests.length, 3);
  });
});
