// La entrada del job que publica (ADR 0005 y 0006): vuelve a validar el artefacto que crea el job que genera, sin
// fiarse de él, lo compara con el catálogo y con el fichero de versiones del proyecto, y envía sus documentos al área de
// clientes en el orden del manifiesto. Si algo no es válido o no coincide, no envía ninguno. No carga los módulos que componen o crean los documentos, no lanza procesos y no usa paquetes de
// terceros.
//
//   RETAMA_PUBLISHER=<credencial> node src/publish.ts --artifact <carpeta> --versions <fichero>
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { MANIFEST_FILE } from './artifact/manifest.ts';
import { readArtifact } from './publish/artifact.ts';
import { checkDeclared } from './publish/declared.ts';
import { type SendOptions, sendDocument } from './publish/send.ts';
import { readVersions } from './versions/versions.ts';

/** La variable de entorno con la credencial de publicación del proyecto. */
export const CREDENTIAL_VARIABLE = 'RETAMA_PUBLISHER';

// Caracteres ASCII visibles: así la credencial no puede romper la cabecera, y fetch no la copia en un error.
const CREDENTIAL = /^[\x21-\x7e]{1,4096}$/;

export interface PublishOptions extends SendOptions {
  /** La carpeta del artefacto. */
  artifact: string;
  /** El fichero de versiones del proyecto, que no puede venir del job que genera. */
  versions: string;
}

export interface PublishedDocument {
  key: string;
  version: number;
  /** Ya era la versión que ve el cliente. */
  unchanged: boolean;
}

export type Published =
  | { ok: true; documents: PublishedDocument[] }
  | { ok: false; problems: string[]; documents: PublishedDocument[] };

/**
 * Valida el artefacto, lo compara con lo que declara el proyecto y publica sus documentos. Se detiene en el primer
 * rechazo; repetirla publica lo que falta.
 */
export async function publish(options: PublishOptions): Promise<Published> {
  const artifact = readArtifact(options.artifact);
  const versions = readVersions(options.versions);
  const problems = [...(artifact.ok ? [] : artifact.problems), ...(versions.ok ? [] : versions.problems)];
  if (artifact.ok && versions.ok) {
    const entries = artifact.value.map(({ entry }) => entry);
    const names = { manifest: join(options.artifact, MANIFEST_FILE), versions: options.versions };
    problems.push(...checkDeclared(entries, versions.value, names));
  }
  if (!CREDENTIAL.test(options.credential)) {
    problems.push(
      `${CREDENTIAL_VARIABLE}: no tiene la forma de una credencial, de 1 a 4096 caracteres ASCII visibles, sin espacios`,
    );
  }
  if (!artifact.ok || problems.length > 0) return { ok: false, problems, documents: [] };

  const log = options.log ?? console.log;
  const documents: PublishedDocument[] = [];
  for (const { entry, pdf } of artifact.value) {
    const sent = await sendDocument(entry, pdf, { ...options, log });
    if (!sent.ok) return { ok: false, problems: [sent.problem], documents };
    documents.push({ key: entry.key, version: entry.version, unchanged: sent.unchanged });
    log(`${entry.key}: versión ${entry.version}${sent.unchanged ? ', que ya ve el cliente' : ' publicada'}`);
  }
  return { ok: true, documents };
}

/** Lee la credencial de su variable de entorno y la borra, para que no siga en el entorno del proceso. */
export function takeCredential(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const credential = env[CREDENTIAL_VARIABLE];
  Reflect.deleteProperty(env, CREDENTIAL_VARIABLE);
  return credential;
}

const USAGE = `uso: ${CREDENTIAL_VARIABLE}=<credencial> node src/publish.ts --artifact <carpeta> --versions <fichero>`;

async function main(): Promise<number> {
  const credential = takeCredential();
  let artifact: string | undefined;
  let versions: string | undefined;
  try {
    ({
      values: { artifact, versions },
    } = parseArgs({ options: { artifact: { type: 'string' }, versions: { type: 'string' } }, strict: true }));
  } catch (error) {
    console.error(`${(error as Error).message}\n${USAGE}`);
    return 2;
  }
  if (!artifact || !versions) {
    console.error(USAGE);
    return 2;
  }
  if (!credential) {
    console.error(`falta la credencial: indícala en la variable de entorno ${CREDENTIAL_VARIABLE}`);
    return 1;
  }
  try {
    const result = await publish({ artifact, versions, credential });
    if (result.ok) return 0;
    for (const problem of result.problems) console.error(problem);
    return 1;
  } catch (error) {
    console.error(`fallo inesperado: ${(error as Error).message}`.replaceAll(credential, '***'));
    return 1;
  }
}

if (import.meta.main) process.exitCode = await main();
