import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { ComposedDocument } from './compose/compose.ts';

const generator: string = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

// El orden de las propiedades del JSON no cambia lo que se lee. El de las listas sí.
function ordered(_key: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const object = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(object)
      .sort()
      .map((key) => [key, object[key]]),
  );
}

export function reviewHash(document: ComposedDocument): string {
  return createHash('sha256').update(JSON.stringify({ generator, document }, ordered)).digest('hex');
}
