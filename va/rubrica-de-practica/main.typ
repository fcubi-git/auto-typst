#set page(paper: "a4", margin: 24mm)
#set text(lang: "ca", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#set page(margin: (x: 18mm, y: 20mm), numbering: "1/1")
#set par(leading: 0.55em)
#let title = [Muntatge i comprovació d’un circuit RLC]
#let context-line = [*Grup* #h(50mm) *Data*]
#let head(..cells) = table.header(..cells.pos().map(cell => table.cell(fill: accent, text(fill: white, weight: "bold", cell))))
#set table(stroke: 0.45pt + rgb("#99b7ad"), inset: 3mm, fill: (_, y) => if calc.odd(y) { rgb("#eff7f4") })
#text(fill: accent, weight: "bold")[01   /   Rúbrica de pràctica]
= #title
#context-line
#v(6mm)

Munta un circuit RLC en sèrie amb un generador de baixa tensió. Varia la freqüència i localitza el màxim de corrent.

#v(4mm)
#table(
  columns: (0.85fr, 1fr, 1fr, 1fr),
  head([Dimensió], [0 · Inicial], [1 · En procés], [2 · Assolit]),
  [*A · Esquema*],
  [Falta l’esquema o la connexió en sèrie és incorrecta.],
  [Dibuixa el circuit, però omet valors o unitats.],
  [Representa la font, R, L i C amb valors i unitats.],
  [*B · Muntatge*],
  [El circuit queda obert o en curtcircuit.],
  [Corregeix el cablejat amb ajuda.],
  [Munta en sèrie i verifica les connexions abans d’alimentar.],
  [*C · Mesures*],
  [No obté mesures vàlides.],
  [Registra el corrent a una o dues freqüències.],
  [Mesura el corrent per davall, prop i per damunt de la ressonància.],
  [*D · Càlcul*],
  [No calcula la freqüència de ressonància.],
  [Aplica la fórmula amb errors de conversió.],
  [Converteix L i C al SI i obté el resultat en Hz.],
  [*E · Anàlisi*],
  [No identifica el màxim de corrent.],
  [Localitza el màxim sense contrastar-lo amb el càlcul.],
  [Compara les dues freqüències i explica una possible desviació.],
)
#v(4mm)
*Nota* = A + B + C + D + E #h(1fr) $f_0 = 1 / (2 pi sqrt(L C))$

#pagebreak()
#text(fill: accent, weight: "bold")[02   /   Registre de qualificacions]
= #title
#context-line
#v(6mm)

Anota 0, 1 o 2 en cada dimensió i suma els cinc valors.

#v(3mm)
#let students = 20
#table(
  columns: (10mm, 1fr, 13mm, 13mm, 13mm, 13mm, 13mm, 21mm),
  align: (x, _) => if x == 1 { left } else { center },
  rows: 9mm, inset: 2mm,
  head([Nº], [Nom i cognoms], [A], [B], [C], [D], [E], [/10]),
  ..range(1, students + 1).map(n => ([#n], [], [], [], [], [], [], [])).flatten(),
)
#text(size: 10pt)[A · Esquema   /   B · Muntatge   /   C · Mesures   /   D · Càlcul   /   E · Anàlisi]

