// Lee un fichero JSON de entrada antes de validarlo: con un tamaño máximo, en UTF-8 y sin claves repetidas en un mismo
// objeto, que JSON.parse aceptaría quedándose con la última. Los mensajes nunca copian el contenido del fichero.
import { readFileSync, statSync } from 'node:fs';

export type JsonRead = { ok: true; value: unknown } | { ok: false; message: string };

function size(bytes: number): string {
  const mebibyte = 1024 * 1024;
  return bytes % mebibyte === 0 ? `${bytes / mebibyte} MiB` : `${bytes} bytes`;
}

// La posición que da V8 en algunos errores de JSON.parse. El resto de su mensaje puede citar el contenido.
function position(error: unknown): string {
  const match = error instanceof Error ? /\(line (\d+) column (\d+)\)/.exec(error.message) : null;
  return match ? ` (línea ${match[1]}, columna ${match[2]})` : '';
}

// Devuelve la línea de la primera clave que se repite en su objeto, o null. Supone un JSON válido: fuera de las cadenas
// solo hay espacios, signos, números y literales, y una cadena es una clave si va dentro de un objeto y detrás de { o de
// una coma. Las claves se comparan ya interpretadas, así que "a" y "a" son la misma.
function repeatedKeyLine(text: string): number | null {
  const objects: (Set<string> | null)[] = [];
  let line = 1;
  let previous = '';
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '\n') {
      line++;
      continue;
    }
    if (char === ' ' || char === '\t' || char === '\r') continue;
    if (char === '"') {
      let end = index + 1;
      while (text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
      const keys = objects.at(-1);
      if (keys && (previous === '{' || previous === ',')) {
        const key = JSON.parse(text.slice(index, end + 1)) as string;
        if (keys.has(key)) return line;
        keys.add(key);
      }
      index = end;
      previous = '"';
      continue;
    }
    if (char === '{') objects.push(new Set());
    else if (char === '[') objects.push(null);
    else if (char === '}' || char === ']') objects.pop();
    previous = char ?? '';
  }
  return null;
}

/** Interpreta los bytes de un fichero JSON de como mucho `maxBytes`. Una marca BOM inicial se ignora. */
export function parseJson(bytes: Uint8Array, maxBytes: number): JsonRead {
  if (bytes.byteLength > maxBytes) return { ok: false, message: `pesa más de ${size(maxBytes)}` };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, message: 'no está en UTF-8 válido' };
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, message: `no es un JSON válido${position(error)}` };
  }
  const line = repeatedKeyLine(text);
  if (line !== null) return { ok: false, message: `la línea ${line} repite una clave de su objeto` };
  return { ok: true, value };
}

/** Lee e interpreta un fichero JSON. Uno de más de `maxBytes` no se llega a leer. */
export function readJson(path: string, maxBytes: number): JsonRead {
  try {
    if (statSync(path).size > maxBytes) return { ok: false, message: `pesa más de ${size(maxBytes)}` };
    return parseJson(readFileSync(path), maxBytes);
  } catch (error) {
    const missing = error instanceof Error && 'code' in error && error.code === 'ENOENT';
    return { ok: false, message: missing ? 'no existe' : 'no se puede leer' };
  }
}
