// Lee y valida el artefacto que recibe el job que publica, sin fiarse de él (ADR 0005): la carpeta solo puede tener
// manifest.json y los PDF que lista, como ficheros normales, y cada PDF tiene que coincidir con su entrada. Si algo
// falla, no se envía ningún documento (ADR 0006). Ningún mensaje copia un valor ni un nombre de fichero del artefacto.
import { createHash } from 'node:crypto';
import { closeSync, constants, type Dirent, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST_FILE, MAX_PDF_BYTES, type Manifest, type ManifestDocument } from '../artifact/manifest.ts';
import { checkFields, isLabel, isObject, isWhole, type Json, labelRule } from '../input/check.ts';
import { type Checked, Issues, pointer, report } from '../input/issues.ts';
import { parseJson } from '../input/json.ts';
import { isDocumentKey, MAX_DOCUMENTS, validateChanges } from '../versions/v1.ts';

/** El tamaño máximo del manifiesto. */
export const MAX_MANIFEST_BYTES = 1024 * 1024;

/** Un documento del artefacto, ya validado: su entrada del manifiesto y su PDF. */
export interface ArtifactDocument {
  entry: ManifestDocument;
  pdf: Uint8Array;
}

const MAX = { title: 100, summary: 200, position: 999, version: 9999 } as const;
const FIELDS = ['key', 'title', 'summary', 'position', 'version', 'file', 'bytes', 'sha256'];
const SHA256 = /^[0-9a-f]{64}$/;
const MEBIBYTE = 1024 * 1024;

type FileRead = { ok: true; bytes: Buffer } | { ok: false; message: string };

function errorCode(error: unknown): string | undefined {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
}

// Lee un fichero normal de como mucho `maxBytes`. No sigue un enlace simbólico ni se queda esperando en una tubería: lo
// abre sin seguir enlaces y sin bloquear, y comprueba sobre lo abierto que es un fichero normal.
function readRegular(path: string, maxBytes: number): FileRead {
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    const code = errorCode(error);
    if (code === 'ENOENT') return { ok: false, message: 'no existe' };
    if (code === 'ELOOP') return { ok: false, message: 'es un enlace simbólico' };
    return { ok: false, message: 'no se puede leer' };
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return { ok: false, message: 'no es un fichero normal' };
    const tooBig = { ok: false, message: `pesa más de ${maxBytes / MEBIBYTE} MiB` } as const;
    if (stat.size > maxBytes) return tooBig;
    const bytes = readFileSync(fd);
    return bytes.byteLength > maxBytes ? tooBig : { ok: true, bytes };
  } catch {
    return { ok: false, message: 'no se puede leer' };
  } finally {
    closeSync(fd);
  }
}

function entry(value: unknown, path: string, issues: Issues): void {
  if (!isObject(value)) {
    issues.add(path, `debe ser un documento, un objeto con ${FIELDS.join(', ')} y, desde la versión 2, changes`);
    return;
  }
  checkFields(value, path, FIELDS, ['changes', 'reviewedSha256'], issues);
  const has = (field: string): boolean => Object.hasOwn(value, field);
  if (has('key') && !isDocumentKey(value.key)) {
    issues.add(
      pointer(path, 'key'),
      'debe ser una key de documento: de 1 a 40 caracteres, minúsculas sin acento y cifras, en grupos separados por un ' +
        'guion',
    );
  }
  if (has('title') && !isLabel(value.title, MAX.title)) issues.add(pointer(path, 'title'), labelRule(MAX.title));
  if (has('summary') && !isLabel(value.summary, MAX.summary)) {
    issues.add(pointer(path, 'summary'), labelRule(MAX.summary));
  }
  if (has('position') && !isWhole(value.position, 0, MAX.position)) {
    issues.add(pointer(path, 'position'), `debe ser un entero de 0 a ${MAX.position}`);
  }
  if (has('version') && !isWhole(value.version, 1, MAX.version)) {
    issues.add(pointer(path, 'version'), `debe ser un entero de 1 a ${MAX.version}`);
  }
  changes(value, path, issues);
  if (has('file') && !(isDocumentKey(value.key) && value.file === `${value.key}.pdf`)) {
    issues.add(pointer(path, 'file'), 'debe ser la key del documento seguida de .pdf');
  }
  if (has('bytes') && !isWhole(value.bytes, 1, MAX_PDF_BYTES)) {
    issues.add(pointer(path, 'bytes'), `debe ser un entero de 1 a ${MAX_PDF_BYTES}, el tamaño del PDF en bytes`);
  }
  if (has('reviewedSha256') && !(typeof value.reviewedSha256 === 'string' && SHA256.test(value.reviewedSha256))) {
    issues.add(pointer(path, 'reviewedSha256'), 'huella de revisión no válida');
  }
  if (has('sha256') && !(typeof value.sha256 === 'string' && SHA256.test(value.sha256))) {
    issues.add(pointer(path, 'sha256'), 'debe ser el SHA-256 del PDF: 64 cifras hexadecimales en minúscula');
  }
}

// Los cambios van desde la versión 2, como en el fichero de versiones.
function changes(value: Json, path: string, issues: Issues): void {
  const changesPath = pointer(path, 'changes');
  if (!Object.hasOwn(value, 'changes')) {
    if (value.version !== 1) issues.add(changesPath, 'es obligatorio desde la versión 2: de 1 a 20 cambios');
    return;
  }
  if (value.version === 1) {
    issues.add(changesPath, 'la versión 1 no lleva cambios');
    return;
  }
  validateChanges(value.changes, changesPath, issues);
}

export type ManifestCheck = { ok: true; manifest: Manifest } | { ok: false; issues: Issues };

/** Valida un manifiesto ya interpretado. */
export function validateManifest(value: unknown): ManifestCheck {
  const issues = new Issues();
  if (!isObject(value)) {
    issues.add('', 'debe ser un objeto JSON');
    return { ok: false, issues };
  }
  checkFields(value, '', ['manifest', 'documents'], [], issues);
  if (Object.hasOwn(value, 'manifest') && value.manifest !== 1) {
    issues.add('/manifest', 'debe ser 1, el manifiesto de esta versión de retama-docs: genera y publica con la misma');
  }
  if (Object.hasOwn(value, 'documents')) {
    const documents = value.documents;
    if (!Array.isArray(documents) || documents.length === 0 || documents.length > MAX_DOCUMENTS) {
      issues.add('/documents', `debe ser una lista de 1 a ${MAX_DOCUMENTS} documentos`);
    } else {
      const keys = new Set<string>();
      documents.forEach((document: unknown, index) => {
        const path = pointer('/documents', index);
        entry(document, path, issues);
        if (!isObject(document) || !isDocumentKey(document.key)) return;
        if (keys.has(document.key)) issues.add(pointer(path, 'key'), 'repite la key de otro documento');
        keys.add(document.key);
      });
    }
  }
  return issues.empty ? { ok: true, manifest: value as unknown as Manifest } : { ok: false, issues };
}

/** Lee y valida el artefacto de una carpeta. Devuelve sus documentos en el orden del manifiesto. */
export function readArtifact(dir: string): Checked<ArtifactDocument[]> {
  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    const code = errorCode(error);
    const message = code === 'ENOENT' ? 'no existe' : code === 'ENOTDIR' ? 'no es una carpeta' : 'no se puede leer';
    return { ok: false, problems: [`${dir}: ${message}`] };
  }

  const manifestPath = join(dir, MANIFEST_FILE);
  const read = readRegular(manifestPath, MAX_MANIFEST_BYTES);
  if (!read.ok) return { ok: false, problems: [`${manifestPath}: ${read.message}`] };
  const parsed = parseJson(read.bytes, MAX_MANIFEST_BYTES);
  if (!parsed.ok) return { ok: false, problems: [`${manifestPath}: ${parsed.message}`] };
  const checked = validateManifest(parsed.value);
  if (!checked.ok) return { ok: false, problems: report(manifestPath, checked.issues) };

  const problems: string[] = [];
  const listed = new Set([MANIFEST_FILE, ...checked.manifest.documents.map((document) => document.file)]);
  const unexpected = entries.filter((item) => !listed.has(item.name)).length;
  if (unexpected > 0) {
    problems.push(
      `${dir}: tiene ${unexpected === 1 ? '1 entrada' : `${unexpected} entradas`} que el manifiesto no lista: el ` +
        `artefacto solo puede tener ${MANIFEST_FILE} y los PDF que lista`,
    );
  }
  const documents: ArtifactDocument[] = [];
  const issues = new Issues();
  for (const [index, document] of checked.manifest.documents.entries()) {
    const path = pointer('/documents', index);
    const pdf = readRegular(join(dir, document.file), MAX_PDF_BYTES);
    if (!pdf.ok) {
      issues.add(pointer(path, 'file'), pdf.message);
    } else if (pdf.bytes.byteLength !== document.bytes) {
      issues.add(pointer(path, 'bytes'), 'el tamaño del PDF no coincide con el manifiesto');
    } else if (createHash('sha256').update(pdf.bytes).digest('hex') !== document.sha256) {
      issues.add(pointer(path, 'sha256'), 'su SHA-256 no es el del manifiesto');
    } else if (pdf.bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
      issues.add(pointer(path, 'file'), 'no es un PDF');
    } else {
      documents.push({ entry: document, pdf: pdf.bytes });
    }
  }
  problems.push(...report(manifestPath, issues));
  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: documents };
}
