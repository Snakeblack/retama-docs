# Glosario: retama-docs

| Término | Significado |
| --- | --- |
| Fuente | Texto que ya mantiene el proyecto y del que salen los documentos: el brief, el alcance, la base técnica, los ADR, el roadmap y lo que se escribe aparte, como la guía de usuario |
| Exportador | La orden `ospec content`, que convierte las secciones marcadas de las fuentes y los ADR en el contenido que lee retama-docs |
| Contenido | El JSON que produce el exportador. Indica la versión de su contrato y contiene secciones formadas por bloques |
| Sección | Parte del contenido con un identificador estable, que no depende de su título ni de su idioma |
| Bloque | Pieza de una sección: título, párrafo, lista, tabla, código o figura con texto alternativo. No hay otros tipos |
| Contrato de contenido | Las reglas del contenido, con su esquema y sus ejemplos. Su versión no depende de la de retama-docs |
| Composición | La elección de las secciones de cada documento, su orden y sus títulos |
| Sección permitida | Sección que un documento puede incluir. Las demás quedan fuera |
| Plantilla | El diseño común de los PDF de Retama |
| Documento | Uno de los seis documentos o uno a medida. Su clave (`key`) lo identifica dentro del proyecto y no cambia nunca |
| Documento a medida | Documento que un proyecto añade a los seis |
| Mínimo recomendado | Los documentos que se recomiendan para cada tipo de proyecto |
| Fichero de versiones | Fichero del repositorio de cada proyecto que declara su nombre y la versión, la fecha y los cambios de cada documento. retama-docs define su formato |
| Versión del documento | Número entero que declara el proyecto. Es distinto de la versión de retama-docs y de la versión del contrato |
| Cambio | Lo que cambia entre dos versiones de un documento, de qué tipo es y quién lo decidió |
| Artefacto | Conjunto temporal de PDF, con su manifiesto, que pasa del job que genera al que publica. Dura 1 día |
| Manifiesto | Lista de los PDF del artefacto y de los datos necesarios para publicarlos |
| Credencial de publicación | Secreto de un proyecto que permite publicar su avance y sus documentos en el área de clientes |
| Página de referencia | Imagen aprobada de una página, que sirve para detectar cambios de aspecto |
| PDF/UA | Norma de accesibilidad para documentos PDF |
