# 0002. El contenido llega con un contrato versionado y un conjunto cerrado de bloques

- Status: accepted
- Date: 2026-12-01

## Context and drivers
El exportador y el generador cambian por separado, y cada proyecto fija la versión que usa de cada uno. Si el contenido
no es compatible, hay que rechazarlo sin crear un PDF a medias (`scenario:contract-compatibility`). También hay que
validarlo antes de publicar el primer documento (`scenario:safe-publication`), y las tablas y las figuras deben ser
accesibles (`scenario:accessible-printable-pdf`).

## Options considered
1. Un JSON con un conjunto cerrado de bloques: la validación es estricta y el generador no tiene que interpretar
   Markdown, pero el exportador tiene que convertirlo.
2. Un JSON con Markdown en cada sección: el exportador es más sencillo, pero el generador tiene que interpretar ese
   Markdown, decidir qué parte admite y evitar que algo se pierda o se muestre mal.

Para la evolución del contrato se compararon dos opciones. Si conviven varias versiones, hay que mantener y probar cada
una, pero un proyecto puede actualizar primero el generador y después el exportador. Con una sola versión hay menos
código, pero, si el exportador deja de entregar la anterior, cada proyecto tiene que actualizar los dos a la vez.

## Decision
Opción 1, con varias versiones del contrato a la vez. El contenido es un JSON que indica la versión de su contrato y
solo admite estos bloques: título, párrafo, lista, tabla, código y figura con texto alternativo. El generador rechaza
los bloques que no conoce y las versiones que no admite, e indica qué hay que actualizar. El esquema, la documentación y
los ejemplos del contrato están en el repositorio del generador, que es quien lo lee.

La versión del contrato no depende de la del generador. Una versión nueva se añade sin quitar la anterior. Dejar de
admitir una rompe la compatibilidad. El generador trata el contenido siempre como datos y nunca como código de la
plantilla.

## Consequences
- Más fácil: los errores se detectan antes de crear el PDF, y cada proyecto puede actualizar primero el generador y
  después el exportador.
- Más difícil: el exportador tiene que convertir todo el Markdown en bloques. Además, un tipo nuevo de bloque exige otra
  versión del contrato, y hay que mantener y probar todas las versiones admitidas.
- Prohibido: interpretar Markdown en el generador, ignorar un bloque desconocido, admitir una figura sin texto
  alternativo y cambiar una versión del contrato de forma que rechace contenido que antes era válido.

## Fitness function
Las pruebas conservan ejemplos válidos y no válidos de cada versión admitida, y comprueban que el validador propio y
otro independiente, basado en el esquema, aceptan y rechazan los mismos. También comprueban que se rechazan los bloques
desconocidos, las figuras sin texto alternativo y las versiones no admitidas.
- Check: `node --test "test/contract/**/*.test.ts"`

## Review trigger
Un documento necesita contenido que los bloques no pueden representar, o mantener varias versiones cuesta más que
actualizar los proyectos a la vez.
