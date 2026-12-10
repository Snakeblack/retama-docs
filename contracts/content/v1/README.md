# Contrato de contenido, versión 1

- Estado: versión 1, fijada en S1b (2026-12-02). Ningún cambio en esta versión puede rechazar contenido que hoy se
  admite (ADR 0002)
- Esquema: [`schema.json`](schema.json), en JSON Schema 2020-12
- Ejemplos: los de [`examples/valid/`](examples/valid/) se admiten, y los de [`examples/invalid/`](examples/invalid/)
  se rechazan, cada uno por un solo fallo
- Validador: `src/contract/`. Pruebas: `test/contract/`, que comprueban que el validador y Ajv con el esquema admiten
  y rechazan los mismos ejemplos

El contenido es el JSON que exporta ospec con las fuentes de un proyecto. retama-docs lo valida entero antes de crear
ningún PDF y, si no es válido, no crea ninguno. Lo trata siempre como datos: nada de lo que trae se interpreta como
Markdown ni como código de la plantilla.

## Forma general

```json
{
  "contract": 1,
  "language": "es",
  "sections": {
    "brief.problema": {
      "title": "El problema",
      "blocks": [{ "type": "paragraph", "content": [{ "text": "Los pedidos se apuntan a mano." }] }]
    }
  }
}
```

| Campo | Qué es |
| --- | --- |
| `contract` | La versión del contrato: `1` |
| `language` | El idioma del contenido: `es`, el único que tiene la plantilla. Otro idioma necesita otra versión |
| `sections` | Un objeto con al menos una sección, cuyas claves son los identificadores de sección |

## Secciones

El identificador de una sección es estable: no depende de su título ni de su idioma. Tiene de 1 a 100 caracteres,
empieza por una letra y lleva minúsculas sin acento y cifras, en grupos separados por un punto o un guion, como
`brief.problema` o `adr.0002`. Se compara tal cual. Como es una clave de un objeto, no puede repetirse.

Cada sección tiene `title`, su título en la fuente, y `blocks`, una lista con al menos un bloque. El orden de las
secciones en el fichero no cuenta: la composición elige las de cada documento, su orden y sus títulos.

## Bloques

Cada bloque dice su tipo en `type`. Un bloque con otro tipo se rechaza, porque un tipo nuevo necesita otra versión del
contrato.

| `type` | Campos | Reglas |
| --- | --- | --- |
| `paragraph` | `content` | Uno o más tramos de texto |
| `list` | `ordered`, `items` | `ordered` es `true` o `false`. Cada elemento tiene `content`, con uno o más tramos, y puede llevar `list`, otra lista con `ordered` e `items`. Hasta 3 niveles de listas |
| `table` | `header`, `rows`, `caption` | La cabecera tiene de 1 a 8 celdas, cada una con al menos un tramo. Hay al menos una fila, y cada fila tiene tantas celdas como la cabecera. Una celda del cuerpo puede estar vacía (`[]`). `caption`, el título de la tabla, es opcional |
| `code` | `text`, `language` | `text` admite saltos de línea (`\n`) y tabuladores, pero ningún otro carácter de control, tampoco `\r`. `language` es opcional: de 1 a 30 caracteres, con minúsculas sin acento, cifras y `+ # . -` |
| `figure` | `format`, `data`, `alt`, `caption` | Se explica en [Figuras](#figuras) |
| `subsection` | `title`, `blocks` | Un título con sus propios bloques. Hasta 3 niveles dentro de una sección |

No hay un bloque de título con nivel. Los títulos de dentro de una sección son subsecciones anidadas, y así ningún
contenido puede saltarse un nivel, algo que PDF/UA no permite.

## Tramos de texto

Los párrafos, los elementos de una lista y las celdas son listas de tramos. Un tramo tiene:

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `text` | Sí | Al menos un carácter. Puede ser solo un espacio, para separar dos tramos |
| `marks` | No | Una o más marcas, sin repetir: `strong`, `emphasis` y `code` |
| `link` | No | Una dirección `https://`, con su servidor, sin espacios y de 2000 caracteres como mucho |

```json
[
  { "text": "El estado se guarda en " },
  { "text": "estado_pedido", "marks": ["code"] },
  { "text": ", como dice la guía del proveedor", "link": "https://example.com/guia" }
]
```

## Figuras

Una figura es una imagen ya hecha. Va dentro del contenido, así que el contenido es un solo fichero y no hay rutas que
resolver.

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `format` | Sí | `png` o `jpeg` |
| `data` | Sí | La imagen en base64 estándar (RFC 4648), con relleno y sin saltos de línea. Pesa 2 MiB como mucho y empieza con la firma de su formato: los 8 bytes de PNG o los 3 de JPEG |
| `alt` | Sí | El texto alternativo, que lee quien no ve la imagen: de 1 a 1000 caracteres |
| `caption` | No | El pie de la figura: de 1 a 300 caracteres |

Esta versión no admite SVG. Los diagramas del PSA también son figuras PNG o JPEG ya hechas, y el SVG necesitaría otra
versión del contrato.

## Textos

- Las longitudes se cuentan en caracteres, es decir, en puntos de código, como en JSON Schema: un emoji cuenta uno.
- Ningún texto admite caracteres de control (categoría Unicode `Cc`) ni surrogates sueltos (`Cs`), salvo los saltos
  de línea y los tabuladores del código.
- Los títulos, los pies y los textos alternativos no pueden ser solo espacios.
- retama-docs no normaliza los textos: los valida y los usa tal como llegan. La única excepción son los ADR del PSA,
  cuya forma fija de ospec se traduce al componerlos, como dice la
  [base técnica](../../../docs/architecture/technical-baseline.md#generación).

| Límite | Valor |
| --- | --- |
| Identificador de sección | De 1 a 100 caracteres |
| Título de una sección o una subsección | De 1 a 200 caracteres |
| Pie de una tabla o una figura | De 1 a 300 caracteres |
| Texto alternativo | De 1 a 1000 caracteres |
| Enlace | Hasta 2000 caracteres |
| Columnas de una tabla | De 1 a 8 |
| Niveles de subsecciones y de listas | 3 de cada |
| Figura | 2 MiB |
| Fichero | 32 MiB |

## Lectura del fichero

Antes de validar el contenido, retama-docs comprueba el fichero. JSON Schema no puede expresar estas reglas, así que
el esquema no las tiene:

- Pesa 32 MiB como mucho. Uno mayor no se llega a leer.
- Está en UTF-8 válido. Una marca BOM al principio se ignora, como permite el RFC 8259.
- Es un JSON válido.
- No repite una clave en un mismo objeto. JSON.parse se quedaría con la última sin avisar.

## Errores

Si el contenido no es válido, retama-docs da todos los fallos, hasta 50, y después cuántos más hay. Cada fallo dice el
fichero, la ruta del valor como JSON Pointer y lo que se espera:

```text
contenido.json: /sections/brief.problema/blocks/2/alt: es obligatorio
```

Ningún mensaje copia un valor del contenido. Una clave que no se admite se señala por su posición en el objeto, en el
orden en que lo recorre JavaScript, que pone primero las claves que son números enteros. Si el JSON no es válido, el
mensaje da la línea y la columna cuando las conoce.

Si `contract` declara una versión que no se admite, ese es el único fallo, y dice qué hay que actualizar: retama-docs,
si la versión es posterior, o el exportador, si es una que ya no se admite.

## Compatibilidad

Una versión nueva del contrato se añade sin quitar las anteriores, y la versión de retama-docs no depende de la del
contrato. Un tipo de bloque, un formato de figura o un idioma nuevos necesitan otra versión. Dejar de admitir una
versión rompe la compatibilidad de retama-docs.
