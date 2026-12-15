#set page(paper: "a4", margin: 2cm)
#set text(lang: "es", size: 12pt)
#set heading(numbering: "1.")

#text(10pt, fill: rgb("#137855"))[
  *ELECTROTECNIA  /  APUNTES*
]
#line(length: 100%, stroke: 0.6pt)
#text(25pt)[*Circuitos eléctricos*]

En corriente alterna, la impedancia describe cómo responde un circuito al paso de la corriente.

#include "capitulos/tema1.typ"

$ Z_L = j omega L $

La frecuencia angular se expresa como $omega = 2 pi f$.

= Ejemplo de cálculo

Para una bobina de $100 "mH"$ conectada a una fuente de $50 "Hz"$, la reactancia inductiva es:

$ X_L = 2 pi times 50 times 0.1
  approx 31.4 Omega $

La reactancia se duplica si duplicamos la frecuencia y mantenemos la misma inductancia.