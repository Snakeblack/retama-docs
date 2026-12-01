# 0007. Se trabaja solo con main, protegida, y cada cambio tiene su versión

- Status: accepted
- Date: 2026-12-01

## Context and drivers
De `main` salen los commits que fijan los proyectos, y parte de ese código puede acceder a su credencial
(`scenario:ci-trust`). Una versión nueva no cambia un proyecto hasta que este la adopta (`scenario:pinned-stability`).
El generador no tiene servicio ni preproducción, y lo mantiene una sola persona (`constraint:solo-maintainer`).

## Options considered
1. Solo `main`, protegida, con la versión en el último commit del PR: no permite cambios directos por error y el commit
   de la versión también pasa por el CI del PR, pero cada versión tiene que salir de un PR.
2. Una rama de integración, otras para preparar versiones y `main` para las versiones finales: permite probar versiones
   candidatas, pero exige más ramas, PR y confirmaciones sin que haya un entorno de preproducción.
3. Solo `main`, sin proteger, con la versión en un commit directo después de la fusión: es más sencillo, pero la
   plataforma no impide un cambio directo por error.

También se comparó empezar en la versión 1.0.0 o en la serie 0.x. La 1.0.0 deja clara la compatibilidad desde el primer
día, pero cada cambio incompatible de la primera integración obligaría a subir la versión mayor.

## Decision
Opción 1. Retama es la dueña de este proyecto, cuya única rama larga, tanto para integrar cambios como para publicar
versiones, es `main`. Solo hay un PR en vuelo, y su último commit es el de la versión. La protección se activa cuando
existe el primer check del CI. Exige un PR también a los administradores, con la rama al día y el CI en verde, y no
permite force push.

Las versiones siguen SemVer. La serie es 0.x hasta que el área de clientes publique sus seis documentos. Entonces sale
la 1.0.0. En la serie 0.x, un cambio incompatible sube la versión menor. Es incompatible dejar de admitir una versión
del contrato de contenido o del fichero de versiones, o cambiar cómo ejecuta el CI el generador de forma que deje de
funcionar. Un cambio de aspecto es compatible, pero siempre va en el registro de cambios.

El CI del generador no usa credenciales y solo trabaja con datos inventados. El área de clientes adopta cada versión
antes que los proyectos de clientes.

## Consequences
- Más fácil: hay una sola rama larga, cada cambio tiene su versión y su entrada en el registro de cambios, y nadie
  puede cambiar `main` por error sin un PR.
- Más difícil: hasta un arreglo urgente necesita un PR y esperar al CI. No hay versiones candidatas, y un fallo que el
  servidor simulado no detecte puede aparecer primero en el área de clientes. La protección no evita los riesgos de una
  cuenta de administrador comprometida, que puede desactivarla.
- Prohibido: hacer commits directos en `main` cuando ya está protegida, usar otra rama larga y poner credenciales o
  datos reales en el CI del generador.

## Fitness function
Al activar la protección, y después en cada auditoría de seguridad, se consulta la configuración de la plataforma. Se
comprueba que exige un PR también a los administradores, la rama al día y el check `quality`, y que no permite force
push. En cada PR se comprueba que el último commit es el de la versión y que el CI no usa credenciales.

## Review trigger
La plataforma no permite proteger `main` en este repositorio, otra persona empieza a mantener el generador, o un fallo
que una versión candidata habría detectado llega a un proyecto de cliente.
