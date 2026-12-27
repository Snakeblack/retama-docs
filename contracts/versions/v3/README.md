# Contrato del fichero de versiones, versión 3

Cada documento necesita una revisión local antes de publicarse. Rigen las reglas de la
[versión 2](../v2/README.md) con dos cambios. El valor de `contract` es 3 y cada documento, también
uno a medida, requiere `reviewedSha256`, una cadena de 64 cifras hexadecimales en minúscula.
El [esquema](schema.json) comprueba el formato. El [ejemplo](examples/valid/reviewed.json) usa una huella ficticia.

## Qué se revisa

El generador calcula el SHA-256 del JSON en UTF-8 sin sangrado ni salto final de un objeto con dos propiedades.
`generator` es la versión de retama-docs en package.json. `document` es el documento compuesto antes de
renderizarlo, con la clave, el proyecto, título, resumen, posición, versión, fecha, cambios, secciones,
decisiones y figuras que correspondan. La propia huella queda fuera.

Se aplica JSON.stringify con las claves de cada objeto ordenadas por unidades UTF-16 y con las listas en
su orden original (src/review.ts). Así, reordenar las propiedades de un cambio no afecta a la revisión.
Alterar el orden de las secciones de un informe sí la invalida. El tipo de proyecto solo cambia los avisos.

## Generación y publicación

Sigue la [guía de revisión](../../../docs/adoption.md#revisar-el-contenido). La vista previa escribe
`review.json`, un objeto que asigna a cada clave de documento su huella. No crea manifiesto.
La generación normal comprueba todas las huellas antes de preparar el lote. El manifiesto incluye
`reviewedSha256` junto a `sha256`, que sigue identificando los bytes del PDF generado.
El publicador compara la primera con el fichero del proyecto y la segunda con el PDF recibido.
No vuelve a componer los documentos ni puede saber quién los revisó.

Las versiones 1 y 2 siguen admitiéndose sin este campo ni esta comprobación.
