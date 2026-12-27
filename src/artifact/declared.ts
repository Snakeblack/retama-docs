// Los documentos que declara el fichero de versiones, con lo que el área de clientes guarda de cada uno: los de
// retama-docs, con los datos de su catálogo, y los a medida, con los que declara el proyecto. Lo usan la composición y la
// publicación, para que las dos apliquen las mismas reglas. Los mensajes no copian ningún valor del fichero.
import { pointer } from '../input/issues.ts';
import { customOf, type Versions } from '../versions/versions.ts';
import type { CatalogEntry } from './catalog.ts';

/** Un documento declarado: uno de los que conoce retama-docs, con su definición, o uno a medida, sin ella. */
export interface Declared<T extends CatalogEntry> {
  entry: CatalogEntry;
  /** Falta en un documento a medida. */
  known?: T;
}

/**
 * Resuelve los documentos que declara `versions` con los que conoce retama-docs (`known`): primero estos, en su orden,
 * y después los a medida, en el del fichero. Un documento que no se puede resolver no está en `documents` y deja su
 * fallo en `problems`. `name` es como se nombra el fichero de versiones en los mensajes.
 */
export function declaredDocuments<T extends CatalogEntry>(
  versions: Versions,
  known: readonly T[],
  name: string,
): { documents: Declared<T>[]; problems: string[] } {
  const problems: string[] = [];
  const documents: Declared<T>[] = [];
  for (const definition of known) {
    if (Object.hasOwn(versions.documents, definition.key) && !customOf(versions, definition.key)) {
      documents.push({ entry: definition, known: definition });
    }
  }
  const knownKeys = known.map((entry) => entry.key);
  const reserved = new Set(known.map((entry) => entry.position));
  const custom: CatalogEntry[] = [];
  for (const key of Object.keys(versions.documents)) {
    const at = pointer('/documents', key);
    const data = customOf(versions, key);
    if (knownKeys.includes(key)) {
      if (data) {
        problems.push(
          `${name}: ${pointer(at, 'custom')}: es un documento de retama-docs, que da su título, su resumen y su posición: quita custom`,
        );
      }
    } else if (!data) {
      const fix =
        versions.contract !== 1
          ? 'quítalo, actualiza retama-docs o, si es a medida, dale custom'
          : 'quítalo o actualiza retama-docs';
      problems.push(`${name}: ${at}: retama-docs no conoce este documento (conoce ${knownKeys.join(', ')}): ${fix}`);
    } else {
      const clash = custom.find((other) => other.position === data.position);
      const repeated = reserved.has(data.position)
        ? 'repite la posición de uno de los documentos de retama-docs'
        : clash && `repite la posición de ${clash.key}`;
      if (repeated) problems.push(`${name}: ${pointer(pointer(at, 'custom'), 'position')}: ${repeated}`);
      const entry = { key, title: data.title, summary: data.summary, position: data.position };
      custom.push(entry);
      documents.push({ entry });
    }
  }
  return { documents, problems };
}
