# 0004. Los proyectos ejecutan el generador por un commit fijado, con un motor comprobado y sin servicio propio

- Status: accepted
- Date: 2026-12-01

## Context and drivers
El generador se ejecuta en el CI de los proyectos con contenido de clientes, así que solo puede ejecutar código fijado y
comprobado (`scenario:ci-trust`). Los documentos de un proyecto no pueden cambiar hasta que este adopte otra versión
(`scenario:pinned-stability`). Los servicios de terceros cuestan casi cero (`constraint:low-cost`), el motor de PDF no
usa navegador (`constraint:pdf-engine`) y el repositorio es público (`constraint:public-repo`).

## Options considered
1. Descargar el generador por su commit completo y comprobar la huella del motor antes de ejecutarlo: no hace falta
   mantener un registro ni una imagen, pero cada ejecución sin caché descarga el motor y depende de la plataforma que
   lo publica.
2. Una imagen de contenedor fijada por su huella: también fija las bibliotecas del sistema, pero hay que construirla,
   alojarla y mantener al día sus parches de seguridad.
3. Un paquete con todo en cada versión: solo hay una descarga, pero hay que mantener el proceso que lo crea y
   redistribuir el motor con su licencia.

## Decision
Opción 1, sin ningún servicio propio. Cada proyecto fija el commit completo del generador. El generador fija la versión
y la huella del motor, y no lo ejecuta si la huella no coincide. Las fuentes están en el repositorio del generador, que
no usa las del sistema ni las integradas en el motor. Las plantillas no usan paquetes que el motor tenga que descargar.
Cualquier aviso del motor es un error. El comando se ejecuta con las mismas versiones en local y en el CI. Con la misma
entrada y las mismas versiones, el contenido y el aspecto deben ser iguales, aunque cambien los bytes del PDF.

## Consequences
- Más fácil: no hay infraestructura que mantener, cada proyecto decide cuándo adopta una versión y los PDF revisados en
  local usan las mismas versiones que los del CI.
- Más difícil: si el motor o el generador no se pueden descargar, no se publican versiones nuevas. Si desaparece el
  binario fijado, hay que encontrar una copia con la misma huella o adoptar otra versión del generador. Las bibliotecas
  del sistema no quedan fijadas.
- Prohibido: fijar el generador por una rama o una etiqueta, ejecutar un motor sin comprobar, usar fuentes ajenas al
  repositorio o paquetes descargados por el motor, e ignorar sus avisos.

## Fitness function
Las pruebas usan el motor real y comprueban que un binario con otra huella no se ejecuta, que las plantillas no usan
paquetes y que una fuente ausente o cualquier aviso detienen la generación. Las pruebas de aspecto del roadmap
comprueban que las páginas no cambian sin aprobación.
Al adoptar una versión, se revisa que el proyecto fija el commit completo.
- Check: `node --test "test/render/**/*.test.ts"`

## Review trigger
No se puede descargar una versión del motor que usa algún proyecto, una diferencia entre sistemas cambia los documentos,
o un proyecto usa un CI que no puede ejecutar el generador de esta forma.
