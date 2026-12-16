#set page(paper: "a4", margin: 24mm)
#set text(lang: "es", size: 11pt)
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
#text(size: 19pt, fill: accent, weight: "bold")[Examen · Electrotecnia]
#v(4mm)
#table(
  columns: (1fr, 32mm, 40mm), stroke: none,
  inset: 3mm, align: top, rows: 18mm,
  [*Nombre y apellidos*], [*Grupo*], [*Fecha*],
)

#v(3mm)
#emph[Justifica cada respuesta e indica las unidades. Tiempo disponible: 50 min.]

// n es el número de la pregunta y points indica cuánto vale.
// body recibe el enunciado escrito entre corchetes.
// La cuadrícula separa el número, el enunciado y los puntos.
// Cada llamada abre una página salvo la primera. El pie cuenta las páginas automáticamente.
#let question(n, points, body) = [
  #if n > 1 { pagebreak() }
  #grid(columns: (auto, 1fr, auto), column-gutter: 3mm,
    text(fill: accent, weight: "bold")[#n.],
    body,
    text(fill: accent, weight: "bold")[#points puntos],
  )
]

#question(1, 3)[
  *Ley de Ohm* 

  Una resistencia de $R = 12 thin Omega$ disipa una potencia de $P = 48 thin "W"$ en corriente continua. Calcula la intensidad que circula por la resistencia y la tensión entre sus extremos. Comprueba el resultado con la ley de Ohm.
]
#question(2, 2)[Dos resistores de 6 Ω y 12 Ω se conectan en paralelo a una fuente de 24 V. Dibuja el esquema y calcula la resistencia equivalente y la corriente de cada rama.]
#question(3, 2)[Una lámpara de 20 W funciona 3 horas al día durante 30 días. Calcula la energía consumida en kWh y su coste a 0,20 €/kWh.]
#question(4, 3)[
  *Ley de Coulomb*

  Dos partículas puntuales en el vacío tienen cargas
  $q_1 = +2 thin "µC"$ y $q_2 = -3 thin "µC"$.
  Están separadas por una distancia de 30 cm. Calcula el módulo de la fuerza electrostática que actúa sobre cada partícula. Dibuja los dos vectores de fuerza y explica por qué las partículas se atraen.

  $ F = k frac(abs(q_1 q_2), r^2) quad k approx 8","99 times 10^9 thin ("N" dot "m"^2)/("C"^2) $

  Usa el sistema internacional. Recuerda que $1 thin "µC" = 10^(-6) "C"$.
]

