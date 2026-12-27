# 0010. La versión 3 del contrato vincula cada documento al contenido revisado

- Status: accepted
- Date: 2026-12-26

## Context and drivers
Entre la revisión local y la primera publicación puede cambiar una sección, por ejemplo si el PSA incorpora
otro ADR. La huella del PDF del manifiesto se calcula después de ese cambio (`scenario:safe-publication`).
El ADR 0004 permite que los bytes del PDF varíen aunque se conserve su aspecto (`scenario:pinned-stability`).

## Options considered
1. Guardar la huella de cada documento compuesto junto a su versión. Se revisan juntos en el mismo PR.
2. Mantener un segundo fichero de revisiones. Exige coordinar dos ficheros y sus copias en el CI.
3. Comparar los PDF byte a byte. Podría rechazar páginas idénticas.

## Decision
Opción 1. Este ADR modifica el ADR 0003 solo para el contrato 3. Cada entrada de versions.json lleva
reviewedSha256. La huella incluye la versión de retama-docs y el documento compuesto, con sus metadatos,
secciones y figuras. Se ordenan las claves de los objetos y se conserva el orden de las listas.

La vista previa local entrega los PDF y sus huellas sin manifiesto publicable. La persona que los revisa
declara las huellas. La generación normal comprueba el lote entero y la publicación contrasta las huellas
del manifiesto con las del fichero del proyecto. Los contratos 1 y 2 siguen funcionando como antes.

## Consequences
- Más fácil: detectar un cambio posterior a la revisión antes del primer envío.
- Más difícil: al adoptar otra versión del generador hay que revisar todos los documentos del contrato 3.
- Prohibido: subir versiones automáticamente, publicar la vista previa o aceptar solo parte del lote.

## Fitness function
Las pruebas comprueban que se puede revisar un documento, que un cambio impide generar el lote y que una
huella distinta en el manifiesto detiene la publicación.
- Check: `node --test "test/generate/**/*.test.ts" "test/publish/**/*.test.ts"`

## Review trigger
Un cambio en el formato de composición impide repetir una revisión con el mismo generador o se necesita
revisar por separado el contenido y el diseño.
