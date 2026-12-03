// Los caracteres que tienen las fuentes de la plantilla. Typst, en PDF/UA-1, falla con un carácter que no puede mostrar
// y su mensaje lo cita, así que retama-docs lo comprueba antes y da la ruta del texto y el código del carácter.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Las fuentes de `fonts/` según dónde se usan. La plantilla no usa otras. */
export const FONT_FILES = {
  headline: ['StackSansHeadline-Light.ttf', 'StackSansHeadline-Medium.ttf'],
  text: ['StackSansText-Regular.ttf', 'StackSansText-Medium.ttf', 'StackSansText-Bold.ttf'],
  mono: ['JetBrainsMono-Regular.ttf', 'JetBrainsMono-Medium.ttf', 'JetBrainsMono-Bold.ttf'],
} as const;

export type FontRole = keyof typeof FONT_FILES;

/** Los caracteres que se pueden mostrar con cada tipo de letra: los que tienen todos sus pesos. */
export type Coverage = Record<FontRole, ReadonlySet<number>>;

function cmapTable(font: DataView): DataView {
  const tables = font.getUint16(4);
  for (let index = 0; index < tables; index++) {
    const record = 12 + index * 16;
    const tag = String.fromCharCode(
      font.getUint8(record),
      font.getUint8(record + 1),
      font.getUint8(record + 2),
      font.getUint8(record + 3),
    );
    if (tag === 'cmap') {
      return new DataView(font.buffer, font.byteOffset + font.getUint32(record + 8), font.getUint32(record + 12));
    }
  }
  throw new Error('la fuente no tiene tabla cmap');
}

// Formato 12: grupos de códigos consecutivos que van a glifos consecutivos.
function format12(table: DataView, characters: Set<number>): void {
  const groups = table.getUint32(12);
  for (let index = 0; index < groups; index++) {
    const group = 16 + index * 12;
    const start = table.getUint32(group);
    const end = table.getUint32(group + 4);
    const glyph = table.getUint32(group + 8);
    for (let code = start; code <= end; code++) if (glyph + (code - start) !== 0) characters.add(code);
  }
}

// Formato 4: segmentos del plano básico, con un desplazamiento o un índice a la lista de glifos. El glifo 0 es el de
// un carácter que falta.
function format4(table: DataView, characters: Set<number>): void {
  const segments = table.getUint16(6) / 2;
  const ends = 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const offsets = deltas + segments * 2;
  for (let index = 0; index < segments; index++) {
    const end = table.getUint16(ends + index * 2);
    const start = table.getUint16(starts + index * 2);
    const delta = table.getInt16(deltas + index * 2);
    const offset = table.getUint16(offsets + index * 2);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      let glyph: number;
      if (offset === 0) glyph = (code + delta) & 0xffff;
      else {
        const position = offsets + index * 2 + offset + (code - start) * 2;
        glyph = table.getUint16(position);
        if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
      }
      if (glyph !== 0) characters.add(code);
    }
  }
}

/** Los caracteres que tiene una fuente TrueType, según su tabla cmap de Unicode. */
export function fontCharacters(bytes: Uint8Array): Set<number> {
  const cmap = cmapTable(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  const encodings = cmap.getUint16(2);
  let best: DataView | null = null;
  let bestFormat = 0;
  for (let index = 0; index < encodings; index++) {
    const record = 4 + index * 8;
    const platform = cmap.getUint16(record);
    const encoding = cmap.getUint16(record + 2);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    const subtable = new DataView(cmap.buffer, cmap.byteOffset + cmap.getUint32(record + 4));
    const format = subtable.getUint16(0);
    if ((format === 12 && bestFormat !== 12) || (format === 4 && bestFormat === 0)) {
      best = subtable;
      bestFormat = format;
    }
  }
  if (!best) throw new Error('la fuente no tiene una tabla cmap de Unicode en formato 4 o 12');
  const characters = new Set<number>();
  if (bestFormat === 12) format12(best, characters);
  else format4(best, characters);
  return characters;
}

/** Los caracteres que tienen las fuentes de una carpeta, por tipo de letra. */
export function loadCoverage(fontDir: string): Coverage {
  const role = (files: readonly string[]): ReadonlySet<number> => {
    const [first, ...rest] = files.map((file) => fontCharacters(readFileSync(join(fontDir, file))));
    if (!first) return new Set();
    return new Set([...first].filter((code) => rest.every((characters) => characters.has(code))));
  };
  return { headline: role(FONT_FILES.headline), text: role(FONT_FILES.text), mono: role(FONT_FILES.mono) };
}

/** El primer carácter de un texto que no tiene la fuente, como U+2705, o null. Los saltos de línea y los tabuladores
 * del código no se dibujan. */
export function missingCharacter(text: string, characters: ReadonlySet<number>): string | null {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code === 0x0a || code === 0x09) continue;
    if (!characters.has(code)) return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
  }
  return null;
}
