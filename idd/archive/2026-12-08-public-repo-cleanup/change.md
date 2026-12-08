# public-repo-cleanup

## Intent and acceptance

Quitar de los ficheros versionados las menciones a un repositorio privado y ampliar .gitignore antes de hacer público el repositorio

Acceptance: Ningún fichero versionado nombra el repositorio privado del área de clientes ni copia términos de su contenido interno; .gitignore cubre ficheros de secretos, la configuración local del agente, las auditorías locales y los PDF generados; pnpm lint, pnpm typecheck y pnpm test pasan

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-08T14:28:25.002Z):

> continua → Siguiente: Limpieza previa (Recomendado) → Historial: Aceptarlo

Answer 1 — open-facts, user, 2026-12-08T19:38:03.240Z:

> todas las recomendadas (es decir: 1, el nombre de ese repositorio se sustituye por «el área de clientes»; 2, los términos internos copiados en m1c-functional-content se reescriben en genérico; 3, el nombre se cambia también dentro de las respuestas citadas; 4, .gitignore con .env*, .dev.vars, *.pem, *.key, .claude/settings.local.json, .security-audit/ y *.pdf; 5, la constancia del historial aceptado queda solo en las decisiones del cambio)
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `.gitignore`, `docs/roadmap.md`, `idd/archive/2026-12-04-m1-split/change.md`, `idd/archive/2026-12-04-m1-split/state.yaml`, `idd/archive/2026-12-05-m1c-functional-content/change.md`, `idd/archive/2026-12-05-m1c-functional-content/state.yaml`, `idd/archive/2026-12-08-m1c-functional-docs/change.md`, `idd/archive/2026-12-08-m1c-functional-docs/state.yaml`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- El nombre del repositorio privado se sustituye por «el área de clientes» en el roadmap y en los registros archivados, también dentro de las respuestas citadas, y los términos internos copiados de su contenido se reescriben en genérico; solo cambia el texto de los registros, no su estructura
- El historial de git anterior a este cambio sigue nombrando ese repositorio: el usuario lo acepta y no se reescribe (ADR 0007 no permite force push en main)
- .gitignore ignora todos los PDF porque generate no tiene carpeta de salida fija y el repositorio no versiona ninguno
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-08T19:39:21.360Z)
- ev-2: living-doc-current for living-doc (2026-12-08T19:39:31.072Z)
<!-- ospec:evidence:end -->

### Notas

- En `m1c-functional-docs` se quita también el SHA de un commit de ese repositorio, que no se puede consultar fuera de
  él.
- El registro de este cambio sigue la misma sustitución, para que tampoco nombre ese repositorio.
