export const examples = {
  scoryst: String.raw`#{
  import "@preview/scoryst:0.2.0": score
  score("X:1\nM:4/4\nL:1/4\nK:C\nCDEF|GABc|cBAG|FEDC|]", width: 100%, options: (breaks: "none"))
}`,
  keyle: `#{
  import "@preview/keyle:0.3.0"
  let keys = keyle.config()
  table(columns: (auto, 1fr), inset: 7pt, stroke: 0.4pt + silver,
    keys("Win", "E"), [Explorador de archivos],
    keys("Win", "D"), [Mostrar el escritorio],
    keys("Win", "Shift", "S"), [Captura de pantalla],
    keys("Alt", "Tab"), [Cambiar de ventana],
    keys("Win", "L"), [Bloquear el equipo],
  )
}`,
  fletcher: `#{
  import "@preview/fletcher:0.5.8": diagram, node, edge
  diagram(node-stroke: 0.7pt + teal, node-fill: teal.lighten(90%), spacing: 2em,
    node((0,0), [Observar]), edge("->"),
    node((1,0), [Formular]), edge("->"),
    node((2,0), [Probar]),
    edge((2,0), (0,0), [Revisar], "->", bend: 35deg),
  )
}`,
  zap: `#{
  import "@preview/zap:0.6.0"
  zap.circuit({
    import zap: *
    acvsource("v", (0,0), (0,3))
    resistor("r", (0,3), (4,3), i: $i$)
    inductor("l", (4,3), (4,0))
    capacitor("c", (4,0), (0,0))
  })
}`,
  digidraw: `#{
  import "@preview/digidraw:0.9.2"
  digidraw.wave((signal: (
    (name: "A", wave: "0.1.0.1."),
    (name: "B", wave: "01010101"),
    (name: "A AND B", wave: "0..10..1"),
  )))
}`,
  circuiteria: `#{
  import "@preview/circuiteria:0.2.1"
  circuiteria.circuit({
    import circuiteria: element, wire
    for (i, label) in ([Sensor], [ADC], [CPU]).enumerate() {
      element.block(id: "b" + str(i), name: label, x: i * 5, y: 0, w: 3, h: 2, fill: teal.lighten(88%))
    }
    wire.wire("a", ((3,1), (5,1)), directed: true)
    wire.wire("b", ((8,1), (10,1)), directed: true)
  })
}`,
  'k-mapper': `#{
  import "@preview/k-mapper:1.4.0": karnaugh
  karnaugh("4x4", x-label: $C D$, y-label: $A B$,
    manual-terms: (0,0,0,0, 0,1,0,1, 0,0,0,0, 0,1,0,1),
    implicants: ((5, 15),),
  )
}`,
  pintorita: String.raw`#{
  import "@preview/pintorita:0.1.4"
  pintorita.render("sequenceDiagram\nCliente->>Servidor: GET /libros\nServidor->>Datos: SELECT\nDatos-->>Servidor: Lista\nServidor-->>Cliente: 200 OK", width: 80%, font: "Libertinus Serif")
}`,
}
