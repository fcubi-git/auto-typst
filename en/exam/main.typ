#set page(paper: "a4", margin: 24mm)
#set text(lang: "en", size: 11pt)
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
#text(size: 19pt, fill: accent, weight: "bold")[Exam · Electrical engineering]
#v(4mm)
#table(
  columns: (1fr, 32mm, 40mm), stroke: none,
  inset: 3mm, align: top, rows: 18mm,
  [*Full name*], [*Group*], [*Date*],
)

#v(3mm)
#emph[Show your working and include units. Time allowed: 50 min.]

// n is the question number and points is its mark value.
// body receives the question text in square brackets.
// The grid separates the number, question and marks.
// Each call after the first starts a new page. Pages are counted automatically.
#let question(n, points, body) = [
  #if n > 1 { pagebreak() }
  #grid(columns: (auto, 1fr, auto), column-gutter: 3mm,
    text(fill: accent, weight: "bold")[#n.],
    body,
    text(fill: accent, weight: "bold")[#points marks],
  )
]

#question(1, 3)[
  *Ohm’s law* 

  A resistor of $R = 12 thin Omega$ dissipates $P = 48 thin "W"$ in a DC circuit. Calculate the current through it and the voltage across it. Check your result using Ohm’s law.
]
#question(2, 2)[Two resistors of 6 Ω and 12 Ω are connected in parallel across a 24 V supply. Draw the circuit and calculate the equivalent resistance and the current in each branch.]
#question(3, 2)[A 20 W lamp runs for 3 hours a day for 30 days. Calculate its energy use in kWh and the cost at €0.20 per kWh.]
#question(4, 3)[
  *Coulomb’s law*

  Two point particles in a vacuum have charges
  $q_1 = +2 thin "µC"$ and $q_2 = -3 thin "µC"$.
  They are 30 cm apart. Calculate the magnitude of the electrostatic force on each particle. Draw both force vectors and explain why the particles attract each other.

  $ F = k frac(abs(q_1 q_2), r^2) quad k approx 8.99 times 10^9 thin ("N" dot "m"^2)/("C"^2) $

  Use SI units. Remember that $1 thin "µC" = 10^(-6) "C"$.
]

