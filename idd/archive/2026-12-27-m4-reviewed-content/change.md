# m4-reviewed-content

## Intent and acceptance

Comprobar antes de publicar que el contenido de cada documento coincide con el revisado en local

Acceptance: Con la comprobación activada, un cambio en el contenido revisado detiene la generación para publicar antes de enviar ningún documento. La misma revisión sigue siendo válida cuando solo cambian los bytes internos del PDF.

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-26T20:39:50.266Z):

> ok, haz lo recomendado

Answer 1 — open-facts, user, 2026-12-26T21:09:56.690Z:

> ¿Dónde se guarda la huella SHA-256 de cada documento revisado? → Contrato v3: exigir reviewedSha256 por documento en versions.json, modificar el ADR 0003 y conservar v1 y v2 sin cambios
> ¿Qué entra en la huella y cómo se trata el orden de las propiedades JSON? → Contenido compuesto y versión del generador: incluir metadatos, secciones y figuras, ordenar las claves y conservar el orden de las listas para detectar también cambios del generador
> ¿Cómo se obtiene la huella antes de guardar una revisión nueva? → Vista previa local: generar PDF y huellas fuera de Git con un modo de revisión que no produzca un artefacto publicable, sin modificar las versiones automáticamente
> ¿Qué pasa si cambia un documento ya declarado sin cambiar su número de versión? → Detener la generación: revisar de nuevo todo documento que difiera antes de permitir el envío del lote

Answer 2 — adr-amend-or-contradict, user-unverified, 2026-12-26T21:11:39.275Z:

> apruebo

Answer 3 — user-decision, user, 2026-12-27T00:45:26.778Z:

> autorizo
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `contracts/versions/v1/examples/invalid/unsupported-contract.json`, `contracts/versions/v2/examples/invalid/unsupported-contract.json`, `contracts/versions/v3/README.md`, `contracts/versions/v3/examples/invalid/missing-review.json`, `contracts/versions/v3/examples/valid/reviewed.json`, `contracts/versions/v3/schema.json`, `docs/adoption.md`, `docs/architecture/decisions/0010-reviewed-content.md`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `src/artifact/declared.ts`, `src/artifact/manifest.ts`, `src/compose/minimum.ts`, `src/generate.ts`, `src/publish/artifact.ts`, `src/publish/declared.ts`, `src/review.ts`, `src/versions/v2.ts`, `src/versions/versions.ts`, `test/generate/generate.test.ts`, `test/publish/artifact.test.ts`, `test/publish/publish.test.ts`, `test/versions/versions.test.ts`
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- La revisión local produce PDF y huellas fuera de Git sin manifiesto de publicación. La generación normal comprueba todos los documentos del contrato 3 antes de preparar el lote.
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-26T21:15:33.766Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-26T21:15:33.766Z)
- ev-3: adr-impact-declaration for adr-impact-declaration (2026-12-26T21:15:33.766Z)
- ev-4: migration-test for migration-compat-and-test (2026-12-26T21:15:51.817Z)
- ev-5: check-run for checks-pass (2026-12-26T21:16:23.884Z)
- ev-6: contract-spec-and-test for contract-spec-and-test (2026-12-26T21:16:23.884Z)
- ev-7: adr-impact-declaration for adr-impact-declaration (2026-12-26T21:16:23.884Z)
- ev-8: migration-test for migration-compat-and-test (2026-12-26T21:17:00.145Z)
- ev-9: frozen-review for trust-review (2026-12-27T00:48:47.147Z, relayed)
- ev-10: check-run for checks-pass (2026-12-27T00:49:18.649Z)
- ev-11: contract-spec-and-test for contract-spec-and-test (2026-12-27T00:49:18.649Z)
- ev-12: check-run for checks-pass (2026-12-27T00:49:43.806Z)
- ev-13: contract-spec-and-test for contract-spec-and-test (2026-12-27T00:49:43.806Z)
- ev-14: adr-impact-declaration for adr-impact-declaration (2026-12-27T00:49:43.806Z)
- ev-15: migration-test for migration-compat-and-test (2026-12-27T00:49:55.792Z)
- ev-16: living-doc-current for living-doc (2026-12-27T00:49:55.979Z)
<!-- ospec:evidence:end -->
