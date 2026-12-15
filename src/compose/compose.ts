// La composición de los documentos (ADR 0001 y 0009): cada documento de retama-docs que declara el fichero de versiones
// toma del contenido solo sus secciones permitidas, por su identificador, en el orden y con los títulos de su
// definición. Un documento a medida toma solo las secciones `custom.<key>.*`, en el orden del contenido y con el título
// de su fuente.
import { declaredDocuments } from '../artifact/declared.ts';
import type { Block, ContentV1 } from '../contract/v1.ts';
import type { Checked } from '../input/issues.ts';
import type { Change } from '../versions/v1.ts';
import type { Versions } from '../versions/versions.ts';
import { adrNumber, translateAdr } from './adr.ts';
import { type AllowedSection, DOCUMENTS, type DocumentDefinition } from './documents.ts';

export interface ComposedSection {
  /** El identificador de la sección en el contenido. */
  id: string;
  /** El título que le da la composición. */
  title: string;
  blocks: Block[];
  /** El título viene del contenido, como en una sección de un documento a medida. */
  fromSource?: true;
  /**
   * Los ADR de un grupo, como «Decisiones de arquitectura», cada uno con el identificador de su sección en el
   * contenido. El grupo no tiene bloques propios.
   */
  decisions?: ComposedSection[];
}

export interface ComposedDocument {
  key: string;
  title: string;
  summary: string;
  position: number;
  /** Un documento a medida, cuyo título viene del fichero de versiones. */
  custom?: true;
  /** El nombre del proyecto que ve el cliente. */
  project: string;
  version: number;
  /** AAAA-MM-DD. */
  date: string;
  /** Vacío en la versión 1. */
  changes: Change[];
  sections: ComposedSection[];
}

/** Cómo se nombran los ficheros de entrada en los mensajes. */
export interface InputNames {
  content: string;
  versions: string;
}

/** El prefijo de las secciones de un documento a medida. */
export function customPrefix(key: string): string {
  return `custom.${key}.`;
}

/**
 * Compone los documentos que declara el fichero de versiones. Si declara uno que retama-docs no conoce y no es a medida,
 * si al contenido le falta una sección obligatoria o si un documento a medida no tiene ninguna, no compone ninguno.
 */
export function compose(
  content: ContentV1,
  versions: Versions,
  names: InputNames,
  definitions: readonly DocumentDefinition[] = DOCUMENTS,
): Checked<ComposedDocument[]> {
  const declared = declaredDocuments(versions, definitions, names.versions);
  const problems = [...declared.problems];
  const documents: ComposedDocument[] = [];
  for (const { entry, known: definition } of declared.documents) {
    const version = versions.documents[entry.key];
    if (!version) continue;
    let sections: ComposedSection[];
    if (definition) {
      for (const section of definition.sections) {
        if (section.required && !Object.hasOwn(content.sections, section.id)) {
          problems.push(
            `${names.content}: /sections: falta la sección ${section.id}, obligatoria en ${definition.key}`,
          );
        }
      }
      sections = definition.sections.flatMap((section) => {
        if (section.adrs) return decisions(content, section);
        const source = Object.hasOwn(content.sections, section.id) ? content.sections[section.id] : undefined;
        return source ? [{ id: section.id, title: section.title, blocks: source.blocks }] : [];
      });
    } else {
      const prefix = customPrefix(entry.key);
      sections = Object.entries(content.sections)
        .filter(([id]) => id.startsWith(prefix))
        .map(([id, source]) => ({ id, title: source.title, blocks: source.blocks, fromSource: true }));
      if (sections.length === 0) {
        problems.push(
          `${names.content}: /sections: el documento a medida ${entry.key} no tiene ninguna sección ${prefix}*: necesita al menos una`,
        );
      }
    }
    documents.push({
      key: entry.key,
      title: entry.title,
      summary: entry.summary,
      position: entry.position,
      ...(definition ? {} : { custom: true }),
      project: versions.project,
      version: version.version,
      date: version.date,
      changes: version.changes ?? [],
      sections,
    });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: documents };
}

// El grupo de los ADR del contenido, en orden de número, o nada si no hay ninguno. Solo entran los identificadores de
// ospec, `adr.NNNN`.
function decisions(content: ContentV1, group: AllowedSection): ComposedSection[] {
  const found = Object.keys(content.sections)
    .map((id) => ({ id, number: adrNumber(id) }))
    .filter((adr): adr is { id: string; number: number } => adr.number !== undefined)
    .sort((a, b) => a.number - b.number)
    .flatMap(({ id, number }) => {
      const source = content.sections[id];
      return source ? [{ id, ...translateAdr(number, source) }] : [];
    });
  return found.length > 0 ? [{ id: group.id, title: group.title, blocks: [], decisions: found }] : [];
}

/**
 * Las secciones del contenido que lleva un documento, con las de cada grupo de ADR, para comprobarlas donde están en el
 * contenido. Solo llevan `title` los ADR y las secciones de un documento a medida, cuyo título viene del contenido.
 */
export function sourceSections(document: ComposedDocument): { id: string; title?: string; blocks: Block[] }[] {
  return document.sections.flatMap((section) => {
    if (section.decisions) return section.decisions.map(({ id, title, blocks }) => ({ id, title, blocks }));
    const { id, title, blocks } = section;
    return [section.fromSource ? { id, title, blocks } : { id, blocks }];
  });
}
