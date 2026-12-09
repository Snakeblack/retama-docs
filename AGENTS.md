# AGENTS.md

- La documentación del proyecto está en `docs/`: el roadmap, la base técnica y los ADR.
- `main` es la única rama larga y está protegida: exige un PR también a los administradores, con la rama al día y el
  check `quality` en verde, y no permite force push, borrarla ni merge commits (ADR 0007).
- Las versiones siguen SemVer en la serie 0.x hasta que el área de clientes publique sus seis documentos. En la serie
  0.x, un cambio incompatible sube la versión menor.
- Cada cambio lleva su versión en el último commit de su PR, `chore(release): x.y.z`, que pasa `[Unreleased]` de
  `CHANGELOG.md` a la sección de la versión y la sube en `package.json`. Después de fusionarlo, la versión se marca con
  un tag anotado `vX.Y.Z`, sin GitHub Release.
- Una versión que corrige un fallo de seguridad lleva en su sección de `CHANGELOG.md` una subsección `### Security` que
  nombra los commits de retama-docs que tienen el fallo. Los proyectos la leen al adoptar otra versión
  (`docs/adoption.md`).
- Las comprobaciones son `pnpm lint`, `pnpm typecheck` y `pnpm test`, las mismas del check `quality`.
