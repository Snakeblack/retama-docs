# s1c-functional-pdf

## Intent and acceptance

PDF del documento funcional con Typst 0.15.1 comprobado por SHA-256, las fuentes y la plantilla de Retama, sus secciones permitidas y el comando que genera los documentos y su manifiesto (s1c)

Acceptance: node src/generate.ts genera con el Typst real, a partir de un contenido y un fichero de versiones de ejemplo, el PDF del documento funcional con la plantilla de Retama, solo con sus secciones permitidas, en PDF/UA-1, y su manifiesto; un binario de Typst con otra huella no se ejecuta, una fuente ausente, un aviso de Typst o un carácter que no tienen las fuentes detienen la generación sin copiar el contenido en los mensajes, y si un documento falla no se crea la carpeta de salida; las páginas PNG se comparan con referencias aprobadas si salen iguales en local y en el CI; pnpm lint, pnpm typecheck y pnpm test pasan en local y en el CI

## Request and answers

<!-- ospec:log:start -->
Request (2026-12-02T21:56:14.828Z):

> continua

Answer 1 — open-facts, user, 2026-12-03T22:39:37.852Z:

> si

Answer 2 — retract persistent-data, user, 2026-12-03T23:05:43.525Z:

> si, no hay datos persistentes
<!-- ospec:log:end -->

## Plan

<!-- ospec:plan:start -->
- Files: `NOTICE`, `docs/architecture/technical-baseline.md`, `docs/roadmap.md`, `fonts/OFL-JetBrainsMono.txt`, `fonts/OFL-StackSans.txt`, `fonts/README.md`, `package.json`, `src/artifact/manifest.ts`, `src/compose/compose.ts`, `src/compose/documents.ts`, `src/generate.ts`, `src/render/glyphs.ts`, `src/render/manifest.ts`, `src/render/render.ts`, `src/render/typst.ts`, `templates/retama.typ`, `test/compose/compose.test.ts`, `test/fixtures/functional/content.json`, `test/fixtures/functional/versions.json`, `test/generate/generate.test.ts`, `test/render/glyphs.test.ts`, `test/render/references/documento-funcional`, `test/render/render.test.ts`, `test/render/typst.test.ts`, `test/repository.test.ts`
- Work units: 4
<!-- ospec:plan:end -->

`src/render/manifest.ts` no llegó a existir: el manifiesto está en `src/artifact/manifest.ts`. `package.json` y
`test/repository.test.ts` no cambian. La respuesta acepta las seis recomendaciones de las preguntas abiertas, que
documentan la sección «Generación» de la base técnica y `templates/retama.typ`.

## Decisions

<!-- ospec:decisions:start -->
- Typst 0.15.1 solo para Linux x86_64: se descarga de su publicación en GitHub, se comprueba el SHA-256 del archivo, se extrae con el tar del sistema (Node no descomprime xz) y se comprueba el del binario antes de guardarlo en ~/.cache/retama-docs/typst/0.15.1/ y otra vez antes de cada compilación; un binario de la caché con otra huella se descarta y se descarga una sola vez más
- Typst se ejecuta sin ninguna variable del entorno, con --ignore-system-fonts, --ignore-embedded-fonts, carpetas de paquetes vacías y --pdf-standard ua-1; cualquier salida por stderr, aviso o descarga de un paquete incluidos, es un fallo
- Los mensajes de Typst se muestran sin la carpeta temporal y sin lo que citan entre acentos graves, comillas, paréntesis, llaves o corchetes, y una línea con uno sin cerrar se corta en él: con una figura rota, Typst cita bytes de la imagen dentro de un paréntesis
- Antes de llamar a Typst, src/render/glyphs.ts lee la tabla cmap (formatos 4 y 12) de las fuentes y comprueba cada texto con los caracteres que tienen todos los pesos de su tipo de letra: títulos con Stack Sans Headline y Text, texto y enlaces con Text, código con JetBrains Mono; el texto alternativo no se dibuja y no se comprueba
- La composición está en src/compose/documents.ts: cada documento tiene clave, título, resumen, posición y secciones permitidas con su título y si es obligatoria; solo se componen los documentos que declara el fichero de versiones y una clave desconocida o una sección obligatoria que falta detienen todos
- El manifiesto va en src/artifact/manifest.ts y no en src/render/, para que la entrada de publicación de S1d pueda usarlo sin cargar render ni compose
- Cada documento se compila en una carpeta temporal con una copia de la plantilla, document.json y las figuras decodificadas como ficheros; la fecha del PDF sale de la fecha de la versión (--creation-timestamp y document.date), no del reloj
- La plantilla usa los ficheros estáticos de Stack Sans (Headline 300 y 500; Text 400, 500 y 700) y JetBrains Mono (400, 500 y 700): el énfasis es Text 500 y va por fuera de lo fuerte para que juntos den 700; el código va sin resaltado y sin pasar su lenguaje a Typst; las figuras se reducen al ancho del texto y a 140 mm de alto como mucho
- La carpeta de salida se escribe en una carpeta temporal junto a ella y se renombra al final, así que un fallo no deja nada a medias
- Las páginas de referencia son los PNG a 72 ppi del ejemplo de test/fixtures/functional, comparados byte a byte; UPDATE_REFERENCES=1 los vuelve a crear
- Prior decision (memory): TSR: Typst con versión y SHA-256 fijados -> docs/architecture/technical-baseline.md: current
- Prior decision (memory): TSR: Stack Sans con OFL en el repositorio -> docs/architecture/technical-baseline.md: current
- Prior decision (memory): ADR 0001, 0004 y 0006 -> docs/architecture/decisions/: current
- Si Typst o tar terminan por una señal, como al pasar de 120 segundos, o no se pueden ejecutar, el fallo es un Failure que solo dice eso: el error de execFile copiaría el stderr sin limpiar (hallazgo de la revisión de confianza)
<!-- ospec:decisions:end -->

## Evidence

<!-- ospec:evidence:start -->
- ev-1: check-run for checks-pass (2026-12-03T22:54:48.339Z)
- ev-2: contract-spec-and-test for contract-spec-and-test (2026-12-03T22:54:48.339Z)
- ev-3: adr-impact-declaration for adr-impact-declaration (2026-12-03T22:54:48.339Z)
- ev-4: frozen-review for trust-review (2026-12-03T23:01:01.179Z, subagent-stop)
- ev-5: frozen-review for trust-review (2026-12-03T23:02:41.933Z, subagent-stop)
- ev-6: check-run for checks-pass (2026-12-03T23:03:00.684Z)
- ev-7: contract-spec-and-test for contract-spec-and-test (2026-12-03T23:03:00.684Z)
- ev-8: adr-impact-declaration for adr-impact-declaration (2026-12-03T23:03:00.684Z)
- ev-9: frozen-review for trust-review (2026-12-03T23:05:26.495Z, subagent-stop)
- ev-10: check-run for checks-pass (2026-12-03T23:05:29.401Z)
- ev-11: contract-spec-and-test for contract-spec-and-test (2026-12-03T23:05:29.401Z)
- ev-12: adr-impact-declaration for adr-impact-declaration (2026-12-03T23:05:29.401Z)
- ev-13: check-run for checks-pass (2026-12-03T23:05:46.317Z)
- ev-14: contract-spec-and-test for contract-spec-and-test (2026-12-03T23:05:46.317Z)
- ev-15: adr-impact-declaration for adr-impact-declaration (2026-12-03T23:05:46.317Z)
- ev-16: living-doc-current for living-doc (2026-12-03T23:05:50.329Z)
<!-- ospec:evidence:end -->
