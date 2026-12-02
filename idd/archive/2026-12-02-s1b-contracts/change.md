# s1b-contracts

## Intent and acceptance

Versión 1 de los contratos del contenido y del fichero de versiones, con esquemas, documentación, ejemplos y validadores propios contrastados con Ajv

Acceptance: contracts/content/v1 y contracts/versions/v1 tienen esquema JSON Schema 2020-12, documentación y ejemplos válidos y no válidos; src/contract y src/versions los validan sin paquetes de npm; las pruebas de test/contract y test/versions comprueban que el validador propio y Ajv aceptan y rechazan los mismos ejemplos, que se rechazan los bloques desconocidos, las figuras sin texto alternativo y las versiones no admitidas, y que la versión 1 de un documento no lleva cambios y las siguientes llevan de 1 a 20; pnpm lint, pnpm typecheck y pnpm test pasan

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-02T21:16:41.772Z):

> continua

Answer 1 — open-facts, user, 2026-12-02T21:22:38.574Z:

> todo lo recomendado propuesto
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `contracts/content/v1/README.md`, `contracts/content/v1/examples`, `contracts/content/v1/schema.json`, `contracts/versions/v1/README.md`, `contracts/versions/v1/examples`, `contracts/versions/v1/schema.json`, `docs/architecture/technical-baseline.md`, `docs/product/glossary.md`, `docs/roadmap.md`, `package.json`, `pnpm-lock.yaml`, `src/contract/content.ts`, `src/contract/v1.ts`, `src/input/check.ts`, `src/input/issues.ts`, `src/input/json.ts`, `src/issues.ts`, `src/json.ts`, `src/versions/v1.ts`, `src/versions/versions.ts`, `test/contract/content.test.ts`, `test/input/issues.test.ts`, `test/input/json.test.ts`, `test/json.test.ts`, `test/schemas.ts`, `test/versions/versions.test.ts`
- Work units: 3
<!-- ospec:plan:end -->

`src/issues.ts`, `src/json.ts` y `test/json.test.ts` no llegaron a existir: ese código y sus pruebas están en
`src/input/` y `test/input/`. La respuesta acepta las seis recomendaciones de las preguntas abiertas, que documentan
`contracts/content/v1/README.md` y `contracts/versions/v1/README.md`.

## Decisions

<!-- ospec:decisions:start -->
- Los esquemas expresan todas las reglas de los datos para que Ajv y el validador propio coincidan en cada ejemplo: las subsecciones y las listas anidadas tienen una definición por nivel, las tablas una rama de anyOf por número de columnas y el tamaño de una figura se mide en caracteres de base64 (2 796 204, que solo son 2 MiB si terminan en =)
- Solo dos reglas quedan fuera de los esquemas y tienen pruebas propias: la lectura del fichero (tamaño, UTF-8, JSON y claves repetidas, en src/input/json.ts) y la longitud en NFC del texto de un cambio, que cuenta el área de clientes
- Cada ejemplo no válido tiene un solo fallo; las pruebas fijan su JSON Pointer y fallan si hay un ejemplo sin su fallo esperado
- Ajv 8.20.0 (2026-04-24), la última con al menos 7 días, va solo en devDependencies y compila los esquemas con Ajv2020 en modo estricto
- Una clave repetida se detecta recorriendo el texto que ya aceptó JSON.parse y comparando las claves interpretadas, y se señala por su línea; de un JSON no válido solo se da la línea y la columna del error de V8, porque el resto de su mensaje puede citar el contenido
- La posición de una clave no admitida es la de Object.keys, que pone primero las claves que son números enteros; la documentación de los contratos lo dice
- La versión 1 de un documento no admite changes ni vacío, aunque la API del área de clientes acepta una lista vacía en la versión 1
- El código común de lectura y de fallos va en src/input/, que usan src/contract/ y src/versions/
- Prior decision (memory): TSR: Ajv solo en las pruebas -> docs/architecture/technical-baseline.md: current
- Prior decision (memory): TSR: ningún paquete de npm en los proyectos -> docs/architecture/technical-baseline.md: current
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-02T21:37:48.865Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-02T21:37:48.865Z)
- ev-3: adr-impact-declaration for adr-impact-declaration (2026-12-02T21:37:48.865Z)
- ev-4: living-doc-current for living-doc (2026-12-02T21:38:02.996Z)
<!-- ospec:evidence:end -->
