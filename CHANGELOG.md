# Registro de cambios

Los cambios de cada versión de retama-docs. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y las versiones, [SemVer](https://semver.org/lang/es/).

## [Unreleased]

## [0.15.1] - 2026-12-27

### Fixed
- Los errores de validación de los PDF identifican el documento por su índice en el manifiesto sin revelar su nombre ni su tamaño (redact-pdf-errors)

### Security
- Desde el commit 3b9d79af9f4cdaf5677c5230ec895a5b102f2ae2 hasta 5ee585a9a8c045fc333953a2b95469d260798fbf, ambos incluidos (versiones 0.4.0 a 0.15.0), los errores de validación podían mostrar en el registro del CI el nombre de un PDF y, si el tamaño no coincidía, el tamaño real y el declarado en el manifiesto.

## [0.15.0] - 2026-12-27

### Added
- Comprobar antes de publicar que el contenido de cada documento coincide con el revisado en local (m4-reviewed-content)

## [0.14.0] - 2026-12-26

### Added
- Versión 2 del contrato del fichero de versiones con el tipo de proyecto y los documentos a medida; la generación avisa si falta un documento del mínimo recomendado y la publicación comprueba los documentos a medida con su declaración (m4b-project-types)

## [0.13.0] - 2026-12-15

### Added
- La publicación comprueba que el artefacto trae exactamente los documentos que declara el fichero de versiones del proyecto, con su versión y sus cambios y con los datos del catálogo, antes de enviar ninguno. Es incompatible: publish.ts exige --versions, y un proyecto que adopta esta versión lleva a su documents.yml el checkout del fichero y el permiso contents: read del ejemplo (m4a-publish-checks)

## [0.12.2] - 2026-12-11

### Fixed
- La traducción de los ADR ya no se rompe con una subsección titulada como una propiedad de Object (constructor, __proto__) ni confunde un número de más de cuatro cifras con un ADR; el test de los workflows comprueba persist-credentials: false en cada checkout; la guía de adopción encadena las órdenes que comprueban el commit adoptado, y .gitignore cubre credentials*.json, *.p12 y *.pfx (m3-audit-hardening)

## [0.12.1] - 2026-12-11

### Changed
- El roadmap apunta lo que dejó abierto la auditoría de M3: la comprobación de los commits fijados, la revisión del snapshot.yml de cada proyecto y la ventana entre la revisión local y la primera publicación, y añade a la credencial sin atar a la rama que en un repositorio privado de una cuenta personal todo colaborador tiene escritura (roadmap-m3-audit)

## [0.12.0] - 2026-12-10

### Added
- El PSA, con la clave psa: la arquitectura de negocio, de aplicaciones, de datos y de infraestructura, las integraciones, cómo colaboran las piezas, las tecnologías, los patrones y los estándares, las decisiones de arquitectura del proyecto y el glosario; sus diagramas son figuras PNG ya hechas (m3e-psa)

## [0.11.0] - 2026-12-09

### Added
- La guía de mantenimiento, con la clave guia-de-mantenimiento: cómo está montado el sistema, las tareas habituales, la vigilancia y los avisos, qué hacer si algo falla, las cuentas y los accesos y el glosario (m3d-maintenance)

## [0.10.0] - 2026-12-09

### Added
- El documento de datos, con la clave datos-y-tratamiento: qué datos guarda el sistema, para qué se usan y quién accede, dónde y cuánto tiempo se guardan, los derechos de las personas y el glosario (m3c-data)

## [0.9.0] - 2026-12-09

### Added
- La guía de usuario, con la clave guia-de-usuario: los primeros pasos, las tareas del día a día, los problemas frecuentes, la ayuda y el glosario (m3b-user-guide)

## [0.8.0] - 2026-12-09

### Added
- El documento de casos de uso, con la clave casos-de-uso: los actores, los casos de uso y el glosario del proyecto (m3a-use-cases)

## [0.7.1] - 2026-12-09

### Changed
- M3 dividido en cinco cambios, uno por documento, que se construyen con un contenido de ejemplo mientras el área de clientes escribe sus fuentes (m3-split)

## [0.7.0] - 2026-12-09

### Fixed
- La generación rechaza las figuras que llevan algo más de lo necesario para dibujarlas, como EXIF, XMP, comentarios, miniaturas, un perfil de color ICC o texto en un PNG, y no escribe la salida dentro de un repositorio de git. Un proyecto con figuras así deja de generar hasta que las limpia, como explica la guía de adopción (figure-metadata)

### Security
- Desde el commit 4a61c4d9ecb325e0beea212663ffb7a79e0013a2 (v0.3.0) hasta 0b57ba0e9331d8044ac14e8c57bc790fd1129da5 (v0.6.1), la generación copia en el PDF un JPEG con sus metadatos (EXIF, XMP, comentarios o perfil ICC) y lo que lleve detrás de su final, y el perfil ICC de un PNG, sin que nada de eso se vea al revisar el PDF

## [0.6.1] - 2026-12-09

### Fixed
- Endurecer los workflows de ejemplo y la guía de adopción tras la auditoría de M2: las publicaciones esperan en cola sin cancelarse, el artefacto se descarga fuera del workspace, el commit de retama-docs se comprueba en main y en su tag, y la guía dice quién puede leer la credencial (adoption-hardening)

## [0.6.0] - 2026-12-08

### Added
- Los workflows de ejemplo que generan y publican los documentos de un proyecto y comprueban cada PR, y la guía para adoptar retama-docs (M2) (m2-adoption-guide)

## [0.5.3] - 2026-12-08

### Changed
- El ADR propio que piden los dos jobs depende de si el contenido exportado, los PDF o el manifiesto llevan datos personales o de clientes, no de lo que trate el proyecto en producción (adr-0005-scope)

## [0.5.2] - 2026-12-08

### Changed
- El roadmap da por tomada la decisión de hacer público el repositorio y cierra el gap de la protección de main (public-repository)

## [0.5.1] - 2026-12-08

### Changed
- Quitar de los ficheros versionados las menciones a un repositorio privado y ampliar .gitignore antes de hacer público el repositorio (public-repo-cleanup)

## [0.5.0] - 2026-12-08

### Added
- El documento funcional se compone con el contenido que exporta ospec content, con los identificadores definitivos de sus secciones (m1c-functional-docs)

## [0.4.1] - 2026-12-04

### Changed
- La decisión sobre cómo identifica ospec las secciones exportadas, con marcas en el Markdown, y M1 dividido en tres cambios (m1-split)

## [0.4.0] - 2026-12-04

### Added
- La entrada del job que publica: vuelve a validar el artefacto sin fiarse de él y envía cada documento al área de clientes, con reintentos limitados, probada contra un servidor local simulado (s1d-publication)

## [0.3.0] - 2026-12-04

### Added
- PDF del documento funcional con Typst 0.15.1 comprobado por SHA-256, las fuentes y la plantilla de Retama, sus secciones permitidas y el comando que genera los documentos y su manifiesto (s1c-functional-pdf)

## [0.2.0] - 2026-12-02

### Added
- Versión 1 de los contratos del contenido y del fichero de versiones, con esquemas, documentación, ejemplos y validadores propios contrastados con Ajv (s1b-contracts)

## [0.1.0] - 2026-12-02

### Added
- Proyecto en TypeScript con versiones fijadas, ficheros de licencia y CI con el check quality (s1a-project-ci)
