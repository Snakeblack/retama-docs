# m3d-maintenance

## Intent and acceptance

La guía de mantenimiento, con la clave guia-de-mantenimiento: cómo está montado el sistema, las tareas habituales, la vigilancia y los avisos, qué hacer si algo falla, las cuentas y los accesos y el glosario

Acceptance: Un fichero de versiones que declara guia-de-mantenimiento genera guia-de-mantenimiento.pdf con las secciones Cómo está montado (obligatoria, maintenance.system), Tareas habituales (obligatoria, maintenance.operations), Vigilancia y avisos (opcional, maintenance.monitoring), Qué hacer si algo falla (opcional, maintenance.incidents), Cuentas y accesos (opcional, maintenance.access) y Glosario (opcional, glossary), en ese orden, y su entrada del manifiesto lleva el título Guía de mantenimiento, el resumen Lo que necesita saber quien mantenga el sistema y la posición 6; sin una de las obligatorias la generación se detiene; el funcional, los casos de uso, la guía de usuario y el documento de datos no cambian

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-09T21:28:38.913Z):

> A → guía de mantenimiento: clave guia-de-mantenimiento, posición 6, fuentes en docs/client/maintenance.md. maintenance.system «Cómo está montado» (obligatoria: piezas, dónde corre cada una, servicios de terceros); maintenance.operations «Tareas habituales» (obligatoria: desplegar, actualizar dependencias, copias y renovaciones, con una subsección por tarea recomendada pero sin comprobarla); maintenance.monitoring «Vigilancia y avisos», maintenance.incidents «Qué hacer si algo falla», maintenance.access «Cuentas y accesos» (qué cuentas hay, quién es el titular y cómo se cambia una credencial, nunca sus valores) y glossary, las cuatro opcionales

Answer 1 — open-facts, user, 2026-12-09T22:11:22.954Z:

> a (A: maintenance.access solo recomienda no escribir valores de credenciales; la guía de adopción, la base técnica y el ejemplo lo dicen, y retama-docs no filtra el texto, como manda el ADR 0001)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `src/compose/documents.ts`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/generate/generate.test.ts`
<!-- ospec:plan:end -->

El contenido de ejemplo describe las piezas del portal y sus cuentas con una tabla cada una, y las tareas habituales y
los fallos con una subsección por caso. Esa estructura solo se recomienda y no se comprueba, como en los casos de uso,
la guía de usuario y el documento de datos. Las cuentas y los accesos dicen cómo se cambia cada credencial, nunca su
valor: la guía de adopción y la base técnica lo piden, y retama-docs no filtra el texto (ADR 0001).

## Decisions

<!-- ospec:decisions:start -->
- Como en m3a, m3b y m3c: las secciones de mantenimiento se añaden al contenido de ejemplo y la prueba de generación declara los cinco documentos; sin páginas de referencia nuevas
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-09T22:13:37.189Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-09T22:13:37.189Z)
- ev-3: check-run for checks-pass (2026-12-09T22:14:08.487Z)
- ev-4: adr-impact-declaration for adr-impact-declaration (2026-12-09T22:14:08.487Z)
- ev-5: living-doc-current for living-doc (2026-12-09T22:14:08.595Z)
<!-- ospec:evidence:end -->
