import { examples } from '../editor/examples.js'
import { charts } from '../editor/charts.js'

const plots = charts()
export const library = [
  [
    'scoryst',
    'Partitura horizontal',
    /partitur|pentagram|melod|musica|sheet music|staff|score|musicxml|compas|treble|solfe/,
    'Usa score con ABC, cabecera X, M, L, K y saltos escapados. Para una sola línea usa breaks none. Comprueba la duración de cada compás.',
  ],
  [
    'keyle',
    'Atajos de Windows',
    /tecl|atajo|drecera|shortcut|hotkey|keycap|keyboard|windows|ctrl/,
    'Crea la función con keyle.config(). Cada tecla se pasa como cadena separada, nunca como lista.',
  ],
  [
    'fletcher',
    'Ciclo científico',
    /flujo|flux|flowchart|flow chart|grafo|nodes?|nodos?|algorit|mapa conceptual|mind map|proceso/,
    'En diagram usa node y edge. Las coordenadas son de cuadrícula, y crece hacia abajo. Indica los extremos para ciclos.',
  ],
  [
    'zap',
    'Circuito RLC',
    /rlc|resist|capacitor|condensador|bobina|induct|circuito? (elect|serie)|electri|impedan/,
    'Usa circuit con import zap: *. Cada componente tiene identificador único y dos extremos. Cierra el lazo uniendo coordenadas.',
  ],
  [
    'digidraw',
    'Cronograma AND',
    /cronogram|temporitz|timing|wavedrom|señal.*digital|senyal.*digital|clock|digital signal|onda.*digital/,
    'wave recibe un diccionario signal con una tupla de filas. Usa 0, 1 y punto para mantener nivel, con igual número de tiempos por fila.',
  ],
  [
    'circuiteria',
    'Del sensor al procesador',
    /bloques|blocs|block diagram|diagrama de bloc|sensor|adc|convertidor/,
    'Usa element.block con x,y en la esquina inferior izquierda, w,h e id único. Conecta con wire.wire.',
  ],
  [
    'k-mapper',
    'Mapa de Karnaugh',
    /karnaugh|mapa de k|boole|k-map|minterm/,
    'Usa karnaugh con 4x4 y 16 valores en orden binario en manual-terms. Los índices de los grupos corresponden a minterms.',
  ],
  [
    'pintorita',
    'Secuencia web',
    /uml|secuenc|sequenc|pintora|cliente.*servidor|client.*server|entidad.relacion/,
    'render recibe texto Pintora, no bloques Markdown ni Mermaid. Usa sequenceDiagram, una interacción por línea.',
  ],
  [
    'cetz',
    'Dibujo vectorial',
    /dibuj|dibuix|draw|geometr|vector|fasor|phasor|piano|triangle|triangulo/,
    'Usa cetz.canvas y dentro import cetz.draw: *. line conecta puntos. El eje y crece hacia arriba.',
    plots['Diagrama fasorial'],
  ],
  [
    'lilaq',
    'Gráficas de datos',
    /grafi|plot|chart|funcio|function|sinus|seno|coseno|parabol|dispersion|estadist|csv|barras|barres|dades|datos/,
    'Usa lq.diagram con lq.plot, lq.bar o lq.scatter. Las dos series deben tener la misma longitud.',
    plots['Onda sinusoidal'],
  ],
].map(([name, label, pattern, guide, code = examples[name]]) => ({
  name,
  label,
  pattern,
  guide,
  code,
  spec: code.match(/@preview\/[^"]+/)[0],
}))

export const libraryCatalog =
  'Typst 0.14.2. Prefiere estos paquetes con ejemplos y usa bloques locales para evitar conflictos. ' +
  library.map((x) => x.spec).join(', ')

export function libraryHint(instruction, source, history = []) {
  const match = (text) => {
    const plain = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    return library.filter(
      (item) => plain.includes(item.name) || item.pattern.test(plain),
    )
  }
  let relevant = match(instruction)
  if (!relevant.length) relevant = match(history.at(-1)?.user || '')
  if (!relevant.length)
    relevant = library.filter((item) => source.includes(item.spec))
  return [
    ...relevant
      .slice(0, 3)
      .map(
        (item) =>
          item.guide +
          '\nEjemplo comprobado de ' +
          item.name +
          ' para adaptar al pedido:\n' +
          item.code,
      ),
  ].join('\n')
}
