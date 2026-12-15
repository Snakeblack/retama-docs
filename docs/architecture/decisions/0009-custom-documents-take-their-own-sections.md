# 0009. Un documento a medida lleva solo sus propias secciones, con el título de su fuente

- Status: accepted
- Date: 2026-12-15

## Context and drivers
El ADR 0001 dice que el generador decide las secciones, el orden y los títulos de cada documento, y que cada uno solo
incluye las secciones que tiene permitidas. Un documento a medida, como el informe de un proyecto de SEO y analítica,
no es uno de los seis: retama-docs no sabe qué cuenta ni qué secciones necesita, y el proyecto tiene que poder
añadirlo sin cambiar retama-docs. Lo que entra en un PDF llega al cliente, y una sección permitida en otro documento
puede llevar texto que no está escrito para él, como las cuentas y los accesos de la guía de mantenimiento o los ADR.
Las secciones se identifican por un identificador estable, nunca por su título (`constraint:publication-contract`).

## Options considered
1. Una regla fija: el documento a medida con la key `informe-seo` lleva las secciones del contenido cuyo identificador
   empieza por `custom.informe-seo.`, en el orden del contenido y con el título de su fuente. El proyecto escribe
   esas secciones solo para ese documento, pero no puede llevar a él una sección de otro.
2. El fichero de versiones da la lista de identificadores del documento, que puede ser cualquiera del contenido: es más
   flexible, pero un cambio en ese fichero puede llevar a un PDF del cliente una sección que no está escrita para él.

## Decision
Opción 1. Este ADR modifica, solo para los documentos a medida, la decisión del ADR 0001, que en lo demás sigue igual:

- Un documento a medida lleva las secciones `custom.<key>.*` del contenido, en el orden del contenido y con el título
  de su fuente, y necesita al menos una. Ninguna otra sección entra en él, tampoco una de los seis ni un ADR.
- El proyecto declara su título, su resumen y su posición en el fichero de versiones, con la versión 2 de su contrato.
  Su posición no puede repetir la de uno de los seis ni la de otro documento a medida.
- Los seis documentos de retama-docs no cambian: sus secciones, su orden y sus títulos siguen en la composición.

## Consequences
- Más fácil: un proyecto añade un documento a medida sin cambiar retama-docs, y lo que lleva se ve en sus fuentes por
  el prefijo de cada marca.
- Más difícil: el contenido de un documento a medida se escribe aparte, aunque se parezca al de otra sección, y sus
  títulos se revisan en las fuentes, porque retama-docs no los fija.
- Prohibido: llevar a un documento a medida una sección que no empieza por `custom.<key>.` y elegir sus secciones en el
  fichero de versiones.

## Fitness function
Las pruebas de composición comprueban que un documento a medida solo lleva sus secciones `custom.<key>.*`, en el orden
del contenido y con su título, que no lleva una de los seis ni un ADR, y que sin ninguna no se compone nada.
- Check: `node --test "test/compose/**/*.test.ts"`

## Review trigger
Un proyecto necesita llevar la misma sección a uno de los seis y a un documento a medida, o un cliente lee en un
documento a medida un texto que no estaba escrito para él.
