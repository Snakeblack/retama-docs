# m3e-psa

## Intent and acceptance

El PSA, con la clave psa: la arquitectura de negocio, de aplicaciones, de datos y de infraestructura, las integraciones, cómo colaboran las piezas, las tecnologías, los patrones y los estándares, las decisiones de arquitectura del proyecto y el glosario; sus diagramas son figuras PNG ya hechas

Acceptance: Un fichero de versiones que declara psa genera psa.pdf con las secciones Arquitectura de negocio (opcional, psa.business), Aplicaciones y componentes (obligatoria, psa.applications), Arquitectura de datos (opcional, psa.data), Infraestructura (opcional, psa.infrastructure), Integraciones (opcional, psa.integrations), Cómo colaboran las piezas (opcional, psa.collaboration), Tecnologías, patrones y estándares (obligatoria, psa.technology), Decisiones de arquitectura (opcional, con los ADR del contenido, adr.NNNN) y Glosario (opcional, glossary), en ese orden, y su entrada del manifiesto lleva el título Planificación técnica (PSA), el resumen La planificación técnica inicial: arquitectura, diagramas y tecnologías y la posición 2; sin una de las obligatorias la generación se detiene; ninguna otra sección llega al PSA; los otros cinco documentos no cambian

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-10T08:07:38.666Z):

> continua. Diagramas del PSA: PNG ya hechos (Recomendado). Secciones del PSA: Lo anterior más los ADR (psa.business, psa.applications obligatoria con el diagrama de componentes, psa.data, psa.infrastructure, psa.integrations, psa.collaboration, psa.technology obligatoria y glossary, y al final «Decisiones de arquitectura» con cada ADR aceptado o sustituido entero, adr.NNNN, por número). Título: Planificación técnica (PSA)

Answer 1 — open-facts, user, 2026-12-10T08:15:22.878Z:

> todas las recomendadas, con incisos, el documento integramente debe estar en español si el cliente lo es, menos algunos tecnicismos que puedan estar en ingles, Enumerar los ADR por orden pero sin necesidad de poner 000x ceros delante, debe quedar claro para el cliente

Answer 2 — user-decision, user, 2026-12-10T08:24:49.556Z:

> lo recomendado (A: retama-docs traduce la forma fija de los ADR de ospec al componer el PSA, con el título «ADR 4. Título» sin el número automático de la plantilla)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `contracts/content/v1/README.md`, `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `docs/product/functional-scope.md`, `docs/roadmap.md`, `src/compose/adr.ts`, `src/compose/compose.ts`, `src/compose/documents.ts`, `src/render/dates.ts`, `src/render/figures.ts`, `src/render/render.ts`, `templates/retama.typ`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/generate/generate.test.ts`, `test/render/figures.test.ts`, `test/render/render.test.ts`
<!-- ospec:plan:end -->

El contenido de ejemplo describe el portal de pedidos con un diagrama de componentes en PNG, dibujado aparte y sin
metadatos, y tres ADR con la forma exacta que exporta ospec, uno de ellos sustituido por otro. La traducción de esa
forma va en `src/compose/adr.ts` y no cambia la estructura del ADR, así que los fallos de caracteres y de figuras
señalan su sitio en el contenido (`/sections/adr.NNNN/...`). La fecha en letra pasa a `src/render/dates.ts` para que
la composición no dependa del render. La plantilla titula los ADR sin su número automático, porque no coincidiría con
el del ADR cuando falta alguno, y da al nivel 5 el estilo del 4. Las páginas de referencia del funcional no cambian.

## Decisions

<!-- ospec:decisions:start -->
- Los ADR entran como un grupo: el PSA permite cada adr.NNNN, en orden de número, como subsección de «Decisiones de arquitectura» con su propio título
- Los diagramas son figuras PNG o JPEG ya hechas: el contrato v1 no cambia y el SVG queda para otra versión del contrato
- retama-docs traduce al componer el PSA la forma fija de los ADR de ospec: el título «NNNN. Título» pasa a «ADR N. Título» sin el número automático de la plantilla, la cabecera Status, Date, Evidence y Check, los seis títulos de su plantilla y las menciones ADR NNNN del texto; lo que no reconoce queda como llega
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-10T08:32:45.278Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-10T08:32:45.278Z)
- ev-3: migration-test for migration-compat-and-test (2026-12-10T08:33:03.187Z)
- ev-4: frozen-review for trust-review (2026-12-10T08:35:22.616Z, subagent-stop)
- ev-5: check-run for checks-pass (2026-12-10T08:35:59.205Z)
- ev-6: adr-impact-declaration for adr-impact-declaration (2026-12-10T08:35:59.205Z)
- ev-7: migration-test for migration-compat-and-test (2026-12-10T08:36:08.347Z)
- ev-8: check-run for checks-pass (2026-12-10T08:36:10.610Z)
- ev-9: adr-impact-declaration for adr-impact-declaration (2026-12-10T08:36:10.610Z)
- ev-10: living-doc-current for living-doc (2026-12-10T08:36:10.763Z)
<!-- ospec:evidence:end -->
