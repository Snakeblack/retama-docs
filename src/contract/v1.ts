// Validador propio de la versión 1 del contrato de contenido (contracts/content/v1/). Aplica las reglas de su esquema,
// que las pruebas contrastan con Ajv, y ningún mensaje copia un valor del contenido.
import { checkFields, codePoints, isLabel, isObject, type Json, labelRule } from '../input/check.ts';
import { type Issues, pointer } from '../input/issues.ts';

export type Mark = 'strong' | 'emphasis' | 'code';

export interface Run {
  text: string;
  marks?: Mark[];
  link?: string;
}

export interface Paragraph {
  type: 'paragraph';
  content: Run[];
}

export interface ListItem {
  content: Run[];
  list?: NestedList;
}

export interface NestedList {
  ordered: boolean;
  items: ListItem[];
}

export interface List extends NestedList {
  type: 'list';
}

export interface Table {
  type: 'table';
  caption?: string;
  header: Run[][];
  rows: Run[][][];
}

export interface Code {
  type: 'code';
  language?: string;
  text: string;
}

export interface Figure {
  type: 'figure';
  format: 'png' | 'jpeg';
  data: string;
  alt: string;
  caption?: string;
}

export interface Subsection {
  type: 'subsection';
  title: string;
  blocks: Block[];
}

export type Block = Paragraph | List | Table | Code | Figure | Subsection;

export interface Section {
  title: string;
  blocks: Block[];
}

export interface ContentV1 {
  contract: 1;
  language: 'es';
  sections: Record<string, Section>;
}

const MAX = {
  sectionId: 100,
  title: 200,
  caption: 300,
  alt: 1000,
  link: 2000,
  columns: 8,
  depth: 3,
  // 2 MiB en base64: 2 796 204 caracteres, que solo son 2 MiB o menos si terminan en =.
  base64: 2_796_204,
  figureBytes: 2 * 1024 * 1024,
} as const;

const BLOCK_TYPES = ['paragraph', 'list', 'table', 'code', 'figure', 'subsection'];
const MARKS = ['strong', 'emphasis', 'code'];
const SECTION_ID = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const RUN_TEXT = /^[^\p{Cc}\p{Cs}]+$/u;
const LINK = /^https:\/\/[^\s/?#\p{Cc}\p{Cs}]+(?:[/?#][^\s\p{Cc}\p{Cs}]*)?$/u;
const CODE_LANGUAGE = /^[a-z0-9][a-z0-9+#.-]{0,29}$/;
// biome-ignore lint/suspicious/noControlCharactersInRegex: excluye los caracteres de control salvo el tabulador y \n
const CODE_TEXT = /^[^\u0000-\u0008\u000B-\u001F\u007F-\u009F\p{Cs}]+$/u;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
// Las firmas en base64: la de PNG ocupa 8 bytes, y su último carácter fija solo los 4 bits primeros.
const SIGNATURE = { png: /^iVBORw0KGg[o-r]/, jpeg: /^\/9j\// };

function label(value: unknown, max: number, path: string, issues: Issues): void {
  if (!isLabel(value, max)) issues.add(path, labelRule(max));
}

function inline(value: unknown, path: string, issues: Issues, allowEmpty = false): void {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) {
    issues.add(path, allowEmpty ? 'debe ser una lista de tramos de texto' : 'debe tener al menos un tramo de texto');
    return;
  }
  value.forEach((item, index) => {
    run(item, pointer(path, index), issues);
  });
}

function run(value: unknown, path: string, issues: Issues): void {
  if (!isObject(value)) {
    issues.add(path, 'debe ser un tramo de texto, un objeto con text');
    return;
  }
  checkFields(value, path, ['text'], ['marks', 'link'], issues);
  if (Object.hasOwn(value, 'text') && !(typeof value.text === 'string' && RUN_TEXT.test(value.text))) {
    issues.add(pointer(path, 'text'), 'debe ser un texto de al menos 1 carácter, sin caracteres de control');
  }
  if (Object.hasOwn(value, 'marks')) marks(value.marks, pointer(path, 'marks'), issues);
  if (Object.hasOwn(value, 'link')) {
    const link = value.link;
    if (!(typeof link === 'string' && codePoints(link) <= MAX.link && LINK.test(link))) {
      issues.add(pointer(path, 'link'), `debe ser una dirección https:// de como mucho ${MAX.link} caracteres`);
    }
  }
}

function marks(value: unknown, path: string, issues: Issues): void {
  if (!Array.isArray(value) || value.length === 0) {
    issues.add(path, `debe ser una lista con al menos una marca (${MARKS.join(', ')})`);
    return;
  }
  value.forEach((mark, index) => {
    if (typeof mark !== 'string' || !MARKS.includes(mark)) {
      issues.add(pointer(path, index), `debe ser una de estas marcas: ${MARKS.join(', ')}`);
    }
  });
  if (new Set(value).size !== value.length) issues.add(path, 'no puede repetir una marca');
}

function blocks(value: unknown, path: string, depth: number, issues: Issues): void {
  if (!Array.isArray(value) || value.length === 0) {
    issues.add(path, 'debe ser una lista con al menos un bloque');
    return;
  }
  value.forEach((item, index) => {
    block(item, pointer(path, index), depth, issues);
  });
}

function block(value: unknown, path: string, depth: number, issues: Issues): void {
  if (!isObject(value)) {
    issues.add(path, 'debe ser un bloque, un objeto con su type');
    return;
  }
  if (!Object.hasOwn(value, 'type')) {
    issues.add(pointer(path, 'type'), 'es obligatorio');
    return;
  }
  switch (value.type) {
    case 'paragraph':
      checkFields(value, path, ['type', 'content'], [], issues);
      if (Object.hasOwn(value, 'content')) inline(value.content, pointer(path, 'content'), issues);
      return;
    case 'list':
      checkFields(value, path, ['type', 'ordered', 'items'], [], issues);
      listBody(value, path, 1, issues);
      return;
    case 'table':
      table(value, path, issues);
      return;
    case 'code':
      code(value, path, issues);
      return;
    case 'figure':
      figure(value, path, issues);
      return;
    case 'subsection':
      if (depth >= MAX.depth) {
        issues.add(pointer(path, 'type'), `no caben más de ${MAX.depth} niveles de subsecciones`);
        return;
      }
      checkFields(value, path, ['type', 'title', 'blocks'], [], issues);
      if (Object.hasOwn(value, 'title')) label(value.title, MAX.title, pointer(path, 'title'), issues);
      if (Object.hasOwn(value, 'blocks')) blocks(value.blocks, pointer(path, 'blocks'), depth + 1, issues);
      return;
    default:
      issues.add(
        pointer(path, 'type'),
        `no es un bloque de la versión 1 (${BLOCK_TYPES.join(', ')}): uno nuevo necesita otra versión del contrato`,
      );
  }
}

// Los campos ordered e items de una lista, la de un bloque o la que cuelga de un elemento en el nivel `level`.
function listBody(value: Json, path: string, level: number, issues: Issues): void {
  if (Object.hasOwn(value, 'ordered') && typeof value.ordered !== 'boolean') {
    issues.add(pointer(path, 'ordered'), 'debe ser true o false');
  }
  if (!Object.hasOwn(value, 'items')) return;
  const items = value.items;
  const itemsPath = pointer(path, 'items');
  if (!Array.isArray(items) || items.length === 0) {
    issues.add(itemsPath, 'debe ser una lista con al menos un elemento');
    return;
  }
  items.forEach((item, index) => {
    const itemPath = pointer(itemsPath, index);
    if (!isObject(item)) {
      issues.add(itemPath, 'debe ser un elemento, un objeto con content');
      return;
    }
    checkFields(item, itemPath, ['content'], ['list'], issues);
    if (Object.hasOwn(item, 'content')) inline(item.content, pointer(itemPath, 'content'), issues);
    if (!Object.hasOwn(item, 'list')) return;
    const nestedPath = pointer(itemPath, 'list');
    if (level >= MAX.depth) {
      issues.add(nestedPath, `no caben más de ${MAX.depth} niveles de listas`);
      return;
    }
    if (!isObject(item.list)) {
      issues.add(nestedPath, 'debe ser una lista, un objeto con ordered e items');
      return;
    }
    checkFields(item.list, nestedPath, ['ordered', 'items'], [], issues);
    listBody(item.list, nestedPath, level + 1, issues);
  });
}

function table(value: Json, path: string, issues: Issues): void {
  checkFields(value, path, ['type', 'header', 'rows'], ['caption'], issues);
  if (Object.hasOwn(value, 'caption')) label(value.caption, MAX.caption, pointer(path, 'caption'), issues);
  let columns: number | null = null;
  if (Object.hasOwn(value, 'header')) {
    const header = value.header;
    const headerPath = pointer(path, 'header');
    if (!Array.isArray(header) || header.length === 0 || header.length > MAX.columns) {
      issues.add(headerPath, `debe ser una fila de 1 a ${MAX.columns} celdas`);
    } else {
      columns = header.length;
      header.forEach((cell, index) => {
        inline(cell, pointer(headerPath, index), issues);
      });
    }
  }
  if (!Object.hasOwn(value, 'rows')) return;
  const rows = value.rows;
  const rowsPath = pointer(path, 'rows');
  if (!Array.isArray(rows) || rows.length === 0) {
    issues.add(rowsPath, 'debe ser una lista con al menos una fila');
    return;
  }
  rows.forEach((row, index) => {
    const rowPath = pointer(rowsPath, index);
    if (!Array.isArray(row)) {
      issues.add(rowPath, 'debe ser una fila, una lista de celdas');
      return;
    }
    if (columns !== null && row.length !== columns)
      issues.add(rowPath, `debe tener ${columns} celdas, como la cabecera`);
    row.forEach((cell, cellIndex) => {
      inline(cell, pointer(rowPath, cellIndex), issues, true);
    });
  });
}

function code(value: Json, path: string, issues: Issues): void {
  checkFields(value, path, ['type', 'text'], ['language'], issues);
  if (Object.hasOwn(value, 'language') && !(typeof value.language === 'string' && CODE_LANGUAGE.test(value.language))) {
    issues.add(
      pointer(path, 'language'),
      'debe ser un nombre de 1 a 30 caracteres: minúsculas sin acento, cifras y + # . -',
    );
  }
  if (Object.hasOwn(value, 'text') && !(typeof value.text === 'string' && CODE_TEXT.test(value.text))) {
    issues.add(
      pointer(path, 'text'),
      'debe ser un texto de al menos 1 carácter, sin más caracteres de control que \\n y el tabulador',
    );
  }
}

function figure(value: Json, path: string, issues: Issues): void {
  checkFields(value, path, ['type', 'format', 'data', 'alt'], ['caption'], issues);
  const raw = value.format;
  const format = raw === 'png' || raw === 'jpeg' ? raw : null;
  if (Object.hasOwn(value, 'format') && format === null) issues.add(pointer(path, 'format'), 'debe ser png o jpeg');
  if (Object.hasOwn(value, 'data')) figureData(value.data, format, pointer(path, 'data'), issues);
  if (Object.hasOwn(value, 'alt')) label(value.alt, MAX.alt, pointer(path, 'alt'), issues);
  if (Object.hasOwn(value, 'caption')) label(value.caption, MAX.caption, pointer(path, 'caption'), issues);
}

function figureData(data: unknown, format: 'png' | 'jpeg' | null, path: string, issues: Issues): void {
  if (typeof data !== 'string') {
    issues.add(path, 'debe ser la imagen en base64');
    return;
  }
  if (data.length > MAX.base64) {
    issues.add(path, 'la imagen pesa más de 2 MiB');
    return;
  }
  if (data.length % 4 !== 0 || !BASE64.test(data)) {
    issues.add(path, 'debe ser la imagen en base64 estándar, con relleno y sin saltos de línea');
    return;
  }
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  if ((data.length / 4) * 3 - padding > MAX.figureBytes) issues.add(path, 'la imagen pesa más de 2 MiB');
  if (format !== null && !SIGNATURE[format].test(data)) {
    issues.add(path, format === 'png' ? 'no empieza como una imagen PNG' : 'no empieza como una imagen JPEG');
  }
}

/** Valida un contenido que ya declara la versión 1 del contrato. */
export function validateContentV1(content: Json, issues: Issues): void {
  checkFields(content, '', ['contract', 'language', 'sections'], [], issues);
  if (Object.hasOwn(content, 'language') && content.language !== 'es') {
    issues.add('/language', 'debe ser es: la plantilla solo tiene textos en español');
  }
  if (!Object.hasOwn(content, 'sections')) return;
  const sections = content.sections;
  if (!isObject(sections)) {
    issues.add('/sections', 'debe ser un objeto con las secciones por su identificador');
    return;
  }
  const ids = Object.keys(sections);
  if (ids.length === 0) issues.add('/sections', 'debe tener al menos una sección');
  ids.forEach((id, index) => {
    if (id.length > MAX.sectionId || !SECTION_ID.test(id)) {
      issues.add(
        '/sections',
        `la clave ${index + 1} no es un identificador de sección: de 1 a ${MAX.sectionId} caracteres, empieza por una ` +
          'letra y lleva minúsculas sin acento y cifras, en grupos separados por un punto o un guion',
      );
      return;
    }
    const path = pointer('/sections', id);
    const section = sections[id];
    if (!isObject(section)) {
      issues.add(path, 'debe ser una sección, un objeto con title y blocks');
      return;
    }
    checkFields(section, path, ['title', 'blocks'], [], issues);
    if (Object.hasOwn(section, 'title')) label(section.title, MAX.title, pointer(path, 'title'), issues);
    if (Object.hasOwn(section, 'blocks')) blocks(section.blocks, pointer(path, 'blocks'), 0, issues);
  });
}
