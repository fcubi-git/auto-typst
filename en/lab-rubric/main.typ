#set page(paper: "a4", margin: 24mm)
#set text(lang: "en", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#set page(margin: (x: 18mm, y: 20mm), numbering: "1/1")
#set par(leading: 0.55em)
#let title = [Building and testing an RLC circuit]
#let context-line = [*Group* #h(50mm) *Date*]
#let head(..cells) = table.header(..cells.pos().map(cell => table.cell(fill: accent, text(fill: white, weight: "bold", cell))))
#set table(stroke: 0.45pt + rgb("#99b7ad"), inset: 3mm, fill: (_, y) => if calc.odd(y) { rgb("#eff7f4") })
#text(fill: accent, weight: "bold")[01   /   Lab rubric]
= #title
#context-line
#v(6mm)

Build a series RLC circuit with a low-voltage signal generator. Vary the frequency to locate the current peak.

#v(4mm)
#table(
  columns: (0.85fr, 1fr, 1fr, 1fr),
  head([Criterion], [0 · Beginning], [1 · Developing], [2 · Achieved]),
  [*A · Diagram*],
  [The diagram is missing or the series connection is incorrect.],
  [Draws the circuit but omits values or units.],
  [Shows the source, R, L and C with values and units.],
  [*B · Assembly*],
  [Leaves an open or short circuit.],
  [Corrects the wiring with help.],
  [Wires in series and checks connections before powering up.],
  [*C · Readings*],
  [Obtains no valid readings.],
  [Records current at one or two frequencies.],
  [Measures current below, near and above resonance.],
  [*D · Calculation*],
  [Does not calculate the resonant frequency.],
  [Uses the formula with unit conversion errors.],
  [Converts L and C to SI and gives the result in Hz.],
  [*E · Analysis*],
  [Does not identify the current peak.],
  [Locates the peak without comparing it to theory.],
  [Compares both frequencies and explains a possible difference.],
)
#v(4mm)
*Mark* = A + B + C + D + E #h(1fr) $f_0 = 1 / (2 pi sqrt(L C))$

#pagebreak()
#text(fill: accent, weight: "bold")[02   /   Grade sheet]
= #title
#context-line
#v(6mm)

Enter 0, 1 or 2 for each criterion and add the five scores.

#v(3mm)
#let students = 20
#table(
  columns: (10mm, 1fr, 13mm, 13mm, 13mm, 13mm, 13mm, 21mm),
  align: (x, _) => if x == 1 { left } else { center },
  rows: 9mm, inset: 2mm,
  head([Nº], [Full name], [A], [B], [C], [D], [E], [/10]),
  ..range(1, students + 1).map(n => ([#n], [], [], [], [], [], [], [])).flatten(),
)
#text(size: 10pt)[A · Diagram   /   B · Assembly   /   C · Readings   /   D · Calculation   /   E · Analysis]

