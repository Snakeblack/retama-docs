// Envía un documento a la API de publicación del área de clientes, versión 1, y trata su respuesta como dice la base
// técnica: un fallo temporal se repite un número limitado de veces, y cualquier otro rechazo detiene la publicación. La
// credencial solo va en la cabecera Authorization, por HTTPS y sin seguir redirecciones (ADR 0005). Los mensajes no
// copian la credencial, el contenido ni los textos de la respuesta.
import { setTimeout } from 'node:timers/promises';
import type { ManifestDocument } from '../artifact/manifest.ts';
import { isObject, isWhole } from '../input/check.ts';

/** La API de publicación del área de clientes. Solo las pruebas la cambian, con la opción `endpoint`. */
export const ENDPOINT = 'https://clientes.retama.dev/api/documents/';

/** Los reintentos tras un fallo temporal: un error de red, un tiempo agotado, un 5xx o un 429. */
export const RETRIES = {
  /** Los intentos de cada documento, contando el primero. */
  attempts: 3,
  /** Las esperas antes del segundo y del tercer intento tras un error de red o un 5xx, en milisegundos. */
  waits: [10_000, 30_000],
  /** La espera de un 429 sin Retry-After o con uno que no se entiende. */
  retryAfter: 60_000,
  /** La espera más larga de Retry-After que se acepta. Si pide más, la publicación se detiene. */
  maxRetryAfter: 120_000,
  /** El tiempo máximo de cada petición, hasta leer toda la respuesta. */
  timeout: 60_000,
} as const;

/** Cuánto se lee como mucho de una respuesta. */
const MAX_RESPONSE_BYTES = 64 * 1024;

/** Cuántos campos de un 422 se muestran como mucho. */
const MAX_FIELDS = 10;

// Un campo de un 422 solo se muestra si tiene la forma de un JSON Pointer de los campos de la API, sin valores.
const FIELD = /^(?:\/[a-z0-9_]{1,20}){1,4}$/;

export interface SendOptions {
  credential: string;
  /** Solo para las pruebas: el servidor simulado, cómo se espera y el tiempo máximo de cada petición. */
  endpoint?: string;
  wait?: (milliseconds: number) => Promise<void>;
  timeout?: number;
  /** Dónde se escriben los avisos de cada reintento. */
  log?: (line: string) => void;
}

export type Sent = { ok: true; unchanged: boolean } | { ok: false; problem: string };

type Outcome =
  | { kind: 'done'; unchanged: boolean }
  | { kind: 'retry'; reason: string; wait?: number }
  | { kind: 'stop'; problem: string };

function seconds(milliseconds: number): string {
  return `${milliseconds / 1000} s`;
}

/** La dirección a la que se envía: la del área de clientes, por HTTPS, o el servidor simulado de las pruebas. */
export function destination(endpoint: string = ENDPOINT): URL {
  const url = new URL(endpoint);
  if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) return url;
  throw new Error('la publicación solo se envía por HTTPS');
}

function form(entry: ManifestDocument, pdf: Uint8Array): FormData {
  const body = new FormData();
  body.append('key', entry.key);
  body.append('title', entry.title);
  body.append('summary', entry.summary);
  body.append('position', String(entry.position));
  body.append('version', String(entry.version));
  if (entry.changes) body.append('changes', JSON.stringify(entry.changes));
  body.append('file', new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), entry.file);
  return body;
}

// Lee como mucho MAX_RESPONSE_BYTES de la respuesta y la interpreta como JSON. Si es más larga o no es JSON, devuelve
// undefined. Un corte al leerla llega como excepción, igual que un error de red.
async function readBody(response: Response): Promise<unknown> {
  if (!response.body) return undefined;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

function retryAfter(header: string | null): number {
  return header !== null && /^[0-9]{1,6}$/.test(header) ? Number(header) * 1000 : RETRIES.retryAfter;
}

function fields(body: unknown): string {
  const issues = isObject(body) && Array.isArray(body.issues) ? body.issues : [];
  const paths = new Set<string>();
  let hidden = 0;
  for (const issue of issues) {
    const path = isObject(issue) ? issue.path : undefined;
    if (path === '') paths.add('el cuerpo de la petición');
    else if (typeof path === 'string' && FIELD.test(path)) paths.add(path);
    else hidden++;
  }
  const shown = [...paths].slice(0, MAX_FIELDS);
  hidden += paths.size - shown.length;
  if (shown.length === 0) return 'rechaza algún campo (422)';
  const more = hidden === 0 ? '' : hidden === 1 ? ' y 1 más' : ` y ${hidden} más`;
  return `rechaza estos campos (422): ${shown.join(', ')}${more}`;
}

function conflict(entry: ManifestDocument, body: unknown): string {
  const error = isObject(body) ? body.error : undefined;
  if (error === 'version') {
    const current = isObject(body) ? body.current : undefined;
    if (!isWhole(current, 0, 9999)) {
      return `no acepta la versión ${entry.version}: no es la siguiente a la que ve el cliente. Corrige el fichero de versiones`;
    }
    const sees = current === 0 ? 'el cliente no ve ninguna, y la primera es la 1' : `el cliente ve la ${current}`;
    return `no acepta la versión ${entry.version}: ${sees}. Corrige el fichero de versiones`;
  }
  if (error === 'limit') return 'no acepta más documentos: el proyecto ya tiene 20 que ve el cliente';
  if (error === 'storage') {
    return 'no acepta más versiones: el proyecto ya guarda 500, o 500 MB, contando las retiradas';
  }
  return 'rechaza el documento por un conflicto sin motivo conocido (409)';
}

function confirmed(entry: ManifestDocument, body: unknown, unchanged: boolean): boolean {
  return (
    isObject(body) &&
    body.ok === true &&
    body.version === entry.version &&
    (unchanged ? body.unchanged === true : body.unchanged !== true)
  );
}

function outcome(entry: ManifestDocument, response: Response, body: unknown): Outcome {
  const status = response.status;
  const stop = (problem: string): Outcome => ({ kind: 'stop', problem: `el área de clientes ${problem}` });
  if (status === 201 && confirmed(entry, body, false)) return { kind: 'done', unchanged: false };
  if (status === 200 && confirmed(entry, body, true)) return { kind: 'done', unchanged: true };
  if (status >= 300 && status < 400) return stop(`responde con una redirección (${status}), que no se sigue`);
  if (status === 401) return stop('no acepta la credencial (401): revisa la credencial de publicación del proyecto');
  if (status === 409) return stop(conflict(entry, body));
  if (status === 413) return stop('rechaza el tamaño del PDF o de la petición (413)');
  if (status === 415) return stop('no acepta el tipo de la petición (415)');
  if (status === 422) return stop(fields(body));
  if (status === 429) {
    const wait = retryAfter(response.headers.get('retry-after'));
    if (wait > RETRIES.maxRetryAfter) {
      return stop(
        `pide esperar ${seconds(wait)} para repetir (429), más de los ${seconds(RETRIES.maxRetryAfter)} que se esperan`,
      );
    }
    return { kind: 'retry', reason: 'limita los envíos (429)', wait };
  }
  if (status >= 500 && status < 600) return { kind: 'retry', reason: `falla (${status})` };
  return stop(`da una respuesta inesperada (${status})`);
}

async function attempt(entry: ManifestDocument, pdf: Uint8Array, url: URL, options: SendOptions): Promise<Outcome> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${options.credential}` },
      body: form(entry, pdf),
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeout ?? RETRIES.timeout),
    });
    return outcome(entry, response, await readBody(response));
  } catch (error) {
    // El mensaje de un error de fetch puede copiar la petición, también la cabecera con la credencial: no se muestra.
    const timeout = error instanceof Error && error.name === 'TimeoutError';
    return { kind: 'retry', reason: timeout ? 'no responde a tiempo' : 'no se alcanza por un error de red' };
  }
}

/** Envía un documento y repite el envío tras un fallo temporal, como mucho RETRIES.attempts veces. */
export async function sendDocument(entry: ManifestDocument, pdf: Uint8Array, options: SendOptions): Promise<Sent> {
  const url = destination(options.endpoint);
  const wait = options.wait ?? ((milliseconds: number) => setTimeout(milliseconds));
  for (let number = 1; ; number++) {
    const result = await attempt(entry, pdf, url, options);
    if (result.kind === 'done') return { ok: true, unchanged: result.unchanged };
    if (result.kind === 'stop') return { ok: false, problem: `${entry.key}: ${result.problem}` };
    if (number === RETRIES.attempts) {
      return {
        ok: false,
        problem: `${entry.key}: el área de clientes ${result.reason}, y se ha intentado ${RETRIES.attempts} veces`,
      };
    }
    const delay = result.wait ?? RETRIES.waits[number - 1] ?? RETRIES.retryAfter;
    options.log?.(
      `${entry.key}: el área de clientes ${result.reason}: se repite dentro de ${seconds(delay)}, intento ${number + 1} de ${RETRIES.attempts}`,
    );
    await wait(delay);
  }
}
