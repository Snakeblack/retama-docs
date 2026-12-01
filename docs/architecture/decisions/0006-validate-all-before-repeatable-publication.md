# 0006. Se validan todos los documentos antes de publicar, y la publicación se puede repetir

- Status: accepted
- Date: 2026-12-01

## Context and drivers
Los documentos se envían de uno en uno, y una versión publicada no se sustituye (`constraint:publication-contract`). Un
error en un documento o un corte puede dejar la publicación a medias (`scenario:safe-publication`). Volver a enviar la
versión que ya ve el cliente no cambia nada, aunque los bytes del PDF sean distintos.

## Options considered
1. Generar y validar todos los documentos antes de publicar el primero, y permitir que la publicación se repita: los
   errores que se pueden detectar antes no dejan nada a medias, pero un documento no válido detiene todos los demás.
2. Generar, validar y publicar cada documento por separado: un error no detiene los demás, pero la entrega puede quedar
   incompleta.
3. Publicar todos los documentos en una sola operación: evita una publicación parcial, pero el contrato actual no lo
   permite y habría que cambiar el área de clientes.

## Decision
Opción 1. El generador crea y valida todos los documentos antes de preparar los ficheros para publicarlos. Si uno
falla, no prepara ninguno. Antes del primer envío, el job que publica vuelve a validar todos los ficheros recibidos. Si
la publicación se corta, se repite con las mismas versiones: los documentos ya publicados no cambian y se publican los
que faltan. Los fallos temporales se reintentan un número limitado de veces. Cualquier otro rechazo detiene la
publicación e indica el documento y qué hay que corregir, sin mostrar el contenido.

## Consequences
- Más fácil: un error de contenido, formato o tamaño detectado antes de publicar no deja una entrega a medias. Después
  de un corte, basta con repetir la publicación.
- Más difícil: un documento no válido detiene todos los demás. Hay errores que solo puede detectar el área de clientes,
  como un número de versión incorrecto, un tope superado o una credencial no válida. Si ocurren después de publicar
  otros documentos, esos no se pueden deshacer desde el CI. Hay que corregir el error y repetir la publicación.
- Prohibido: publicar antes de validar todos los documentos, cambiar una versión automáticamente para evitar un rechazo
  y reintentar sin límite.

## Fitness function
Las pruebas de generación comprueban que un solo documento no válido impide preparar los ficheros para publicar. Las de
publicación, que ejecuta la comprobación del ADR 0005, cortan el proceso después de cada documento. Al repetirlo,
comprueban que se publica lo que falta sin duplicar versiones. También comprueban que los reintentos tienen un límite.
- Check: `node --test "test/generate/**/*.test.ts"`

## Review trigger
El área de clientes permite publicar varios documentos en una sola operación, o un documento no válido retrasa con
frecuencia la entrega de los demás.
