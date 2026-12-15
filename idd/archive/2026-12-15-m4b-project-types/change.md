# m4b-project-types

## Intent and acceptance

Versión 2 del contrato del fichero de versiones con el tipo de proyecto y los documentos a medida; la generación avisa si falta un documento del mínimo recomendado y la publicación comprueba los documentos a medida con su declaración

Acceptance: Un fichero de versiones con contract 2 declara el tipo de proyecto y documentos a medida con sus secciones; generate compone y crea sus PDF, avisa sin fallar por cada documento del mínimo recomendado que falta, publish comprueba cada documento a medida con el fichero de versiones, y los ficheros con contract 1 se siguen admitiendo igual

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-15T00:07:03.011Z):

> continua (siguiente hito del roadmap: M4b. Tipos de proyecto y documentos a medida)

Answer 1 — open-facts, user, 2026-12-15T00:10:37.682Z:

> todas las recomendadas: 1A secciones custom.<key>.* en orden del contenido con título de la fuente, al menos una; 2 type obligatorio en v2 (web-app, desktop-app, landing-cms, automation, seo-analytics) y custom {title 1-100, summary 1-200, position 0-999} dentro de la entrada; 3 key a medida no puede ser del catálogo y posición no repetida entre los documentos del proyecto; 4 v1 igual sin avisos y tope de 20 entre todos; 5 una línea de aviso por documento que falta en la salida de error de generate, sin avisar los condicionales; 6 un documento a medida sin secciones detiene la generación y publish compara title, summary y position con el fichero de versiones

Answer 2 — adr-amend-or-contradict, user-unverified, 2026-12-15T00:10:52.112Z:

> todas las recomendadas (la pregunta 1, opción A, decía que modifica el ADR 0001)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `CHANGELOG.md`, `contracts/versions/v1/README.md`, `contracts/versions/v2/README.md`, `contracts/versions/v2/schema.json`, `docs/adoption.md`, `docs/architecture/decisions/0009-custom-documents-take-their-own-sections.md`, `docs/architecture/technical-baseline.md`, `src/artifact/declared.ts`, `src/compose/compose.ts`, `src/compose/documents.ts`, `src/compose/minimum.ts`, `src/generate.ts`, `src/publish.ts`, `src/publish/declared.ts`, `src/render/render.ts`, `src/versions/v1.ts`, `src/versions/v2.ts`, `src/versions/versions.ts`
- Work units: 3
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- Las reglas de los documentos a medida (custom en uno de los seis, key desconocida, posición repetida) están en src/artifact/declared.ts, que usan la composición y la publicación
- Una posición a medida no puede repetir la de ninguno de los seis, aunque el fichero no lo declare, para que declararlo después no rompa la generación
- El ejemplo no válido unsupported-contract de la v1 pasa a contract 3, porque la 2 ya se admite
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-15T00:18:56.365Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-15T00:18:56.365Z)
- ev-3: adr-impact-declaration for adr-impact-declaration (2026-12-15T00:18:56.365Z)
- ev-4: migration-test for migration-compat-and-test (2026-12-15T00:19:12.453Z)
- ev-5: frozen-review for trust-review (2026-12-15T00:22:02.119Z, subagent-stop)
- ev-6: living-doc-current for living-doc (2026-12-15T00:22:06.952Z)
<!-- ospec:evidence:end -->
