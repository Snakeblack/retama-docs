# 0001. El generador compone los documentos con secciones permitidas de las fuentes exportadas

- Status: accepted
- Date: 2026-12-01

## Context and drivers
Los documentos salen de textos que el proyecto ya mantiene, para no duplicarlos ni dejar que se desfasen. Las fuentes
mezclan lo que necesita el cliente con notas internas, y una versión publicada no se puede sustituir
(`scenario:safe-publication`). El exportador es una herramienta pública y genérica, mientras que los documentos y la
plantilla son de Retama (`constraint:retama-only`). Una sola persona mantiene todo (`constraint:solo-maintainer`).

## Options considered
1. El exportador entrega las fuentes y el generador compone los documentos: un cambio en un documento no exige otra
   versión del exportador si ya entrega las fuentes necesarias, pero el generador tiene que conocer su significado.
2. El exportador entrega los documentos ya compuestos: el generador es más sencillo, pero una herramienta genérica
   tendría que conocer los documentos de Retama, y cada cambio exigiría publicar y adoptar otra versión de ella.
3. Cada proyecto escribe aparte los textos para el cliente: controla mejor lo que se publica, pero duplica el contenido
   y puede volver a desfasarse.

Si el generador compone los documentos, también se consideró incluir todo lo exportado. Es más sencillo, pero puede
publicar notas internas.

## Decision
Opción 1. El exportador entrega las fuentes del proyecto sin conocer los documentos de Retama, y el generador decide
las secciones, el orden y los títulos de cada documento. Cada documento solo incluye las secciones que tiene
permitidas, y las demás quedan fuera. Las secciones tienen identificadores estables, que no dependen de sus títulos. El
área de clientes guarda y muestra las versiones publicadas, pero no genera documentos. Una persona revisa los PDF en
local antes de declarar una versión.

## Consequences
- Más fácil: los documentos aprovechan lo que ya está escrito, y cambiar su composición no exige cambiar el exportador
  si este ya entrega las fuentes necesarias.
- Más difícil: el generador tiene que conocer el significado de cada fuente, y cada sección nueva debe permitirse antes
  de incluirla. Una sección permitida también puede contener texto interno, así que alguien tiene que revisarla.
- Prohibido: incluir una sección que no esté permitida, identificar las secciones por su título y generar documentos
  desde el área de clientes.

## Fitness function
Las pruebas de composición comprueban que una sección que no está permitida nunca llega al documento, aunque comparta
título con otra que sí lo está. También comprueban que cambiar el título o el idioma de una sección no cambia su lugar.
En la revisión de cada documento se comprueba si sus secciones permitidas contienen texto interno.
- Check: `node --test "test/compose/**/*.test.ts"`

## Review trigger
Un texto interno llega a una versión publicada, o los proyectos necesitan composiciones tan distintas que el generador
ya no puede definirlas.
