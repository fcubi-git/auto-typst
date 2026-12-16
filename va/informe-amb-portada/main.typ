#set page(paper: "a4", margin: 24mm)
#set text(lang: "ca", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#v(20%)
#line(length: 100%, stroke: 2pt + accent)

#text(size: 32pt, fill: accent, weight: "bold")[Informe de projecte]

#text(17pt)[Subtítol de l’informe]

#v(1fr)
*Autoria* \
Centre educatiu · Data
#pagebreak()
#set page(numbering: "1")
#set heading(numbering: "1.")
= Introducció
Descriu el propòsit del projecte i la pregunta que vols respondre.

= Metodologia
Explica el procediment i els materials utilitzats.

= Resultats
#table(columns: (1fr, 1fr), [*Indicador*], [*Valor*], [A], [12], [B], [18])

= Conclusions
Resumix les troballes i les seues limitacions. 
