# s1a-project-ci

## Intent and acceptance

Proyecto en TypeScript con versiones fijadas, ficheros de licencia y CI con el check quality

Acceptance: pnpm lint, pnpm typecheck y pnpm test pasan en local y en el job quality del CI del PR; LICENSE y NOTICE llevan el titular confirmado; main queda protegida en GitHub y exige el check quality

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-02T07:50:35.843Z):

> continua

Answer 1 — open-facts, user, 2026-12-02T20:25:45.851Z:

> todas las recomendadas. 1: la última con al menos 7 días (Node 26.13.1, pnpm 12.23.0, TypeScript 7.0.2, Biome 2.6.9, @types/node 26.6.10, checkout v7.0.1, setup-node v7.1.0, pnpm/action-setup v6.1.1) y minimumReleaseAge de 7 días. 2: tag anotado vX.Y.Z sin GitHub Release, AGENTS.md breve con main protegida y serie 0.x, y la comprobación del commit de la versión en el procedimiento de fusión. 3: el mismo titular que ospec-workflow, como se recomendó en la conversación. 4: protección clásica con esas reglas, activada con OK en el PR de S1a tras la primera ejecución de quality y antes de fusionar
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `.github/workflows/ci.yml`, `.gitignore`, `.node-version`, `AGENTS.md`, `CHANGELOG.md`, `LICENSE`, `NOTICE`, `biome.json`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `test/repository.test.ts`, `tsconfig.json`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El job quality no usa caché de dependencias: instalar tres herramientas tarda segundos y así no hay caché que envenenar entre ramas
- test/repository.test.ts comprueba que package.json no declara dependencias de ejecución, que cada uses de los workflows va fijado por un SHA de 40 caracteres y que los workflows no leen secrets y solo piden contents: read
- package.json es privado (no se publica en npm), type module, y la versión de Node va en .node-version, que lee setup-node; pnpm se fija en packageManager
- Biome comprueba el código y la configuración, pero no docs/, idd/ ni el Markdown: su formateador de Markdown rellena las tablas con espacios y reescribiría los documentos
- La detección de credenciales mira la línea completa, sin quitar comentarios, porque GitHub sustituye las expresiones de todo el valor de run, también las de los comentarios del shell; unas pruebas con líneas inventadas lo comprueban
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-02T20:28:51.006Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-02T20:28:51.006Z)
- ev-3: frozen-review for trust-review (2026-12-02T20:32:23.968Z, subagent-stop)
- ev-4: check-run for checks-pass (2026-12-02T20:33:01.670Z)
- ev-5: check-run for checks-pass (2026-12-02T20:48:38.697Z)
- ev-6: frozen-review for trust-review (2026-12-02T20:50:36.232Z, subagent-stop)
- ev-7: living-doc-current for living-doc (2026-12-02T20:50:42.459Z)
<!-- ospec:evidence:end -->
