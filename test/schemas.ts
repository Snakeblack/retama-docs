// Lo que comparten las pruebas de los contratos: el validador de Ajv de cada esquema y sus ejemplos.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { parseJson } from '../src/input/json.ts';

const contracts = join(import.meta.dirname, '..', 'contracts');

/** El validador de Ajv, en modo estricto, del esquema de un contrato, como `content/v1`. */
export function schemaValidator(contract: string): (value: unknown) => boolean {
  const schema = JSON.parse(readFileSync(join(contracts, contract, 'schema.json'), 'utf8')) as object;
  const validate = new Ajv2020({ strict: true }).compile(schema);
  return (value) => validate(value);
}

/** Los ejemplos válidos o no válidos de un contrato, leídos como los lee retama-docs, por su nombre sin `.json`. */
export function examples(contract: string, kind: 'valid' | 'invalid'): { name: string; value: unknown }[] {
  const dir = join(contracts, contract, 'examples', kind);
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => {
      const read = parseJson(readFileSync(join(dir, file)), Number.MAX_SAFE_INTEGER);
      if (!read.ok) throw new Error(`${file}: ${read.message}`);
      return { name: file.slice(0, -'.json'.length), value: read.value };
    });
}
