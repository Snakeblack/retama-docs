# s1d-publication

## Intent and acceptance

La entrada del job que publica: vuelve a validar el artefacto sin fiarse de él y envía cada documento al área de clientes, con reintentos limitados, probada contra un servidor local simulado

Acceptance: node src/publish.ts valida el manifiesto y los PDF recibidos antes del primer envío y no envía nada si algo falla; publica cada documento en el servidor simulado y trata cada respuesta de la API v1 como dice la base técnica; al repetir una publicación cortada publica lo que falta sin duplicar versiones; los reintentos tienen un límite; rechaza redirecciones; la credencial no aparece en logs ni argumentos; la entrada no carga compose ni render ni lanza procesos; el documento funcional de ejemplo recorre generación y publicación en el servidor simulado

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-03T23:46:43.257Z):

> continua (siguiente elemento del roadmap: S1d. Publicación)

Answer 1 — open-facts, user, 2026-12-03T23:48:40.547Z:

> todas las recomendadas: (1) node src/publish.ts --artifact <carpeta>, credencial solo en RETAMA_PUBLISHER, leída una vez y borrada de process.env, destino fijo en el código sin opción en CLI, entorno ni ficheros; las pruebas usan una opción de publish() solo para ellas; (2) 3 intentos por documento como mucho, esperas de 10 s y 30 s tras red o 5xx, 429 espera Retry-After (60 s si falta o no se entiende, para si pide más de 120 s), 60 s por petición, un documento que agota los intentos detiene la publicación; (3) la carpeta del artefacto solo puede tener manifest.json y los PDF que lista como ficheros normales (lstat): cualquier otra cosa rechaza la publicación entera; (4) no se contrasta con el fichero de versiones, solo se valida el artefacto. Entrega: rama feat/s1d-publication, un PR, versión 0.4.0 en el último commit

Answer 2 — retract persistent-data, user, 2026-12-04T00:01:22.091Z:

> confirmo
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `src/artifact/manifest.ts`, `src/publish.ts`, `src/publish/artifact.ts`, `src/publish/send.ts`, `src/render/render.ts`, `src/versions/v1.ts`, `test/publish/artifact.test.ts`, `test/publish/boundary.test.ts`, `test/publish/fixtures.ts`, `test/publish/load-probe.ts`, `test/publish/publish.test.ts`, `test/publish/server.ts`
- Work units: 3
<!-- ospec:plan:end -->

## Decisions

<!-- ospec:decisions:start -->
- La entrada es node src/publish.ts --artifact <carpeta>; la credencial solo llega en RETAMA_PUBLISHER, se lee una vez y se borra de process.env; la dirección está en el código y solo las pruebas la cambian con una opción de publish()
- Hasta 3 intentos por documento tras un fallo temporal (red, tiempo agotado, 5xx, 429): esperas de 10 s y 30 s; un 429 espera Retry-After, 60 s si falta o no se entiende, y para si pide más de 120 s; 60 s por petición. Un documento que agota los intentos detiene la publicación
- La carpeta del artefacto solo puede tener manifest.json y los PDF que lista, como ficheros normales comprobados con lstat; cualquier otra entrada rechaza la publicación entera
- El job que publica solo valida el artefacto: no lo contrasta con el fichero de versiones del proyecto
- El envío usa el fetch de Node con redirect manual: cualquier 3xx detiene la publicación, porque con redirect error una redirección parecería un fallo de red y se repetiría
- MAX_PDF_BYTES pasa a src/artifact/manifest.ts, y el validador de los cambios de src/versions/v1.ts se exporta, para que la publicación los use sin cargar render ni compose
- La credencial se valida antes de enviar (de 1 a 4096 caracteres ASCII visibles) porque el error de fetch con una cabecera no válida copia su valor; los errores de fetch nunca se muestran, solo si fue la red o el tiempo
- Los ficheros del artefacto se abren con O_NOFOLLOW y O_NONBLOCK y se comprueban con fstat: un enlace simbólico, una carpeta o una tubería se rechazan sin seguirlos ni quedarse esperando
- Un 201 o un 200 unchanged solo cuentan si el cuerpo dice ok y la versión enviada; de cada respuesta se leen 64 KiB como mucho, y de un 422 solo se muestran los path con forma de JSON Pointer
- La prueba de límites carga src/publish.ts en otro proceso con un hook de resolución: ningún módulo propio importa child_process, cluster, worker_threads, vm, module, inspector, repl ni wasi, y de los internos de Node solo se exige que no se carguen child_process ni cluster, porque node:util carga worker_threads por dentro
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-03T23:58:41.250Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-03T23:58:41.250Z)
- ev-3: check-run for checks-pass (2026-12-04T00:01:42.046Z)
- ev-4: contract-spec-and-test for contract-spec-and-test (2026-12-04T00:01:42.046Z)
- ev-5: adr-impact-declaration for adr-impact-declaration (2026-12-04T00:01:42.046Z)
- ev-6: frozen-review for trust-review (2026-12-04T00:05:36.430Z, subagent-stop)
- ev-7: check-run for checks-pass (2026-12-04T00:05:59.381Z)
- ev-8: contract-spec-and-test for contract-spec-and-test (2026-12-04T00:05:59.381Z)
- ev-9: adr-impact-declaration for adr-impact-declaration (2026-12-04T00:05:59.381Z)
- ev-10: frozen-review for trust-review (2026-12-04T00:06:41.659Z, subagent-stop)
- ev-11: living-doc-current for living-doc (2026-12-04T00:06:47.667Z)
<!-- ospec:evidence:end -->
