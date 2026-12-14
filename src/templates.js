export function templates(locale) {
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
= ${exam} · ${subject}
*${pick('Nombre', 'Name', 'Nom')}* #line(length: 65%) #h(1fr) / 10

${group}: #line(length: 22%) #h(1fr) ${date}: #line(length: 28%)
#line(length: 100%, stroke: 1pt + accent)

#emph[${pick('Justifica cada respuesta. Tiempo disponible', 'Explain each answer. Time allowed', 'Justifica cada resposta. Temps disponible')}: 50 min.]

#let question(n, points, body) = block(width: 100%)[
  *#n.* #body #h(1fr) #text(fill: accent)[*#points / 10*]
  #v(40mm)
]
#question(1, 3)[${pick('Define el concepto de energía.', 'Define energy.', 'Definix el concepte d’energia.')}]
#question(2, 3)[${pick('Explica un ejemplo de transformación de energía.', 'Explain one example of energy conversion.', 'Explica un exemple de transformació d’energia.')}]
#question(3, 4)[${pick('Calcula la energía consumida por una lámpara de 20 W en 3 horas.', 'Calculate the energy used by a 20 W lamp in 3 hours.', 'Calcula l’energia consumida per una làmpada de 20 W en 3 hores.')}]
`,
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
