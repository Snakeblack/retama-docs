# m2-adoption-guide

## Intent and acceptance

Workflow de ejemplo con los dos jobs (genera sin credencial y publica con ella) y la guía para que un proyecto adopte retama-docs (M2)

Acceptance: El repositorio incluye un workflow de ejemplo que genera los documentos sin la credencial, los pasa en un artefacto de 1 día y los publica en otro job que solo recibe la credencial en el paso que publica, la comprobación del CI de cada PR que genera y valida sin guardar nada, y una guía que dice dónde va el fichero de versiones, cómo se guarda la credencial, cómo se fija retama-docs por commit y cómo se adopta otra versión; las pruebas comprueban esas condiciones en los ficheros de ejemplo

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-08T21:37:11.995Z):

> continua

Answer 1 — open-facts, user, 2026-12-08T21:38:31.189Z:

> todas las recomendadas

Answer 2 — user-decision, user, 2026-12-08T21:38:31.283Z:

> todas las recomendadas
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `contracts/versions/v1/README.md`, `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `examples/documents-check.yml`, `examples/documents.yml`, `test/repository.test.ts`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- Los workflows de ejemplo van en examples/ y no en .github/workflows/, para que no se ejecuten en retama-docs; el commit de retama-docs va como marcador que la guía dice cómo rellenar, porque un fichero no puede llevar el SHA de su propio commit
- Las pruebas del repositorio comprueban en los ejemplos las condiciones de los ADR 0004 y 0005: actions fijadas por SHA, permisos mínimos, persist-credentials false, artefacto de 1 día y la credencial solo en el env del paso que publica
- El job que genera descarga y comprueba Typst en cada ejecución, sin la caché de Actions, como prevé el ADR 0004: sin otra action ni otra copia en la plataforma
- El checkout del proyecto toma el commit que lanzó la ejecución, no la punta de la rama: cada versión es la que ve el cliente más uno, así que cada ejecución publica, en orden, las versiones que declara su commit
- Los dos jobs y la comprobación de los PR toman la versión de Node del .node-version de retama-docs, en su commit fijado, para usar las mismas versiones que su CI (ADR 0004)
- El ejemplo fija ospec en la v2.192.0, la primera con ospec content; cada proyecto usa el mismo commit de ospec en todos sus workflows
- El job que publica lleva permissions: {}: clona retama-docs, que es público, sin token del repositorio del proyecto
<!-- ospec:decisions:end -->

- La guía revisa y fija el mismo commit completo de retama-docs, nunca un tag, y el diff de adopción cubre todo `src/`,
  `examples/` y `.node-version`, porque la entrada de publicación podría cargar otro módulo de `src/` (revisión de
  confianza 1)

Queda fuera de este cambio:

- La primera ejecución real confirma que `actions/checkout` clona retama-docs en el job con `permissions: {}`.
- La prueba exige que la credencial cuelgue de un `- env:` que abre su paso. Un paso correcto que empiece por `name:`
  o `if:` fallaría, aunque `stepOf` ya ata la credencial al paso que ejecuta `publish.ts` (seguimiento de la
  revisión).

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-08T21:48:17.050Z)
- ev-2: adr-impact-declaration for adr-impact-declaration (2026-12-08T21:48:17.050Z)
- ev-3: frozen-review for trust-review (2026-12-08T21:53:40.364Z, subagent-stop)
- ev-4: check-run for checks-pass (2026-12-08T21:54:35.358Z)
- ev-5: adr-impact-declaration for adr-impact-declaration (2026-12-08T21:54:35.358Z)
- ev-6: check-run for checks-pass (2026-12-08T21:56:18.661Z)
- ev-7: adr-impact-declaration for adr-impact-declaration (2026-12-08T21:56:18.661Z)
- ev-8: frozen-review for trust-review (2026-12-08T21:56:23.540Z, subagent-stop)
- ev-9: living-doc-current for living-doc (2026-12-08T21:56:42.617Z)
<!-- ospec:evidence:end -->
