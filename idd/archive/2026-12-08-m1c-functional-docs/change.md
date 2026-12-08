# m1c-functional-docs

## Intent and acceptance

El documento funcional se compone con el contenido que exporta ospec content, con los identificadores definitivos de sus secciones

Acceptance: Con el contenido que exporta ospec content del área de clientes, ya limpio de notas internas, node src/generate.ts crea el documento funcional sin errores con sus 8 secciones; la composición, la base técnica, el roadmap y el glosario dejan de llamar provisionales a los identificadores y cierran M1

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-05T12:31:54.673Z):

> A entonces (sustituye a m1c-functional-content, abierto con: ya esta el cambio de ospec-workflow en main, puedes empezar)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/architecture/technical-baseline.md`, `docs/product/glossary.md`, `docs/roadmap.md`, `src/compose/documents.ts`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El contenido real del área de clientes no se versiona en retama-docs, que va a ser público: la revisión usa una exportación local y las pruebas siguen con el ejemplo ficticio
- La base técnica dice cómo se exporta (ospec content, desde ospec 2.192.0) y que ospec valida con una copia de contracts/content/v1, así que un cambio de la v1 o una v2 se avisa a ospec-workflow
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-08T00:35:15.411Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-08T00:35:15.411Z)
- ev-3: check-run for checks-pass (2026-12-08T01:27:27.182Z)
- ev-4: adr-impact-declaration for adr-impact-declaration (2026-12-08T01:27:27.182Z)
- ev-5: check-run for checks-pass (2026-12-08T01:27:39.063Z)
- ev-6: adr-impact-declaration for adr-impact-declaration (2026-12-08T01:27:39.063Z)
- ev-7: living-doc-current for living-doc (2026-12-08T01:27:39.162Z)
<!-- ospec:evidence:end -->

### Comprobación con el contenido real

El área de clientes quitó la procedencia y la jerga interna de sus secciones marcadas en su v0.43.1. `ospec content`
2.192.1 sobre esa versión da 20 secciones, y `node src/generate.ts` crea sin errores el documento funcional, de 5
páginas y etiquetado. Lleva 7 de las 8 secciones permitidas: el área de clientes no tiene sección de usuarios, y
`brief.users`, que es opcional, se omite.
