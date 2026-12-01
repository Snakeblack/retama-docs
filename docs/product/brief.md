# Brief de producto: retama-docs

- Estado: foundation completada el 2026-12-01. Las respuestas en las que se apoya están en
  `docs/architecture/knowledge-map.yaml`

retama-docs genera en PDF los documentos que Retama entrega con cada proyecto y los publica en el área de clientes de
Retama. Se ejecuta en el CI de cada proyecto y no tiene ningún servicio propio.

## Problema

Una sola persona no puede maquetar y subir a mano hasta seis PDF por proyecto en cada entrega. Además, los documentos se
quedan desfasados respecto a lo que el proyecto ya tiene escrito: el brief, el alcance, la base técnica, las decisiones
de arquitectura y el roadmap. La prioridad es automatizar el trabajo y aprovechar ese contenido.

## Usuarios

| Quién | Qué necesita |
| --- | --- |
| Quien prepara los documentos de un proyecto, con ayuda de agentes | Generarlos a partir de lo que ya está escrito, revisarlos y declarar cada versión sin maquetar nada |
| El cliente | Documentos completos y actualizados, que pueda leer en pantalla, con un lector de pantalla o impresos |
| Quien mantiene retama-docs | Cambiar la plantilla o un documento en un solo sitio, sin alterar los proyectos que usan otra versión |

El código es público para que el CI de cada proyecto lo descargue sin credenciales. Solo da servicio a proyectos de
Retama y no ofrece soporte a terceros.

## Objetivos y medidas de éxito

| Objetivo | Cómo se comprueba |
| --- | --- |
| El área de clientes de Retama publica sus seis documentos | Salen de su CI, sin que nadie los maquete ni los suba a mano |
| Un proyecto nuevo puede hacer lo mismo | Los publica sin copiar la plantilla ni el código del generador. Se puede probar con un proyecto de ejemplo |

No hay plazos ni otras cifras.

## Restricciones

- El repositorio es público: no contiene datos de clientes ni credenciales, y no depende de repositorios privados.
- Los servicios de terceros cuestan casi cero.
- Los datos personales y los de clientes se guardan en la UE, también en logs y copias. Guardarlos fuera exige un ADR
  del proyecto al que pertenecen y el OK del usuario.
- La publicación sigue el contrato vigente del área de clientes.
- Los PDF se crean con Typst, sin navegador.

No hay fecha límite. Los identificadores y las fuentes de cada restricción están en
[la base técnica](../architecture/technical-baseline.md#constraints).

## Equipo y operación

Lo mantiene una persona sénior que trabaja con agentes de IA. No hay ningún servicio en producción. Para corregir un
fallo se publica una versión nueva, y cada proyecto la adopta cuando cambia el commit que tiene fijado.

## Fuera de alcance

La lista completa está en [el alcance funcional](functional-scope.md#fuera-de-alcance).
