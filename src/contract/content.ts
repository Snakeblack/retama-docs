// El contenido que exporta ospec: se lee, se elige la versión de su contrato y se valida con ella. Si no es válido, no
// se usa nada de él.
import { contractVersion, isObject } from '../input/check.ts';
import { type Checked, Issues, report } from '../input/issues.ts';
import { readJson } from '../input/json.ts';
import { type ContentV1, validateContentV1 } from './v1.ts';

export type { ContentV1 } from './v1.ts';

/** Las versiones del contrato de contenido que admite esta versión de retama-docs. */
export const CONTENT_CONTRACTS = [1] as const;

/** El tamaño máximo del fichero de contenido. */
export const MAX_CONTENT_BYTES = 32 * 1024 * 1024;

export type ContentCheck = { ok: true; content: ContentV1 } | { ok: false; issues: Issues };

/** Valida un contenido ya interpretado con la versión del contrato que declara. */
export function validateContent(value: unknown): ContentCheck {
  const issues = new Issues();
  if (!isObject(value)) {
    issues.add('', 'debe ser un objeto JSON');
    return { ok: false, issues };
  }
  const version = contractVersion(value, CONTENT_CONTRACTS, 'de contenido', 'el exportador', issues);
  if (version === 1) validateContentV1(value, issues);
  return issues.empty ? { ok: true, content: value as unknown as ContentV1 } : { ok: false, issues };
}

/** Lee y valida el fichero de contenido. `name` es como se nombra el fichero en los mensajes. */
export function readContent(path: string, name: string = path): Checked<ContentV1> {
  const read = readJson(path, MAX_CONTENT_BYTES);
  if (!read.ok) return { ok: false, problems: [`${name}: ${read.message}`] };
  const checked = validateContent(read.value);
  return checked.ok ? { ok: true, value: checked.content } : { ok: false, problems: report(name, checked.issues) };
}
