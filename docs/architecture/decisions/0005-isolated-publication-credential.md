# 0005. Solo el job que publica recibe la credencial, y no se fía de los ficheros que le llegan

- Status: accepted
- Date: 2026-12-01

## Context and drivers
Para crear los documentos se ejecutan el exportador, el generador y el motor de PDF. Solo la publicación necesita la
credencial, y quien la robe puede publicar documentos falsos en el proyecto (`scenario:ci-trust`). Para separar ambos
pasos, los PDF tienen que pasar de un job a otro, lo que crea una copia temporal en la plataforma de CI. El 2026-12-01
no se pudo confirmar dónde la guarda con el plan actual ni si el acuerdo de tratamiento de datos cubre ese plan
(`constraint:eu-data`). El repositorio del generador es público (`constraint:public-repo`).

## Options considered
1. Dos jobs, con un artefacto temporal entre ellos: la credencial no llega al job que ejecuta el exportador ni el motor,
   pero se crea una copia temporal de los PDF.
2. Un job con dos pasos: evita esa copia, pero el paso con la credencial comparte máquina con el código anterior, que
   podría dejar cambios para robarla. Las fuentes del proyecto siguen en la plataforma, así que puede hacer falta
   igualmente un ADR.

Para publicar también se comparó usar el generador o repetir los comandos en cada proyecto. Los comandos evitan que el
generador acceda a la credencial, pero duplican la gestión de versiones y errores, y son más difíciles de probar.

Para revisar los PDF se comparó hacerlo en local o guardarlos como artefacto del PR. La segunda opción permite ver los
del CI, pero crea otra copia en cada ejecución.

## Decision
Opción 1, y publica el generador:

- El primer job genera y valida los PDF sin la credencial. Los guarda con su manifiesto en un artefacto de 1 día.
- El segundo job descarga el generador por su commit completo y no ejecuta el exportador ni el motor. Trata el artefacto
  como un dato que no es de confianza y vuelve a validarlo antes de enviar el primer documento.
- El código que publica no usa paquetes de terceros. La dirección de destino está en ese código y no se lee de los
  ficheros recibidos. La credencial solo se envía al área de clientes, por HTTPS y sin seguir redirecciones. No aparece
  en los logs ni en los argumentos.
- Los PDF se revisan en local antes de declarar la versión. El CI del PR los genera y valida, pero no los guarda.
- Un proyecto con datos personales o de clientes no puede usar los dos jobs sin su propio ADR y el OK del usuario. El
  ADR debe indicar qué datos trata, en qué región se guardan, con qué garantía de transferencia y por qué no hay opción
  en la UE.

## Consequences
- Más fácil: un fallo del exportador o del motor no da acceso a la credencial, y la publicación se prueba una sola vez
  para todos los proyectos.
- Más difícil: los PDF quedan 1 día en la plataforma, donde puede descargarlos quien tenga acceso de lectura al
  repositorio del proyecto. El código que publica puede acceder a la credencial, así que hay que revisar cada commit
  antes de adoptarlo. Los PDF no se pueden ver desde el PR, y el CI no puede comprobar que alguien los haya revisado.
  Los proyectos con datos personales o de clientes no pueden publicar mientras no tengan su ADR.
- Prohibido: dar la credencial al job que genera; ejecutar el exportador, el motor o paquetes de terceros en el paso que
  la recibe; leer la dirección de destino de un fichero, y guardar los PDF como artefacto de un PR.

Este ADR no autoriza a ningún proyecto a guardar datos fuera de la UE. Tampoco resuelve los datos personales o de
clientes que las fuentes de un proyecto ya tengan en la plataforma. De eso debe ocuparse el ADR de ese proyecto.

## Fitness function
Las pruebas usan un servidor local simulado y comprueban que se rechazan los artefactos alterados y las redirecciones,
y que la credencial no aparece en los logs ni en los argumentos. También comprueban que la entrada de publicación no
carga, ni siquiera de forma indirecta, los módulos que componen o crean documentos, que no lanza procesos y que no usa
paquetes de terceros.
En la revisión de cada workflow se comprueba que solo recibe la credencial el paso que publica, que el artefacto dura 1
día y que existe el ADR del proyecto cuando hace falta.
- Check: `node --test "test/publish/**/*.test.ts"`

## Review trigger
La plataforma confirma dónde guarda los artefactos y qué acuerdo se aplica, permite pasar los PDF entre jobs sin
guardarlos, la credencial aparece fuera del paso que publica, o se publica un error que se habría visto en los PDF del
CI.
