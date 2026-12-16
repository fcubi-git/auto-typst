#set page(paper: "a4", margin: 24mm)
#set text(lang: "es", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#v(20%)
#line(length: 100%, stroke: 2pt + accent)

#text(size: 32pt, fill: accent, weight: "bold")[Informe de proyecto]

#text(17pt)[Subtítulo del informe]

#v(1fr)
*Autoría* \
Centro educativo · Fecha
#pagebreak()
#set page(numbering: "1")
#set heading(numbering: "1.")
= Introducción
Describe el propósito del proyecto y la pregunta que quieres responder.

= Metodología
Explica el procedimiento y los materiales utilizados.

= Resultados
#table(columns: (1fr, 1fr), [*Indicador*], [*Valor*], [A], [12], [B], [18])

= Conclusiones
Resume los hallazgos y sus limitaciones. 
