# m4a-publish-checks

## Intent and acceptance

La publicación comprueba cada documento del artefacto con el catálogo de retama-docs, y su versión y sus cambios con el fichero de versiones del proyecto, antes de enviar ninguno

Acceptance: Si el artefacto trae un documento que no está en el catálogo o en el fichero de versiones, le falta uno declarado, o su título, resumen, posición, versión o cambios son otros, publish.ts termina con error sin enviar ningún documento; con un artefacto que coincide, publica como antes. El roadmap divide M4 en M4a y M4b

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-14T22:54:20.006Z):

> continua, que queda para dar por terminado este proyecto? / lo recomendado (M4: si falta un documento del mínimo recomendado, la generación avisa y sigue)

Answer 1 — open-facts, user, 2026-12-14T22:55:31.775Z:

> todas las recomendadas
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `examples/documents.yml`, `src/artifact/catalog.ts`, `src/compose/documents.ts`, `src/publish.ts`, `src/publish/artifact.ts`, `src/publish/declared.ts`, `test/publish/artifact.test.ts`, `test/publish/fixtures.ts`, `test/publish/publish.test.ts`, `test/repository.test.ts`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El catálogo (clave, título, resumen y posición) pasa a src/artifact/catalog.ts, porque la publicación no puede cargar src/compose/ (ADR 0005) y la composición lo reutiliza
- publish toma docs/client/versions.json con un checkout de solo ese fichero en el commit de la ejecución, y su job pasa de no tener permisos a contents: read (usuario, 2026-12-14)
- La opción --versions es obligatoria en publish.ts y el artefacto trae exactamente los documentos declarados; es incompatible con los workflows ya copiados y sube la versión menor (usuario, 2026-12-14)
- M4 se divide en M4a y M4b, y la falta de un documento del mínimo recomendado solo produce un aviso (usuario, 2026-12-14)
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-14T22:58:08.030Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-14T22:58:08.030Z)
- ev-3: adr-impact-declaration for adr-impact-declaration (2026-12-14T22:58:08.030Z)
- ev-4: frozen-review for trust-review (2026-12-14T22:59:28.646Z, subagent-stop)
- ev-5: check-run for checks-pass (2026-12-14T22:59:33.284Z)
- ev-6: contract-spec-and-test for contract-spec-and-test (2026-12-14T22:59:33.284Z)
- ev-7: adr-impact-declaration for adr-impact-declaration (2026-12-14T22:59:33.284Z)
- ev-8: frozen-review for trust-review (2026-12-14T23:00:11.087Z, subagent-stop)
- ev-9: check-run for checks-pass (2026-12-14T23:00:15.725Z)
- ev-10: contract-spec-and-test for contract-spec-and-test (2026-12-14T23:00:15.725Z)
- ev-11: adr-impact-declaration for adr-impact-declaration (2026-12-14T23:00:15.725Z)
- ev-12: living-doc-current for living-doc (2026-12-14T23:00:18.407Z)
<!-- ospec:evidence:end -->
