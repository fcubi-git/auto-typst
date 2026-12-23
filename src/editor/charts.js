function diagram(body) {
  return `#{
  import "@preview/lilaq:0.6.0" as lq
  ${body}
}`
}
function drawing(body) {
  return `#{
  import "@preview/cetz:0.5.2"
  cetz.canvas({
    import cetz.draw: *
    ${body}
  })
}`
}
export const sampleCSV = 'x,y\n0,2\n1,4\n2,3\n3,7\n4,6\n'
export function charts(csv = 'datos/serie.csv') {
  return {
    'Función matemática': diagram(`let x = lq.linspace(-3, 3, num: 101)
  lq.diagram(width: 80%, lq.plot(x, t => t * t))`),
    'Onda sinusoidal': diagram(`let x = lq.linspace(0, 4 * calc.pi, num: 201)
  lq.diagram(width: 80%, lq.plot(x, t => calc.sin(t)))`),
    Barras: diagram(
      'lq.diagram(width: 80%, lq.bar((1, 2, 3, 4), (3, 7, 4, 6)))',
    ),
    Dispersión: diagram(
      'lq.diagram(width: 80%, lq.scatter((1, 2, 3, 4, 5, 6), (2, 4, 3, 5, 7, 6), size: (4,) * 6))',
    ),
    'Diagrama fasorial': drawing(`line((-0.5, 0), (5, 0), mark: (end: ">"))
    line((0, -0.5), (0, 4), mark: (end: ">"))
    line((0, 0), (4, 0), stroke: blue + 1.5pt, mark: (end: ">"))
    line((4, 0), (4, 3), stroke: red + 1.5pt, mark: (end: ">"))
    line((0, 0), (4, 3), stroke: green + 1.5pt, mark: (end: ">"))
    content((2, -0.4), [$V_R$])
    content((4.5, 1.5), [$V_L$])
    content((1.7, 2), [$V$])`),
    Geometría: drawing(`circle((0, 0), radius: 2, stroke: blue)
    line((0, 2), (-1.732, -1), (1.732, -1), close: true, fill: blue.transparentize(80%))`),
    'Datos CSV': diagram(`let rows = csv(${JSON.stringify('/' + csv)}).slice(1)
  let x = rows.map(row => float(row.at(0)))
  let y = rows.map(row => float(row.at(1)))
  lq.diagram(width: 80%, lq.plot(x, y), lq.scatter(x, y, size: (4,) * x.len()))`),
  }
}
