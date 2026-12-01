# 0003. Cada proyecto declara en su repositorio las versiones de sus documentos

- Status: accepted
- Date: 2026-12-01

## Context and drivers
El contrato de publicación exige que el proyecto declare cada versión y, a partir de la segunda, sus cambios. La
credencial no puede leer qué versión ve el cliente, y una versión publicada no se sustituye
(`constraint:publication-contract`). Para retomar una publicación cortada hay que usar los mismos datos
(`scenario:safe-publication`).

## Options considered
1. Un fichero versionado en el repositorio del proyecto: los cambios se revisan en un PR y cada publicación puede
   repetirse con los mismos datos, pero alguien puede olvidarse de subir la versión.
2. El mismo fichero con una huella del contenido: detecta ese olvido, pero hay que actualizar la huella en cada versión
   y avisa hasta con cambios mínimos.
3. Datos escritos a mano al iniciar cada publicación: no hay que mantener un fichero, pero nadie los revisa en un PR y
   hay que conservarlos para poder repetirla.

## Decision
Opción 1. Cada proyecto declara en un fichero versionado de su repositorio la versión de cada documento y sus cambios.
El fichero no incluye una huella del contenido. El generador define y valida su formato, que tiene su propio contrato
versionado. El generador no guarda nada entre ejecuciones, y el área de clientes conserva las versiones publicadas.

## Consequences
- Más fácil: cada versión se revisa en un PR, queda en el historial y puede volver a publicarse con los mismos datos.
- Más difícil: si alguien cambia el contenido sin subir la versión, el área de clientes responde que no hay cambios y
  el cliente sigue viendo el PDF anterior. El generador no puede detectarlo.
- Prohibido: calcular o subir la versión automáticamente, pedir sus datos al iniciar una publicación, y guardar
  versiones o estado en el generador.

## Fitness function
Las pruebas conservan ejemplos válidos y no válidos de cada versión admitida del fichero. También comprueban que la
versión 1 no exige cambios, que las siguientes exigen entre 1 y 20, y que se respetan los límites de cada campo.
- Check: `node --test "test/versions/**/*.test.ts"`

## Review trigger
Un cliente sigue viendo un documento desactualizado porque nadie subió su versión, o la credencial de publicación
puede leer la que ve el cliente.
