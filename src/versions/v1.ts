// Validador propio de la versión 1 del contrato del fichero de versiones (contracts/versions/v1/). Aplica las reglas de
// su esquema, que las pruebas contrastan con Ajv, y las del área de clientes para los cambios. Ningún mensaje copia un
// valor del fichero.
import { checkFields, codePoints, isObject, isWhole, type Json } from '../input/check.ts';
import { type Issues, pointer } from '../input/issues.ts';

export type ChangeKind = 'product' | 'technical' | 'correction';
export type Decider = 'client' | 'retama';

export interface Change {
  text: string;
  kind: ChangeKind;
  by: Decider;
  decision?: number;
}

export interface DocumentVersion {
  version: number;
  /** AAAA-MM-DD. */
  date: string;
  /** Falta en la versión 1. Desde la 2, de 1 a 20 cambios. */
  changes?: Change[];
}

export interface VersionsV1 {
  contract: 1;
  project: string;
  documents: Record<string, DocumentVersion>;
}

const MAX = { project: 100, documents: 20, key: 40, version: 9999, changes: 20, text: 200, decision: 9999 } as const;
/** Por si otra versión del contrato añade campos a un documento: cuáles y cómo se validan. */
export interface DocumentFields {
  names: readonly string[];
  check(document: Json, path: string, issues: Issues): void;
}

/** Cuántos documentos puede declarar un proyecto como mucho. */
export const MAX_DOCUMENTS = MAX.documents;
const KINDS = ['product', 'technical', 'correction'];
const DECIDERS = ['client', 'retama'];
const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRIMMED = /^[^\s\p{Cc}\p{Cs}](?:[^\p{Cc}\p{Cs}]*[^\s\p{Cc}\p{Cs}])?$/u;
const DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

export function trimmedRule(max: number): string {
  return `debe ser un texto de 1 a ${max} caracteres, sin caracteres de control ni espacios al principio o al final`;
}

export function isTrimmed(value: unknown, max: number): value is string {
  return typeof value === 'string' && codePoints(value) <= max && TRIMMED.test(value);
}

/** Una key de documento: de 1 a 40 caracteres, minúsculas sin acento y cifras, en grupos separados por un guion. */
export function isDocumentKey(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX.key && KEY.test(value);
}

function isDate(value: unknown): boolean {
  const match = typeof value === 'string' ? DATE.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return days !== undefined && day >= 1 && day <= days;
}

function change(value: unknown, path: string, issues: Issues): void {
  if (!isObject(value)) {
    issues.add(path, 'debe ser un cambio, un objeto con text, kind y by');
    return;
  }
  checkFields(value, path, ['text', 'kind', 'by'], ['decision'], issues);
  // El área de clientes cuenta los caracteres después de normalizar el texto en NFC, que en algunas escrituras alarga el
  // texto. JSON Schema no lo puede expresar: es la única regla que el esquema no tiene.
  if (
    Object.hasOwn(value, 'text') &&
    !(isTrimmed(value.text, MAX.text) && codePoints(value.text.normalize('NFC')) <= MAX.text)
  ) {
    issues.add(pointer(path, 'text'), `${trimmedRule(MAX.text)}, contados como el área de clientes`);
  }
  if (Object.hasOwn(value, 'kind') && !(typeof value.kind === 'string' && KINDS.includes(value.kind))) {
    issues.add(pointer(path, 'kind'), `debe ser ${KINDS.join(', ')}`);
  }
  if (Object.hasOwn(value, 'by') && !(typeof value.by === 'string' && DECIDERS.includes(value.by))) {
    issues.add(pointer(path, 'by'), `debe ser ${DECIDERS.join(' o ')}`);
  }
  if (Object.hasOwn(value, 'decision') && !isWhole(value.decision, 1, MAX.decision)) {
    issues.add(pointer(path, 'decision'), `debe ser un entero de 1 a ${MAX.decision}`);
  }
}

/** Valida los cambios de una versión: una lista de 1 a 20, con las reglas del área de clientes. */
export function validateChanges(changes: unknown, path: string, issues: Issues): void {
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX.changes) {
    issues.add(path, `debe ser una lista de 1 a ${MAX.changes} cambios`);
    return;
  }
  changes.forEach((item, index) => {
    change(item, pointer(path, index), issues);
  });
}

function documentVersion(value: unknown, path: string, issues: Issues, extra?: DocumentFields): void {
  if (!isObject(value)) {
    issues.add(path, 'debe ser un documento, un objeto con version y date');
    return;
  }
  checkFields(value, path, ['version', 'date'], ['changes', ...(extra?.names ?? [])], issues);
  extra?.check(value, path, issues);
  const version = value.version;
  if (Object.hasOwn(value, 'version') && !isWhole(version, 1, MAX.version)) {
    issues.add(pointer(path, 'version'), `debe ser un entero de 1 a ${MAX.version}`);
  }
  if (Object.hasOwn(value, 'date') && !isDate(value.date)) {
    issues.add(pointer(path, 'date'), 'debe ser una fecha real con la forma AAAA-MM-DD');
  }
  const changesPath = pointer(path, 'changes');
  if (!Object.hasOwn(value, 'changes')) {
    if (version !== 1) issues.add(changesPath, 'es obligatorio desde la versión 2: di de 1 a 20 cambios');
    return;
  }
  if (version === 1) {
    issues.add(changesPath, 'la versión 1 no lleva cambios');
    return;
  }
  validateChanges(value.changes, changesPath, issues);
}

/** Valida un fichero de versiones que ya declara la versión 1 del contrato. */
export function validateVersionsV1(file: Json, issues: Issues): void {
  validateVersionsFile(file, ['contract', 'project', 'documents'], issues);
}

/**
 * Valida lo que comparten las versiones del contrato: los campos `required` del fichero, `project` y `documents`, cuyos
 * documentos pueden llevar los campos de `extra`.
 */
export function validateVersionsFile(
  file: Json,
  required: readonly string[],
  issues: Issues,
  extra?: DocumentFields,
): void {
  checkFields(file, '', required, [], issues);
  if (Object.hasOwn(file, 'project') && !isTrimmed(file.project, MAX.project)) {
    issues.add('/project', trimmedRule(MAX.project));
  }
  if (!Object.hasOwn(file, 'documents')) return;
  const documents = file.documents;
  if (!isObject(documents)) {
    issues.add('/documents', 'debe ser un objeto con los documentos por su key');
    return;
  }
  const keys = Object.keys(documents);
  if (keys.length === 0 || keys.length > MAX.documents) {
    issues.add('/documents', `debe tener de 1 a ${MAX.documents} documentos`);
  }
  keys.forEach((key, index) => {
    if (!isDocumentKey(key)) {
      issues.add(
        '/documents',
        `la clave ${index + 1} no es una key de documento: de 1 a ${MAX.key} caracteres, minúsculas sin acento y ` +
          'cifras, en grupos separados por un guion',
      );
      return;
    }
    documentVersion(documents[key], pointer('/documents', key), issues, extra);
  });
}
