// Un servidor local que simula la API de publicación del área de clientes, versión 1: guarda la versión que ve el
// cliente de cada documento y responde como la API. Cada prueba puede forzar las respuestas de las peticiones
// siguientes para probar los fallos. No es la API real: por eso el área de clientes adopta cada versión de retama-docs
// antes que los proyectos de clientes.
import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

const MAX_BODY_BYTES = 11 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Una petición que ha llegado, con lo que hace falta para comprobarla. */
export interface Received {
  path: string;
  /** Lleva la credencial correcta en Authorization: Bearer. */
  authorized: boolean;
  /** Los campos de texto del formulario. */
  fields: Record<string, string>;
  /** SHA-256 del PDF recibido. */
  sha256?: string;
}

/** Una respuesta forzada para la petición siguiente. */
export type Forced =
  | { status: number; body?: unknown; headers?: Record<string, string> }
  /** Cierra la conexión sin responder. */
  | 'drop'
  /** Guarda la versión como lo haría la API y cierra la conexión sin responder. */
  | 'drop-after-saving'
  /** No responde nunca. */
  | 'hang';

export interface SimulatedArea {
  /** La dirección de la API en el servidor simulado. */
  endpoint: string;
  credential: string;
  /** La versión que ve el cliente de cada documento. */
  current: Map<string, number>;
  /** Las versiones guardadas, en orden: una versión repetida sería un duplicado. */
  saved: { key: string; version: number }[];
  requests: Received[];
  force(...responses: Forced[]): void;
  close(): Promise<void>;
}

type Reply = { status: number; body: unknown; headers?: Record<string, string> };

function send(response: ServerResponse, reply: Reply): void {
  response.writeHead(reply.status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    ...reply.headers,
  });
  response.end(JSON.stringify(reply.body));
}

async function readBody(request: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  let tooBig = false;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) tooBig = true;
    else chunks.push(chunk);
  }
  return tooBig ? null : Buffer.concat(chunks);
}

/** Arranca el servidor simulado en 127.0.0.1, en un puerto libre. */
export async function startArea(credential = 'credencial-de-prueba-0123456789'): Promise<SimulatedArea> {
  const current = new Map<string, number>();
  const saved: { key: string; version: number }[] = [];
  const requests: Received[] = [];
  const forced: Forced[] = [];

  // Lo que haría la API con una petición ya leída, guardando la versión si la acepta.
  async function handle(request: IncomingMessage, body: Buffer | null, received: Received): Promise<Reply> {
    if (!received.authorized) return { status: 401, body: { ok: false, error: 'credential' } };
    if (body === null) return { status: 413, body: { ok: false, error: 'size' } };
    const type = request.headers['content-type'] ?? '';
    if (!type.startsWith('multipart/form-data')) return { status: 415, body: { ok: false, error: 'type' } };
    let form: FormData;
    try {
      form = await new Request('http://127.0.0.1/', {
        method: 'POST',
        headers: { 'content-type': type },
        body: new Uint8Array(body),
      }).formData();
    } catch {
      return { status: 422, body: { ok: false, error: 'fields', issues: [{ path: '', message: 'not multipart' }] } };
    }
    const issues: { path: string; message: string }[] = [];
    for (const [name, value] of form) {
      if (typeof value === 'string') received.fields[name] = value;
    }
    const file = form.get('file');
    if (file instanceof Blob) {
      if (file.size > MAX_PDF_BYTES) return { status: 413, body: { ok: false, error: 'size' } };
      const pdf = Buffer.from(await file.arrayBuffer());
      received.sha256 = createHash('sha256').update(pdf).digest('hex');
      if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') issues.push({ path: '/file', message: 'not a PDF' });
    } else {
      issues.push({ path: '/file', message: 'required' });
    }
    const key = received.fields.key ?? '';
    const version = Number(received.fields.version);
    if (!KEY.test(key)) issues.push({ path: '/key', message: 'invalid' });
    if (!received.fields.title) issues.push({ path: '/title', message: 'required' });
    if (!Number.isInteger(version) || version < 1 || version > 9999)
      issues.push({ path: '/version', message: 'invalid' });
    if (version > 1 && !received.fields.changes) issues.push({ path: '/changes', message: 'required' });
    if (issues.length > 0) return { status: 422, body: { ok: false, error: 'fields', issues } };

    const sees = current.get(key) ?? 0;
    if (version === sees) return { status: 200, body: { ok: true, unchanged: true, version } };
    if (version !== sees + 1) return { status: 409, body: { ok: false, error: 'version', current: sees } };
    current.set(key, version);
    saved.push({ key, version });
    return { status: 201, body: { ok: true, id: `${key}-${version}`, version } };
  }

  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const received: Received = {
      path: request.url ?? '',
      authorized: request.headers.authorization === `Bearer ${credential}`,
      fields: {},
    };
    requests.push(received);
    const next = forced.shift();
    if (next === 'hang') return;
    if (next === 'drop') {
      request.socket.destroy();
      return;
    }
    const reply = typeof next === 'object' ? { body: {}, ...next } : await handle(request, body, received);
    if (next === 'drop-after-saving') request.socket.destroy();
    else send(response, reply);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    endpoint: `http://127.0.0.1:${port}/api/documents/`,
    credential,
    current,
    saved,
    requests,
    force: (...responses) => {
      forced.push(...responses);
    },
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
