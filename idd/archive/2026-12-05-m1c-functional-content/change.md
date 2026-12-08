# m1c-functional-content

## Intent and acceptance

El documento funcional se compone con el contenido que exporta ospec content, con los identificadores definitivos de sus secciones

Acceptance: Con el contenido que exporta ospec content del área de clientes, en su v0.39.0, node src/generate.ts crea el documento funcional sin errores y con las secciones que se decidan; la composición, la base técnica y el roadmap dejan de llamar provisionales a los identificadores y cierran M1

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-05T10:16:44.430Z):

> ya esta el cambio de ospec-workflow en main, puedes empezar (M1c: Documento funcional real)

Answer 1 — open-facts, user, 2026-12-05T11:20:25.974Z:

> todas las recomendadas (es decir: 1, el funcional se queda con sus 8 secciones de S1c; 2, opción A, la procedencia se quita en la fuente, en el área de clientes, fuera de las secciones marcadas; 3, el área de clientes reescribe sus secciones marcadas para quien lea el funcional, en el mismo cambio; M1c se cierra tras comprobar el PDF con el contenido limpio)

Answer 2 — abandon, user-unverified, 2026-12-05T12:32:07.682Z:

> A entonces (a la opción A: abandonar m1c-functional-content y abrir m1c-functional-docs como docs con las mismas respuestas)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/architecture/technical-baseline.md`, `docs/product/glossary.md`, `docs/roadmap.md`, `src/compose/documents.ts`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El contenido real del área de clientes no se versiona en retama-docs, que va a ser público: la revisión usa una exportación local y las pruebas siguen con el ejemplo ficticio
- La base técnica dice cómo se exporta (ospec content, desde ospec 2.192.0) y que ospec valida con una copia de contracts/content/v1, así que un cambio de la v1 o una v2 se avisa a ospec-workflow
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
<!-- ospec:evidence:end -->
