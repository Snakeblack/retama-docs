// Artefactos inventados para las pruebas de publicación: PDF mínimos y su manifiesto, como los deja el job que genera.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG } from '../../src/artifact/catalog.ts';
import { type Manifest, manifestEntry } from '../../src/artifact/manifest.ts';
import type { Change } from '../../src/versions/v1.ts';
import type { CustomDocument } from '../../src/versions/v2.ts';

export interface FakeDocument {
  key: string;
  version: number;
  changes?: Change[];
  /** Un documento a medida: el fichero de versiones pasa a la versión 2 de su contrato. */
  custom?: CustomDocument;
}

/** Un PDF mínimo: solo tiene que empezar como un PDF. */
export function fakePdf(key: string): Buffer {
  return Buffer.from(`%PDF-1.7\n% ${key}\n%%EOF\n`, 'latin1');
}

// Los cambios de un documento: los suyos o, desde la versión 2, uno de prueba.
function changesOf(document: FakeDocument): Change[] {
  if (document.changes) return document.changes;
  return document.version > 1 ? [{ text: 'Cambio de prueba.', kind: 'product', by: 'client' }] : [];
}

/** Escribe el fichero de versiones del proyecto que declara esos documentos. */
export function writeVersions(path: string, documents: FakeDocument[]): void {
  const declared = documents.map((document) => {
    const changes = changesOf(document);
    const version = {
      version: document.version,
      date: '2026-12-14',
      ...(changes.length > 0 ? { changes } : {}),
      ...(document.custom ? { custom: document.custom } : {}),
    };
    return [document.key, version];
  });
  const custom = documents.some((document) => document.custom);
  const file = {
    contract: custom ? 2 : 1,
    project: 'Proyecto de prueba',
    ...(custom ? { type: 'web-app' } : {}),
    documents: Object.fromEntries(declared),
  };
  writeFileSync(path, `${JSON.stringify(file, null, 2)}\n`);
}

/** Escribe un artefacto con sus PDF y su manifiesto en una carpeta nueva, y devuelve el manifiesto. */
export function writeArtifact(dir: string, documents: FakeDocument[]): Manifest {
  mkdirSync(dir, { recursive: true });
  const manifest: Manifest = {
    manifest: 1,
    documents: documents.map((document, index) => {
      const pdf = fakePdf(document.key);
      writeFileSync(join(dir, `${document.key}.pdf`), pdf);
      const listed = (document.custom && { key: document.key, ...document.custom }) ??
        Object.values(CATALOG).find((entry) => entry.key === document.key) ?? {
          key: document.key,
          title: `Documento ${index + 1}`,
          summary: 'Un documento de prueba',
          position: index + 1,
        };
      return manifestEntry({ ...listed, version: document.version, changes: changesOf(document) }, pdf);
    }),
  };
  writeManifest(dir, manifest);
  return manifest;
}

/** Sustituye el manifiesto de un artefacto. */
export function writeManifest(dir: string, manifest: unknown): void {
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}
