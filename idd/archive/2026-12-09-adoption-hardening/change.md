# adoption-hardening

## Intent and acceptance

Endurecer los workflows de ejemplo y la guía de adopción tras la auditoría de M2: las publicaciones esperan en cola sin cancelarse, el artefacto se descarga fuera del workspace, el commit de retama-docs se comprueba en main y en su tag, y la guía dice quién puede leer la credencial

Acceptance: Las pruebas de los ejemplos fallan con los de v0.6.0 y pasan con los nuevos: concurrencia por rama que no cancela la ejecución que espera, artefacto descargado en $RUNNER_TEMP antes del checkout y de setup-node, package-manager-cache: false, marcador de 40 ceros tras cada repositorio retama-docs, ningún run con ${{ }}, publish sin checkout del proyecto; la guía comprueba el commit adoptado con merge-base --is-ancestor y el tag, y explica la recuperación con Re-run all jobs

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-09T00:41:53.856Z):

> todos los recomendados (estrategias de la auditoría de M2: 1B, E2, P3 ahora y P2 como decisión aplazada, C3; este es el primer cambio de E2, el de la adopción)

Answer 1 — open-facts, user, 2026-12-09T00:42:52.139Z:

> todas las recomendadas
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `AGENTS.md`, `docs/adoption.md`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `examples/documents-check.yml`, `examples/documents.yml`, `idd/archive/2026-12-08-public-repo-cleanup/change.md`, `test/repository.test.ts`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El marcador del commit de retama-docs en los ejemplos son 40 ceros: no resuelven a ningún commit, rama ni tag, y un sitio sin cambiar falla
- publish descarga el artefacto en $RUNNER_TEMP como primer paso, antes del checkout de retama-docs y de setup-node, fuera del workspace
- La guía comprueba que el commit adoptado está en main y es el del tag vX.Y.Z antes de revisar el diff, porque GitHub puede servir por el repositorio padre commits de un fork
- La concurrencia de documents.yml va por rama (documents-${{ github.ref }}) con queue: max: hasta 100 ejecuciones esperan sin cancelarse, y una versión que llega fuera de orden la rechaza el área de clientes y se repite con Re-run all jobs
- package-manager-cache: false en los tres setup-node de los ejemplos, no solo en generate
<!-- ospec:decisions:end -->

Además del plan:

- `idd/archive/2026-12-08-public-repo-cleanup/change.md` no cambia: los registros archivados solo los escribe ospec. El
  registro de `2026-12-08-public-repository` ya dice que su decisión de reescribir el historial sustituye la de ese
  cambio.
- Comprobado sin cambiar nada: el `snapshot.yml` de los dos proyectos que publican su avance pasa la credencial solo al
  paso que publica, en un job con `permissions: {}` sin checkout ni ospec; y `ospec content` en `52fc864` lee cada
  figura byte a byte y, con `--out`, solo escribe en el log una línea de resumen.
- Los metadatos de las figuras y el `.gitignore` de la salida local van en un cambio aparte.

## Evidence

<!-- ospec:evidence:start -->
- ev-1: repro-run-pair for repro-test (2026-12-09T00:47:14.599Z)
- ev-2: repro-run-pair for repro-test (2026-12-09T00:47:28.976Z)
- ev-3: check-run for checks-pass (2026-12-09T00:47:35.910Z)
- ev-4: adr-impact-declaration for adr-impact-declaration (2026-12-09T00:47:35.910Z)
- ev-5: frozen-review for trust-review (2026-12-09T00:51:20.713Z, subagent-stop)
- ev-6: living-doc-current for living-doc (2026-12-09T00:51:39.918Z)
<!-- ospec:evidence:end -->
