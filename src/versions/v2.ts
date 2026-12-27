// Las versiones 2 y 3 comparten la validación. Añaden a la versión 1
// el tipo de proyecto y los datos de los documentos a medida, y comparte con ella el resto de las reglas. Ningún mensaje
// copia un valor del fichero.
import { checkFields, isObject, isWhole, type Json } from '../input/check.ts';
import { type Issues, pointer } from '../input/issues.ts';
import { type DocumentVersion, isTrimmed, trimmedRule, validateVersionsFile } from './v1.ts';

/** Los tipos de proyecto. Cada uno tiene su mínimo recomendado de documentos. */
export const PROJECT_TYPES = ['web-app', 'desktop-app', 'landing-cms', 'automation', 'seo-analytics'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

/** Lo que el área de clientes guarda de un documento a medida, que retama-docs no conoce. */
export interface CustomDocument {
  title: string;
  summary: string;
  /** El orden en el área de clientes, de 0 a 999. */
  position: number;
}

export interface DocumentVersionV2 extends DocumentVersion {
  /** Solo en un documento a medida. */
  custom?: CustomDocument;
}

export interface VersionsV2 {
  contract: 2;
  project: string;
  type: ProjectType;
  documents: Record<string, DocumentVersionV2>;
}

export interface VersionsV3 extends Omit<VersionsV2, 'contract' | 'documents'> {
  contract: 3;
  documents: Record<string, DocumentVersionV2 & { reviewedSha256: string }>;
}

const MAX = { title: 100, summary: 200, position: 999 } as const;

function custom(value: unknown, path: string, issues: Issues): void {
  if (!isObject(value)) {
    issues.add(path, 'debe ser un objeto con title, summary y position');
    return;
  }
  checkFields(value, path, ['title', 'summary', 'position'], [], issues);
  if (Object.hasOwn(value, 'title') && !isTrimmed(value.title, MAX.title)) {
    issues.add(pointer(path, 'title'), trimmedRule(MAX.title));
  }
  if (Object.hasOwn(value, 'summary') && !isTrimmed(value.summary, MAX.summary)) {
    issues.add(pointer(path, 'summary'), trimmedRule(MAX.summary));
  }
  if (Object.hasOwn(value, 'position') && !isWhole(value.position, 0, MAX.position)) {
    issues.add(pointer(path, 'position'), `debe ser un entero de 0 a ${MAX.position}`);
  }
}

/** Valida un fichero de versiones que ya declara la versión 2 o 3 del contrato. */
export function validateVersionsV2(file: Json, issues: Issues): void {
  const reviewed = file.contract === 3;
  if (Object.hasOwn(file, 'type') && !(typeof file.type === 'string' && PROJECT_TYPES.some((t) => t === file.type))) {
    issues.add('/type', `debe ser ${PROJECT_TYPES.join(', ')}`);
  }
  validateVersionsFile(file, ['contract', 'project', 'type', 'documents'], issues, {
    names: reviewed ? ['custom', 'reviewedSha256'] : ['custom'],
    check(document, path, documentIssues) {
      if (
        reviewed &&
        !(
          Object.hasOwn(document, 'reviewedSha256') &&
          typeof document.reviewedSha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(document.reviewedSha256)
        )
      ) {
        documentIssues.add(
          pointer(path, 'reviewedSha256'),
          'indica la huella de la revisión con 64 cifras hexadecimales en minúscula',
        );
      }
      if (Object.hasOwn(document, 'custom')) custom(document.custom, pointer(path, 'custom'), documentIssues);
    },
  });
}
