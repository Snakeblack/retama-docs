// El fichero de versiones de un proyecto: se lee, se elige la versión de su contrato y se valida con ella. Si no es
// válido, no se usa nada de él.
import { contractVersion, isObject } from '../input/check.ts';
import { type Checked, Issues, report } from '../input/issues.ts';
import { readJson } from '../input/json.ts';
import { type VersionsV1, validateVersionsV1 } from './v1.ts';
import { type CustomDocument, type VersionsV2, type VersionsV3, validateVersionsV2 } from './v2.ts';

export type { VersionsV1 } from './v1.ts';
export type { CustomDocument, ProjectType, VersionsV2, VersionsV3 } from './v2.ts';

/** Un fichero de versiones válido, con cualquiera de las versiones de su contrato. */
export type Versions = VersionsV1 | VersionsV2 | VersionsV3;

/** Las versiones del contrato del fichero de versiones que admite esta versión de retama-docs. */
export const VERSIONS_CONTRACTS = [1, 2, 3] as const;

/** Los datos de un documento a medida, o nada si la key no declara uno. */
export function customOf(versions: Versions, key: string): CustomDocument | undefined {
  if (versions.contract === 1 || !Object.hasOwn(versions.documents, key)) return undefined;
  return versions.documents[key]?.custom;
}

/** El tamaño máximo del fichero de versiones. */
export const MAX_VERSIONS_BYTES = 1024 * 1024;

export type VersionsCheck = { ok: true; versions: Versions } | { ok: false; issues: Issues };

/** Valida un fichero de versiones ya interpretado con la versión del contrato que declara. */
export function validateVersions(value: unknown): VersionsCheck {
  const issues = new Issues();
  if (!isObject(value)) {
    issues.add('', 'debe ser un objeto JSON');
    return { ok: false, issues };
  }
  const version = contractVersion(
    value,
    VERSIONS_CONTRACTS,
    'del fichero de versiones',
    'el fichero de versiones',
    issues,
  );
  if (version === 1) validateVersionsV1(value, issues);
  if (version === 2 || version === 3) validateVersionsV2(value, issues);
  return issues.empty ? { ok: true, versions: value as unknown as Versions } : { ok: false, issues };
}

/** Lee y valida el fichero de versiones. `name` es como se nombra el fichero en los mensajes. */
export function readVersions(path: string, name: string = path): Checked<Versions> {
  const read = readJson(path, MAX_VERSIONS_BYTES);
  if (!read.ok) return { ok: false, problems: [`${name}: ${read.message}`] };
  const checked = validateVersions(read.value);
  return checked.ok ? { ok: true, value: checked.versions } : { ok: false, problems: report(name, checked.issues) };
}
