// La composición de los documentos (ADR 0001): cada documento que declara el fichero de versiones toma del contenido
// solo sus secciones permitidas, por su identificador, en el orden y con los títulos de su definición.
import type { Block, ContentV1 } from '../contract/v1.ts';
import { type Checked, pointer } from '../input/issues.ts';
import type { Change, VersionsV1 } from '../versions/v1.ts';
import { adrNumber, translateAdr } from './adr.ts';
import { type AllowedSection, DOCUMENTS, type DocumentDefinition } from './documents.ts';

export interface ComposedSection {
  /** El identificador de la sección en el contenido. */
  id: string;
  /** El título que le da la composición. */
  title: string;
  blocks: Block[];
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

/**
 * Compone los documentos que declara el fichero de versiones. Si declara uno que retama-docs no conoce, o si al
 * contenido le falta una sección obligatoria, no compone ninguno.
 */
export function compose(
  content: ContentV1,
  versions: VersionsV1,
  names: InputNames,
  definitions: readonly DocumentDefinition[] = DOCUMENTS,
): Checked<ComposedDocument[]> {
  const problems: string[] = [];
  const known = definitions.map((definition) => definition.key);
  for (const key of Object.keys(versions.documents)) {
    if (!known.includes(key)) {
      problems.push(
        `${names.versions}: ${pointer('/documents', key)}: retama-docs no conoce este documento (conoce ${known.join(', ')}): quítalo o actualiza retama-docs`,
      );
    }
  }

  const documents: ComposedDocument[] = [];
  for (const definition of definitions) {
    const declared = versions.documents[definition.key];
    if (!declared) continue;
    for (const section of definition.sections) {
      if (section.required && !Object.hasOwn(content.sections, section.id)) {
        problems.push(`${names.content}: /sections: falta la sección ${section.id}, obligatoria en ${definition.key}`);
      }
    }
    documents.push({
      key: definition.key,
      title: definition.title,
      summary: definition.summary,
      position: definition.position,
      project: versions.project,
      version: declared.version,
      date: declared.date,
      changes: declared.changes ?? [],
      sections: definition.sections.flatMap((section) => {
        if (section.adrs) return decisions(content, section);
        const source = Object.hasOwn(content.sections, section.id) ? content.sections[section.id] : undefined;
        return source ? [{ id: section.id, title: section.title, blocks: source.blocks }] : [];
      }),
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
 * contenido. Solo los ADR llevan `title`, porque es el único título que viene del contenido.
 */
export function sourceSections(document: ComposedDocument): { id: string; title?: string; blocks: Block[] }[] {
  return document.sections.flatMap((section) =>
    section.decisions
      ? section.decisions.map(({ id, title, blocks }) => ({ id, title, blocks }))
      : [{ id: section.id, blocks: section.blocks }],
  );
}
