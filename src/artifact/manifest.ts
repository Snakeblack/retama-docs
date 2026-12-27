// El manifiesto del artefacto que pasa del job que genera al que publica: un PDF por documento y los datos que necesita
// la API del área de clientes para publicarlo. El job que publica lo vuelve a validar sin fiarse de él (ADR 0006).
import { createHash } from 'node:crypto';
import type { Change } from '../versions/v1.ts';

export const MANIFEST_FILE = 'manifest.json';

/** El tamaño máximo de un PDF, el que admite el área de clientes. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export interface ManifestDocument {
  key: string;
  title: string;
  summary: string;
  position: number;
  version: number;
  /** Solo desde la versión 2. */
  changes?: Change[];
  /** El nombre del PDF en la carpeta del artefacto. */
  file: string;
  bytes: number;
  /** SHA-256 del PDF, en hexadecimal. */
  sha256: string;
  /** Huella del contenido revisado, solo con el contrato 3 de versiones. */
  reviewedSha256?: string;
}

export interface Manifest {
  manifest: 1;
  documents: ManifestDocument[];
}

export interface PublishedFields {
  key: string;
  title: string;
  summary: string;
  position: number;
  version: number;
  changes: Change[];
}

/** La entrada del manifiesto de un documento y su PDF. */
export function manifestEntry(document: PublishedFields, pdf: Uint8Array): ManifestDocument {
  return {
    key: document.key,
    title: document.title,
    summary: document.summary,
    position: document.position,
    version: document.version,
    ...(document.changes.length > 0 ? { changes: document.changes } : {}),
    file: `${document.key}.pdf`,
    bytes: pdf.byteLength,
    sha256: createHash('sha256').update(pdf).digest('hex'),
  };
}
