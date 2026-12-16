#set page(paper: "a4", margin: 24mm)
#set text(lang: "es", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#let title = "Título del libro"
#let author = "Nombre y apellidos"
#set document(title: title, author: author)

#block(width: 100%, height: 65%, fill: accent, inset: 18mm)[
  #set text(fill: white)
  #text(size: 12pt, tracking: 2pt)[PRIMERA EDICIÓN]
  #v(1fr)
  #text(size: 36pt, weight: "bold", title)

  #text(18pt)[Subtítulo del libro]
  #v(1fr)
  #line(length: 30%, stroke: 1pt + white)
]
#v(1fr)
#text(size: 16pt, fill: accent, author)

#pagebreak()
#set page(numbering: "1")
#outline(title: [Índice], depth: 2)

#set heading(numbering: "1.1")
#show heading.where(level: 1): it => {
  pagebreak(weak: true)
  v(18mm)
  text(size: 24pt, it)
  line(length: 100%, stroke: accent)
  v(8mm)
}

#include "capitulos/01.typ"
#include "capitulos/02.typ"
#include "capitulos/03.typ"

