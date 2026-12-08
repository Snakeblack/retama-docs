# 0008. El ADR propio de un proyecto depende de lo que pasa por el CI

- Status: accepted
- Date: 2026-12-08

## Context and drivers
El ADR 0005 dice que un proyecto con datos personales o de clientes no puede usar los dos jobs sin su propio ADR y el OK
del usuario. Leída al pie de la letra, esa condición alcanza a cualquier proyecto cuyo sistema trate esos datos en
producción, aunque nunca pasen por el CI. Lo que el ADR 0005 controla es la copia temporal que se crea en la plataforma
de CI (`constraint:eu-data`): el contenido exportado, los PDF y el manifiesto, que pasan de un job a otro en el
artefacto. Las fuentes del proyecto que ya están en la plataforma no forman parte de esa copia: como dice el último
párrafo del ADR 0005, de ellas se ocupa el ADR de ese proyecto.

## Options considered
1. Decidir por lo que trata el proyecto: es fácil de comprobar, pero exige un ADR a proyectos cuyos documentos no llevan
   esos datos, y ese ADR no aportaría nada.
2. Decidir por lo que pasa por el CI: obliga a revisar el contenido exportado, pero el ADR solo hace falta cuando esos
   datos se copian de verdad en la plataforma.

## Decision
Opción 2. Este ADR modifica la condición del ADR propio de la decisión del ADR 0005, que en lo demás sigue igual:

- Un proyecto necesita su propio ADR y el OK del usuario para usar los dos jobs cuando lo que pasa por el CI lleva datos
  personales o de clientes: el contenido exportado, los PDF o su manifiesto. Los datos que trate su sistema en
  producción no cuentan si no llegan a esos ficheros.
- Por ejemplo, una aplicación que guarda datos de clientes en su base de datos no necesita ese ADR si sus documentos
  solo salen de las secciones marcadas de `docs/` y no llevan datos de una persona ni de un cliente. Una dirección de
  contacto genérica de la propia empresa, que no identifica a nadie, no cuenta como dato personal.
- Cuando hace falta, el ADR indica lo mismo que pide el ADR 0005: qué datos trata, en qué región se guardan, con qué
  garantía de transferencia y por qué no hay opción en la UE.

## Consequences
- Más fácil: un proyecto cuyos documentos no llevan esos datos usa los dos jobs sin escribir un ADR que no aporta nada.
- Más difícil: hay que revisar el contenido exportado, no solo el tipo de proyecto, y repetir la revisión cuando cambian
  las secciones marcadas, porque una sección nueva puede traer esos datos.
- Prohibido: usar los dos jobs con un contenido exportado, unos PDF o un manifiesto que lleven datos personales o de
  clientes sin el ADR del proyecto y el OK del usuario.

## Fitness function
En la revisión de cada workflow y de cada cambio de las secciones marcadas, se comprueba si el contenido exportado, los
PDF o el manifiesto llevan datos personales o de clientes y, si los llevan, que existe el ADR del proyecto.

## Review trigger
La plataforma de CI o el área de clientes empiezan a recibir otros ficheros del proyecto, o la plataforma confirma dónde
guarda los artefactos y qué acuerdo se aplica.
