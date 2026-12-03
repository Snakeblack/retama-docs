// Typst, el motor que crea los PDF (ADR 0004). Se descarga de su versión oficial, se comprueba por SHA-256 y solo se
// ejecuta si su huella coincide. Usa solo las fuentes de retama-docs, ningún paquete y ninguna variable del entorno, y
// cualquier aviso cuenta como error. Su salida puede citar el contenido, así que nunca se muestra tal cual.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, isAbsolute, join } from 'node:path';

export const TYPST_VERSION = '0.15.1';

export interface TypstRelease {
  /** El nombre del archivo publicado, sin `.tar.xz`, que también es la carpeta que contiene el binario. */
  asset: string;
  /** SHA-256 del archivo `.tar.xz`. */
  archive: string;
  /** SHA-256 del binario `typst` que contiene. */
  binary: string;
}

// Las plataformas admitidas, con las huellas de Typst 0.15.1 (2026-07-17), que coinciden con las que publica GitHub.
const RELEASES: Readonly<Record<string, TypstRelease>> = {
  'linux-x64': {
    asset: 'typst-x86_64-unknown-linux-musl',
    archive: 'a6d077d0a95eed5a2eba715b2dae06be954f624ccbf85758a03f389ded33118c',
    binary: '29273eaa04f6d00edd0c2bec578f565fc9c65be856bfbffc894567c68ed0b237',
  },
};

/** Un fallo que se puede mostrar: dice qué falla y qué hacer, sin copiar el contenido. */
export class Failure extends Error {}

/** El archivo de Typst para una plataforma, o un fallo si no se admite. */
export function typstRelease(platform: string = process.platform, arch: string = process.arch): TypstRelease {
  const release = RELEASES[`${platform}-${arch}`];
  if (!release) {
    throw new Failure(
      `retama-docs solo ejecuta Typst en ${Object.keys(RELEASES).join(', ')}, y esta máquina es ${platform}-${arch}`,
    );
  }
  return release;
}

/** La dirección de descarga de un archivo de Typst. */
export function releaseUrl(release: TypstRelease): string {
  return `https://github.com/typst/typst/releases/download/v${TYPST_VERSION}/${release.asset}.tar.xz`;
}

/** Descarga una dirección y devuelve sus bytes. Se puede sustituir en las pruebas. */
export type Download = (url: string) => Promise<Uint8Array>;

const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;

const download: Download = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok || !response.body) {
    throw new Failure(`no se pudo descargar Typst ${TYPST_VERSION}: el servidor respondió ${response.status}`);
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.byteLength;
    if (total > MAX_ARCHIVE_BYTES) throw new Failure(`la descarga de Typst ${TYPST_VERSION} es mayor de lo esperado`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** El SHA-256 de un fichero, o null si no existe. */
async function fileSha256(path: string): Promise<string | null> {
  try {
    return sha256(await readFile(path));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** La carpeta de caché de retama-docs: la de `XDG_CACHE_HOME`, si es absoluta, o `~/.cache`. */
export function defaultCacheDir(): string {
  const xdg = process.env.XDG_CACHE_HOME;
  return join(xdg && isAbsolute(xdg) ? xdg : join(homedir(), '.cache'), 'retama-docs');
}

// Ejecuta un programa y devuelve su código y su stderr. Si termina por una señal, como al pasar del límite de tiempo,
// o no se puede ejecutar, el fallo solo dice eso: el error de Node copiaría el stderr tal cual.
function run(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): Promise<{ code: number; stderr: string }> {
  const name = basename(command);
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd, env, timeout: 120_000, maxBuffer: 1024 * 1024 }, (error, _stdout, stderr) => {
      if (!error) resolve({ code: 0, stderr });
      else if (typeof error.code === 'number') resolve({ code: error.code, stderr });
      else if (error.signal) {
        const limit = error.killed ? ' al pasar de 120 segundos' : '';
        reject(new Failure(`${name} terminó por la señal ${error.signal}${limit}`));
      } else reject(new Failure(`no se pudo ejecutar ${name} (${String(error.code ?? 'sin código')})`));
    });
  });
}

/** Un binario de Typst y la huella que tiene que tener cada vez que se ejecuta. */
export interface Typst {
  path: string;
  sha256: string;
}

export interface EnsureOptions {
  cacheDir?: string;
  download?: Download;
  release?: TypstRelease;
}

/**
 * Devuelve el Typst fijado, con su huella comprobada. Si la caché no lo tiene o su huella no coincide, lo descarta y
 * lo descarga una vez: comprueba el archivo, lo extrae con el `tar` del sistema, porque Node no descomprime xz, y
 * comprueba el binario antes de guardarlo.
 */
export async function ensureTypst(options: EnsureOptions = {}): Promise<Typst> {
  const release = options.release ?? typstRelease();
  const dir = join(options.cacheDir ?? defaultCacheDir(), 'typst', TYPST_VERSION);
  const path = join(dir, 'typst');
  const typst = { path, sha256: release.binary };
  if ((await fileSha256(path)) === release.binary) return typst;

  await rm(path, { force: true });
  const archive = await (options.download ?? download)(releaseUrl(release));
  if (sha256(archive) !== release.archive) {
    throw new Failure(`el archivo descargado de Typst ${TYPST_VERSION} no tiene el SHA-256 fijado: no se ejecuta`);
  }
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const work = await mkdtemp(join(dir, '.descarga-'));
  try {
    await writeFile(join(work, 'typst.tar.xz'), archive);
    const member = `${release.asset}/typst`;
    const tar = await run('tar', ['-xJf', 'typst.tar.xz', '--no-same-owner', member], work, {
      PATH: process.env.PATH,
    });
    if (tar.code !== 0) throw new Failure(`no se pudo extraer Typst ${TYPST_VERSION} con tar y xz`);
    const extracted = join(work, member);
    if ((await fileSha256(extracted)) !== release.binary) {
      throw new Failure(`el binario de Typst ${TYPST_VERSION} no tiene el SHA-256 fijado: no se ejecuta`);
    }
    await chmod(extracted, 0o755);
    await rename(extracted, path);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  return typst;
}

export interface CompileOptions {
  /** La carpeta que Typst puede leer: la plantilla, el documento y sus figuras. */
  root: string;
  /** El fichero de Typst que se compila, dentro de `root`. */
  input: string;
  /** El PDF, o el patrón de las páginas PNG, como `pagina-{0p}.png`. */
  output: string;
  fontDir: string;
  /** Segundos desde 1970, para que la fecha del PDF no dependa del reloj. */
  timestamp: number;
  /** `pdf`, en PDF/UA-1, o `png`, para las páginas de referencia. */
  format: 'pdf' | 'png';
  ppi?: number;
}

export type Compiled = { ok: true } | { ok: false; messages: string[] };

const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 300;

// Quita el detalle que va entre paréntesis, llaves o corchetes, que puede venir de los datos, como los bytes de una
// figura que Typst no puede leer. Si queda alguno sin cerrar, corta la línea en él.
function withoutDetails(line: string): string {
  let previous: string;
  let current = line;
  do {
    previous = current;
    current = current.replace(/\([^()]*\)|\{[^{}]*\}|\[[^[\]]*\]/g, '…');
  } while (current !== previous);
  const cut = current.search(/[([{]/);
  return cut === -1 ? current : `${current.slice(0, cut)}…`;
}

/**
 * Los mensajes de Typst sin la carpeta temporal y sin nada de lo que cita entre acentos graves, comillas, paréntesis,
 * llaves o corchetes, que puede venir del contenido.
 */
export function cleanMessages(stderr: string, root: string): string[] {
  return stderr
    .split('\n')
    .map((line) =>
      withoutDetails(
        line
          .replaceAll(`${root}/`, '')
          .replace(/`[^`]*`/g, '`…`')
          .replace(/"[^"]*"/g, '"…"')
          .replace(/«[^»]*»/g, '«…»'),
      ).trim(),
    )
    .filter((line) => line !== '')
    .slice(0, MAX_MESSAGES)
    .map((line) => (line.length > MAX_MESSAGE_LENGTH ? `${line.slice(0, MAX_MESSAGE_LENGTH)}…` : line));
}

/**
 * Compila con Typst después de volver a comprobar su huella. Ignora las fuentes del sistema y las suyas, no ve ninguna
 * variable del entorno y, como no hay ningún paquete instalado, cualquier importación de uno lo intenta descargar y
 * deja un aviso. Cualquier salida por stderr, aviso incluido, es un fallo.
 */
export async function compile(typst: Typst, options: CompileOptions): Promise<Compiled> {
  if ((await fileSha256(typst.path)) !== typst.sha256) {
    throw new Failure(`el binario de Typst ${TYPST_VERSION} ha cambiado desde que se comprobó: no se ejecuta`);
  }
  const packages = await mkdtemp(join(options.root, '.paquetes-'));
  const args = [
    'compile',
    '--root',
    options.root,
    '--font-path',
    options.fontDir,
    '--ignore-system-fonts',
    '--ignore-embedded-fonts',
    '--package-path',
    packages,
    '--package-cache-path',
    packages,
    '--creation-timestamp',
    String(options.timestamp),
    '--diagnostic-format',
    'short',
    ...(options.format === 'pdf'
      ? ['--format', 'pdf', '--pdf-standard', 'ua-1']
      : ['--format', 'png', '--ppi', String(options.ppi ?? 72)]),
    options.input,
    options.output,
  ];
  try {
    const result = await run(typst.path, args, options.root, {});
    if (result.code === 0 && result.stderr.trim() === '') return { ok: true };
    const messages = cleanMessages(result.stderr, options.root);
    return { ok: false, messages: messages.length > 0 ? messages : [`Typst terminó con el código ${result.code}`] };
  } finally {
    await rm(packages, { recursive: true, force: true });
  }
}
