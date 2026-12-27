# Technical baseline: retama-docs

- Estado: foundation completada el 2026-12-01. Las respuestas de cada ronda están en `knowledge-map.yaml`

## Context and boundaries

ospec exporta las fuentes de un proyecto, retama-docs compone los documentos y crea los PDF, y el área de clientes
guarda y muestra las versiones publicadas (ADR 0001). retama-docs se ejecuta en local y en el CI de cada proyecto, sin
ningún servicio propio (ADR 0004).

| Actor o sistema | Relación | Fuente |
| --- | --- | --- |
| Quien prepara los documentos, con ayuda de agentes | Escribe las fuentes, revisa los PDF en local y declara las versiones | Usuario, rondas 6 y 9 |
| CI de cada proyecto | Genera sin la credencial y publica con ella en otro job | Usuario, ronda 9 |
| Quien mantiene retama-docs | Publica las versiones corregidas, que cada proyecto adopta al cambiar el commit fijado | Usuario, ronda 1 |
| ospec | Exporta las fuentes sin conocer los documentos de Retama | Usuario, ronda 3 |
| Área de clientes de Retama | Recibe y guarda las versiones. Es el primer proyecto que adopta cada versión de retama-docs | Usuario, rondas 3 y 4 |
| Cliente | Lee los PDF en el área de clientes | Usuario, ronda 6 |

En el CI de un proyecto, una publicación sigue estos pasos:

1. En el job sin credencial, ospec exporta el contenido. retama-docs lo valida junto con el fichero de versiones,
   compone los documentos, crea los PDF y los comprueba. Si todos son válidos, los guarda con su manifiesto en un
   artefacto de 1 día.
2. En el job con credencial, retama-docs vuelve a validar el artefacto, sin fiarse de él, lo compara con el fichero de
   versiones, que este job toma del repositorio del proyecto, y publica los documentos. Este job no ejecuta ospec ni
   Typst.

Los dos jobs están en el workflow de ejemplo `examples/documents.yml`, y `examples/documents-check.yml` genera los
documentos en cada PR sin guardarlos. La [guía de adopción](../adoption.md) explica cómo los copia un proyecto, dónde
va su fichero de versiones y cómo guarda la credencial.

Lo que queda fuera está en [el alcance funcional](../product/functional-scope.md#fuera-de-alcance).

## Components and data

| Módulo | Responsabilidad |
| --- | --- |
| `src/contract/` | Valida el contenido con una versión admitida de su contrato |
| `src/versions/` | Valida el fichero de versiones del proyecto |
| `src/input/` | Lee los JSON de entrada, con un tamaño máximo y sin claves repetidas, y da sus fallos sin copiar ningún valor |
| `src/compose/` | Elige las secciones permitidas de cada documento, su orden y sus títulos |
| `src/render/` | Descarga y comprueba Typst, comprueba que las fuentes tienen cada carácter, crea los PDF en PDF/UA-1 y los valida |
| `src/artifact/` | Define el manifiesto del artefacto, que pasa del job que genera al que publica, y el catálogo: la clave, el título, el resumen y la posición de cada documento |
| `src/publish/` | Valida el artefacto, lo compara con el catálogo y con el fichero de versiones, y lo envía al área de clientes |
| `src/generate.ts`, `src/publish.ts` | Son las entradas de los dos jobs. La de publicación no puede cargar `compose` ni `render`, ni lanzar procesos |
| `templates/`, `fonts/` | La plantilla de Retama y las fuentes, Stack Sans y JetBrains Mono, con sus licencias |
| `contracts/` | Los esquemas, la documentación y los ejemplos de cada versión de los contratos |

Los datos tienen un solo dueño:

| Dato | Dueño | Quién lo escribe |
| --- | --- | --- |
| Fuentes | Repositorio del proyecto | Quien prepara los documentos |
| Contenido exportado | Ejecución del CI o copia local. Se puede volver a crear | ospec |
| Contratos del contenido y del fichero de versiones | retama-docs | Quien mantiene retama-docs |
| Nombre del proyecto y versión, fecha y cambios de cada documento | Repositorio del proyecto | Quien prepara los documentos |
| PDF y manifiesto del artefacto | Ejecución del CI, durante 1 día | Job que genera |
| Versiones publicadas | Área de clientes | Job que publica, con la credencial del proyecto. Solo el operador puede retirarlas o restaurarlas |

retama-docs no guarda datos entre ejecuciones. El contenido y el fichero de versiones son JSON, que Node lee sin
paquetes adicionales. Las figuras van dentro del contenido, en base64: PNG o JPEG de 2 MiB como mucho, con su texto
alternativo. Los contratos están en `contracts/`.

### Estructura prevista

```text
contracts/content/v1/    esquema, documentación y ejemplos del contenido
contracts/versions/v1/   esquema, documentación y ejemplos del fichero de versiones
contracts/versions/v2/   lo mismo de su versión 2, con el tipo de proyecto y los documentos a medida
contracts/versions/v3/   añade la huella del contenido revisado a cada documento
examples/                workflows de ejemplo que copian los proyectos, como dice la guía de adopción
src/                     código que se ejecuta en los proyectos
templates/               plantilla de Typst, con la marca de Retama
fonts/                   Stack Sans y JetBrains Mono con sus licencias
test/                    pruebas por módulo, datos inventados y referencias
```

### Generación

```text
node src/generate.ts --content <fichero> --versions <fichero> --out <carpeta>
```

El comando hace lo mismo en local y en el CI, y solo se ejecuta en Linux x86_64. La carpeta de salida no puede existir:
se crea al final, con todo o con nada (ADR 0006). Tampoco puede estar dentro de un repositorio de git, porque los PDF
llevan textos del cliente. En este orden:

1. Valida el contenido y el fichero de versiones, y da los fallos de los dos.
2. Compone los documentos que declara el fichero de versiones. Una clave que retama-docs no conoce y no es la de un
   documento a medida, una sección obligatoria que falta o un documento a medida sin ninguna sección detienen la
   composición de todos.
3. Comprueba que las fuentes tienen cada carácter que se va a mostrar. Si falta uno, da el JSON Pointer del texto y el
   código del carácter, como U+2705, sin copiar el texto.
4. Comprueba que cada figura solo lleva lo necesario para dibujarla. Typst copia un JPEG en el PDF tal como es, con
   sus metadatos y lo que lleve detrás de su final, y de un PNG copia el perfil de color ICC con sus textos; nada de
   eso se ve al revisar el PDF. Un JPEG solo admite JFIF sin miniatura, el segmento de Adobe, las tablas, el marco y
   los barridos. Un PNG solo admite los trozos `IHDR`, `PLTE`, `IDAT`, `IEND`, `tRNS`, `cHRM`, `gAMA`, `sBIT`,
   `sRGB`, `cICP`, `mDCV`, `cLLI`, `bKGD` y `pHYs`. Typst vuelve a codificar el PNG, pero la lista es igual de
   estricta, para que lo que llega al cliente no dependa de cómo lo hace. Nada puede ir detrás del final de la imagen,
   y una imagen que no se puede recorrer entera tampoco se admite. El fallo da el JSON Pointer de la figura y lo que
   lleva de más, como EXIF, XMP, un comentario, texto o un perfil ICC, sin copiar su valor. Esta comprobación y la de
   los caracteres dan juntos sus fallos.
5. Prepara Typst y crea cada PDF en una carpeta temporal que solo tiene la plantilla, el documento y sus figuras. Un
   fallo o un aviso de Typst, o un PDF de más de 10 MiB, detienen la generación. Los mensajes de Typst se muestran sin
   lo que citen entre comillas, acentos graves, paréntesis, llaves o corchetes, porque puede venir del contenido.
6. Escribe un PDF por documento, `<key>.pdf`, y `manifest.json`:

```json
{
  "manifest": 1,
  "documents": [
    {
      "key": "documento-funcional",
      "title": "Documento funcional",
      "summary": "Qué hace el sistema, para quién y con qué reglas",
      "position": 1,
      "version": 2,
      "changes": [{ "text": "El almacén deja de ver los precios de los pedidos.", "kind": "product", "by": "client" }],
      "file": "documento-funcional.pdf",
      "bytes": 112818,
      "sha256": "6386dd638fb687e9633e44508b3a5376138b60afe669d05aa73ded6395dadfcc"
    }
  ]
}
```

`changes` solo va desde la versión 2. El job que publica vuelve a validar el manifiesto y los PDF, como dice
[Publicación](#publicación).

El documento funcional tiene la clave `documento-funcional` y estas secciones permitidas, en este orden: `brief.problem`
(«El problema»), `brief.users` («Para quién»), `brief.goals` («Objetivos»), `scope.actors` («Actores»),
`scope.capabilities` («Qué hace el sistema»), `scope.journeys` («Recorridos»), `scope.exclusions` («Fuera de alcance»)
y `glossary` («Glosario»). `brief.problem` y `scope.capabilities` son obligatorias, y las demás se omiten si faltan.
Los títulos son los de la composición, y las subsecciones conservan el suyo. Los identificadores son las marcas que
escribe la foundation de ospec, como dice [Exportación de ospec](#exportación-de-ospec). Las restricciones del brief y
los ADR no entran en el funcional.

Los casos de uso tienen la clave `casos-de-uso`, la posición 3 y estas secciones permitidas, en este orden:
`scope.actors` («Actores»), la misma del funcional, `use-cases` («Casos de uso») y `glossary` («Glosario»). Solo
`use-cases` es obligatoria. Es un texto solo para el cliente, que el proyecto escribe en `docs/client/use-cases.md`
con la marca `use-cases`. Se recomienda una subsección por caso, con el actor, cuándo empieza, los pasos, las
alternativas y el resultado, pero retama-docs no comprueba esa estructura.

La guía de usuario tiene la clave `guia-de-usuario`, la posición 4 y estas secciones permitidas, en este orden:
`user-guide.start` («Primeros pasos»), `user-guide.tasks` («Tareas del día a día»), `user-guide.problems` («Problemas
frecuentes»), `user-guide.help` («Ayuda») y `glossary` («Glosario»). `user-guide.start` y `user-guide.tasks` son
obligatorias. Es un texto solo para el cliente, que el proyecto escribe en `docs/client/user-guide.md` con esas marcas.
Se recomienda una subsección por tarea, con sus pasos y sus capturas, pero retama-docs no comprueba esa estructura.
Las capturas son figuras, con las mismas reglas que las demás.

El documento de datos tiene la clave `datos-y-tratamiento`, la posición 5 y estas secciones permitidas, en este orden:
`data.model` («Qué datos guarda»), `data.processing` («Para qué se usan y quién accede»), `data.storage` («Dónde y
cuánto tiempo se guardan»), `data.rights` («Derechos de las personas») y `glossary` («Glosario»). `data.model` y
`data.processing` son obligatorias. Es un texto solo para el cliente, que el proyecto escribe en `docs/client/data.md`
con esas marcas. Se recomienda una tabla por entidad, con cada campo, para qué sirve y si es un dato personal, pero
retama-docs no comprueba esa estructura. `data.storage` cuenta la región, los proveedores que guardan datos, cuánto
tiempo se guardan, las copias y el borrado, y `data.rights`, cómo se consultan, corrigen, exportan o borran.

La guía de mantenimiento tiene la clave `guia-de-mantenimiento`, la posición 6 y estas secciones permitidas, en este
orden: `maintenance.system` («Cómo está montado»), `maintenance.operations` («Tareas habituales»),
`maintenance.monitoring` («Vigilancia y avisos»), `maintenance.incidents` («Qué hacer si algo falla»),
`maintenance.access` («Cuentas y accesos») y `glossary` («Glosario»). `maintenance.system` y `maintenance.operations`
son obligatorias. Es un texto solo para el cliente, que el proyecto escribe en `docs/client/maintenance.md` con esas
marcas. `maintenance.system` cuenta las piezas del sistema, dónde corre cada una y los servicios de terceros. En
`maintenance.operations` se recomienda una subsección por tarea, como publicar una versión, actualizar las
dependencias, comprobar las copias o renovar el dominio, pero retama-docs no comprueba esa estructura.
`maintenance.access` dice qué cuentas hay, quién es su titular y cómo se cambia cada credencial, nunca su valor.
retama-docs no filtra su texto (ADR 0001), y una credencial escrita en las fuentes ya está en el repositorio antes de
llegar al PDF.

El PSA tiene la clave `psa`, el título «Planificación técnica (PSA)», la posición 2 y estas secciones permitidas, en
este orden: `psa.business` («Arquitectura de negocio»), `psa.applications` («Aplicaciones y componentes»), `psa.data`
(«Arquitectura de datos»), `psa.infrastructure` («Infraestructura»), `psa.integrations` («Integraciones»),
`psa.collaboration` («Cómo colaboran las piezas»), `psa.technology` («Tecnologías, patrones y estándares»), los ADR
(«Decisiones de arquitectura») y `glossary` («Glosario»). `psa.applications` y `psa.technology` son obligatorias. Las
secciones `psa.*` son un texto solo para el cliente, que el proyecto escribe en `docs/client/psa.md` con esas marcas.
Los diagramas de componentes, de integración y de colaboración van en `psa.applications`, `psa.integrations` y
`psa.collaboration`.

Los diagramas son figuras PNG o JPEG ya hechas, con las mismas reglas que las demás: retama-docs no los crea, y la
versión 1 del contrato no admite SVG. Se recomienda que cada diagrama tenga al menos 2000 px de ancho, para que se
imprima a unos 300 ppi en los 166 mm del texto, que su fichero fuente, el del programa con el que se dibuja, esté junto
al PNG en `docs/client/`, y que el texto de la sección cuente lo que muestra, porque el texto alternativo tiene 1000
caracteres como mucho. retama-docs no comprueba nada de eso.

«Decisiones de arquitectura» lleva cada sección `adr.NNNN` del contenido, en orden de número. ospec exporta así cada
ADR aceptado o sustituido, y retama-docs no distingue unos de otros: cada ADR dice su estado en su cabecera. Ninguna
otra sección entra en el grupo, tampoco una con un identificador parecido, como `adr.12` o `adr-0003`, y sin ADR el
grupo se omite. El PDF está en español, y ospec fija en inglés la forma de sus ADR, así que al componerlos retama-docs
traduce solo esa forma:

| De ospec | En el PSA |
| --- | --- |
| El título `0004. <título>` | `ADR 4. <título>` |
| `Status: accepted` y `Status: superseded by 0009` | `Estado: aceptado` y `Estado: sustituido por el ADR 9` |
| `Date: 2026-12-01` | `Fecha: 1 de diciembre de 2026` |
| `Evidence:` y `Amends: 0003, 0005` | `Evidencias:` y `Modifica: ADR 3 y 5` |
| Context and drivers, Options considered, Decision, Consequences, Fitness function y Review trigger | Contexto y motivos, Opciones consideradas, Decisión, Consecuencias, Cómo se comprueba y Cuándo se revisa |
| `Check:` en la comprobación | `Comprobación:` |
| `ADR 0005` o `ADR 0003 y 0005` en el texto | `ADR 5` o `ADR 3 y 5` |

La cabecera es la primera lista del ADR, y los títulos son los de sus subsecciones de primer nivel. El texto en código,
como un identificador `scenario:<id>` o la orden de una comprobación, y lo que no está en la tabla quedan como llegan.
La traducción no añade ni quita bloques, elementos ni tramos, así que cada fallo sigue señalando su sitio en el
contenido. Si ospec cambia la forma de sus ADR, lo nuevo sale como llega hasta que retama-docs se actualiza: lo fijan
las pruebas de composición, y se ve al revisar los PDF en local. Los ADR entran enteros, así que su texto también se
revisa antes de declarar una versión del PSA (ADR 0001).

Un documento a medida es el que declara el fichero de versiones, desde la versión 2 de su contrato, con su `custom`:
su título, su resumen y su posición en el área de clientes. Su posición no puede repetir la de uno de los seis, aunque
el fichero no lo declare, ni la de otro documento a medida, y uno de los seis no lleva `custom`. Lleva las secciones
del contenido cuyo identificador empieza por `custom.<key>.`, como `custom.informe-seo.resultados`, en el orden del
contenido y con el título de su fuente, y necesita al menos una (ADR 0009). Ninguna otra sección entra en él. Los
documentos a medida van detrás de los seis, en el orden del fichero. Su título sale en la portada, así que también se
comprueba que las fuentes tienen cada uno de sus caracteres.

Desde el [contrato 3](../../contracts/versions/v3/README.md), cada documento lleva `reviewedSha256`
(ADR 0010). La generación contrasta la composición y la versión del generador con esa huella antes de
crear los PDF. El manifiesto la conserva para que se compare con la del proyecto al publicar. La vista
previa local con `--review` escribe los PDF y `review.json` sin manifiesto y no se puede publicar.

Desde la versión 2 el fichero declara también el tipo de proyecto, que da su mínimo recomendado de documentos, como dice el
[alcance funcional](../product/functional-scope.md#mínimo-recomendado-por-tipo-de-proyecto). Si el fichero no
declara alguno, la generación escribe en la salida de error una línea por cada uno, después de crear los PDF, y
termina bien:

```text
docs/client/versions.json: /type: aviso: el mínimo recomendado para una landing o web con CMS incluye guia-de-mantenimiento, que no está declarado
```

No avisa por el documento de datos de una aplicación de escritorio ni por la guía de usuario de una automatización,
porque el mínimo los pide solo en algunos casos que la generación no puede saber. Un fichero de la versión 1 no tiene
tipo y no da avisos.

Una misma sección puede entrar en varios documentos de los seis. Cada documento se genera solo si el fichero de
versiones lo declara.

La plantilla compone un A4 con portada, una página con los cambios de la versión desde la 2, el índice y las secciones
numeradas, con cabecera y pie. Los ADR del PSA y sus subsecciones no llevan el número de la plantilla, porque el ADR ya
lleva el suyo, y sus títulos llegan hasta el nivel 5. Usa la tinta grafito y el naranja de Retama, este solo como
acento decorativo, Stack Sans para el texto y JetBrains Mono para el código, y lleva la dirección de cada enlace a una
nota al pie para que se lea impresa. Sus tokens están al principio de `templates/retama.typ`.

### Publicación

```text
RETAMA_PUBLISHER=<credencial> node src/publish.ts --artifact <carpeta> --versions <fichero>
```

La credencial de publicación del proyecto solo llega en la variable de entorno `RETAMA_PUBLISHER`. El comando la lee una
vez y la borra del entorno del proceso. Las dos opciones son obligatorias y no hay más: la dirección de la API está en
el código, y solo las pruebas la cambian para usar el servidor simulado. La entrada carga solo `src/publish/`,
`src/artifact/`, `src/input/` y `src/versions/`, nunca `compose` ni `render`, y no lanza procesos (ADR 0005). En este
orden:

1. Valida el artefacto sin fiarse de él. La carpeta solo puede tener `manifest.json` y los PDF que lista, y cada uno
   tiene que ser un fichero normal: un fichero de más, una carpeta o un enlace simbólico detienen la publicación. El
   manifiesto ocupa 1 MiB como mucho y cumple los límites de la API. Cada PDF tiene el tamaño y el SHA-256 de su
   entrada y empieza como un PDF. Los mensajes no copian ningún valor ni nombre de fichero del artefacto.
2. Valida el fichero de versiones y compara el manifiesto con él y con el catálogo de retama-docs. El fichero cumple
   las mismas reglas de los documentos a medida que al generar. El artefacto tiene que traer los documentos que declara
   el proyecto, ni uno más ni uno menos, con el título, el resumen y la posición del catálogo, o los que declara el
   proyecto si son a medida, y con la versión y los cambios declarados, iguales y en el mismo orden. El fichero de versiones llega
   con un checkout propio del job que publica, en el commit que lanzó la ejecución, porque el que pasa por el job que
   genera no prueba nada. Así ese job no puede cambiar qué documentos y versiones se publican, pero sí lo que dice cada
   PDF: el SHA-256 de cada entrada lo escribe él, y prueba que el artefacto llega entero, no quién lo hizo.
3. Comprueba, sin mostrarla, que la credencial tiene de 1 a 4096 caracteres ASCII visibles, sin espacios. Si falla
   esta comprobación o una de las anteriores, da todos los fallos y no envía nada.
4. Envía los documentos de uno en uno, en el orden del manifiesto, y escribe una línea por cada uno. Cada respuesta se
   trata como dice la [API de publicación](#api-de-publicación). El primer rechazo detiene la publicación, y al
   repetirla se publica lo que falta.

Un fallo temporal es un error de red, una petición que pasa de 60 s, un 5xx o un 429. Cada documento se intenta 3
veces como mucho. Tras un error de red o un 5xx, se espera 10 s antes del segundo intento y 30 s antes del tercero.
Tras un 429 se espera lo que diga `Retry-After`, o 60 s si falta o no se entiende, y si pide más de 120 s la
publicación se detiene sin repetir. Un documento que agota sus intentos también la detiene. De cada respuesta se leen
64 KiB como mucho, y de un 422 solo se muestran los campos con forma de JSON Pointer, sin sus mensajes.

## Integrations

| Dependencia | Dueño | Protocolo | Modo de fallo |
| --- | --- | --- | --- |
| Exportación de ospec | ospec-workflow, desde su versión 2.192.0. Se explica en [Exportación de ospec](#exportación-de-ospec) | Un fichero JSON que indica la versión del contrato | Si el contenido no es válido o su versión no se admite, no se crea ningún PDF y el error dice qué hay que corregir o actualizar |
| Typst | Proyecto Typst | El archivo de Linux x86_64 de la versión 0.15.1, descargado por HTTPS de su publicación en GitHub. Se comprueba su SHA-256 antes de extraerlo con el `tar` del sistema, porque Node no descomprime xz, y el del binario antes de guardarlo en `~/.cache/retama-docs/` y antes de cada ejecución | Si falla la descarga o un SHA-256 no coincide, no se ejecuta y no se publica nada. Un binario de la caché con otra huella se descarta y se descarga una vez más. En otra plataforma, el comando falla y lo dice |
| GitHub Actions | GitHub | Dos jobs y un artefacto de 1 día entre ellos | Si falla, no se publican versiones nuevas y las anteriores siguen disponibles |
| Repositorio de retama-docs | Retama, en GitHub | Descarga pública por el SHA completo del commit | Si falla la descarga, no se genera ni se publica nada |
| Área de clientes | Retama | API de publicación, versión 1, por HTTPS | Se explica en la sección siguiente |

### API de publicación

Cada documento se envía por separado con `POST https://clientes.retama.dev/api/documents/`, como
`multipart/form-data` y con la credencial del proyecto en `Authorization: Bearer`. La dirección está en el código y no
se siguen redirecciones.

| Campo | Obligatorio | Límites |
| --- | --- | --- |
| `key` | Sí | De 1 a 40 caracteres, con la forma `^[a-z0-9]+(-[a-z0-9]+)*$`. No cambia nunca |
| `title` | Sí | De 1 a 100 caracteres |
| `summary` | No | Hasta 200 caracteres |
| `position` | No | Entero de 0 a 999 |
| `version` | Sí | Entero de 1 a 9999. La primera es la 1, y cada una de las siguientes es la que ve el cliente más uno |
| `changes` | Desde la versión 2 | JSON con entre 1 y 20 cambios. Cada uno tiene `text` (de 1 a 200 caracteres), `kind` (`product`, `technical` o `correction`), `by` (`client` o `retama`) y, si corresponde, `decision` (de 1 a 9999) |
| `file` | Sí | PDF de hasta 10 MB. La petición completa puede ocupar hasta 11 MB |

Los textos no pueden contener caracteres de control. Un cambio no admite otros campos.

| Respuesta | Qué hace retama-docs |
| --- | --- |
| `201` | Sigue con el siguiente documento |
| `200` con `unchanged` | Ya es la versión que ve el cliente, aunque el PDF sea distinto. Sigue con el siguiente |
| `401` | Se detiene y pide revisar la credencial |
| `409` | Se detiene e indica el documento y el motivo: `version`, `limit` o `storage`. Con `version`, también muestra la que ve el cliente |
| `413`, `415` o `422` | Se detiene e indica el documento y, si la respuesta los incluye, los campos que hay que corregir, sin sus valores |
| `429` | Espera lo que indique `Retry-After` y repite el envío, con un máximo de intentos ([Publicación](#publicación)) |
| Error de red o del servidor | Repite el envío, con un máximo de intentos ([Publicación](#publicación)), y después se detiene |

Cualquier otra respuesta, incluida una redirección, detiene la publicación. Repetir un envío es seguro porque el área
de clientes responde `unchanged` si ya tiene esa versión como la última. Los topes de cada proyecto son 20 documentos
visibles para el cliente y, entre todas las versiones guardadas, 500 versiones y 500 MB.

### Exportación de ospec

ospec exporta solo las secciones marcadas en los Markdown de `docs/` del proyecto. La marca es un comentario HTML junto
al título, que GitHub no muestra, con el identificador de la sección. Por ejemplo:

```markdown
<!-- ospec:section brief.problem -->
## Problema
```

Así el identificador no depende del título ni del idioma (ADR 0001). La foundation de ospec escribe las marcas al crear
los documentos, y un proyecto que ya los tenía, como el área de clientes, las añade una vez (M1b). Si alguien borra una
marca, su sección deja de exportarse. Los ADR no llevan marca: su identificador sale del número, como `adr.0002`.

Los textos que solo existen para los documentos del cliente, como la guía de usuario o la de mantenimiento, van en
`docs/client/` con las mismas marcas, y ospec los exporta como cualquier otra sección marcada. En un repositorio
público, esos textos también son públicos.

El contenido sale de `ospec content --out <fichero>`, desde ospec 2.192.0. La marca va sola en la línea justo antes de
un título, y la sección llega hasta el siguiente título de su nivel o de uno superior. Los ADR aceptados o sustituidos
salen enteros. El idioma es el de `delivery.language` en `idd/config.yaml` del proyecto, y la versión 1 del contrato
solo admite `es`. Sin esa clave, la exportación falla.

retama-docs no filtra el texto de una sección permitida (ADR 0001). Las notas internas, como de dónde sale cada dato o
los nombres de las herramientas con las que se trabaja, van fuera de las secciones marcadas, como pide la foundation de
ospec.

ospec valida lo que exporta con su propia copia de la versión 1 del contrato. Si esa versión cambia o sale otra, hay
que llevar la copia a ospec-workflow y adoptar la versión de ospec que la incluya.

## Quality scenarios

Los escenarios completos están en `knowledge-map.yaml`. El usuario los confirmó en la ronda 2, en este orden y sin
cifras.

| Id | Atributo | Estímulo | Respuesta | Medida | Prioridad |
| --- | --- | --- | --- | --- | --- |
| `safe-publication` | Fiabilidad | Un documento no es válido o la publicación se corta | Todos se generan y validan antes de publicar el primero. Si uno falla, no se publica ninguno. Si la publicación se corta, repetirla publica lo que falta sin duplicar versiones | Sin cifra | 1 |
| `ci-trust` | Seguridad y privacidad | El generador se ejecuta con el contenido del cliente, y su proyecto tiene una credencial de publicación | Solo se ejecuta la versión fijada y comprobada. La credencial solo llega al área de clientes, y ningún dato de cliente llega al repositorio público ni a terceros | Sin cifra | 2 |
| `contract-compatibility` | Compatibilidad | El contenido usa una versión del contrato que no se admite | Se rechaza, se indica qué hay que actualizar y no se crea un PDF a medias | Sin cifra | 3 |
| `pinned-stability` | Estabilidad | Sale una versión nueva de retama-docs | Los documentos de un proyecto no cambian hasta que la adopta. Con la misma entrada y la misma versión, el contenido y el aspecto son iguales, aunque cambien los bytes | Sin cifra | 4 |
| `accessible-printable-pdf` | Accesibilidad | Alguien usa un lector de pantalla o imprime un documento | Los títulos, el orden de lectura y los textos alternativos son accesibles, y el documento impreso se lee bien | Sin cifra | 5 |

En `ci-trust`, «terceros» no incluye la plataforma de CI en la que el proyecto decide ejecutar retama-docs. El ADR 0005
fija cuándo se puede usar con datos personales o de clientes.

## Constraints

| Id | Restricción | Fuente |
| --- | --- | --- |
| `public-repo` | El repositorio es público. No contiene datos de clientes ni credenciales, no depende de repositorios privados, no los nombra y no copia sus textos | Usuario, ronda 5 |
| `low-cost` | Los servicios de terceros cuestan casi cero | Usuario, ronda 5 |
| `eu-data` | Los datos personales y los de clientes se guardan en la UE, también en logs y copias. Guardarlos fuera exige un ADR del proyecto al que pertenecen y el OK del usuario | Usuario, rondas 5 y 9 |
| `publication-contract` | Los documentos se publican con la versión 1 de la API del área de clientes. Una versión publicada no se sustituye | Usuario, ronda 5 |
| `pdf-engine` | Los PDF se crean con Typst, sin navegador | Usuario, ronda 5 |
| `solo-maintainer` | Lo mantiene una persona sénior que trabaja con agentes | Usuario, ronda 1 |
| `retama-only` | Solo da servicio a proyectos de Retama y no ofrece soporte a terceros | Usuario, ronda 6 |

No hay fecha límite.

## Delivery

- `main` es la única rama larga, con un solo PR en vuelo. GitHub la protege desde que existe el primer check: exige un
  PR también a los administradores, con la rama al día y el check `quality` en verde, y no permite force push, borrarla
  ni merge commits (ADR 0007).
- Cada cambio tiene su versión, en el último commit de su PR. Se usa SemVer en la serie 0.x hasta que el área de
  clientes publique sus seis documentos. Mientras tanto, un cambio incompatible sube la versión menor. Cada versión se
  marca con un tag anotado `vX.Y.Z`, sin GitHub Release.
- Es incompatible dejar de admitir una versión del contrato del contenido o del fichero de versiones, o cambiar cómo
  ejecuta el CI retama-docs de forma que deje de funcionar. Un cambio de aspecto es compatible, pero siempre va en
  `CHANGELOG.md`.
- El área de clientes adopta cada versión antes que los proyectos de clientes.
- El CI de retama-docs es público. No usa credenciales y solo trabaja con datos inventados.

## Operation

- Si algo falla, el job también falla e indica el documento, el campo y qué hay que corregir. Los logs no muestran el
  contenido ni la credencial. GitHub avisa a quien lanzó el workflow si tiene activadas esas notificaciones.
- No hay telemetría ni una vista conjunta de los fallos de todos los proyectos.
- No hay copias aparte. El código, las fuentes y las referencias están en Git. El área de clientes guarda los PDF
  publicados y tiene sus propias copias.
- Si desaparece el binario fijado de Typst, se busca una copia con el mismo SHA-256 o se adopta otra versión de
  retama-docs.

## Test strategy

| Nivel | Qué protege |
| --- | --- |
| Unitarias | Las reglas de los contratos, las secciones permitidas y los mensajes de error, que no deben mostrar contenido |
| De contrato | Cada versión admitida conserva sus ejemplos. El validador propio y Ajv aceptan y rechazan los mismos |
| De integración, al generar | Usan el Typst real y datos inventados. Comprueban que un binario alterado no se ejecuta, que no se usan paquetes de Typst ni fuentes ajenas a retama-docs, que un aviso de Typst cuenta como error, que el contenido nunca se interpreta como código y que, si falla un documento, no se crea el artefacto |
| De integración, al publicar | Usan un servidor local simulado. Comprueban todas las respuestas, los cortes, la repetición, el rechazo de redirecciones y que la credencial no aparece en los logs ni en los argumentos |
| De límites | La entrada de publicación no puede cargar, ni siquiera de forma indirecta, los módulos que componen o crean PDF, y tampoco puede lanzar procesos |
| De aspecto | Las páginas PNG del ejemplo del documento funcional, a 72 ppi, se comparan byte a byte con las de `test/render/references/`, porque salen iguales en local y en el CI. Se vuelven a crear con `UPDATE_REFERENCES=1 node --test test/render/render.test.ts` y se aprueban al revisar los PNG en el PR |
| Manuales | Un lector de pantalla y una impresión, antes de la primera publicación y con cada cambio de la plantilla. Los PDF se crean en PDF/UA-1, que hace fallar uno sin título, sin texto alternativo o con un carácter sin glifo, pero sus comprobaciones automáticas no cubren todos sus requisitos |

El servidor simulado puede diferir de la API real. Por eso el área de clientes adopta cada versión antes que los
proyectos de clientes. No se fija ningún porcentaje de cobertura.

## Technology record

Node se fija en `.node-version`; pnpm, en el `packageManager` de `package.json`; las herramientas de desarrollo, en
`package.json` y `pnpm-lock.yaml`, y cada action del CI, por el SHA de su commit. Solo se adoptan versiones publicadas
hace al menos 7 días, y pnpm lo exige con `minimumReleaseAge`. Typst se fija en `src/render/typst.ts`, con su versión
y las huellas de su archivo y de su binario, y las fuentes están en `fonts/`, con su origen en `fonts/README.md`.

| Elección | Implementa | Alternativas | Motivo: equipo, madurez, licencia y coste | Fuente |
| --- | --- | --- | --- | --- |
| Typst, con la versión y el SHA-256 fijados | 0004 | Un navegador que imprima HTML, o una biblioteca de PDF para Node | Es un solo programa y etiqueta los PDF por defecto. Puede ignorar las fuentes del sistema y las integradas, y crear páginas PNG. Sigue en 0.x y sus versiones menores pueden incluir cambios incompatibles. Apache 2.0, sin coste. No se redistribuye | 2026-11-30: [Typst 0.15.0](https://typst.app/docs/changelog/0.15.0/), [versión 0.15.1](https://github.com/typst/typst/releases/tag/v0.15.1), la última ese día, [opciones](https://raw.githubusercontent.com/typst/typst/v0.15.1/crates/typst-cli/src/args.rs) y [PDF](https://typst.app/docs/reference/pdf/). 2026-12-02: 0.15.1, del 2026-07-17, sigue siendo la última, y la huella de su archivo coincide con la que publica GitHub |
| Stack Sans Headline y Stack Sans Text, en el repositorio | 0004 | Las fuentes del sistema o las que incluye Typst | Son las de la marca y no dependen de la máquina. Se usan los ficheros estáticos de su repositorio, del commit que publica Google Fonts. OFL 1.1 sin nombre reservado: se incluyen el copyright y la licencia. Sin coste | 2026-11-30: [licencia](https://raw.githubusercontent.com/google/fonts/main/ofl/stacksanstext/OFL.txt). 2026-12-02: [repositorio](https://github.com/DylanYoungKoto/Stack-Sans) |
| JetBrains Mono 2.304, en el repositorio | 0004 | Stack Sans Text también para el código | Stack Sans no tiene monoespaciada, y el código necesita columnas alineadas. Typst no avisa si falta: la plantilla la pide por su nombre. OFL 1.1 sin nombre reservado: se incluyen el copyright y la licencia. Sin coste | 2026-12-02: [versión 2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304), la última, y [licencia](https://github.com/JetBrains/JetBrainsMono/blob/v2.304/OFL.txt) |
| TypeScript en Node 26, sin compilar | 0002, 0004, 0005 | JavaScript con JSDoc, o Go | Quien lo mantiene ya trabaja con TypeScript. Node 26 es LTS y tiene soporte hasta el 2029-04-30. Node ejecuta TypeScript sin comprobar los tipos, así que de eso se encarga tsc. Sin coste | 2026-11-30: [calendario de Node](https://raw.githubusercontent.com/nodejs/Release/main/schedule.json) y [TypeScript en Node](https://nodejs.org/api/typescript.html) |
| Ningún paquete de npm en los proyectos | 0002, 0005 | Ajv como dependencia al ejecutarse | Los proyectos no instalan paquetes junto al contenido ni a la credencial. A cambio, hay que mantener un validador propio. Sin coste | 2026-12-01: usuario, ronda 7 |
| Ajv, solo en las pruebas | 0002 | Probar el validador solo con resultados escritos a mano | Comprueba que el validador propio coincide con el esquema en los ejemplos. MIT, sin coste | 2026-12-01: registro de npm |
| node:test, tsc, Biome y pnpm | 0002, 0004, 0005 | Vitest para las pruebas | node:test viene con Node, y Biome y pnpm ya se usan en otros proyectos de Retama. TypeScript usa Apache 2.0; Biome, MIT o Apache 2.0, y pnpm, MIT. Sin coste | 2026-12-01: usuario, ronda 7, y registro de npm |
| GitHub Actions | 0004, 0005 | Otro sistema de CI | Los proyectos ya están en GitHub y lo usan. El repositorio público se descarga sin credenciales. Los workflows de ejemplo corren en `ubuntu-slim`, donde la misma credencial ya publica el avance de los proyectos: un contenedor x64 de 1 CPU y 5 GB en una máquina compartida, con aislamiento de nivel 2 del hipervisor y 15 minutos por job. Trae `tar` y `xz-utils`, y su Node 24 se sustituye por el de `.node-version`. Gratis en los repositorios públicos y, en los privados, a 0,002 $ por minuto, un tercio que la máquina de 2 CPU | 2026-12-01: [máquinas de GitHub](https://docs.github.com/en/actions/concepts/runners/github-hosted-runners), [artefactos](https://raw.githubusercontent.com/actions/upload-artifact/main/README.md) y [uso seguro](https://docs.github.com/en/actions/reference/security/secure-use). 2026-12-08: [tipos de máquina](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [precios](https://docs.github.com/en/billing/reference/actions-runner-pricing) y [software de `ubuntu-slim`](https://github.com/actions/runner-images/blob/main/images/ubuntu-slim/ubuntu-slim-Readme.md) |

### Licencias

El código usa la licencia MIT con Commons Clause, como ospec-workflow. El nombre y el logo de Retama quedan fuera de
esa licencia, y las fuentes conservan la suya. El titular figura en `LICENSE` y `NOTICE`.
