# m3c-data

## Intent and acceptance

El documento de datos, con la clave datos-y-tratamiento: qué datos guarda el sistema, para qué se usan y quién accede, dónde y cuánto tiempo se guardan, los derechos de las personas y el glosario

Acceptance: Un fichero de versiones que declara datos-y-tratamiento genera datos-y-tratamiento.pdf con las secciones Qué datos guarda (obligatoria, data.model), Para qué se usan y quién accede (obligatoria, data.processing), Dónde y cuánto tiempo se guardan (opcional, data.storage), Derechos de las personas (opcional, data.rights) y Glosario (opcional, glossary), en ese orden, y su entrada del manifiesto lleva el título Base de datos y tratamiento de datos, el resumen Qué datos guarda el sistema y cómo los trata y la posición 5; sin una de las obligatorias la generación se detiene; el funcional, los casos de uso y la guía de usuario no cambian

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-09T20:45:34.754Z):

> A → datos: clave datos-y-tratamiento en la posición 5, fuentes en docs/client/data.md, con data.model «Qué datos guarda» (obligatoria; entidades y campos, marcando los personales), data.processing «Para qué se usan y quién accede» (obligatoria), data.storage «Dónde y cuánto tiempo se guardan» (opcional; región, proveedores que guardan datos, retención, copias, borrado), data.rights «Derechos de las personas» (opcional; consultar, corregir, exportar, borrar) y glossary «Glosario» (opcional)

Answer 1 — open-facts, user, 2026-12-09T20:46:51.193Z:

> lo recomendado (A: la estructura de data.model solo se recomienda, sin comprobarla, como en los casos de uso y la guía)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `src/compose/documents.ts`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/generate/generate.test.ts`
<!-- ospec:plan:end -->

El contenido de ejemplo describe al cliente y al pedido con una tabla cada uno, que marca los datos personales. Esa
estructura solo se recomienda y no se comprueba, como en los casos de uso y la guía.

## Decisions

<!-- ospec:decisions:start -->
- Como en m3a y m3b: las secciones de datos se añaden al contenido de ejemplo y la prueba de generación declara los cuatro documentos; sin páginas de referencia nuevas
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-09T20:47:51.425Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-09T20:47:51.425Z)
- ev-3: living-doc-current for living-doc (2026-12-09T20:48:14.383Z)
<!-- ospec:evidence:end -->
