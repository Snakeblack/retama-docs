// Pruebas de la validación del artefacto en el job que publica (ADR 0005): no se fía de nada de lo que recibe, y sus
// mensajes no copian ningún valor ni nombre de fichero del artefacto.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { type Manifest, type ManifestDocument, manifestEntry } from '../../src/artifact/manifest.ts';
import { readArtifact } from '../../src/publish/artifact.ts';
import { fakePdf, writeArtifact, writeManifest } from './fixtures.ts';

const temp = mkdtempSync(join(tmpdir(), 'retama-docs-artifact-'));
after(() => rmSync(temp, { recursive: true, force: true }));

// Un valor que no puede aparecer en ningún mensaje.
const PLANTED = 'VALOR-PLANTADO';

let count = 0;
function artifact(): { dir: string; manifest: Manifest; manifestPath: string; pdfPath: string } {
  const dir = join(temp, String(++count));
  const manifest = writeArtifact(dir, [{ key: 'documento-funcional', version: 2 }]);
  return { dir, manifest, manifestPath: join(dir, 'manifest.json'), pdfPath: join(dir, 'documento-funcional.pdf') };
}

function problems(dir: string): string[] {
  const result = readArtifact(dir);
  assert.ok(!result.ok, 'el artefacto no debería ser válido');
  for (const problem of result.problems) assert.ok(!problem.includes(PLANTED), problem);
  return result.problems;
}

describe('validación del artefacto recibido', () => {
  test('acepta un artefacto válido y devuelve sus documentos en el orden del manifiesto', () => {
    const dir = join(temp, String(++count));
    const manifest = writeArtifact(dir, [
      { key: 'documento-funcional', version: 2 },
      { key: 'casos-de-uso', version: 1 },
    ]);
    const result = readArtifact(dir);
    assert.ok(result.ok, result.ok ? '' : result.problems.join('\n'));
    assert.deepEqual(
      result.value.map(({ entry }) => entry),
      manifest.documents,
    );
    assert.deepEqual(Buffer.from(result.value[1]?.pdf ?? []), fakePdf('casos-de-uso'));
  });

  test('rechaza una carpeta que no existe o que no es una carpeta', () => {
    const missing = join(temp, 'no-existe');
    assert.deepEqual(problems(missing), [`${missing}: no existe`]);
    const file = join(temp, 'un-fichero');
    writeFileSync(file, '');
    assert.deepEqual(problems(file), [`${file}: no es una carpeta`]);
  });

  test('rechaza un manifiesto que falta, que es un enlace simbólico o que no es un JSON válido', () => {
    const { dir, manifestPath } = artifact();
    rmSync(manifestPath);
    assert.deepEqual(problems(dir), [`${manifestPath}: no existe`]);

    const other = artifact();
    const elsewhere = join(temp, `manifiesto-${count}.json`);
    writeFileSync(elsewhere, readFileSync(other.manifestPath));
    rmSync(other.manifestPath);
    symlinkSync(elsewhere, other.manifestPath);
    assert.deepEqual(problems(other.dir), [`${other.manifestPath}: es un enlace simbólico`]);

    const broken = artifact();
    writeFileSync(broken.manifestPath, `{"manifest": 1, "documents": [${PLANTED}]}`);
    assert.match(problems(broken.dir)[0] ?? '', /manifest\.json: no es un JSON válido/);

    const repeated = artifact();
    writeFileSync(repeated.manifestPath, '{"manifest": 1, "manifest": 1, "documents": []}');
    assert.deepEqual(problems(repeated.dir), [`${repeated.manifestPath}: la línea 1 repite una clave de su objeto`]);

    const big = artifact();
    writeFileSync(big.manifestPath, Buffer.alloc(1024 * 1024 + 1, ' '));
    assert.deepEqual(problems(big.dir), [`${big.manifestPath}: pesa más de 1 MiB`]);
  });

  test('rechaza cada campo del manifiesto que no vale, sin copiar su valor', () => {
    const cases: [string, (manifest: Record<string, unknown>, entry: Record<string, unknown>) => void, string[]][] = [
      [
        'otra versión del manifiesto',
        (manifest) => {
          manifest.manifest = 2;
        },
        ['/manifest: debe ser 1, el manifiesto de esta versión de retama-docs: genera y publica con la misma'],
      ],
      [
        'un campo que no existe',
        (manifest) => {
          manifest[PLANTED] = PLANTED;
        },
        ['la clave 3 no es un campo admitido (manifest, documents)'],
      ],
      [
        'sin documentos',
        (manifest) => {
          manifest.documents = [];
        },
        ['/documents: debe ser una lista de 1 a 20 documentos'],
      ],
      [
        'un documento que no es un objeto',
        (manifest) => {
          manifest.documents = [PLANTED];
        },
        [
          '/documents/0: debe ser un documento, un objeto con key, title, summary, position, version, file, bytes, ' +
            'sha256 y, desde la versión 2, changes',
        ],
      ],
      [
        'un campo del documento que no existe',
        (_, entry) => {
          entry[PLANTED] = PLANTED;
        },
        [
          '/documents/0: la clave 10 no es un campo admitido (key, title, summary, position, version, file, bytes, ' +
            'sha256, changes, reviewedSha256)',
        ],
      ],
      [
        'una key que no vale',
        (_, entry) => {
          entry.key = `${PLANTED}/../x`;
        },
        [
          '/documents/0/key: debe ser una key de documento: de 1 a 40 caracteres, minúsculas sin acento y cifras, en ' +
            'grupos separados por un guion',
          '/documents/0/file: debe ser la key del documento seguida de .pdf',
        ],
      ],
      [
        'un título vacío',
        (_, entry) => {
          entry.title = ' ';
        },
        [
          '/documents/0/title: debe ser un texto de 1 a 100 caracteres, sin caracteres de control y que no sea solo ' +
            'espacios',
        ],
      ],
      [
        'un título con un carácter de control',
        (_, entry) => {
          entry.title = `${PLANTED}\u001b[31m`;
        },
        [
          '/documents/0/title: debe ser un texto de 1 a 100 caracteres, sin caracteres de control y que no sea solo ' +
            'espacios',
        ],
      ],
      [
        'un resumen demasiado largo',
        (_, entry) => {
          entry.summary = PLANTED.repeat(15);
        },
        [
          '/documents/0/summary: debe ser un texto de 1 a 200 caracteres, sin caracteres de control y que no sea solo ' +
            'espacios',
        ],
      ],
      [
        'una posición fuera de límites',
        (_, entry) => {
          entry.position = 1000;
        },
        ['/documents/0/position: debe ser un entero de 0 a 999'],
      ],
      [
        'una versión que no vale',
        (_, entry) => {
          entry.version = 0;
        },
        ['/documents/0/version: debe ser un entero de 1 a 9999'],
      ],
      [
        'la versión 1 con cambios',
        (_, entry) => {
          entry.version = 1;
        },
        ['/documents/0/changes: la versión 1 no lleva cambios'],
      ],
      [
        'la versión 2 sin cambios',
        (_, entry) => {
          delete entry.changes;
        },
        ['/documents/0/changes: es obligatorio desde la versión 2: de 1 a 20 cambios'],
      ],
      [
        'un cambio que no vale',
        (_, entry) => {
          entry.changes = [{ text: 'Cambio de prueba.', kind: PLANTED, by: 'client' }];
        },
        ['/documents/0/changes/0/kind: debe ser product, technical, correction'],
      ],
      [
        'un fichero fuera de la carpeta',
        (_, entry) => {
          entry.file = '../documento-funcional.pdf';
        },
        ['/documents/0/file: debe ser la key del documento seguida de .pdf'],
      ],
      [
        'un PDF demasiado grande',
        (_, entry) => {
          entry.bytes = 10 * 1024 * 1024 + 1;
        },
        ['/documents/0/bytes: debe ser un entero de 1 a 10485760, el tamaño del PDF en bytes'],
      ],
      [
        'una huella que no es un SHA-256',
        (_, entry) => {
          entry.sha256 = String(entry.sha256).toUpperCase();
        },
        ['/documents/0/sha256: debe ser el SHA-256 del PDF: 64 cifras hexadecimales en minúscula'],
      ],
      [
        'una key repetida',
        (manifest, entry) => {
          manifest.documents = [entry, { ...entry }];
        },
        ['/documents/1/key: repite la key de otro documento'],
      ],
    ];
    for (const [name, mutate, expected] of cases) {
      const { dir, manifest, manifestPath } = artifact();
      const copy = structuredClone(manifest) as unknown as Record<string, unknown>;
      const documents = copy.documents as Record<string, unknown>[];
      mutate(copy, documents[0] as Record<string, unknown>);
      writeManifest(dir, copy);
      assert.deepEqual(
        problems(dir),
        expected.map((line) => `${manifestPath}: ${line}`),
        name,
      );
    }
  });

  test('rechaza las entradas que el manifiesto no lista, sin copiar su nombre', () => {
    const { dir } = artifact();
    writeFileSync(join(dir, `${PLANTED}.txt`), 'datos');
    const only = 'el artefacto solo puede tener manifest.json y los PDF que lista';
    assert.deepEqual(problems(dir), [`${dir}: tiene 1 entrada que el manifiesto no lista: ${only}`]);
    mkdirSync(join(dir, PLANTED));
    assert.deepEqual(problems(dir), [`${dir}: tiene 2 entradas que el manifiesto no lista: ${only}`]);
  });

  test('rechaza un PDF que es un enlace simbólico, una carpeta o una tubería, o que falta', () => {
    const linked = artifact();
    const elsewhere = join(temp, `pdf-${count}.pdf`);
    writeFileSync(elsewhere, readFileSync(linked.pdfPath));
    rmSync(linked.pdfPath);
    symlinkSync(elsewhere, linked.pdfPath);
    assert.deepEqual(problems(linked.dir), [`${linked.manifestPath}: /documents/0/file: es un enlace simbólico`]);

    const folder = artifact();
    rmSync(folder.pdfPath);
    mkdirSync(folder.pdfPath);
    assert.deepEqual(problems(folder.dir), [`${folder.manifestPath}: /documents/0/file: no es un fichero normal`]);

    const pipe = artifact();
    rmSync(pipe.pdfPath);
    execFileSync('mkfifo', [pipe.pdfPath]);
    assert.deepEqual(problems(pipe.dir), [`${pipe.manifestPath}: /documents/0/file: no es un fichero normal`]);

    const missing = artifact();
    rmSync(missing.pdfPath);
    assert.deepEqual(problems(missing.dir), [`${missing.manifestPath}: /documents/0/file: no existe`]);
  });

  test('rechaza un PDF que no coincide con su entrada del manifiesto', () => {
    const altered = artifact();
    const pdf = readFileSync(altered.pdfPath);
    pdf[pdf.length - 2] = 0x41;
    writeFileSync(altered.pdfPath, pdf);
    assert.deepEqual(problems(altered.dir), [
      `${altered.manifestPath}: /documents/0/sha256: su SHA-256 no es el del manifiesto`,
    ]);

    const longer = artifact();
    writeFileSync(longer.pdfPath, Buffer.concat([readFileSync(longer.pdfPath), Buffer.from('x')]));
    assert.deepEqual(problems(longer.dir), [
      `${longer.manifestPath}: /documents/0/bytes: el tamaño del PDF no coincide con el manifiesto`,
    ]);

    const notPdf = artifact();
    const text = Buffer.from(PLANTED);
    writeFileSync(notPdf.pdfPath, text);
    const entry = notPdf.manifest.documents[0] as ManifestDocument;
    const { bytes: textBytes, sha256 } = manifestEntry({ ...entry, changes: entry.changes ?? [] }, text);
    writeManifest(notPdf.dir, { manifest: 1, documents: [{ ...entry, bytes: textBytes, sha256 }] });
    assert.deepEqual(problems(notPdf.dir), [`${notPdf.manifestPath}: /documents/0/file: no es un PDF`]);
  });

  test('da los fallos de todos los PDF a la vez', () => {
    const dir = join(temp, String(++count));
    writeArtifact(dir, [
      { key: 'documento-funcional', version: 2 },
      { key: 'casos-de-uso', version: 1 },
    ]);
    rmSync(join(dir, 'documento-funcional.pdf'));
    writeFileSync(join(dir, 'casos-de-uso.pdf'), fakePdf('casos-de-usx'));
    assert.deepEqual(problems(dir), [
      `${join(dir, 'manifest.json')}: /documents/0/file: no existe`,
      `${join(dir, 'manifest.json')}: /documents/1/sha256: su SHA-256 no es el del manifiesto`,
    ]);
  });
});
