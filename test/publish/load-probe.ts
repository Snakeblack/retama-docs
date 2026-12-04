// Carga un módulo y escribe en stdout, como JSON, lo que se ha cargado con él: cada URL que resuelve Node y los módulos
// internos de Node. Lo usan las pruebas de límites de la entrada de publicación.
//
//   node test/publish/load-probe.ts <módulo>
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const internals = (): string[] => (process as unknown as { moduleLoadList: string[] }).moduleLoadList;

const loaded: string[] = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    loaded.push(result.url);
    return result;
  },
});
const before = new Set(internals());
await import(pathToFileURL(resolve(process.argv[2] ?? '')).href);
const internal = internals().filter((name) => !before.has(name));
process.stdout.write(JSON.stringify({ loaded, internal }));
