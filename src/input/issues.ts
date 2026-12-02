// Los fallos de un fichero de entrada: dónde está cada uno, como JSON Pointer (RFC 6901), y qué se espera. Ningún
// mensaje copia un valor del fichero.

export interface Issue {
  /** JSON Pointer del valor que falla. La cadena vacía es el fichero entero. */
  path: string;
  message: string;
}

/** Cuántos fallos se guardan como mucho. Del resto solo se cuenta cuántos hay. */
export const MAX_ISSUES = 50;

export class Issues {
  readonly list: Issue[] = [];
  omitted = 0;

  add(path: string, message: string): void {
    if (this.list.length < MAX_ISSUES) this.list.push({ path, message });
    else this.omitted++;
  }

  get empty(): boolean {
    return this.list.length === 0;
  }
}

/** El resultado de leer y validar un fichero: su valor, o las líneas que explican qué hay que corregir. */
export type Checked<T> = { ok: true; value: T } | { ok: false; problems: string[] };

/** Añade un paso a un JSON Pointer. */
export function pointer(parent: string, token: string | number): string {
  return `${parent}/${String(token).replaceAll('~', '~0').replaceAll('/', '~1')}`;
}

/** Una línea por fallo, con el nombre del fichero delante, y al final cuántos se han omitido. */
export function report(file: string, issues: Issues): string[] {
  const lines = issues.list.map(({ path, message }) =>
    path === '' ? `${file}: ${message}` : `${file}: ${path}: ${message}`,
  );
  if (issues.omitted === 1) lines.push(`${file}: y 1 fallo más`);
  if (issues.omitted > 1) lines.push(`${file}: y ${issues.omitted} fallos más`);
  return lines;
}
