# public-repository

## Intent and acceptance

El roadmap da por tomada la decisión de hacer público el repositorio y cierra el gap de la protección de main

Acceptance: El roadmap dice desde cuándo es público el repositorio, ya no lo tiene entre las decisiones aplazadas y no tiene el gap de la protección de main, que se comprobó con la API después del cambio de visibilidad; pnpm lint, pnpm typecheck y pnpm test pasan

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-08T20:00:55.776Z):

> ok, hagamoslo publico → plan aprobado: «de acuerdo, te doy el ok al plan» (paso 6: el roadmap da por tomada la decisión aplazada y cierra el gap de la protección)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/roadmap.md`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- Al hacerlo público, el historial se reescribió en un repositorio nuevo: correo noreply en todos los commits y sin las menciones al repositorio privado; los tags v0.1.0 a v0.5.1 apuntan a commits nuevos y el historial original queda en un repositorio privado. Sustituye la decisión de public-repo-cleanup de no reescribirlo
- Al hacerlo público, los workflows de PRs de cualquier colaborador externo necesitan aprobación, la wiki se desactiva y solo se admite la fusión con rebase
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-08T20:01:09.328Z)
- ev-2: living-doc-current for living-doc (2026-12-08T20:01:14.347Z)
<!-- ospec:evidence:end -->

### Comprobación

Justo después del cambio de visibilidad, el 2026-12-08, la API de GitHub da para `main` la misma protección que tenía
el repositorio privado: el check `quality` obligatorio y al día con la base, PR también para los administradores,
historial lineal y sin force push ni borrado. Los workflows tienen permiso de solo lectura y no pueden aprobar PRs, no
hay secretos, variables ni runners propios, y `quality` pasó en el `main` reescrito.
