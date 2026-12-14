// Compara el manifiesto del artefacto, que crea el job que genera, con lo que ese job no puede cambiar: el catálogo de
// esta versión de retama-docs y el fichero de versiones del proyecto. Los mensajes no copian ningún valor del artefacto.
import { isDeepStrictEqual } from 'node:util';
import { CATALOG, type CatalogEntry } from '../artifact/catalog.ts';
import type { ManifestDocument } from '../artifact/manifest.ts';
import { pointer } from '../input/issues.ts';
import type { VersionsV1 } from '../versions/v1.ts';

const LISTED: readonly CatalogEntry[] = Object.values(CATALOG);
const SAME_VERSION = 'genera y publica con la misma versión';

/**
 * Comprueba que el artefacto trae los documentos que declara el proyecto, ni uno más ni uno menos, con los datos del
 * catálogo y con la versión y los cambios declarados. `names` son los dos ficheros como se nombran en los mensajes.
 */
export function checkDeclared(
  documents: readonly ManifestDocument[],
  versions: VersionsV1,
  names: { manifest: string; versions: string },
): string[] {
  const problems: string[] = [];
  documents.forEach((document, index) => {
    const add = (field: string, message: string): void => {
      problems.push(`${names.manifest}: ${pointer(pointer('/documents', index), field)}: ${message}`);
    };
    const listed = LISTED.find((entry) => entry.key === document.key);
    if (!listed) {
      add('key', `no es un documento del catálogo de retama-docs: ${SAME_VERSION}`);
      return;
    }
    for (const field of ['title', 'summary', 'position'] as const) {
      if (document[field] !== listed[field]) add(field, `no es el del catálogo de retama-docs: ${SAME_VERSION}`);
    }
    const declared = versions.documents[listed.key];
    if (!declared) {
      add('key', `${names.versions} no declara este documento`);
      return;
    }
    if (document.version !== declared.version) add('version', `no es la que declara ${names.versions}`);
    else if (!isDeepStrictEqual(document.changes, declared.changes)) {
      add('changes', `no son los que declara ${names.versions}`);
    }
  });
  const received = new Set(documents.map((document) => document.key));
  for (const key of Object.keys(versions.documents)) {
    if (!received.has(key)) {
      problems.push(`${names.versions}: ${pointer('/documents', key)}: el artefacto no trae este documento`);
    }
  }
  return problems;
}
