// Compara el manifiesto del artefacto, que crea el job que genera, con lo que ese job no puede cambiar: el catálogo de
// esta versión de retama-docs y el fichero de versiones del proyecto, con sus documentos a medida. Los mensajes no
// copian ningún valor del artefacto.
import { isDeepStrictEqual } from 'node:util';
import { CATALOG, type CatalogEntry } from '../artifact/catalog.ts';
import { declaredDocuments } from '../artifact/declared.ts';
import type { ManifestDocument } from '../artifact/manifest.ts';
import { pointer } from '../input/issues.ts';
import type { Versions } from '../versions/versions.ts';

const LISTED: readonly CatalogEntry[] = Object.values(CATALOG);
const SAME_VERSION = 'genera y publica con la misma versión';

/**
 * Comprueba que el artefacto trae los documentos que declara el proyecto, ni uno más ni uno menos, con los datos del
 * catálogo o, si son a medida, con los que declara el proyecto, y con la versión y los cambios declarados. El fichero de
 * versiones cumple las mismas reglas que al generar. `names` son los dos ficheros como se nombran en los mensajes.
 */
export function checkDeclared(
  documents: readonly ManifestDocument[],
  versions: Versions,
  names: { manifest: string; versions: string },
): string[] {
  const declared = declaredDocuments(versions, LISTED, names.versions);
  const problems: string[] = [];
  documents.forEach((document, index) => {
    const add = (field: string, message: string): void => {
      problems.push(`${names.manifest}: ${pointer(pointer('/documents', index), field)}: ${message}`);
    };
    const found = declared.documents.find(({ entry }) => entry.key === document.key);
    if (!found) {
      // Un documento que el fichero declara pero no se puede resolver ya tiene su fallo en el del fichero.
      if (Object.hasOwn(versions.documents, document.key)) return;
      const listed = LISTED.some((entry) => entry.key === document.key);
      add(
        'key',
        listed
          ? `${names.versions} no declara este documento`
          : `no es un documento del catálogo de retama-docs ni uno a medida que declare ${names.versions}`,
      );
      return;
    }
    const { entry, known } = found;
    for (const field of ['title', 'summary', 'position'] as const) {
      if (document[field] !== entry[field]) {
        add(
          field,
          known ? `no es el del catálogo de retama-docs: ${SAME_VERSION}` : `no es el que declara ${names.versions}`,
        );
      }
    }
    const reviewed = versions.contract === 3 ? versions.documents[entry.key]?.reviewedSha256 : undefined;
    if (document.reviewedSha256 !== reviewed) add('reviewedSha256', 'la revisión no coincide con la del proyecto');
    const version = versions.documents[entry.key];
    if (!version) return;
    if (document.version !== version.version) add('version', `no es la que declara ${names.versions}`);
    else if (!isDeepStrictEqual(document.changes, version.changes)) {
      add('changes', `no son los que declara ${names.versions}`);
    }
  });
  const received = new Set(documents.map((document) => document.key));
  for (const { entry } of declared.documents) {
    if (!received.has(entry.key)) {
      problems.push(`${names.versions}: ${pointer('/documents', entry.key)}: el artefacto no trae este documento`);
    }
  }
  return [...declared.problems, ...problems];
}
