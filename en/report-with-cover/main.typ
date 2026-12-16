#set page(paper: "a4", margin: 24mm)
#set text(lang: "en", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#v(20%)
#line(length: 100%, stroke: 2pt + accent)

#text(size: 32pt, fill: accent, weight: "bold")[Project report]

#text(17pt)[Report subtitle]

#v(1fr)
*Author* \
School · Date
#pagebreak()
#set page(numbering: "1")
#set heading(numbering: "1.")
= Introduction
Describe the purpose of the project and the question you want to answer.

= Methods
Explain the procedure and materials used.

= Results
#table(columns: (1fr, 1fr), [*Metric*], [*Value*], [A], [12], [B], [18])

= Conclusions
Summarise the findings and their limitations. 
