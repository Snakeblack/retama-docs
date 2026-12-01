# Alcance funcional: retama-docs

- Estado: foundation completada el 2026-12-01

## Actores

| Actor | Qué hace |
| --- | --- |
| Quien prepara los documentos, con ayuda de agentes | Escribe las fuentes, genera y revisa los PDF en local y declara cada versión con sus cambios |
| CI del proyecto | Genera y valida los documentos en cada PR. Para publicarlos, los vuelve a generar y los envía al área de clientes |
| Quien mantiene retama-docs | Mantiene los contratos, la composición de los documentos, la plantilla y la publicación |
| Cliente | Lee los documentos en el área de clientes |
| ospec (sistema externo) | Exporta las fuentes del proyecto como contenido estructurado |
| Área de clientes de Retama (sistema externo) | Recibe, guarda y muestra las versiones publicadas |

## Documentos

| Documento | Qué cuenta |
| --- | --- |
| Documento funcional | Qué hace el sistema, para quién y con qué reglas |
| PSA | La planificación técnica inicial: la arquitectura de negocio, aplicaciones, datos e infraestructura; los diagramas de componentes, integración y colaboración, y las tecnologías, los patrones y los estándares |
| Casos de uso | Cómo usa el sistema cada actor |
| Guía de usuario | Cómo se maneja el sistema en el día a día |
| Base de datos y tratamiento de datos | Qué datos guarda el sistema y cómo los trata |
| Guía de mantenimiento | Lo que necesita saber quien mantenga el sistema |

Un proyecto puede añadir documentos a medida, que se generan y publican como los demás.

### Mínimo recomendado por tipo de proyecto

| Tipo de proyecto | Documentos |
| --- | --- |
| Aplicación web o software a medida | Los seis |
| Aplicación de escritorio | Los seis. El de datos, solo si guarda datos personales |
| Landing o web con CMS | Todos menos los casos de uso |
| Automatización o flujo agéntico | El funcional, el PSA, el de datos y la guía de mantenimiento. También la guía de usuario si alguien lo maneja a diario |
| SEO y analítica | Solo el de datos. Lo demás se entrega como informe a medida |

## Capacidades de la primera versión completa

- Valida el contenido exportado y el fichero de versiones antes de crear ningún PDF.
- Compone cada documento solo con las secciones que tiene permitidas y deja fuera las demás.
- Crea los PDF con la plantilla de Retama, tanto en local como en el CI y con las mismas versiones.
- Publica las versiones declaradas. Si la publicación se corta, al repetirla se publica lo que falta.
- Incluye los seis documentos, los mínimos por tipo de proyecto y los documentos a medida.
- Cuando algo falla, indica el documento, el campo y qué hay que corregir, sin mostrar el contenido ni la credencial.

## Recorridos

1. Preparar una versión: se actualizan las fuentes, se generan los PDF en local y se revisan. Después se declaran en el
   fichero de versiones el número nuevo y sus cambios. El CI del PR vuelve a generar y validar los PDF, pero no los
   guarda.
2. Publicar: un job genera y valida todos los documentos sin la credencial. Otro comprueba los ficheros recibidos y los
   publica.
3. Retomar una publicación cortada: se repite con las mismas versiones. El área de clientes no duplica las que ya tiene.
4. Corregir un documento publicado: se publica la versión siguiente, con su cambio. La anterior no se sustituye.
5. Adoptar otra versión de retama-docs: un PR cambia el commit fijado. Antes de fusionarlo se generan los PDF en local
   y se revisan.

## Primer tramo

El documento funcional recorre todo el camino con un JSON de ejemplo: se valida, se convierte en PDF con la plantilla y
se publica en un servidor local que simula el área de clientes. Las fases están en [el roadmap](../roadmap.md).

## Fuera de alcance

- Propuestas, presupuestos y facturas.
- Compartir código o piezas de marca con las plantillas comerciales privadas.
- Editar o generar documentos en la web. El área de clientes solo aloja los PDF.
- Retirar o restaurar versiones. Solo puede hacerlo el operador desde el área de clientes.
- Otros formatos y traducciones. Cada documento es un PDF en el idioma del proyecto.
- Crear diagramas. Se admiten figuras ya hechas con texto alternativo. Cómo se crean las del PSA se decide antes de
  empezar ese documento.
- Dar soporte a terceros.
