# Roadmap: retama-docs

- Estado: foundation completada el 2026-12-01. Cada fase de S1 es un cambio IDD. Los hitos se dividen en cambios al
  empezarlos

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

| Hito | Qué incluye | ADRs |
| --- | --- | --- |
| M1a. Exportación de ospec | En ospec-workflow: ospec exporta según el contrato las secciones marcadas de `docs/` y los ADR, con identificadores estables, como dice la [base técnica](architecture/technical-baseline.md#exportación-de-ospec). La foundation escribe las marcas al crear los documentos | 0001, 0002 |
| M1b. Marcas en el área de clientes | En el repositorio del área de clientes: las marcas del brief, el alcance y el glosario | 0001 |
| M1c. Documento funcional real | La composición usa los identificadores de M1a en lugar de los provisionales. Se genera el documento funcional del área de clientes con su contenido exportado y se revisa qué secciones puede incluir | 0001, 0002 |
| M2. Primera publicación real | Un workflow de ejemplo con los dos jobs y la guía para adoptarlo. El área de clientes publica su documento funcional | 0003, 0004, 0005, 0006 |
| M3. Los seis documentos | Los casos de uso, la guía de usuario, el documento de datos, la guía de mantenimiento y, al final, el PSA. Cuando el área de clientes publique los seis, sale la versión 1.0.0 | 0001, 0002 |
| M4. Tipos de proyecto y documentos a medida | Los mínimos recomendados por tipo de proyecto y los documentos a medida. Con este hito termina la primera versión completa | 0001, 0002, 0003 |
| M5. Proyecto nuevo | Un proyecto de ejemplo publica sus documentos sin copiar la plantilla ni el código del generador | 0004, 0005, 0006 |

## Decisiones aplazadas

| Decisión | Responsable | Último momento responsable |
| --- | --- | --- |
| Cuándo se hace público el repositorio, que es privado desde el 2026-12-01 | Usuario | Después de S1a, con la licencia y la protección de `main`, y antes de que otro proyecto lo descargue en su CI (M2) |
| Secciones permitidas en cada documento | Usuario | Las del funcional se decidieron en S1c con datos de ejemplo, como dice la [base técnica](architecture/technical-baseline.md#generación), y se revisan en M1c con datos reales. Para los demás, antes de empezar cada uno |
| Tipo de máquina para el job que publica: una virtual nueva o un contenedor en una compartida | Mantenimiento | Antes de terminar el workflow de ejemplo, en M2 |
| Cómo se crean los diagramas del PSA | Usuario | Antes de empezar el PSA, en M3 |
| Si la falta de un documento del mínimo recomendado solo produce un aviso o detiene la generación | Usuario | Antes de empezar M4 |

## Gaps abiertos

| Gap | Efecto | Cómo se cierra |
| --- | --- | --- |
| ospec todavía no exporta el contenido | Las pruebas usan un JSON de ejemplo, y M1c no puede empezar | Con M1a, en ospec-workflow |
| No está confirmado dónde guarda GitHub los artefactos con el plan actual ni si su acuerdo de tratamiento de datos cubre ese plan | Un proyecto con datos personales o de clientes no puede usar los dos jobs sin su propio ADR y el OK del usuario (ADR 0005) | El usuario consulta las condiciones de su plan o pregunta a GitHub antes de la primera publicación de un proyecto así |
| El área de clientes todavía no tiene guía de usuario ni diagramas para el PSA | M3 no puede terminar | Se escriben o se crean en su repositorio antes de cada documento |
| La protección de `main` está activa desde el 2026-12-02 con el repositorio privado, pero no se ha comprobado que se mantenga al hacerlo público | Si se pierde, `main` admite cambios directos, en contra del ADR 0007 | Se consulta con la API de GitHub justo después de hacerlo público. Si no se mantiene, se vuelve a activar o se pregunta al usuario y se revisa el ADR 0007 |
| La plantilla solo se ha revisado con PDF/UA-1 y con la estructura etiquetada del PDF, no con un lector de pantalla ni impresa | Puede haber un problema de lectura o de impresión que las comprobaciones automáticas no ven (`accessible-printable-pdf`) | El usuario la revisa con un lector de pantalla y en papel antes de la primera publicación real (M2), y otra vez con cada cambio de la plantilla |
