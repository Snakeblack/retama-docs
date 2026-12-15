# Contrato del fichero de versiones, versión 2

- Estado: versión 2, fijada en M4b (2026-12-15). Ningún cambio en esta versión puede rechazar un fichero que hoy se
  admite (ADR 0003). La [versión 1](../v1/README.md) se sigue admitiendo igual
- Esquema: [`schema.json`](schema.json), en JSON Schema 2020-12
- Ejemplos: los de [`examples/valid/`](examples/valid/) se admiten, y los de [`examples/invalid/`](examples/invalid/)
  se rechazan, cada uno por un solo fallo
- Validador: `src/versions/`. Pruebas: `test/versions/`, que comprueban que el validador y Ajv con el esquema admiten
  y rechazan los mismos ejemplos

La versión 2 añade a la 1 el tipo de proyecto y los documentos a medida. Todo lo demás es igual que en la
[versión 1](../v1/README.md): los documentos, sus versiones y sus cambios, los textos, la lectura del fichero y los
errores.

## Forma general

```json
{
  "contract": 2,
  "project": "Visibilidad de Ferretería Ejemplo",
  "type": "seo-analytics",
  "documents": {
    "datos-y-tratamiento": { "version": 1, "date": "2026-12-15" },
    "informe-seo": {
      "version": 2,
      "date": "2027-03-01",
      "changes": [{ "text": "Añade las búsquedas del primer trimestre.", "kind": "product", "by": "retama" }],
      "custom": {
        "title": "Informe de SEO",
        "summary": "Cómo encuentran la web los buscadores y qué se ha mejorado",
        "position": 7
      }
    }
  }
}
```

| Campo | Qué es |
| --- | --- |
| `contract` | La versión del contrato: `2` |
| `project` | El nombre del proyecto que ve el cliente, para la portada: de 1 a 100 caracteres |
| `type` | El tipo de proyecto: `web-app`, `desktop-app`, `landing-cms`, `automation` o `seo-analytics` |
| `documents` | De 1 a 20 documentos, entre los de retama-docs y los a medida. Sus claves son las `key` de los documentos |

## Tipo de proyecto

El tipo da el mínimo recomendado de documentos. Si el fichero no declara alguno, la generación lo avisa y sigue: un
proyecto puede publicar sus documentos poco a poco.

| `type` | Tipo de proyecto | Mínimo recomendado |
| --- | --- | --- |
| `web-app` | Aplicación web o software a medida | Los seis |
| `desktop-app` | Aplicación de escritorio | Los seis. El de datos, solo si guarda datos personales |
| `landing-cms` | Landing o web con CMS | Todos menos los casos de uso |
| `automation` | Automatización o flujo agéntico | El funcional, el PSA, el de datos y la guía de mantenimiento. También la guía de usuario si alguien lo maneja a diario |
| `seo-analytics` | SEO y analítica | Solo el de datos. Lo demás se entrega como informe a medida |

La generación no puede saber si una aplicación de escritorio guarda datos personales ni si alguien maneja a diario una
automatización, así que no avisa por esos dos documentos.

## Documentos a medida

Un documento que no es uno de los seis de retama-docs lleva `custom`, con lo que el área de clientes guarda de él:

| Campo | Qué es |
| --- | --- |
| `title` | El título del documento: de 1 a 100 caracteres. Sale en la portada |
| `summary` | Qué cuenta el documento: de 1 a 200 caracteres |
| `position` | Su orden en el área de clientes: un entero de 0 a 999 |

`title` y `summary` no admiten caracteres de control ni surrogates sueltos y no pueden empezar ni terminar con un
espacio, como `project`. `custom` no admite otros campos.

El esquema no conoce los documentos de retama-docs, así que retama-docs comprueba además, al generar y al publicar:

- Que uno de los seis no lleva `custom`: su título, su resumen y su posición los da retama-docs.
- Que un documento que no es uno de los seis lleva `custom`.
- Que un documento a medida no repite la posición de uno de los seis, que tienen de la 1 a la 6, aunque el fichero no
  lo declare, ni la de otro documento a medida.

Un documento a medida lleva las secciones del contenido cuyo identificador empieza por `custom.<key>.`, como
`custom.informe-seo.resultados`, en el orden del contenido y con el título de su fuente. Tiene que llevar al menos una.
Ninguna otra sección entra en él, tampoco una de los seis ni un ADR.

## Compatibilidad

Una versión nueva del contrato se añade sin quitar las anteriores. Un campo nuevo, un tipo de proyecto nuevo o un valor
nuevo de `kind` o de `by` necesitan otra versión. Dejar de admitir una versión rompe la compatibilidad de retama-docs.
