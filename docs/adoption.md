# Guía para adoptar retama-docs

Esta guía es para quien prepara los documentos de un proyecto de Retama. Explica cómo generarlos en local y cómo
publicarlos en el área de clientes desde GitHub Actions, con los dos workflows de ejemplo de `examples/`:

- `documents.yml` publica. Un job genera los PDF sin la credencial y otro los publica con ella.
- `documents-check.yml` comprueba en cada PR que los documentos se generan, sin guardarlos ni publicarlos.

## Antes de empezar

- El proyecto usa ospec 2.192.0 o posterior, la primera versión con `ospec content`, y su `idd/config.yaml` declara
  `delivery.language: es`. Sin esa clave, la exportación falla. Todos los workflows del proyecto que ejecutan ospec,
  como el del avance o el CI, usan el mismo commit de ospec: uno más antiguo puede terminar con `config-invalid` al
  leer `delivery.language`.
- Las secciones que van a los documentos llevan su marca en `docs/`, como explica la
  [base técnica](architecture/technical-baseline.md#exportación-de-ospec). La foundation de ospec las escribe al crear
  los documentos. Un proyecto que ya los tenía las añade una vez.
- El proyecto existe en el área de clientes y tiene su credencial de publicación, como se explica en
  [La credencial](#la-credencial).
- Antes de copiar los workflows, revisa si el contenido exportado, los PDF o el manifiesto llevan datos personales o de
  clientes. Si los llevan, el proyecto necesita su propio ADR y el OK del usuario antes de usar los workflows (ADR 0005 y
  0008). La revisión se repite cada vez que cambian las secciones marcadas, porque una sección nueva puede traer esos
  datos. Todavía no se ha confirmado dónde guarda GitHub los artefactos con el plan actual: es un gap abierto del
  [roadmap](roadmap.md#gaps-abiertos).
- Antes de la primera publicación real, la plantilla se revisa con un lector de pantalla y en papel. Mientras ese gap
  siga abierto en el [roadmap](roadmap.md#gaps-abiertos), no se publica ningún documento real.

## El fichero de versiones

Cada proyecto declara sus documentos en `docs/client/versions.json`, con la versión 1 del
[contrato del fichero de versiones](../contracts/versions/v1/README.md). Por ejemplo, la primera versión del documento
funcional:

```json
{
  "contract": 1,
  "project": "Portal de pedidos",
  "documents": {
    "documento-funcional": { "version": 1, "date": "2026-12-08" }
  }
}
```

- La primera versión de un documento es la 1 y no lleva cambios. Cada versión siguiente es la que ve el cliente más uno
  y lleva entre 1 y 20 cambios.
- La versión sube en el mismo PR que cambia lo que el cliente va a leer, después de revisar los PDF en local.
  retama-docs no calcula ni sube ninguna versión (ADR 0003). Si el contenido cambia y la versión no sube, el área de
  clientes responde que no hay cambios y el cliente sigue viendo el PDF anterior.
- En un repositorio público, `docs/client/` también es público.

## Generar en local

retama-docs solo se ejecuta en Linux x86_64, con la versión de Node de su `.node-version`. Desde la raíz del proyecto,
con retama-docs clonado al lado y en el commit que fija el proyecto:

```sh
git clone https://github.com/Snakeblack/retama-docs.git ../retama-docs
git -C ../retama-docs checkout <commit>
ospec content --out ../contenido.json
node ../retama-docs/src/generate.ts --content ../contenido.json --versions docs/client/versions.json --out ../documentos
```

La carpeta de salida no puede existir. Si todos los documentos son válidos, deja en ella un PDF por documento y
`manifest.json`; si falla uno, no crea ninguno. El contenido y los PDF se quedan fuera del repositorio porque pueden
llevar textos del cliente.

## Los workflows

1. Copia `examples/documents.yml` en `.github/workflows/documents.yml` y `examples/documents-check.yml` en
   `.github/workflows/documents-check.yml`. Cópialos del mismo commit de retama-docs que adopta el proyecto.
2. Cambia `COMMIT_DE_RETAMA_DOCS` por ese commit en los tres sitios donde aparece (dos en `documents.yml` y uno en
   `documents-check.yml`) y `vX.Y.Z` por su versión, como explica [Fijar retama-docs](#fijar-retama-docs-por-commit).
3. Cambia el commit de ospec de los dos ficheros por el que usan los demás workflows del proyecto.
4. Si la rama de integración es `dev`, como en los proyectos de clientes, cambia `main` por `dev` en `documents.yml` en
   tres sitios: las ramas del `push` y el `if` de los dos jobs.

`documents.yml` se ejecuta con un push a la rama de integración que cambia `docs/client/versions.json`, y a mano desde
la pestaña Actions. Si coinciden dos ejecuciones, la segunda espera a que termine la primera. Cada una toma el commit
que la lanzó, así que las versiones se publican en orden. Los dos jobs corren en `ubuntu-slim`, un contenedor con una
CPU y un límite de 15 minutos por job:

- `generate` exporta el contenido con ospec, valida el contenido y el fichero de versiones, crea y comprueba los PDF y
  los pasa a `publish` en un artefacto que dura 1 día. No recibe la credencial.
- `publish` descarga retama-docs y el artefacto. No ejecuta ospec ni Typst, y vuelve a validar el artefacto antes de
  enviar el primer documento. La credencial solo llega a su último paso.

Si la publicación se corta, vuelve a lanzar el job `publish` de esa ejecución: publica lo que falta y no duplica
versiones. Pasado 1 día, el artefacto ya no existe y hay que lanzar el workflow entero.

`documents-check.yml` corre en cada PR, sin filtros de rutas, y genera los documentos igual que `generate`. No recibe
credenciales ni guarda los PDF.

Al adaptar los workflows, mantén estas condiciones, que las pruebas de retama-docs comprueban en los ejemplos (ADR 0004
y 0005):

- Cada action, ospec y retama-docs van fijados por el commit completo, nunca por una rama o una etiqueta.
- Los workflows solo piden `contents: read`, y `publish` no pide ningún permiso. Cada checkout lleva
  `persist-credentials: false`.
- La credencial va solo en el `env` del paso que publica: ni en el job, ni en el workflow, ni en `generate`.
- El artefacto dura 1 día, y `documents-check.yml` no guarda ninguno.
- `documents.yml` no se ejecuta con `pull_request` ni con `pull_request_target`.

## La credencial

El operador crea la credencial de publicación del proyecto en el área de clientes, que la muestra una sola vez. Es la
misma que publica el avance del proyecto: si el proyecto ya lo publica, el secreto ya existe.

Se guarda como secreto del repositorio con este nombre. `gh` pide el valor sin mostrarlo:

```sh
gh secret set RETAMA_PUBLISHER --repo <owner>/<repo>
```

La credencial no va en ningún fichero, commit, conversación ni argumento de una orden. Si se escribe en alguno,
el operador la revoca y crea otra. Al renovarla, se guarda otra vez con la misma orden. Mientras el secreto no exista,
`publish` termina en verde con un aviso y no publica nada.

## Fijar retama-docs por commit

Cada versión de retama-docs tiene un tag anotado `vX.Y.Z`. Los workflows usan el commit completo al que apunta, que da
esta orden en la línea que termina en `^{}`:

```sh
git ls-remote https://github.com/Snakeblack/retama-docs.git 'refs/tags/vX.Y.Z^{}'
```

El commit va en los dos workflows y en el clon local. Un tag o una rama pueden cambiar sin que el proyecto lo decida, y
el código que publica recibe la credencial (ADR 0004 y 0005).

## Adoptar otra versión

El área de clientes adopta cada versión de retama-docs antes que los proyectos de clientes. Un proyecto que adopta
otra versión lo hace en un PR:

1. Lee en `CHANGELOG.md` las versiones entre la que usa y la nueva. Mientras retama-docs esté en la serie 0.x, un
   cambio incompatible sube la versión menor.
2. Toma el commit de la nueva versión con `git ls-remote`, como en [Fijar retama-docs](#fijar-retama-docs-por-commit),
   y revisa lo que cambia desde el que fija el proyecto. Los dos van por su commit completo, no por el tag, para que el
   commit revisado sea el que se fija:

   ```sh
   git -C ../retama-docs fetch origin <commit-nuevo>
   git -C ../retama-docs diff <commit-actual> <commit-nuevo> -- src examples .node-version
   ```

   Lo que más cuidado pide es lo que carga `src/publish.ts`, que recibe la credencial en el job que publica.
3. Cambia el commit en los tres sitios y lleva a los workflows del proyecto lo que haya cambiado en los ejemplos.
4. Pasa el clon local a ese commit (`git -C ../retama-docs checkout <commit-nuevo>`), genera los documentos y revisa
   los PDF. `documents-check.yml` los genera también en el PR.

Adoptar otra versión no cambia lo que ya ve el cliente. Si una versión del documento ya está publicada, el área de
clientes responde que no hay cambios aunque el PDF sea distinto. El aspecto nuevo llega con la siguiente versión que
declare el proyecto.
