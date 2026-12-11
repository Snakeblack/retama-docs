// Los ADR que exporta ospec, como se leen en el PSA. ospec los escribe con una forma fija en inglés: el título
// «NNNN. Título», la cabecera (Status, Date, Evidence y Amends), los seis títulos de su plantilla y la línea Check de la
// comprobación. Al componerlos se traduce solo esa forma, y las menciones «ADR 0005» del texto pasan a «ADR 5». Lo
// demás, y lo que no se reconoce, queda como llega. Ningún cambio añade ni quita bloques, elementos ni tramos, así que
// cada fallo de una comprobación sigue señalando su sitio en el contenido.
import type { Block, ListItem, NestedList, Run, Section } from '../contract/v1.ts';
import { longDate } from '../render/dates.ts';

/** El identificador que da ospec a cada ADR, con su número de cuatro cifras. */
export const ADR_ID = /^adr\.(\d{4})$/;

const TITLE = /^\d{4}\.\s+(.+)$/;
const MENTION = /\bADRs?\s+\d{4}(?!\d)(?:(?:\s*,\s*|\s+[yoeu]\s+)\d{4}(?!\d))*/g;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NUMBERS = /^\d{4}(?:\s*,\s*\d{4})*$/;
const SUPERSEDED = /^superseded\s+by\s+(\d{4})$/i;

const HEADINGS: Readonly<Record<string, string>> = {
  'Context and drivers': 'Contexto y motivos',
  'Options considered': 'Opciones consideradas',
  Decision: 'Decisión',
  Consequences: 'Consecuencias',
  'Fitness function': 'Cómo se comprueba',
  'Review trigger': 'Cuándo se revisa',
};

const FIELDS: Readonly<Record<string, string>> = {
  Status: 'Estado',
  Date: 'Fecha',
  Evidence: 'Evidencias',
  Amends: 'Modifica',
};

const FIELD = /^(Status|Date|Evidence|Amends):\s*(.*)$/;
const CHECK = /^Check:(\s*)/;

/** El número de un ADR por su identificador, o undefined si no es el de un ADR. */
export function adrNumber(id: string): number | undefined {
  const match = ADR_ID.exec(id);
  return match ? Number(match[1]) : undefined;
}

// «3», «3 y 5» o «3, 5 y 7».
function numbers(list: number[]): string {
  const last = list.at(-1);
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} y ${last}` : String(last);
}

/** Las menciones de un ADR con su número de cuatro cifras, como «ADR 0003 y 0005», pasan a «ADR 3 y 5». */
export function withoutZeros(text: string): string {
  return text.replace(MENTION, (mention) => mention.replace(/\d{4}/g, (digits) => String(Number(digits))));
}

function validDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function fieldValue(field: string, value: string): string {
  if (field === 'Status') {
    if (value.toLowerCase() === 'accepted') return 'aceptado';
    const by = SUPERSEDED.exec(value);
    return by ? `sustituido por el ADR ${Number(by[1])}` : value;
  }
  if (field === 'Date') return validDate(value) ? longDate(value) : value;
  if (field === 'Amends' && NUMBERS.test(value)) return `ADR ${numbers(value.split(',').map((part) => Number(part)))}`;
  return value;
}

function runs(list: Run[]): Run[] {
  return list.map((run) => (run.marks?.includes('code') ? run : { ...run, text: withoutZeros(run.text) }));
}

// Traduce el comienzo del primer tramo de un elemento: un campo de la cabecera, o Check en la comprobación. El valor de
// un campo solo se traduce si va entero en ese tramo.
function translateItem(item: ListItem, prefix: (first: Run, only: boolean) => string | undefined): ListItem {
  const [first, ...rest] = item.content;
  if (!first || first.marks) return item;
  const text = prefix(first, rest.length === 0);
  return text === undefined ? item : { ...item, content: [{ ...first, text }, ...rest] };
}

function header(first: Run, only: boolean): string | undefined {
  const match = FIELD.exec(first.text);
  if (!match) return undefined;
  const [, field = '', value = ''] = match;
  return `${FIELDS[field]}: ${only ? fieldValue(field, value) : value}`;
}

function check(first: Run): string | undefined {
  const match = CHECK.exec(first.text);
  return match ? `Comprobación:${match[1]}${first.text.slice(match[0].length)}` : undefined;
}

function items(list: NestedList, translate?: (item: ListItem) => ListItem): NestedList {
  return {
    ...list,
    items: list.items.map((item) => {
      const translated = translate ? translate(item) : item;
      return {
        ...translated,
        content: runs(translated.content),
        ...(translated.list ? { list: items(translated.list) } : {}),
      };
    }),
  };
}

interface Place {
  /** Los bloques de la sección del ADR, donde van su cabecera y los títulos de la plantilla. */
  top: boolean;
  /** Dentro de la comprobación, donde van las líneas Check. */
  fitness: boolean;
}

function blocks(list: Block[], place: Place): Block[] {
  return list.map((block, index): Block => {
    switch (block.type) {
      case 'paragraph':
        return { ...block, content: runs(block.content) };
      case 'list': {
        const translate =
          place.top && index === 0
            ? (item: ListItem) => translateItem(item, header)
            : place.fitness
              ? (item: ListItem) => translateItem(item, check)
              : undefined;
        return { ...block, ...items(block, translate) };
      }
      case 'table':
        return {
          ...block,
          header: block.header.map(runs),
          rows: block.rows.map((row) => row.map(runs)),
          ...(block.caption !== undefined ? { caption: withoutZeros(block.caption) } : {}),
        };
      case 'code':
        return block;
      case 'figure':
        return {
          ...block,
          alt: withoutZeros(block.alt),
          ...(block.caption !== undefined ? { caption: withoutZeros(block.caption) } : {}),
        };
      default: {
        const known = place.top && Object.hasOwn(HEADINGS, block.title) ? HEADINGS[block.title] : undefined;
        return {
          ...block,
          title: known ?? withoutZeros(block.title),
          blocks: blocks(block.blocks, {
            top: false,
            fitness: place.fitness || (place.top && block.title === 'Fitness function'),
          }),
        };
      }
    }
  });
}

/** Un ADR como se lee en el PSA: «ADR 4. Título», con la forma fija de ospec en español. */
export function translateAdr(number: number, section: Section): { title: string; blocks: Block[] } {
  const title = TITLE.exec(section.title)?.[1] ?? section.title;
  return {
    title: `ADR ${number}. ${withoutZeros(title)}`,
    blocks: blocks(section.blocks, { top: true, fitness: false }),
  };
}
