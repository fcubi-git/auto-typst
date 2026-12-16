#set page(paper: "a4", margin: 24mm)
#set text(lang: "es", size: 11pt)
#set par(leading: 0.8em)
#let accent = rgb("#086345")
#show heading: set text(fill: accent)

#set page(margin: (x: 18mm, y: 20mm), numbering: "1/1")
#set par(leading: 0.55em)
#let title = [Montaje y comprobación de un circuito RLC]
#let context-line = [*Grupo* #h(50mm) *Fecha*]
#let head(..cells) = table.header(..cells.pos().map(cell => table.cell(fill: accent, text(fill: white, weight: "bold", cell))))
#set table(stroke: 0.45pt + rgb("#99b7ad"), inset: 3mm, fill: (_, y) => if calc.odd(y) { rgb("#eff7f4") })
#text(fill: accent, weight: "bold")[01   /   Rúbrica de práctica]
= #title
#context-line
#v(6mm)

Monta un circuito RLC en serie con un generador de baja tensión. Varía la frecuencia y localiza el máximo de corriente.

#v(4mm)
#table(
  columns: (0.85fr, 1fr, 1fr, 1fr),
  head([Dimensión], [0 · Inicial], [1 · En proceso], [2 · Logrado]),
  [*A · Esquema*],
  [Falta el esquema o la conexión en serie es incorrecta.],
  [Dibuja el circuito, pero omite valores o unidades.],
  [Representa la fuente, R, L y C con valores y unidades.],
  [*B · Montaje*],
  [El circuito queda abierto o en cortocircuito.],
  [Corrige el cableado con ayuda.],
  [Monta en serie y verifica las conexiones antes de alimentar.],
  [*C · Medidas*],
  [No obtiene medidas válidas.],
  [Registra la corriente a una o dos frecuencias.],
  [Mide la corriente por debajo, cerca y por encima de la resonancia.],
  [*D · Cálculo*],
  [No calcula la frecuencia de resonancia.],
  [Aplica la fórmula con errores de conversión.],
  [Convierte L y C al SI y obtiene el resultado en Hz.],
  [*E · Análisis*],
  [No identifica el máximo de corriente.],
  [Localiza el máximo sin contrastarlo con el cálculo.],
  [Compara ambas frecuencias y explica una posible desviación.],
)
#v(4mm)
*Nota* = A + B + C + D + E #h(1fr) $f_0 = 1 / (2 pi sqrt(L C))$

#pagebreak()
#text(fill: accent, weight: "bold")[02   /   Registro de calificaciones]
= #title
#context-line
#v(6mm)

Anota 0, 1 o 2 en cada dimensión y suma los cinco valores.

#v(3mm)
#let students = 20
#table(
  columns: (10mm, 1fr, 13mm, 13mm, 13mm, 13mm, 13mm, 21mm),
  align: (x, _) => if x == 1 { left } else { center },
  rows: 9mm, inset: 2mm,
  head([Nº], [Nombre y apellidos], [A], [B], [C], [D], [E], [/10]),
  ..range(1, students + 1).map(n => ([#n], [], [], [], [], [], [], [])).flatten(),
)
#text(size: 10pt)[A · Esquema   /   B · Montaje   /   C · Medidas   /   D · Cálculo   /   E · Análisis]

