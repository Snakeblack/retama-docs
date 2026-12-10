// Plantilla de Retama para los documentos de los proyectos. Lee el documento compuesto de document.json, que
// retama-docs escribe junto a ella, y usa cada texto como datos: nada se interpreta como marcado ni como código. No
// importa ningún paquete.
//
// Parte de la marca de Retama, llevada al papel:
// - Tinta grafito #18191B y un gris secundario #5C5E63, que da 6,5:1 sobre blanco.
// - El naranja #FF4A1F es solo un acento decorativo (la barra de la portada y la marca de los títulos), nunca texto:
//   sobre blanco da 3,4:1.
// - #EFF0F1 es el fondo del código, y #C9CBCF el de las líneas finas.
// - Stack Sans Headline 300 en los títulos y 500 en «Retama»; Stack Sans Text 400 en el texto, 500 en el énfasis
//   (Stack Sans no tiene cursiva) y 700 en lo fuerte; JetBrains Mono en el código.

#let doc = json("document.json")

#let ink = rgb("#18191B")
#let muted = rgb("#5C5E63")
#let accent = rgb("#FF4A1F")
#let field = rgb("#EFF0F1")
#let hairline = rgb("#C9CBCF")

#let headline = "Stack Sans Headline"
#let body-font = "Stack Sans Text"
#let mono = "JetBrains Mono"

#set document(
  title: doc.title + ": " + doc.project,
  author: "Retama",
  date: datetime(year: doc.date.year, month: doc.date.month, day: doc.date.day),
)
#set text(font: body-font, size: 10.5pt, weight: 400, fill: ink, lang: "es", region: "es")
#set par(leading: 0.72em, spacing: 1.25em)
#set strong(delta: 300)
#show emph: set text(weight: 500)
#show raw: set text(font: mono, size: 9pt)
#set raw(tab-size: 4)
#show link: underline.with(offset: 2pt, stroke: 0.5pt + ink)
#set footnote.entry(separator: line(length: 25%, stroke: 0.5pt + hairline), gap: 0.5em)
#show footnote.entry: set text(size: 8.5pt, fill: muted)

#set heading(numbering: "1.1")
#show heading: set text(font: headline, weight: 300, fill: ink)
#show heading: set block(sticky: true)
#show heading.where(level: 1): set text(size: 20pt)
#show heading.where(level: 1): set block(above: 1.9em, below: 1em)
#show heading.where(level: 1): it => block[
  #box(square(size: 6pt, fill: accent), baseline: -0.45em)#h(0.55em)#if it.numbering != none {
    counter(heading).display(it.numbering)
    h(0.45em)
  }#it.body
]
#show heading.where(level: 2): set text(size: 14pt)
#show heading.where(level: 2): set block(above: 2em, below: 0.9em)
#show heading.where(level: 3): set text(font: body-font, weight: 500, size: 11.5pt)
#show heading.where(level: 3): set block(above: 1.8em, below: 0.8em)
#show heading.where(level: 4): set text(font: body-font, weight: 500, size: 10.5pt)
#show heading.where(level: 4): set block(above: 1.6em, below: 0.7em)
// Un ADR del PSA baja un nivel sus subsecciones, que llegan hasta el 5.
#show heading.where(level: 5): set text(font: body-font, weight: 500, size: 10.5pt)
#show heading.where(level: 5): set block(above: 1.6em, below: 0.7em)

#set list(
  marker: (
    box(square(size: 4.5pt, fill: accent), baseline: -0.2em),
    box(square(size: 4.5pt, stroke: 0.7pt + muted), baseline: -0.2em),
    text(fill: muted)[–],
  ),
  indent: 0.2em,
  body-indent: 0.7em,
)
#set enum(numbering: "1.a.i.", indent: 0.2em, body-indent: 0.6em)

#set table(
  stroke: (x, y) => (bottom: if y == 0 { 0.8pt + ink } else { 0.4pt + hairline }),
  inset: (x: 6pt, y: 6pt),
  align: left + top,
)
#show table: set text(size: 9.5pt)
#show figure.where(kind: table): set figure.caption(position: top)
#set figure.caption(separator: [. ])
#show figure.caption: set text(size: 9pt, fill: muted)
#show figure: set block(above: 1.6em, below: 1.6em)

// Los textos del documento.

#let runs(items) = {
  for r in items {
    let marks = r.at("marks", default: ())
    let piece = if "code" in marks { raw(r.text) } else { text(r.text) }
    if "strong" in marks { piece = strong(piece) }
    // El énfasis va por fuera: 500 más el delta de lo fuerte da 800, que se queda en Bold 700.
    if "emphasis" in marks { piece = emph(piece) }
    if "link" in r {
      piece = link(r.link, piece)
      piece = [#piece#footnote(link(r.link, text(r.link)))]
    }
    piece
  }
}

#let render-list(l) = {
  let items = l.items.map(item => {
    runs(item.content)
    if "list" in item { render-list(item.list) }
  })
  if l.ordered { enum(tight: false, ..items) } else { list(tight: false, ..items) }
}

#let render-table(t) = {
  let grid = table(
    columns: t.header.len(),
    table.header(..t.header.map(cell => text(weight: 500, runs(cell)))),
    ..t.rows.join().map(cell => runs(cell)),
  )
  if "caption" in t { figure(grid, caption: text(t.caption), kind: table) } else { grid }
}

#let render-figure(f) = {
  let picture = layout(size => {
    let natural = measure(image(f.path))
    let scale = calc.min(1, size.width / natural.width, 140mm / natural.height)
    image(f.path, alt: f.alt, width: natural.width * scale)
  })
  figure(picture, caption: if "caption" in f { text(f.caption) } else { none })
}

#let render-code(c) = block(
  fill: field,
  inset: (x: 8pt, y: 7pt),
  width: 100%,
  above: 1.4em,
  below: 1.4em,
  raw(c.text, block: true),
)

// Los títulos de un ADR y los de dentro no llevan el número de la plantilla: el ADR ya lleva el suyo.
#let render-blocks(blocks, level, numbered: true) = {
  for b in blocks {
    if b.type == "paragraph" { par(runs(b.content)) }
    else if b.type == "list" { render-list(b) }
    else if b.type == "table" { render-table(b) }
    else if b.type == "code" { render-code(b) }
    else if b.type == "figure" { render-figure(b) }
    else if b.type == "subsection" {
      if numbered { heading(level: level + 1, text(b.title)) }
      else { heading(level: level + 1, numbering: none, text(b.title)) }
      render-blocks(b.blocks, level + 1, numbered: numbered)
    }
  }
}

// La portada, sin cabecera ni pie.

#page(
  paper: "a4",
  margin: (x: 22mm, top: 30mm, bottom: 26mm),
  background: place(top, rect(width: 100%, height: 7mm, fill: accent)),
)[
  #text(font: headline, weight: 500, size: 18pt, tracking: -0.02em)[Retama]
  #v(1fr)
  #title(text(font: headline, weight: 300, size: 40pt, tracking: -0.02em, doc.title))
  #v(0.9em)
  #text(font: headline, weight: 300, size: 20pt, doc.project)
  #v(2.2em)
  #text(size: 11pt, fill: muted)[Versión #str(doc.version) · #doc.dateText]
]

// El resto de páginas, con cabecera y pie.

#set page(
  paper: "a4",
  margin: (x: 22mm, top: 28mm, bottom: 26mm),
  header: context {
    set text(size: 8.5pt, fill: muted)
    grid(columns: (1fr, auto), doc.project, doc.title)
    v(-0.4em)
    line(length: 100%, stroke: 0.4pt + hairline)
  },
  footer: context {
    set text(size: 8.5pt, fill: muted)
    grid(
      columns: (1fr, auto),
      [Versión #str(doc.version)],
      [Página #counter(page).display() de #counter(page).final().first()],
    )
  },
)

#if doc.changes.len() > 0 {
  heading(numbering: none, [Cambios de esta versión])
  list(tight: false, ..doc.changes.map(change => text(change)))
  pagebreak()
}

#outline(title: [Índice], depth: 2)
#pagebreak()

#for section in doc.sections {
  heading(level: 1, text(section.title))
  render-blocks(section.blocks, 1)
  for adr in section.at("decisions", default: ()) {
    heading(level: 2, numbering: none, text(adr.title))
    render-blocks(adr.blocks, 2, numbered: false)
  }
}
