# Fuentes de la plantilla

La plantilla usa solo estas fuentes. Typst las lee de esta carpeta e ignora las del sistema y las suyas (ADR 0004). Se
guardan tal como se publican, sin cambios.

| Fichero | Origen | Licencia |
| --- | --- | --- |
| `StackSansHeadline-Light.ttf`, `StackSansHeadline-Medium.ttf` | [DylanYoungKoto/Stack-Sans](https://github.com/DylanYoungKoto/Stack-Sans), `fonts/Headline/ttf/` en el commit `4b62a2ddf8c2ff3bb1c31bfe97c8fa3aab26a0cd`, el mismo que publica Google Fonts | [`OFL-StackSans.txt`](OFL-StackSans.txt) |
| `StackSansText-Regular.ttf`, `StackSansText-Medium.ttf`, `StackSansText-Bold.ttf` | El mismo repositorio y commit, `fonts/Text/ttf/` | [`OFL-StackSans.txt`](OFL-StackSans.txt) |
| `JetBrainsMono-Regular.ttf`, `JetBrainsMono-Medium.ttf`, `JetBrainsMono-Bold.ttf` | [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono), `fonts/ttf/` en la versión `v2.304` | [`OFL-JetBrainsMono.txt`](OFL-JetBrainsMono.txt) |

Las dos licencias son la SIL Open Font License 1.1, sin nombre reservado. Se usan los ficheros estáticos, uno por peso,
porque Stack Sans no tiene cursiva ni monoespaciada: el énfasis va en Medium y el código en JetBrains Mono.
