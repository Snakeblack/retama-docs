# Roadmap: retama-docs

- Estado: foundation completada el 2026-12-01. Cada fase de S1 es un cambio IDD. Los hitos se dividen en cambios al
  empezarlos. El repositorio es público desde el 2026-12-08

## S1. Walking skeleton

El documento funcional recorre todo el camino con un JSON de ejemplo, hasta publicarse en un servidor local que simula
el área de clientes.

| Fase | Qué entrega | ADRs |
| --- | --- | --- |
| S1a. Proyecto y CI | El proyecto en TypeScript con versiones fijadas, los ficheros de licencia y el CI con el check `quality`. Cuando ese check exista, se protege `main` | 0007 |
| S1b. Contratos | La versión 1 de los contratos del contenido y del fichero de versiones, con esquemas, documentación y ejemplos válidos y no válidos. El validador propio se contrasta con Ajv | 0002, 0003 |
| S1c. PDF del documento funcional | La descarga comprobada de Typst, las fuentes, la plantilla de Retama, las secciones permitidas y el job que genera. Se comprueba si las páginas salen iguales en local y en el CI, y se revisa la accesibilidad | 0001, 0004, 0006 |
| S1d. Publicación | El job que publica, con la validación de los ficheros recibidos y el envío al servidor simulado. Se prueban cada respuesta, los cortes y la repetición | 0005, 0006 |

## Hitos

Antes de cerrar un hito se hace una auditoría de seguridad. Un fallo grave confirmado impide cerrarlo hasta que se
corrige.

M1, el contenido real, se divide en tres cambios. M1a y M1b se hacen en otros repositorios, y la auditoría de M1 va al
cerrar M1c.

M3, los seis documentos, se divide en cinco cambios, uno por documento, y la auditoría de M3 va al cerrar M3e. Cada
uno se construye con un contenido de ejemplo, y a la vez el área de clientes escribe en su repositorio las fuentes de
ese documento, con sus marcas. Antes de la versión 1.0.0, que sale cuando el área de clientes publica los seis, se
genera cada documento con su contenido exportado y se revisa qué secciones puede incluir, como en M1c.

M4, los tipos de proyecto y los documentos a medida, se divide en dos cambios, y la auditoría de M4 va al cerrar M4b.
El tipo de proyecto y los documentos a medida entran juntos, porque los dos piden campos nuevos en el fichero de
versiones y cada campo nuevo exige otra versión de su contrato.

| Hito | Qué incluye | ADRs |
| --- | --- | --- |
| M1a. Exportación de ospec | En ospec-workflow: ospec exporta según el contrato las secciones marcadas de `docs/` y los ADR, con identificadores estables, como dice la [base técnica](architecture/technical-baseline.md#exportación-de-ospec). La foundation escribe las marcas al crear los documentos | 0001, 0002 |
| M1b. Marcas en el área de clientes | En el repositorio del área de clientes: las marcas del brief, el alcance y el glosario | 0001 |
| M1c. Documento funcional real | La composición usa los identificadores de M1a en lugar de los provisionales. Se genera el documento funcional del área de clientes con su contenido exportado y se revisa qué secciones puede incluir | 0001, 0002 |
| M2. Workflows de ejemplo y guía | El workflow de ejemplo que publica con los dos jobs, el que comprueba cada PR y la [guía para adoptarlos](adoption.md). La primera publicación real la hace el área de clientes en su repositorio | 0003, 0004, 0005, 0006, 0008 |
| M3a. Casos de uso | El documento de casos de uso, con sus secciones permitidas y un contenido de ejemplo. En el área de clientes, sus fuentes | 0001, 0002 |
| M3b. Guía de usuario | La guía de usuario, con sus secciones permitidas y un contenido de ejemplo. En el área de clientes, sus fuentes | 0001, 0002 |
| M3c. Base de datos y tratamiento de datos | El documento de datos, con sus secciones permitidas y un contenido de ejemplo. En el área de clientes, sus fuentes | 0001, 0002 |
| M3d. Guía de mantenimiento | La guía de mantenimiento, con sus secciones permitidas y un contenido de ejemplo. En el área de clientes, sus fuentes | 0001, 0002 |
| M3e. PSA | El PSA, con sus secciones permitidas, sus diagramas y un contenido de ejemplo. En el área de clientes, sus fuentes y sus diagramas | 0001, 0002 |
| M4a. Comprobación al publicar | La publicación comprueba cada entrada del artefacto con el catálogo, y su versión y sus cambios con el fichero de versiones, que toma del repositorio del proyecto | 0003, 0005, 0006 |
| M4b. Tipos de proyecto y documentos a medida | La versión 2 del contrato del fichero de versiones, con el tipo de proyecto y los documentos a medida. Si a un proyecto le falta un documento del mínimo recomendado para su tipo, la generación lo avisa y sigue. Con este hito termina la primera versión completa | 0001, 0002, 0003 |
| M5. Proyecto nuevo | Un proyecto de ejemplo publica sus documentos sin copiar la plantilla ni el código del generador | 0004, 0005, 0006 |

## Decisiones aplazadas

| Decisión | Responsable | Último momento responsable |
| --- | --- | --- |
| Secciones permitidas en cada documento | Usuario | Las del funcional se decidieron en S1c con datos de ejemplo y se confirmaron en M1c con los del área de clientes, como dice la [base técnica](architecture/technical-baseline.md#generación). Para los demás, antes de empezar cada uno |
| Cómo se ata la credencial de publicación a la rama de integración: un environment de GitHub limitado a esa rama, que en los repositorios privados exige GitHub Pro o Team, o un token OIDC de GitHub Actions que el área de clientes verifica, en lugar de un secreto del repositorio. Hasta entonces, quien tiene permiso de escritura puede leer la credencial, como dice la [guía de adopción](adoption.md#la-credencial). En un repositorio privado de una cuenta personal, GitHub no admite colaboradores de solo lectura: todos tienen permiso de escritura | Usuario | Antes de M5, o antes si un repositorio que publica da permiso de escritura a quien no puede publicar |

## Gaps abiertos

| Gap | Efecto | Cómo se cierra |
| --- | --- | --- |
| No está confirmado dónde guarda GitHub los artefactos con el plan actual ni si su acuerdo de tratamiento de datos cubre ese plan | Un proyecto cuyo contenido exportado, PDF o manifiesto lleven datos personales o de clientes no puede usar los dos jobs sin su propio ADR y el OK del usuario (ADR 0005 y 0008) | El usuario consulta las condiciones de su plan o pregunta a GitHub antes de la primera publicación de un proyecto así |
| El área de clientes todavía no tiene guía de usuario ni diagramas para el PSA | M3 no puede terminar | Se escriben o se crean en su repositorio, a la vez que M3b y M3e, y se comprueban antes de la versión 1.0.0 |
| La plantilla solo se ha revisado con PDF/UA-1 y con la estructura etiquetada del PDF, no con un lector de pantalla ni impresa | Puede haber un problema de lectura o de impresión que las comprobaciones automáticas no ven (`accessible-printable-pdf`) | El usuario la revisa con un lector de pantalla y en papel antes de la primera publicación real, que hace el área de clientes, y otra vez con cada cambio de la plantilla. La [guía de adopción](adoption.md) lo pide antes de publicar |
| Solo quien prepara la adopción comprueba que el commit de retama-docs que fija un proyecto es el de su tag y está en `main`. Quien fusiona el PR y el CI no lo repiten, nadie comprueba el commit de ospec-workflow y los tags `v*` no están protegidos ni firmados | Si un PR fija un commit que no es una versión (GitHub puede servir por el repositorio de retama-docs un commit que solo está en un fork) o alguien con escritura mueve un tag a otro commit de `main`, `publish` ejecuta ese código con la credencial. Un commit así de ospec-workflow decide los PDF que se publican | Se comprueba si `actions/checkout` descarga por su SHA un commit que solo está en un fork, quién abre y quién fusiona en cada proyecto los PR que cambian estos commits y qué reglas protegen los tags. Con eso, el usuario decide si quien fusiona repite las comprobaciones, si las hace el CI de los ejemplos o si una regla de GitHub protege los tags `v*`, antes de que un proyecto que publica acepte esos PR de quien no puede publicar |
| La [guía de adopción](adoption.md#la-credencial) pone condiciones a `snapshot.yml`, porque recibe la misma credencial que `publish`, pero nada lo vuelve a comprobar. La última revisión de los proyectos que publican se hizo a mano el 2026-12-09 | Un cambio en el `snapshot.yml` de un proyecto, en sus disparadores, sus actions o lo que ejecuta en el job con la credencial, la expone aunque los jobs de `documents.yml` estén separados (ADR 0005) | El usuario decide antes de M5 si la guía pide revisar el `snapshot.yml` del proyecto en cada adopción o si el área de clientes da a cada workflow su propia credencial |
| Nada ata los PDF que se revisan en local antes de declarar una versión con los que la CI genera y publica después. En el PSA la ventana es mayor: un ADR fusionado después de la revisión entra en la versión publicada | Se puede publicar, con una versión ya revisada, contenido que nadie ha revisado | La auditoría de M4 lo revisa, porque quedó aplazado en la de M3. Si se confirma, un cambio ata la versión declarada al contenido revisado |
