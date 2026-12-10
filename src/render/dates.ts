// Las fechas de las versiones, AAAA-MM-DD, como las usan la plantilla y los documentos.

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function dateParts(date: string): { year: number; month: number; day: number } {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
  return { year, month, day };
}

/** La fecha de una versión como se lee en el documento: «2 de diciembre de 2026». */
export function longDate(date: string): string {
  const { year, month, day } = dateParts(date);
  return `${day} de ${MONTHS[month - 1]} de ${year}`;
}
