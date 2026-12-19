export function blankProject(locale) {
  const guide = {
    es: 'Cambia el nombre entre comillas para elegir la fuente.',
    en: 'Change the name in quotes to choose the font.',
    va: 'Canvia el nom entre cometes per a triar la font.',
  }[locale]
  return `#set page(paper: "a4", margin: 2cm, numbering: "1/1")
// ${guide}
// Serif → "Libertinus Serif" · Sans serif → "DejaVu Sans" · Mono → "DejaVu Sans Mono"
#set text(font: "Libertinus Serif", lang: "${locale === 'va' ? 'ca' : locale}", size: 12pt)

`
}

export const examHeader = 'cabecera-docum-vinalopo-26-27.png'

export function templates(locale, headerBytes) {
  const pick = (es, en, va) => ({ es, en, va })[locale]
  const common =
    '#set page(paper: "a4", margin: 24mm)\n#set text(lang: "' +
    (locale === 'va' ? 'ca' : locale) +
    '", size: 11pt)\n#set par(leading: 0.8em)\n#let accent = rgb("#086345")\n#show heading: set text(fill: accent)\n'
  const title = pick(
    'Informe de proyecto',
    'Project report',
    'Informe de projecte',
  )
  const school = pick('Centro educativo', 'School', 'Centre educatiu')
  const subject = pick('Materia', 'Subject', 'Matèria')
  const date = pick('Fecha', 'Date', 'Data')
  const group = pick('Grupo', 'Group', 'Grup')
  const intro = pick(
    'Describe el propósito del proyecto y la pregunta que quieres responder.',
    'Describe the purpose of the project and the question you want to answer.',
    'Descriu el propòsit del projecte i la pregunta que vols respondre.',
  )
  const exam = pick('Examen', 'Exam', 'Examen')
  const plan = pick(
    'Programación didáctica',
    'Teaching plan',
    'Programació didàctica',
  )
  const item = (name, body, extra = {}) => ({
    name,
    files: new Map(
      Object.entries({ 'main.typ': common + body + '\n', ...extra }),
    ),
  })
  return [
    item(
      pick('Informe con portada', 'Report with cover', 'Informe amb portada'),
      `
#v(20%)
#line(length: 100%, stroke: 2pt + accent)

#text(size: 32pt, fill: accent, weight: "bold")[${title}]

#text(17pt)[${pick('Subtítulo del informe', 'Report subtitle', 'Subtítol de l’informe')}]

#v(1fr)
*${pick('Autoría', 'Author', 'Autoria')}* \\
${school} · ${date}
#pagebreak()
#set page(numbering: "1")
#set heading(numbering: "1.")
= ${pick('Introducción', 'Introduction', 'Introducció')}
${intro}

= ${pick('Metodología', 'Methods', 'Metodologia')}
${pick('Explica el procedimiento y los materiales utilizados.', 'Explain the procedure and materials used.', 'Explica el procediment i els materials utilitzats.')}

= ${pick('Resultados', 'Results', 'Resultats')}
#table(columns: (1fr, 1fr), [*${pick('Indicador', 'Metric', 'Indicador')}*], [*${pick('Valor', 'Value', 'Valor')}*], [A], [12], [B], [18])

= ${pick('Conclusiones', 'Conclusions', 'Conclusions')}
${pick('Resume los hallazgos y sus limitaciones.', 'Summarise the findings and their limitations.', 'Resumix les troballes i les seues limitacions.')} `,
    ),
    item(
      pick('Carta', 'Letter', 'Carta'),
      `
#text(18pt, fill: accent)[*${pick('Nombre y apellidos', 'Full name', 'Nom i cognoms')}*] \\
${pick('Dirección · Teléfono', 'Address · Telephone', 'Adreça · Telèfon')}
#line(length: 100%, stroke: accent)
#align(right)[${pick('Ciudad', 'City', 'Ciutat')}, ${date}]

*${pick('Destinatario', 'Recipient', 'Destinatari')}* \\
${pick('Organización', 'Organisation', 'Organització')}

#v(1em)
*${pick('Asunto', 'Subject', 'Assumpte')}:* ${pick('Solicitud de información', 'Request for information', 'Sol·licitud d’informació')}

${pick('Buenos días,', 'Dear Sir or Madam,', 'Bon dia,')}

${pick('Me gustaría recibir información sobre los plazos y los requisitos de inscripción.', 'I would like to know the registration deadlines and requirements.', 'M’agradaria rebre informació sobre els terminis i els requisits d’inscripció.')}

${pick('Gracias por su atención.', 'Thank you for your time.', 'Gràcies per la vostra atenció.')}

${pick('Atentamente,', 'Yours faithfully,', 'Atentament,')}

#v(2cm)
#line(length: 55mm)
`,
    ),
    item(
      plan,
      `
= ${plan}
*${school}* · ${subject} · ${group}

== ${pick('Objetivos de aprendizaje', 'Learning objectives', 'Objectius d’aprenentatge')}
- ${pick('Identificar las variables de un circuito.', 'Identify the variables in a circuit.', 'Identificar les variables d’un circuit.')}
- ${pick('Interpretar mediciones en equipo.', 'Interpret measurements in teams.', 'Interpretar mesures en equip.')}

== ${pick('Secuencia de actividades', 'Learning sequence', 'Seqüència d’activitats')}
#table(columns: (auto, 1fr, 1fr), inset: 9pt,
 table.header([*${pick('Sesión', 'Lesson', 'Sessió')}*], [*${pick('Actividad', 'Activity', 'Activitat')}*], [*${pick('Evidencia', 'Evidence', 'Evidència')}*]),
 [1], [${pick('Exploración inicial', 'Initial exploration', 'Exploració inicial')}], [${pick('Diagrama', 'Diagram', 'Diagrama')}],
 [2], [${pick('Práctica de laboratorio', 'Lab work', 'Pràctica de laboratori')}], [${pick('Informe', 'Report', 'Informe')}],
)

== ${pick('Evaluación', 'Assessment', 'Avaluació')}
${pick('Rúbrica del informe (60 %) y observación del proceso (40 %).', 'Report rubric (60 %) and observation of the process (40 %).', 'Rúbrica de l’informe (60 %) i observació del procés (40 %).')}

== ${pick('Atención a la diversidad', 'Inclusive learning', 'Atenció a la diversitat')}
${pick('Ofrece apoyos visuales y tiempos flexibles.', 'Provide visual aids and flexible timing.', 'Oferix suports visuals i temps flexibles.')}
`,
    ),
    item(
      exam,
      `
#set page(
  margin: (top: 40mm, bottom: 23mm, x: 21mm),
  header: context if counter(page).get().first() == 1 {
    image("imagenes/${examHeader}", width: 100%)
  },
  header-ascent: 24%,
  numbering: "1/1",
)
#text(size: 19pt, fill: accent, weight: "bold")[${exam} · ${pick('Electrotecnia', 'Electrical engineering', 'Electrotècnia')}]
#v(4mm)
#table(
  columns: (1fr, 32mm, 40mm), stroke: none,
  inset: 3mm, align: top, rows: 18mm,
  [*${pick('Nombre y apellidos', 'Full name', 'Nom i cognoms')}*], [*${group}*], [*${date}*],
)

#v(3mm)
#emph[${pick('Justifica cada respuesta e indica las unidades. Tiempo disponible', 'Show your working and include units. Time allowed', 'Justifica cada resposta i indica les unitats. Temps disponible')}: 50 min.]

// ${pick('n es el número de la pregunta y points indica cuánto vale.', 'n is the question number and points is its mark value.', 'n és el número de la pregunta i points indica quant val.')}
// ${pick('body recibe el enunciado escrito entre corchetes.', 'body receives the question text in square brackets.', 'body rep l’enunciat escrit entre claudàtors.')}
// ${pick('La cuadrícula separa el número, el enunciado y los puntos.', 'The grid separates the number, question and marks.', 'La quadrícula separa el número, l’enunciat i els punts.')}
// ${pick('Cada llamada abre una página salvo la primera. El pie cuenta las páginas automáticamente.', 'Each call after the first starts a new page. Pages are counted automatically.', 'Cada crida obri una pàgina llevat de la primera. El peu compta les pàgines automàticament.')}
#let question(n, points, body) = [
  #if n > 1 { pagebreak() }
  #grid(columns: (auto, 1fr, auto), column-gutter: 3mm,
    text(fill: accent, weight: "bold")[#n.],
    body,
    text(fill: accent, weight: "bold")[#points ${pick('puntos', 'marks', 'punts')}],
  )
]

#question(1, 3)[
  *${pick('Ley de Ohm', 'Ohm’s law', 'Llei d’Ohm')}* \n
  ${pick('Una resistencia de $R = 12 thin Omega$ disipa una potencia de $P = 48 thin "W"$ en corriente continua. Calcula la intensidad que circula por la resistencia y la tensión entre sus extremos. Comprueba el resultado con la ley de Ohm.', 'A resistor of $R = 12 thin Omega$ dissipates $P = 48 thin "W"$ in a DC circuit. Calculate the current through it and the voltage across it. Check your result using Ohm’s law.', 'Una resistència de $R = 12 thin Omega$ dissipa una potència de $P = 48 thin "W"$ en corrent continu. Calcula la intensitat que circula per la resistència i la tensió entre els extrems. Comprova el resultat amb la llei d’Ohm.')}
]
#question(2, 2)[${pick('Dos resistores de 6 Ω y 12 Ω se conectan en paralelo a una fuente de 24 V. Dibuja el esquema y calcula la resistencia equivalente y la corriente de cada rama.', 'Two resistors of 6 Ω and 12 Ω are connected in parallel across a 24 V supply. Draw the circuit and calculate the equivalent resistance and the current in each branch.', 'Dos resistors de 6 Ω i 12 Ω es connecten en paral·lel a una font de 24 V. Dibuixa l’esquema i calcula la resistència equivalent i el corrent de cada branca.')}]
#question(3, 2)[${pick('Una lámpara de 20 W funciona 3 horas al día durante 30 días. Calcula la energía consumida en kWh y su coste a 0,20 €/kWh.', 'A 20 W lamp runs for 3 hours a day for 30 days. Calculate its energy use in kWh and the cost at €0.20 per kWh.', 'Una làmpada de 20 W funciona 3 hores al dia durant 30 dies. Calcula l’energia consumida en kWh i el cost a 0,20 €/kWh.')}]
#question(4, 3)[
  *${pick('Ley de Coulomb', 'Coulomb’s law', 'Llei de Coulomb')}*

  ${pick('Dos partículas puntuales en el vacío tienen cargas', 'Two point particles in a vacuum have charges', 'Dos partícules puntuals en el buit tenen càrregues')}
  $q_1 = +2 thin "µC"$ ${pick('y', 'and', 'i')} $q_2 = -3 thin "µC"$.
  ${pick('Están separadas por una distancia de 30 cm. Calcula el módulo de la fuerza electrostática que actúa sobre cada partícula. Dibuja los dos vectores de fuerza y explica por qué las partículas se atraen.', 'They are 30 cm apart. Calculate the magnitude of the electrostatic force on each particle. Draw both force vectors and explain why the particles attract each other.', 'Estan separades per una distància de 30 cm. Calcula el mòdul de la força electroestàtica que actua sobre cada partícula. Dibuixa els dos vectors de força i explica per què les partícules s’atrauen.')}

  $ F = k frac(abs(q_1 q_2), r^2) quad k approx ${pick('8","99', '8.99', '8","99')} times 10^9 thin ("N" dot "m"^2)/("C"^2) $

  ${pick('Usa el sistema internacional. Recuerda que', 'Use SI units. Remember that', 'Usa el sistema internacional. Recorda que')} $1 thin "µC" = 10^(-6) "C"$.
]
`,
      { ['imagenes/' + examHeader]: headerBytes },
    ),
    item(
      pick('Rúbrica de práctica', 'Lab rubric', 'Rúbrica de pràctica'),
      `
#set page(margin: (x: 18mm, y: 20mm), numbering: "1/1")
#set par(leading: 0.55em)
#let title = [${pick('Montaje y comprobación de un circuito RLC', 'Building and testing an RLC circuit', 'Muntatge i comprovació d’un circuit RLC')}]
#let context-line = [*${group}* #h(50mm) *${date}*]
#let head(..cells) = table.header(..cells.pos().map(cell => table.cell(fill: accent, text(fill: white, weight: "bold", cell))))
#set table(stroke: 0.45pt + rgb("#99b7ad"), inset: 3mm, fill: (_, y) => if calc.odd(y) { rgb("#eff7f4") })
#text(fill: accent, weight: "bold")[01   /   ${pick('Rúbrica de práctica', 'Lab rubric', 'Rúbrica de pràctica')}]
= #title
#context-line
#v(6mm)

${pick('Monta un circuito RLC en serie con un generador de baja tensión. Varía la frecuencia y localiza el máximo de corriente.', 'Build a series RLC circuit with a low-voltage signal generator. Vary the frequency to locate the current peak.', 'Munta un circuit RLC en sèrie amb un generador de baixa tensió. Varia la freqüència i localitza el màxim de corrent.')}

#v(4mm)
#table(
  columns: (0.85fr, 1fr, 1fr, 1fr),
  head([${pick('Dimensión', 'Criterion', 'Dimensió')}], [0 · ${pick('Inicial', 'Beginning', 'Inicial')}], [1 · ${pick('En proceso', 'Developing', 'En procés')}], [2 · ${pick('Logrado', 'Achieved', 'Assolit')}]),
  [*A · ${pick('Esquema', 'Diagram', 'Esquema')}*],
  [${pick('Falta el esquema o la conexión en serie es incorrecta.', 'The diagram is missing or the series connection is incorrect.', 'Falta l’esquema o la connexió en sèrie és incorrecta.')}],
  [${pick('Dibuja el circuito, pero omite valores o unidades.', 'Draws the circuit but omits values or units.', 'Dibuixa el circuit, però omet valors o unitats.')}],
  [${pick('Representa la fuente, R, L y C con valores y unidades.', 'Shows the source, R, L and C with values and units.', 'Representa la font, R, L i C amb valors i unitats.')}],
  [*B · ${pick('Montaje', 'Assembly', 'Muntatge')}*],
  [${pick('El circuito queda abierto o en cortocircuito.', 'Leaves an open or short circuit.', 'El circuit queda obert o en curtcircuit.')}],
  [${pick('Corrige el cableado con ayuda.', 'Corrects the wiring with help.', 'Corregeix el cablejat amb ajuda.')}],
  [${pick('Monta en serie y verifica las conexiones antes de alimentar.', 'Wires in series and checks connections before powering up.', 'Munta en sèrie i verifica les connexions abans d’alimentar.')}],
  [*C · ${pick('Medidas', 'Readings', 'Mesures')}*],
  [${pick('No obtiene medidas válidas.', 'Obtains no valid readings.', 'No obté mesures vàlides.')}],
  [${pick('Registra la corriente a una o dos frecuencias.', 'Records current at one or two frequencies.', 'Registra el corrent a una o dues freqüències.')}],
  [${pick('Mide la corriente por debajo, cerca y por encima de la resonancia.', 'Measures current below, near and above resonance.', 'Mesura el corrent per davall, prop i per damunt de la ressonància.')}],
  [*D · ${pick('Cálculo', 'Calculation', 'Càlcul')}*],
  [${pick('No calcula la frecuencia de resonancia.', 'Does not calculate the resonant frequency.', 'No calcula la freqüència de ressonància.')}],
  [${pick('Aplica la fórmula con errores de conversión.', 'Uses the formula with unit conversion errors.', 'Aplica la fórmula amb errors de conversió.')}],
  [${pick('Convierte L y C al SI y obtiene el resultado en Hz.', 'Converts L and C to SI and gives the result in Hz.', 'Converteix L i C al SI i obté el resultat en Hz.')}],
  [*E · ${pick('Análisis', 'Analysis', 'Anàlisi')}*],
  [${pick('No identifica el máximo de corriente.', 'Does not identify the current peak.', 'No identifica el màxim de corrent.')}],
  [${pick('Localiza el máximo sin contrastarlo con el cálculo.', 'Locates the peak without comparing it to theory.', 'Localitza el màxim sense contrastar-lo amb el càlcul.')}],
  [${pick('Compara ambas frecuencias y explica una posible desviación.', 'Compares both frequencies and explains a possible difference.', 'Compara les dues freqüències i explica una possible desviació.')}],
)
#v(4mm)
*${pick('Nota', 'Mark', 'Nota')}* = A + B + C + D + E #h(1fr) $f_0 = 1 / (2 pi sqrt(L C))$

#pagebreak()
#text(fill: accent, weight: "bold")[02   /   ${pick('Registro de calificaciones', 'Grade sheet', 'Registre de qualificacions')}]
= #title
#context-line
#v(6mm)

${pick('Anota 0, 1 o 2 en cada dimensión y suma los cinco valores.', 'Enter 0, 1 or 2 for each criterion and add the five scores.', 'Anota 0, 1 o 2 en cada dimensió i suma els cinc valors.')}

#v(3mm)
#let students = 20
#table(
  columns: (10mm, 1fr, 13mm, 13mm, 13mm, 13mm, 13mm, 21mm),
  align: (x, _) => if x == 1 { left } else { center },
  rows: 9mm, inset: 2mm,
  head([Nº], [${pick('Nombre y apellidos', 'Full name', 'Nom i cognoms')}], [A], [B], [C], [D], [E], [/10]),
  ..range(1, students + 1).map(n => ([#n], [], [], [], [], [], [], [])).flatten(),
)
#text(size: 10pt)[${pick('A · Esquema   /   B · Montaje   /   C · Medidas   /   D · Cálculo   /   E · Análisis', 'A · Diagram   /   B · Assembly   /   C · Readings   /   D · Calculation   /   E · Analysis', 'A · Esquema   /   B · Muntatge   /   C · Mesures   /   D · Càlcul   /   E · Anàlisi')}]
`,
    ),
    item(
      pick('Piano a dos manos', 'Piano for two hands', 'Piano a dos mans'),
      `
#import "@preview/scoryst:0.2.0": score
#import "piano.typ": staff
#set page(flipped: true, margin: (x: 20mm, y: 22mm))
#set par(justify: false)
#text(11pt, tracking: 1.6pt, fill: accent)[PIANO   /   ${pick('INICIACIÓN', 'BEGINNER', 'INICIACIÓ')}]
#line(length: 100%, stroke: 1pt + accent)
#v(6mm)
#text(30pt, weight: "bold")[${pick('Himno a la alegría', 'Ode to Joy', 'Himne a l’alegria')}]
#h(1fr) Ludwig van Beethoven

#text(14pt)[${pick('Sinfonía n.º 9 · Fragmento en do mayor', 'Symphony No. 9 · Excerpt in C major', 'Simfonia núm. 9 · Fragment en do major')}]
#v(1fr)
// ${pick('Cada cadena representa un compás. Las notas corresponden a do, re, mi, fa, sol, la y si.', 'Each string is one bar. Note names are C, D, E, F, G, A and B.', 'Cada cadena representa un compàs. Les notes corresponen a do, re, mi, fa, sol, la i si.')}
// ${pick('Melodía en clave de sol', 'Melody in treble clef', 'Melodia en clau de sol')}
#let right = ("eefg","gfed","ccde","edd","eefg","gfed","ccde","dcc")
// ${pick('Acordes en clave de fa en cuarta línea. El número indica la octava.', 'Bass clef chords. Numbers indicate octaves.', 'Acords en clau de fa en quarta línia. El número indica l’octava.')}
#let c = "c3e3g3"
#let g = "g2b2d3"
#let left = ((c,), (g,), (c,), (g,), (c,), (g,), (c,), (g,c))
#score(staff(right, left), width: 100%, options: (breaks: "none", page-width: 2800, adjust-page-width: true))
#v(1fr)
#line(length: 100%, stroke: 0.5pt + accent)
#text(fill: accent)[*${pick('Mano derecha', 'Right hand', 'Mà dreta')}*] · ${pick('Melodía en clave de sol', 'Melody in treble clef', 'Melodia en clau de sol')}
#h(1fr)
#text(fill: accent)[*${pick('Mano izquierda', 'Left hand', 'Mà esquerra')}*] · ${pick('Acordes en clave de fa', 'Chords in bass clef', 'Acords en clau de fa')}
`,
      { 'piano.typ': piano },
    ),
    item(
      pick('Libro con capítulos', 'Book with chapters', 'Llibre amb capítols'),
      `
#let title = "${pick('Título del libro', 'Book title', 'Títol del llibre')}"
#let author = "${pick('Nombre y apellidos', 'Author name', 'Nom i cognoms')}"
#set document(title: title, author: author)

#block(width: 100%, height: 65%, fill: accent, inset: 18mm)[
  #set text(fill: white)
  #text(size: 12pt, tracking: 2pt)[${pick('PRIMERA EDICIÓN', 'FIRST EDITION', 'PRIMERA EDICIÓ')}]
  #v(1fr)
  #text(size: 36pt, weight: "bold", title)

  #text(18pt)[${pick('Subtítulo del libro', 'Book subtitle', 'Subtítol del llibre')}]
  #v(1fr)
  #line(length: 30%, stroke: 1pt + white)
]
#v(1fr)
#text(size: 16pt, fill: accent, author)

#pagebreak()
#set page(numbering: "1")
#outline(title: [${pick('Índice', 'Contents', 'Índex')}], depth: 2)

#set heading(numbering: "1.1")
#show heading.where(level: 1): it => {
  pagebreak(weak: true)
  v(18mm)
  text(size: 24pt, it)
  line(length: 100%, stroke: accent)
  v(8mm)
}

#include "capitulos/01.typ"
#include "capitulos/02.typ"
#include "capitulos/03.typ"
`,
      {
        'capitulos/01.typ': pick(
          '= Introducción\n\n¿Qué pregunta da origen a este libro?\n\n== Punto de partida\n\nPresenta el tema y explica por qué merece la atención del lector.\n',
          '= Introduction\n\nWhat question inspired this book?\n\n== Starting point\n\nIntroduce your subject and explain why it matters to the reader.\n',
          '= Introducció\n\nQuina pregunta dona origen a este llibre?\n\n== Punt de partida\n\nPresenta el tema i explica per què mereix l’atenció del lector.\n',
        ),
        'capitulos/02.typ': pick(
          '= Desarrollo\n\nExpón la idea principal del libro.\n\n== Un ejemplo práctico\n\nDescribe un caso que ayude a entenderla.\n',
          '= Main ideas\n\nDevelop the central idea of the book.\n\n== A practical example\n\nDescribe a case that illustrates it.\n',
          '= Desenvolupament\n\nExposa la idea principal del llibre.\n\n== Un exemple pràctic\n\nDescriu un cas que ajude a entendre-la.\n',
        ),
        'capitulos/03.typ': pick(
          '= Conclusiones\n\nRetoma la pregunta inicial y propone una respuesta.\n\n== Para seguir leyendo\n\nRecomienda una lectura y explica qué aporta.\n',
          '= Conclusions\n\nReturn to the opening question and offer an answer.\n\n== Further reading\n\nRecommend a book and explain what it adds.\n',
          '= Conclusions\n\nReprén la pregunta inicial i proposa una resposta.\n\n== Per a continuar llegint\n\nRecomana una lectura i explica què aporta.\n',
        ),
      },
    ),
  ]
}

const piano = `#let melody(notes) = notes.clusters().enumerate().map(((i, n)) => {
  let rhythm = if notes.len() == 3 { ("4' dots='1","8","2").at(i) } else { "4" }
  "<note pname='" + n + "' oct='4' dur='" + rhythm + "'/>"
}).join()
#let chords(bar) = bar.map(notes => {
  let tones = notes.matches(regex("[a-g][0-9]")).map(pair => {
    "<note pname='" + pair.text.at(0) + "' oct='" + pair.text.at(1) + "'/>"
  }).join()
  "<chord dur='" + str(bar.len()) + "'>" + tones + "</chord>"
}).join()
#let staff(right,left) = {
 let bars = right.enumerate().map(((i, notes)) => {
  let end = if i == right.len()-1 {" right='end'"} else {""}
  ("<measure n='" + str(i+1) + "'" + end + ">"
    + "<staff n='1'><layer n='1'>" + melody(notes) + "</layer></staff>"
    + "<staff n='2'><layer n='1'>" + chords(left.at(i)) + "</layer></staff></measure>")
}).join()
 "<mei xmlns='http://www.music-encoding.org/ns/mei' meiversion='5.0'>
<music><body><mdiv><score><scoreDef meter.count='4' meter.unit='4'>
<staffGrp symbol='brace' bar.thru='true'>
<staffDef n='1' lines='5' clef.shape='G' clef.line='2'/>
<staffDef n='2' lines='5' clef.shape='F' clef.line='4'/>
</staffGrp></scoreDef><section>" + bars + "</section></score></mdiv></body></music></mei>"
}
`
