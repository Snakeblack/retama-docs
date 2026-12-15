# Contrato del fichero de versiones, versión 1

- Estado: versión 1, fijada en S1b (2026-12-02). Ningún cambio en esta versión puede rechazar un fichero que hoy se
  admite (ADR 0003)
- Esquema: [`schema.json`](schema.json), en JSON Schema 2020-12
- Ejemplos: los de [`examples/valid/`](examples/valid/) se admiten, y los de [`examples/invalid/`](examples/invalid/)
  se rechazan, cada uno por un solo fallo
- Validador: `src/versions/`. Pruebas: `test/versions/`, que comprueban que el validador y Ajv con el esquema admiten
  y rechazan los mismos ejemplos
- Siguiente: la [versión 2](../v2/README.md), que añade el tipo de proyecto y los documentos a medida

Cada proyecto declara en este fichero, dentro de su repositorio, el nombre que ve el cliente y la versión, la fecha y
los cambios de cada documento. Los cambios del fichero se revisan en un PR, y una publicación cortada se repite con los
mismos datos. retama-docs no calcula ni sube ninguna versión, y no guarda nada entre ejecuciones. Cada proyecto lo
guarda en `docs/client/versions.json`, como explica la [guía para adoptar retama-docs](../../../docs/adoption.md).

## Forma general

```json
{
  "contract": 1,
  "project": "Portal de pedidos",
  "documents": {
    "documento-funcional": {
      "version": 2,
      "date": "2026-12-02",
      "changes": [
        { "text": "El almacén deja de ver los precios de los pedidos.", "kind": "product", "by": "client" },
        { "text": "Las existencias se consultan al abrir cada producto.", "kind": "technical", "by": "retama", "decision": 7 }
      ]
    },
    "guia-de-usuario": { "version": 1, "date": "2026-11-20" }
  }
}
```

| Campo | Qué es |
| --- | --- |
| `contract` | La versión del contrato: `1` |
| `project` | El nombre del proyecto que ve el cliente, para la portada: de 1 a 100 caracteres |
| `documents` | De 1 a 20 documentos, el tope de los que ve un cliente en el área de clientes. Sus claves son las `key` de los documentos |

La `key` de un documento sigue la regla de la API del área de clientes: de 1 a 40 caracteres, con minúsculas sin acento
y cifras, en grupos separados por un guion, como `documento-funcional`. No cambia nunca. Como es una clave de un objeto,
no puede repetirse. Qué documentos existen y cuáles son sus `key` lo decide retama-docs al componerlos, no este
contrato.

## Documentos

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `version` | Sí | Un entero de 1 a 9999. La primera es la 1, y cada una de las siguientes es la que ve el cliente más uno |
| `date` | Sí | La fecha de esa versión, con la forma AAAA-MM-DD, que tiene que existir en el calendario. Sale en la portada y no se toma del reloj, para que la misma entrada dé siempre el mismo documento |
| `changes` | Desde la versión 2 | Lo que cambió desde la versión anterior: de 1 a 20 cambios. La versión 1 no lo lleva, porque el área de clientes la rechazaría |

Cada cambio tiene los campos y los límites de la API del área de clientes, y ninguno más:

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `text` | Sí | Qué cambió: de 1 a 200 caracteres |
| `kind` | Sí | `product`, una decisión sobre el producto; `technical`, una decisión técnica, o `correction`, la corrección de un error del documento |
| `by` | Sí | Quién lo decidió: `client`, el cliente, o `retama` |
| `decision` | No | El número de la decisión del proyecto de la que sale: un entero de 1 a 9999 |

## Textos

`project` y el `text` de cada cambio no admiten caracteres de control (categoría Unicode `Cc`) ni surrogates sueltos
(`Cs`), y no pueden empezar ni terminar con un espacio. Las longitudes se cuentan en caracteres, es decir, en puntos de
código, como en JSON Schema.

El `text` de un cambio cumple además la única regla que el esquema no tiene, porque JSON Schema no la puede expresar:
el área de clientes cuenta sus caracteres después de normalizarlo en NFC, y algunos caracteres, como los de
presentación del hebreo o algunos del devanagari, ocupan más de uno en NFC. El validador comprueba que el texto
tampoco pasa de 200 caracteres así contado. Con textos en español no ocurre.

## Lectura del fichero

Antes de validar el fichero, retama-docs comprueba que pesa 1 MiB como mucho, que está en UTF-8 válido, que es un JSON
válido y que no repite una clave en un mismo objeto, por ejemplo la `key` de un documento al resolver un conflicto. Una
marca BOM al principio se ignora. JSON Schema no puede expresar estas reglas, así que el esquema no las tiene.

## Errores

Si el fichero no es válido, retama-docs da todos los fallos, hasta 50, y después cuántos más hay. Cada fallo dice el
fichero, la ruta del valor como JSON Pointer y lo que se espera:

```text
versiones.json: /documents/documento-funcional/changes: es obligatorio desde la versión 2: di de 1 a 20 cambios
```

Ningún mensaje copia un valor del fichero. Una clave que no se admite se señala por su posición en el objeto, en el
orden en que lo recorre JavaScript, que pone primero las claves que son números enteros. Una clave repetida se señala
por su línea.

Si `contract` declara una versión que no se admite, ese es el único fallo, y dice qué hay que actualizar: retama-docs,
si la versión es posterior, o el fichero, si es una que ya no se admite.

## Compatibilidad

Una versión nueva del contrato se añade sin quitar las anteriores. Un campo nuevo o un valor nuevo de `kind` o de `by`
necesitan otra versión. Dejar de admitir una versión rompe la compatibilidad de retama-docs.
