# m3b-user-guide

## Intent and acceptance

La guía de usuario, con la clave guia-de-usuario: los primeros pasos, las tareas del día a día, los problemas frecuentes, la ayuda y el glosario

Acceptance: Un fichero de versiones que declara guia-de-usuario genera guia-de-usuario.pdf con las secciones Primeros pasos (obligatoria, user-guide.start), Tareas del día a día (obligatoria, user-guide.tasks), Problemas frecuentes (opcional, user-guide.problems), Ayuda (opcional, user-guide.help) y Glosario (opcional, glossary), en ese orden, y su entrada del manifiesto lleva el título Guía de usuario, el resumen Cómo se maneja el sistema en el día a día y la posición 4; sin una de las obligatorias la generación se detiene; el funcional y los casos de uso no cambian

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-09T02:29:26.622Z):

> A → guía de usuario: clave guia-de-usuario en la posición 4, fuentes en docs/client/user-guide.md, con user-guide.start «Primeros pasos» (obligatoria), user-guide.tasks «Tareas del día a día» (obligatoria, una subsección por tarea con sus pasos y capturas, sin comprobarlo, como en los casos de uso), user-guide.problems «Problemas frecuentes» (opcional), user-guide.help «Ayuda» (opcional) y glossary «Glosario» (opcional)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `src/compose/documents.ts`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/generate/generate.test.ts`
<!-- ospec:plan:end -->

La guía del contenido de ejemplo reutiliza su única figura como captura de una tarea. La prueba con un documento que
solo conoce ella usa ahora `informe-a-medida`, porque `guia-de-usuario` ya es un documento de retama-docs.

## Decisions

<!-- ospec:decisions:start -->
- Como en m3a: las secciones de la guía se añaden al contenido de ejemplo y la prueba de generación declara los tres documentos; sin páginas de referencia nuevas
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-09T02:30:46.109Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-09T02:30:46.109Z)
- ev-3: living-doc-current for living-doc (2026-12-09T02:30:52.381Z)
<!-- ospec:evidence:end -->
