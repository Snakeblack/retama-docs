# m3a-use-cases

## Intent and acceptance

El documento de casos de uso, con la clave casos-de-uso: los actores, los casos de uso y el glosario del proyecto

Acceptance: Un fichero de versiones que declara casos-de-uso genera casos-de-uso.pdf con las secciones Actores (opcional, scope.actors), Casos de uso (obligatoria, use-cases) y Glosario (opcional, glossary), en ese orden, y su entrada del manifiesto lleva el título Casos de uso, el resumen Cómo usa el sistema cada actor y la posición 3; sin use-cases la generación se detiene; el documento funcional no cambia

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-09T02:10:23.030Z):

> lo recomendado → casos de uso: clave casos-de-uso en la posición 3, con scope.actors «Actores» (opcional, la misma del funcional), use-cases «Casos de uso» (obligatoria, en docs/client/use-cases.md, una subsección por caso: actor, cuándo empieza, pasos, alternativas y resultado) y glossary «Glosario» (opcional)

Answer 1 — open-facts, user, 2026-12-09T02:12:24.488Z:

> lo recomendado (A: la subsección por caso es solo la guía para escribir use-cases; retama-docs admite cualquier bloque, como en el resto de secciones)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `src/compose/compose.ts`, `src/compose/documents.ts`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/generate/generate.test.ts`
<!-- ospec:plan:end -->

`src/compose/compose.ts` no cambia: ya detiene la composición cuando falta una sección obligatoria, y las pruebas nuevas
lo comprueban con `use-cases`. La prueba del documento desconocido usa ahora `documento-desconocido`, porque
`guia-de-usuario` será un documento de M3b.

## Decisions

<!-- ospec:decisions:start -->
- La sección use-cases se añade al contenido de ejemplo del funcional y una prueba de generación declara los dos documentos; no hay páginas de referencia nuevas, porque la plantilla no cambia y las del funcional prueban que su documento sigue igual
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-09T02:14:34.699Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-09T02:14:34.699Z)
- ev-3: living-doc-current for living-doc (2026-12-09T02:14:43.477Z)
<!-- ospec:evidence:end -->
