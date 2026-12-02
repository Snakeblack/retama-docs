// Comprobaciones comunes a los validadores de los contratos. Siguen la semántica de JSON Schema: las longitudes se
// cuentan en puntos de código y las expresiones regulares usan el modo Unicode.
import { type Issues, pointer } from './issues.ts';

export type Json = Record<string, unknown>;

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Un entero de `min` a `max`. Como en JSON Schema, 2.0 cuenta como entero. */
export function isWhole(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function codePoints(text: string): number {
  let count = 0;
  for (const _ of text) count++;
  return count;
}

const NO_CONTROL = /^[^\p{Cc}\p{Cs}]*$/u;
const NOT_BLANK = /\S/u;

/** Un texto de una línea, de 1 a `max` caracteres, sin caracteres de control y que no es solo espacios. */
export function isLabel(value: unknown, max: number): value is string {
  return typeof value === 'string' && codePoints(value) <= max && NO_CONTROL.test(value) && NOT_BLANK.test(value);
}

export function labelRule(max: number): string {
  return `debe ser un texto de 1 a ${max} caracteres, sin caracteres de control y que no sea solo espacios`;
}

/**
 * Anota los campos obligatorios que faltan y las claves que no son campos admitidos. Una clave no admitida se señala
 * por su posición en el objeto, para no copiarla en el mensaje.
 */
export function checkFields(
  value: Json,
  path: string,
  required: readonly string[],
  optional: readonly string[],
  issues: Issues,
): void {
  for (const field of required) {
    if (!Object.hasOwn(value, field)) issues.add(pointer(path, field), 'es obligatorio');
  }
  const allowed = [...required, ...optional];
  Object.keys(value).forEach((key, index) => {
    if (!allowed.includes(key))
      issues.add(path, `la clave ${index + 1} no es un campo admitido (${allowed.join(', ')})`);
  });
}

/**
 * Comprueba la versión del contrato que declara el campo `contract` y la devuelve si se admite. Si no, anota qué hay
 * que actualizar: retama-docs para una versión posterior, y `older` para una que ya no se admite.
 */
export function contractVersion(
  value: Json,
  supported: readonly number[],
  name: string,
  older: string,
  issues: Issues,
): number | null {
  const listed = `se admite${supported.length > 1 ? 'n' : ''} ${supported.join(', ')}`;
  if (!Object.hasOwn(value, 'contract')) {
    issues.add('/contract', `es obligatorio: indica la versión del contrato ${name} (${listed})`);
    return null;
  }
  const version = value.contract;
  if (typeof version === 'number' && supported.includes(version)) return version;
  if (isWhole(version, 1, Number.MAX_SAFE_INTEGER)) {
    if (version > Math.max(...supported)) {
      issues.add('/contract', `esta versión de retama-docs no la admite (${listed}): actualiza retama-docs`);
      return null;
    }
    if (version < Math.min(...supported)) {
      issues.add('/contract', `esta versión de retama-docs ya no la admite (${listed}): actualiza ${older}`);
      return null;
    }
  }
  issues.add('/contract', `debe ser el número de una versión del contrato ${name} (${listed})`);
  return null;
}
