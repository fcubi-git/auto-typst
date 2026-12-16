#set page(paper: "a4", margin: 24mm)
#set text(lang: "ca", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#set page(
  margin: (top: 40mm, bottom: 23mm, x: 21mm),
  header: context if counter(page).get().first() == 1 {
    image("imagenes/cabecera-docum-vinalopo-26-27.png", width: 100%)
  },
  header-ascent: 24%,
  numbering: "1/1",
)
#text(size: 19pt, fill: accent, weight: "bold")[Examen · Electrotècnia]
#v(4mm)
#table(
  columns: (1fr, 32mm, 40mm), stroke: none,
  inset: 3mm, align: top, rows: 18mm,
  [*Nom i cognoms*], [*Grup*], [*Data*],
)

#v(3mm)
#emph[Justifica cada resposta i indica les unitats. Temps disponible: 50 min.]

// n és el número de la pregunta i points indica quant val.
// body rep l’enunciat escrit entre claudàtors.
// La quadrícula separa el número, l’enunciat i els punts.
// Cada crida obri una pàgina llevat de la primera. El peu compta les pàgines automàticament.
#let question(n, points, body) = [
  #if n > 1 { pagebreak() }
  #grid(columns: (auto, 1fr, auto), column-gutter: 3mm,
    text(fill: accent, weight: "bold")[#n.],
    body,
    text(fill: accent, weight: "bold")[#points punts],
  )
]

#question(1, 3)[
  *Llei d’Ohm* 

  Una resistència de $R = 12 thin Omega$ dissipa una potència de $P = 48 thin "W"$ en corrent continu. Calcula la intensitat que circula per la resistència i la tensió entre els extrems. Comprova el resultat amb la llei d’Ohm.
]
#question(2, 2)[Dos resistors de 6 Ω i 12 Ω es connecten en paral·lel a una font de 24 V. Dibuixa l’esquema i calcula la resistència equivalent i el corrent de cada branca.]
#question(3, 2)[Una làmpada de 20 W funciona 3 hores al dia durant 30 dies. Calcula l’energia consumida en kWh i el cost a 0,20 €/kWh.]
#question(4, 3)[
  *Llei de Coulomb*

  Dos partícules puntuals en el buit tenen càrregues
  $q_1 = +2 thin "µC"$ i $q_2 = -3 thin "µC"$.
  Estan separades per una distància de 30 cm. Calcula el mòdul de la força electroestàtica que actua sobre cada partícula. Dibuixa els dos vectors de força i explica per què les partícules s’atrauen.

  $ F = k frac(abs(q_1 q_2), r^2) quad k approx 8","99 times 10^9 thin ("N" dot "m"^2)/("C"^2) $

  Usa el sistema internacional. Recorda que $1 thin "µC" = 10^(-6) "C"$.
]

