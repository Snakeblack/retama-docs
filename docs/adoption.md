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
  datos. Los logs de los jobs no hace falta revisarlos: con `--out`, ospec solo escribe en ellos cuántas secciones
  exporta y cuántos bytes ocupan, sus errores dan el fichero y la línea, y retama-docs no copia el contenido en sus
  mensajes. Todavía no se ha confirmado dónde guarda GitHub los artefactos con el plan actual: es un gap abierto del
  [roadmap](roadmap.md#gaps-abiertos).
- Las figuras solo llevan lo necesario para dibujarlas. retama-docs rechaza una imagen con EXIF, XMP, comentarios,
  miniaturas, un perfil de color ICC, texto o la fecha de un PNG, o datos después de su final. De un JPEG, todo eso
  llega al PDF sin que nadie lo vea al revisarlo, y de un PNG llega el perfil ICC. Con ImageMagick 7 se quitan así
  antes de añadir la imagen a `docs/`. En un JPEG, `-strip` vuelve a comprimir la imagen, y una imagen de gama amplia,
  como una captura en Display P3, pierde su perfil y sus colores cambian un poco:

  ```sh
  magick figura.png -strip -define png:exclude-chunks=date,time figura.png
  magick figura.jpg -strip figura.jpg
  ```

- Antes de la primera publicación real, la plantilla se revisa con un lector de pantalla y en papel. Mientras ese gap
  siga abierto en el [roadmap](roadmap.md#gaps-abiertos), no se publica ningún documento real.

## El fichero de versiones

Cada proyecto declara sus documentos en `docs/client/versions.json`, con la versión 2 del
[contrato del fichero de versiones](../contracts/versions/v2/README.md). La
[versión 1](../contracts/versions/v1/README.md) se sigue admitiendo, pero no declara el tipo de proyecto ni documentos
a medida. Por ejemplo, la primera versión del documento funcional de una aplicación web:

```json
{
  "contract": 2,
  "project": "Portal de pedidos",
  "type": "web-app",
  "documents": {
    "documento-funcional": { "version": 1, "date": "2026-12-08" }
  }
}
```

- retama-docs conoce el documento funcional, `documento-funcional`, el PSA, `psa`, los casos de uso, `casos-de-uso`,
  la guía de usuario, `guia-de-usuario`, el documento de datos, `datos-y-tratamiento`, y la guía de mantenimiento,
  `guia-de-mantenimiento`. Solo genera los que declara el fichero. Las secciones de cada uno, y las marcas que
  necesitan, están en la [base técnica](architecture/technical-baseline.md#generación). El PSA se escribe en
  `docs/client/psa.md`, con las marcas `psa.*`, los casos de uso en `docs/client/use-cases.md`, con la marca
  `use-cases`, la guía de usuario en `docs/client/user-guide.md`, con las marcas `user-guide.*`, el documento de datos
  en `docs/client/data.md`, con las marcas `data.*`, y la guía de mantenimiento en `docs/client/maintenance.md`, con
  las marcas `maintenance.*`. Las capturas de la guía de usuario son figuras: entran en la revisión de datos personales
  y se limpian como dice [Antes de empezar](#antes-de-empezar).
- `type` es el tipo de proyecto: `web-app`, `desktop-app`, `landing-cms`, `automation` o `seo-analytics`. Si el
  fichero no declara un documento del mínimo recomendado para ese tipo, la generación lo avisa y sigue, así que los
  documentos pueden publicarse poco a poco.
- Un documento a medida, como un informe, lleva en su entrada `custom`, con su título, su resumen y su posición en el
  área de clientes, que no puede ser de la 1 a la 6, las de los seis. Se escribe en `docs/client/`, con las marcas
  `custom.<key>.*`, como `custom.informe-seo.resultados`: entran en el PDF en el orden del contenido y con su título,
  y ninguna otra sección entra en él. Sus secciones entran en la revisión de datos personales y de texto interno, como
  las demás.
- Los diagramas del PSA son PNG ya hechos, con el programa que se quiera, y se limpian como las demás figuras. Con al
  menos 2000 px de ancho se imprimen bien, el fichero fuente se guarda junto al PNG para poder cambiarlos, y el texto de
  la sección cuenta lo que muestra cada uno, porque el texto alternativo tiene 1000 caracteres como mucho.
- El PSA lleva enteros los ADR aceptados y sustituidos de `docs/architecture/decisions/`, con su forma traducida al
  español. Lo que escriben llega al cliente, así que entran en la revisión de datos personales y de texto interno,
  como las secciones marcadas.
- Las cuentas y los accesos de la guía de mantenimiento, `maintenance.access`, dicen cómo se cambia cada credencial,
  nunca su valor. retama-docs no filtra el texto, y una credencial escrita en `docs/client/` ya está en el historial del
  repositorio antes de llegar al PDF.
- La primera versión de un documento es la 1 y no lleva cambios. Cada versión siguiente es la que ve el cliente más uno
  y lleva entre 1 y 20 cambios.
- La versión sube en el mismo PR que cambia lo que el cliente va a leer, después de revisar los PDF en local.
  retama-docs no calcula ni sube ninguna versión (ADR 0003). Si el contenido cambia y la versión no sube, el área de
  clientes responde que no hay cambios y el cliente sigue viendo el PDF anterior.
- En un repositorio público, `docs/client/` también es público.

## Generar en local

retama-docs solo se ejecuta en Linux x86_64, con la versión de Node de su `.node-version`. Desde la raíz del proyecto,
con retama-docs y ospec-workflow clonados al lado, cada uno en el commit que fijan los workflows del proyecto:

```sh
git clone https://github.com/Snakeblack/retama-docs.git ../retama-docs
git -C ../retama-docs checkout <commit>
git clone https://github.com/Snakeblack/ospec-workflow.git ../ospec-workflow-ci
git -C ../ospec-workflow-ci checkout <commit-de-ospec>
node ../ospec-workflow-ci/scripts/ospec.js content --out ../contenido.json
node ../retama-docs/src/generate.ts --content ../contenido.json --versions docs/client/versions.json --out ../documentos
```

El ospec instalado en el equipo puede ser otra versión y exportar otro contenido: los PDF que se revisan en local salen
del mismo ospec que usa el CI.

La carpeta de salida no puede existir ni estar dentro de un repositorio de git. Si todos los documentos son válidos,
deja en ella un PDF por documento y `manifest.json`; si falla uno, no crea ninguno. El contenido y los PDF se quedan
fuera del repositorio porque pueden llevar textos del cliente.

## Revisar el contenido

Para vincular cada versión a lo que has revisado, usa el [contrato 3](../contracts/versions/v3/README.md).
La primera vez, prepara un borrador local con el contrato 2, con el tipo, las versiones, las fechas y los
cambios definitivos. Si ya usas el 3 puedes conservar las huellas anteriores durante la revisión. Para
añadir un documento nuevo, usa una copia local del borrador con el contrato 2 y sin las huellas.

Tras exportar el contenido, genera una vista previa en una carpeta nueva fuera de Git.

```sh
node ../retama-docs/src/generate.ts --review --content ../contenido.json --versions docs/client/versions.json --out ../revision
```

Revisa los PDF. Si son correctos, pon `contract` a 3 y copia en el campo `reviewedSha256` de cada
documento la huella de su clave en `../revision/review.json`. Si usaste un borrador aparte, pasa su
ruta a `--versions` durante la revisión y guarda en el proyecto solo la declaración definitiva.
Repite la generación normal sin `--review`. El CI usa siempre el modo normal. Una discrepancia detiene
el lote completo. Repite la revisión al cambiar el contenido o la versión del generador. Para cambiar lo
que ya ve el cliente, sube también la versión del documento y explica los cambios.

## Los workflows

1. Copia `examples/documents.yml` en `.github/workflows/documents.yml` y `examples/documents-check.yml` en
   `.github/workflows/documents-check.yml`. Cópialos del mismo commit de retama-docs que adopta el proyecto.
2. Cambia los 40 ceros del `ref` de retama-docs por ese commit en los tres sitios donde aparecen (dos en
   `documents.yml` y uno en `documents-check.yml`) y `vX.Y.Z` por su versión, como explica
   [Fijar retama-docs](#fijar-retama-docs-por-commit). Ningún commit es 40 ceros, así que un sitio sin cambiar hace
   fallar el job.
3. Cambia el commit de ospec de los dos ficheros por el que usan los demás workflows del proyecto.
4. Si la rama de integración es `dev`, como en los proyectos de clientes, cambia `main` por `dev` en `documents.yml` en
   tres sitios: las ramas del `push` y el `if` de los dos jobs.
5. Comprueba que los tres sitios llevan el mismo commit. Esta orden tiene que imprimir una sola línea, con el commit que
   adoptas:

   ```sh
   grep -h -A1 'repository: Snakeblack/retama-docs' .github/workflows/documents.yml \
     .github/workflows/documents-check.yml | grep -o '[0-9a-f]\{40\}' | sort -u
   ```

`documents.yml` se ejecuta con un push a la rama de integración que cambia `docs/client/versions.json`, y a mano desde
la pestaña Actions. Las ejecuciones de la rama esperan en cola, hasta 100, a que termine la que corre, y ninguna cancela
a otra. Cada una toma el commit que la lanzó. GitHub las arranca por orden de llegada, pero no lo garantiza: si una
versión llega antes que la anterior, el área de clientes la rechaza (409 `version`) y esa publicación se detiene.
Cuando termine la otra, repite la rechazada con «Re-run all jobs». Los dos jobs corren en `ubuntu-slim`, un contenedor
con una CPU y un límite de 15 minutos por job:

- `generate` exporta el contenido con ospec, valida el contenido y el fichero de versiones, crea y comprueba los PDF y
  los pasa a `publish` en un artefacto que dura 1 día. No recibe la credencial.
- `publish` descarga primero el artefacto, fuera del workspace, y después `docs/client/versions.json`, el único fichero
  del proyecto que lee, y retama-docs. No ejecuta ospec, Typst ni nada del proyecto. Antes de enviar el primer documento
  vuelve a validar el artefacto y comprueba que trae los documentos que declara ese fichero, ni uno más ni uno menos,
  con su versión y sus cambios. La credencial solo llega a su último paso.

Si la publicación se corta, vuelve a lanzar el job `publish` de esa ejecución: publica lo que falta y no duplica
versiones. Pasado 1 día, el artefacto ya no existe: repite la ejecución entera con «Re-run all jobs», que vuelve a
generar los PDF con el mismo commit hasta 30 días después de la primera. Lanzar el workflow a mano desde Actions toma la
punta de la rama, que puede declarar otras versiones.

`documents-check.yml` corre en cada PR, sin filtros de rutas, y genera los documentos igual que `generate`. No recibe
credenciales ni guarda los PDF.

Al adaptar los workflows, mantén estas condiciones, que las pruebas de retama-docs comprueban en los ejemplos (ADR 0004
y 0005):

- Cada action, ospec y retama-docs van fijados por el commit completo, nunca por una rama o una etiqueta.
- Los workflows solo piden `contents: read`. Cada checkout lleva `persist-credentials: false`.
- La credencial va solo en el `env` del paso que publica: ni en el job, ni en el workflow, ni en `generate`.
- El artefacto dura 1 día, y `documents-check.yml` no guarda ninguno.
- ospec escribe el contenido en `$RUNNER_TEMP/content.json` y el artefacto solo sube `$RUNNER_TEMP/documents`, así que
  el contenido exportado no va en él. `publish` lo descarga en su primer paso en `${{ runner.temp }}/documents`.
- `publish` toma `docs/client/versions.json` con su propio checkout, en el commit que lanzó la ejecución, y nunca de
  `generate` ni del artefacto. Ese checkout no lleva `ref` y solo descarga ese fichero, con `sparse-checkout` y
  `sparse-checkout-cone-mode: false`.
- Ningún `run` lleva expresiones `${{ }}`.
- Cada `setup-node` lleva `package-manager-cache: false`, para que no use una caché que dependa del proyecto.
- La concurrencia de `documents.yml` va por rama y no cancela ninguna ejecución (`queue: max`).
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

Además del paso que publica, pueden usar la credencial:

- Quien tiene permiso de escritura en el repositorio. GitHub le da acceso de lectura a todos los secretos del
  repositorio, también desde una rama que nadie ha revisado, y el `if` de los jobs no lo impide porque esa rama puede
  cambiar el workflow. Da ese permiso solo a quien puede publicar en nombre del proyecto. Atar la credencial a la rama
  de integración es una [decisión aplazada](roadmap.md#decisiones-aplazadas).
- El workflow del avance, `snapshot.yml`, que recibe la misma credencial. La credencial va solo en el `env` del paso que
  publica, en un job con `permissions: {}` que no hace checkout del proyecto ni ejecuta ospec ni nada del proyecto. El
  permiso de lectura y el checkout de `publish` son solo para el fichero de versiones, que el avance no usa. Si
  `snapshot.yml` no lo cumple, separar los jobs de `documents.yml` no protege la credencial.
- En un repositorio privado, los workflows de los PR de forks, si se activan. En Settings → Actions → General, deja
  desactivada «Run workflows from fork pull requests» o, si la activas, deja desactivadas «Send write tokens to
  workflows from pull requests» y «Send secrets to workflows from pull requests» y activa «Require approval for fork
  pull request workflows».

## Fijar retama-docs por commit

Cada versión de retama-docs tiene un tag anotado `vX.Y.Z` en un commit de `main`. Los workflows usan el commit completo
al que apunta, que da esta orden en la línea que termina en `^{}`:

```sh
git ls-remote https://github.com/Snakeblack/retama-docs.git 'refs/tags/vX.Y.Z^{}'
```

El commit va en los dos workflows y en el clon local. Un tag o una rama pueden cambiar sin que el proyecto lo decida, y
el código que publica recibe la credencial (ADR 0004 y 0005).

Antes de fijarlo, comprueba en el clon que es el commit del tag y que está en `main`. GitHub puede servir por el
repositorio de retama-docs commits que solo existen en un fork, y un commit que no cumple las dos cosas no se adopta.
La orden tiene que imprimir las dos líneas. Si falla el `fetch`, por ejemplo porque el clon ya tiene otro tag
`vX.Y.Z`, no imprime ninguna:

```sh
git -C ../retama-docs fetch origin main tag vX.Y.Z &&
  test "$(git -C ../retama-docs rev-parse 'vX.Y.Z^{commit}')" = <commit> && echo "es el del tag" &&
  git -C ../retama-docs merge-base --is-ancestor <commit> origin/main && echo "está en main"
```

## Adoptar otra versión

El área de clientes adopta cada versión de retama-docs antes que los proyectos de clientes. Un proyecto que adopta
otra versión lo hace en un PR:

1. Lee en `CHANGELOG.md` las versiones entre la que usa y la nueva. Mientras retama-docs esté en la serie 0.x, un
   cambio incompatible sube la versión menor. Una versión que corrige un fallo de seguridad lleva una sección
   `### Security` con los commits afectados: si el proyecto fija uno de ellos, adopta la nueva cuanto antes.
2. Toma el commit de la nueva versión con `git ls-remote` y comprueba que es el del tag y que está en `main`, como en
   [Fijar retama-docs](#fijar-retama-docs-por-commit). Después revisa lo que cambia desde el que fija el proyecto. Los
   dos van por su commit completo, no por el tag, para que el commit revisado sea el que se fija:

   ```sh
   git -C ../retama-docs diff <commit-actual> <commit-nuevo> -- src examples templates fonts .node-version
   ```

   Lo que más cuidado pide es lo que carga `src/publish.ts`, que recibe la credencial en el job que publica. La
   plantilla y las fuentes dan forma al PDF que ve el cliente.
3. Cambia el commit en los tres sitios, comprueba que solo queda uno como en el paso 5 de
   [Los workflows](#los-workflows) y lleva a los workflows del proyecto lo que haya cambiado en los ejemplos.
4. Pasa el clon local a ese commit (`git -C ../retama-docs checkout <commit-nuevo>`), genera los documentos y revisa
   los PDF. `documents-check.yml` los genera también en el PR.

Adoptar otra versión no cambia lo que ya ve el cliente. Si una versión del documento ya está publicada, el área de
clientes responde que no hay cambios aunque el PDF sea distinto. El aspecto nuevo llega con la siguiente versión que
declare el proyecto.
