// Comprueba que cada figura solo lleva lo que hace falta para dibujarla. Typst copia un JPEG en el PDF tal como es,
// con sus metadatos y lo que haya detrás de su final, y de un PNG copia el perfil de color ICC, que lleva textos. Quien
// revisa los documentos (ADR 0008) no ve nada de eso en el PDF ni en el contenido en base64. Los dos formatos siguen
// la misma lista estricta, para que lo que llega al cliente no dependa de cómo codifica Typst cada uno.
import { type ComposedDocument, type InputNames, sourceSections } from '../compose/compose.ts';
import type { Block } from '../contract/v1.ts';
import { Issues, pointer, report } from '../input/issues.ts';

const UNREADABLE = { jpeg: 'no se puede leer como una imagen JPEG', png: 'no se puede leer como una imagen PNG' };
const TRAILING = 'datos después del final de la imagen';
const ONLY_DRAWING = 'una figura solo puede llevar lo necesario para dibujarla';
const ICC = 'un perfil de color ICC';

function startsWith(bytes: Uint8Array, prefix: string): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) if (bytes[i] !== prefix.charCodeAt(i)) return false;
  return true;
}

// Los segmentos de un JPEG que describen cómo se dibuja: tablas de cuantificación y de Huffman, el tipo de marco, el
// intervalo de reinicio y los datos.
function structural(marker: number): boolean {
  if (marker >= 0xc0 && marker <= 0xcf) return marker !== 0xc8;
  return marker === 0xda || marker === 0xdb || marker === 0xdc || marker === 0xdd;
}

// Lo que lleva un segmento de aplicación (APPn) que no se admite, o null si se admite: JFIF sin miniatura y el
// segmento de Adobe.
function application(marker: number, payload: Uint8Array): string | null {
  const n = marker - 0xe0;
  if (n === 0) {
    if (!startsWith(payload, 'JFIF\0')) return startsWith(payload, 'JFXX\0') ? 'una miniatura' : 'el segmento APP0';
    // Sin miniatura, JFIF ocupa 14 bytes y los dos de su tamaño valen 0.
    if (payload.length !== 14 || payload[12] !== 0 || payload[13] !== 0) return 'una miniatura';
    return null;
  }
  if (n === 1) {
    if (startsWith(payload, 'Exif\0')) return 'metadatos EXIF';
    if (startsWith(payload, 'http://ns.adobe.com/x')) return 'metadatos XMP';
    return 'el segmento APP1';
  }
  if (n === 2) {
    if (startsWith(payload, 'ICC_PROFILE\0')) return ICC;
    if (startsWith(payload, 'MPF\0')) return 'otras imágenes (MPF)';
    return 'el segmento APP2';
  }
  if (n === 13) return 'metadatos IPTC';
  if (n === 14 && startsWith(payload, 'Adobe') && payload.length === 12) return null;
  return `el segmento APP${n}`;
}

function jpegMetadata(bytes: Uint8Array): string | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return UNREADABLE.jpeg;
  let at = 2;
  let scanned = false;
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) return UNREADABLE.jpeg;
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at];
    if (marker === undefined || marker === 0) return UNREADABLE.jpeg;
    at++;
    if (marker === 0xd9) return at === bytes.length ? (scanned ? undefined : UNREADABLE.jpeg) : TRAILING;
    if (marker >= 0xd0 && marker <= 0xd7) continue;
    if (marker === 0xd8 || marker === 0x01) return UNREADABLE.jpeg;
    if (at + 2 > bytes.length) return UNREADABLE.jpeg;
    const length = ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0);
    if (length < 2 || at + length > bytes.length) return UNREADABLE.jpeg;
    const payload = bytes.subarray(at + 2, at + length);
    at += length;
    if (marker === 0xfe) return 'un comentario';
    if (marker >= 0xe0 && marker <= 0xef) {
      const found = application(marker, payload);
      if (found !== null) return found;
      continue;
    }
    if (!structural(marker)) return 'un segmento que no hace falta para dibujarla';
    if (marker !== 0xda) continue;
    // Los datos de la imagen siguen hasta el siguiente marcador: 0xFF seguido de 0x00 es un byte de datos, y los de
    // reinicio son parte de ellos.
    scanned = true;
    while (at < bytes.length) {
      if (bytes[at] !== 0xff) {
        at++;
        continue;
      }
      const next = bytes[at + 1];
      if (next === 0 || (next !== undefined && next >= 0xd0 && next <= 0xd7)) at += 2;
      else break;
    }
  }
  return UNREADABLE.jpeg;
}

// Los trozos de PNG que describen cómo se dibuja la imagen.
const PNG_CHUNKS = new Set([
  'IHDR',
  'PLTE',
  'IDAT',
  'IEND',
  'tRNS',
  'cHRM',
  'gAMA',
  'sBIT',
  'sRGB',
  'cICP',
  'mDCV',
  'cLLI',
  'bKGD',
  'pHYs',
]);

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function pngChunk(type: string): string {
  if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') return 'texto';
  if (type === 'eXIf') return 'metadatos EXIF';
  if (type === 'tIME') return 'la fecha de modificación';
  if (type === 'iCCP') return ICC;
  if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') return 'una animación';
  return 'un trozo que no hace falta para dibujarla';
}

function pngMetadata(bytes: Uint8Array): string | undefined {
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return UNREADABLE.png;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = PNG_SIGNATURE.length;
  let first = true;
  while (at + 12 <= bytes.length) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (length > 0x7fffffff || at + 12 + length > bytes.length) return UNREADABLE.png;
    if (first !== (type === 'IHDR')) return UNREADABLE.png;
    first = false;
    at += 12 + length;
    if (!PNG_CHUNKS.has(type)) return pngChunk(type);
    if (type === 'IEND') return at === bytes.length ? undefined : TRAILING;
  }
  return UNREADABLE.png;
}

/**
 * Lo primero que lleva una imagen además de lo que hace falta para dibujarla, o undefined si no lleva nada más. Una
 * imagen que no se puede recorrer entera tampoco se admite. Lo que devuelve nunca copia un valor de la imagen.
 */
export function figureMetadata(bytes: Uint8Array, format: 'png' | 'jpeg'): string | undefined {
  return format === 'png' ? pngMetadata(bytes) : jpegMetadata(bytes);
}

function checkBlocks(blocks: Block[], path: string, issues: Issues): void {
  blocks.forEach((block, index) => {
    const at = pointer(path, index);
    if (block.type === 'subsection') checkBlocks(block.blocks, pointer(at, 'blocks'), issues);
    if (block.type !== 'figure') return;
    const found = figureMetadata(Buffer.from(block.data, 'base64'), block.format);
    if (found === undefined) return;
    issues.add(pointer(at, 'data'), found === UNREADABLE[block.format] ? found : `lleva ${found}: ${ONLY_DRAWING}`);
  });
}

/**
 * Comprueba las figuras de las secciones que van a los documentos, antes de llamar a Typst. Cada fallo da el fichero,
 * el JSON Pointer de la figura y lo que lleva de más, sin copiar su valor.
 */
export function checkFigures(documents: ComposedDocument[], names: InputNames): string[] {
  const issues = new Issues();
  const sections = new Set<string>();
  for (const document of documents) {
    for (const section of sourceSections(document)) {
      if (sections.has(section.id)) continue;
      sections.add(section.id);
      checkBlocks(section.blocks, pointer(pointer('/sections', section.id), 'blocks'), issues);
    }
  }
  return report(names.content, issues);
}
