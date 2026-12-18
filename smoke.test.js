import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/seed.js'
import { imagePath, tableSource } from './src/editor/insert.js'

test('compilación multiarchivo y error en el capítulo', async () => {
  const compile = await createLocalEngine()
  const good = await compile(seed())
  assert.deepEqual(good.diagnostics, [])
  const { pdf } = await compile(seed(), 'pdf')
  assert.equal(Buffer.from(pdf.slice(0, 4)).toString(), '%PDF')
  assert.match(good.svg, /^<svg[\s\S]*<path/)
  assert.match(good.svg, /Impedancia inductiva/)
  const broken = seed()
  broken.set(
    'capitulos/tema1.typ',
    broken.get('capitulos/tema1.typ') + '\n#{ \\textbf{error} }',
  )
  const bad = await compile(broken)
  assert.equal(bad.svg, null)
  const error = bad.diagnostics.find((d) => d.severity === 'error')
  assert.equal(error.file, 'capitulos/tema1.typ')
  assert.equal(error.line, 3)
  assert.equal(error.column, 4)
  assert.match(error.message, /not valid in code/)
  assert.match((await compile(seed())).svg, /^<svg/)
})

test('solo revisa el texto de marcado', async () => {
  const compile = await createLocalEngine()
  const words = (source) => compile(new Map([['main.typ', source]]), 'words')
  const text =
    'Hola // mal\n#set page()\n#let var = 1\n#import "abc"\n#include "def"\n/* comentario */ $ x $ <tag> @tag adiós'
  assert.deepEqual(
    (await words(text)).map((t) => t.word),
    ['Hola', 'adiós'],
  )
  const sample = [
    '#set page(header: context if counter(page).get().first() == 1 [Inicio])',
    '😀 #align(center)[Ágil #text(fill: accent)[*acción*]]',
    '#figure(image("archivo.png", width: 40%), caption: [Mi figura])',
    '#caja-inventada(anchura: narrow, stroke: thick + accent, witdh: 2pt)',
    '#table(columns: 2, [Texto], [Palabrazza])',
    "`image` y l'escola",
    '```typ',
    'ignorar este código',
    '```',
    'https://typst.app/fin #context here()',
    'En prosa image',
  ].join('\r\n')
  const result = await words(sample)
  assert.deepEqual(
    result.map((t) => t.word),
    [
      'Inicio',
      'Ágil',
      'acción',
      'Mi',
      'figura',
      'Texto',
      'Palabrazza',
      'y',
      "l'escola",
      'En',
      'prosa',
      'image',
    ],
  )
  for (const { word, offset } of result)
    assert.equal(sample.slice(offset, offset + word.length), word)
  assert.deepEqual(await words(''), [])
  assert.deepEqual(await words('Cambio'), [{ word: 'Cambio', offset: 0 }])
  const bad = await compile(
    new Map([['main.typ', '#rect(witdh: 2cm)']]),
    'check',
  )
  assert.match(bad.diagnostics[0].message, /witdh/)
  assert.match((await compile(seed())).svg, /^<svg/)
})

import { propose } from './src/ai/byok-agent.js'
import { encode, decode, validatePath } from './src/fs/opfs-manager.js'
test('BYOK limita los reintentos y descarta respuestas obsoletas sin escribir', async () => {
  const files = new Map([['main.typ', encode('Original')]])
  let calls = 0
  const options = {
    files,
    selection: {
      path: 'main.typ',
      action: 'cursor',
      before: 'Original',
      selected: '',
      after: '',
      eol: '\n',
    },
    instruction: 'cambio',
    current: () => true,
    ask: async () => {
      calls++
      return { replacement: '#{' }
    },
    compile: async () => ({
      diagnostics: [
        { severity: 'error', file: 'main.typ', message: 'inválido' },
      ],
    }),
  }
  await assert.rejects(propose(options), /inválido/)
  assert.equal(calls, 4)
  await assert.rejects(propose({ ...options, current: () => false }), /cambió/)
  assert.equal(decode(files.get('main.typ')), 'Original')
})
test('IA · cuenta comprobaciones y reintentos, sin modificar el original', async () => {
  const events = []
  const files = new Map([['main.typ', encode('Original')]])
  const base = {
    files, instruction: 'cambio', current: () => true,
    selection: {path:'main.typ', action:'cursor', before:'Original', selected:'', after:'', eol:'\n'},
    onStep: (kind, n) => events.push(kind + (n ?? '')),
    ask: async (prompt, attempt) => {
      events.push('ask' + attempt)
      if (attempt) assert.match(prompt, /inválido/)
      return { replacement: '#{' }
    },
    compile: async () => ({
      diagnostics: [{severity:'error',file:'main.typ',line:1,message:'inválido'}],
    }),
  }
  for (const maxRetries of [0,1,2,3]) {
    events.length = 0
    await assert.rejects(propose({...base, maxRetries}), /inválido/)
    const expected = []
    for (let i=0; i<=maxRetries; i++)
      expected.push('ask'+i, 'checking'+(i+1), i === maxRetries ? 'failed' : 'correcting')
    assert.deepEqual(events, expected)
    assert.equal(decode(files.get('main.typ')), 'Original')
  }
  events.length = 0
  let count = 0
  await propose({...base, maxRetries:1, compile: async () => count++ ? {diagnostics:[]} : base.compile()})
  assert.deepEqual(events,['ask0','checking1','correcting','ask1','checking2'])
  events.length = 0
  await propose({...base, ask: async () => ({answer:'Hola'})})
  await assert.rejects(propose({...base, ask: async () => { throw Error('HTTP 429') }}), /429/)
  assert.deepEqual(events,[])
  await assert.rejects(propose({...base,maxRetries:1,ask:async()=>({replacement:'**negrita**'})}), /Markdown/)
  assert.deepEqual(events,['markup','failed'])
})

test('rutas relativas seguras', () => {
  for (const path of ['/abs', 'sub/../x', './x', 'a//b', 'a\\b'])
    assert.throws(() => validatePath(path))
})

test('main combina inclusiones anidadas actualizadas y saltos de página', async () => {
  const compile = await createLocalEngine()
  const files = new Map([
    ['main.typ', '= Principal\n#include "sub/a.typ"\nFinal'],
    ['sub/a.typ', 'Primero\n#include "hijo/b.typ"'],
    ['sub/hijo/b.typ', 'Segundo'],
  ])
  const first = await compile(files)
  assert.match(first.svg, /Principal[\s\S]*Primero[\s\S]*Segundo[\s\S]*Final/)
  files.set('sub/hijo/b.typ', '#pagebreak()\nSustituido')
  const updated = await compile(files)
  assert.match(
    updated.svg,
    /Principal[\s\S]*Primero[\s\S]*Sustituido[\s\S]*Final/,
  )
  assert.doesNotMatch(updated.svg, /Segundo/)
  assert.equal(updated.svg.match(/class="typst-page"/g).length, 2)
})

test('el PDF incorpora las fuentes de la cinta de formato', async () => {
  const compile = await createLocalEngine()
  const { pdf } = await compile(
    new Map([['main.typ', 'Regular *negrita* _cursiva_ *_ambas_*']]),
    'pdf',
  )
  for (const name of ['Regular', 'Bold', 'Italic', 'BoldItalic']) {
    assert.ok(
      Buffer.from(pdf).includes('LibertinusSerif-' + name + '-Identity-H'),
      name,
    )
  }
})

test('las imágenes conservan el original si se repite el nombre', () => {
  const files = new Map()
  for (const suffix of ['', '-2', '-3']) {
    const path = imagePath(files, 'Gráfico uno.PNG')
    assert.equal(path, 'imagenes/Gráfico-uno' + suffix + '.png')
    files.set(path, new Uint8Array())
  }
})

test('la tabla trata el contenido de cada celda como texto', async () => {
  const compile = await createLocalEngine()
  const table = tableSource(
    [['Precio $'], ['#panic("error")'], ['[x] _ * ` @ref']],
    true,
  )
  const { svg, diagnostics } = await compile(new Map([['main.typ', table]]))
  assert.deepEqual(diagnostics, [])
  assert.ok(svg.includes('Precio'))
})

test('la IA solo recibe el archivo activo y no reenvía errores de otros archivos', async () => {
  const path = 'capitulo.typ'
  const files = new Map([
    ['main.typ', encode('privado')],
    [path, encode('uno dos uno')],
  ])
  const options = {
    files,
    selection: {
      path,
      action: 'file',
      before: '',
      selected: 'uno dos uno',
      after: '',
      eol: '\n',
    },
    instruction: 'cambia dos',
    current: () => true,
    ask: async (prompt) => {
      assert.doesNotMatch(prompt, /privado|main\.typ/)
      return { changes: [{ find: 'dos', replace: 'tres' }] }
    },
    compile: async (candidate) => {
      assert.equal(decode(candidate.get(path)), 'uno tres uno')
      assert.equal(decode(candidate.get('main.typ')), 'privado')
      return { ok: true, diagnostics: [] }
    },
  }
  assert.equal((await propose(options)).updated, 'uno tres uno')
  await assert.rejects(
    propose({
      ...options,
      ask: async () => ({ changes: [{ find: 'uno', replace: 'X' }] }),
    }),
    /única/,
  )
  await assert.rejects(
    propose({ ...options, ask: async () => ({ files: { 'main.typ': 'X' } }) }),
    /Faltan/,
  )
  let calls = 0
  await assert.rejects(
    propose({
      ...options,
      compile: async () => {
        calls++
        return {
          ok: false,
          diagnostics: [
            { file: 'main.typ', severity: 'error', message: 'privado' },
          ],
        }
      },
    }),
    /privado/,
  )
  assert.equal(calls, 1)
  assert.equal(decode(files.get(path)), 'uno dos uno')
})

import { readFileSync } from 'node:fs'
import { templates, blankProject, examHeader } from './src/templates.js'
test('las siete plantillas compilan en los tres idiomas', async () => {
  const compile = await createLocalEngine()
  for (const locale of ['es', 'en', 'va']) {
    const gallery = templates(
      locale,
      new Uint8Array(readFileSync('public/templates/' + examHeader)),
    )
    assert.equal(gallery.length, 7)
    for (const [index, { files }] of gallery.entries()) {
      assert.equal(files.has('imagenes/' + examHeader), index === 3)
      const { svg, diagnostics } = await compile(files)
      assert.deepEqual(diagnostics, [])
      if (index === 3)
        assert.deepEqual(
          svg
            .split('class="typst-page"')
            .slice(1)
            .map((page) => page.includes('class="typst-image"')),
          [true, false, false, false],
        )
      assert.equal(
        svg.match(/class="typst-page"/g).length,
        [2, 1, 1, 4, 2, 1, 5][index],
      )
    }
  }
})

test('el índice y el capítulo reflejan el nuevo título del archivo incluido', async () => {
  const compile = await createLocalEngine()
  const { files } = templates('es').at(-1)
  files.set('capitulos/02.typ', '= Experimentos\n\nTexto de prueba.')
  const { svg } = await compile(files)
  const pages = svg.split('class="typst-page"').slice(1)
  assert.match(pages[1], /Experimentos/)
  assert.match(pages[3], /Experimentos/)
  assert.doesNotMatch(svg, /Desarrollo/)
})

import { safePath } from './src/github/api.js'
test('GitHub conserva carpetas internas y rechaza rutas fuera del destino', () => {
  assert.equal(safePath('libros/Capítulo 1/图.png'), 'libros/Capítulo 1/图.png')
  for (const path of [
    '',
    '/foo',
    '..',
    'libro/.git/config',
    '../libro',
    'a//b',
    'a\\b',
    'x/.github/workflows/test.yml',
    'x:main',
    'a/./b',
  ])
    assert.throws(() => safePath(path))
})

import { charts, sampleCSV } from './src/editor/charts.js'
test('galería multiarchivo con paquetes locales y PDF vectorial', async () => {
  const compile = await createLocalEngine()
  const files = new Map([
    ['main.typ', '#include "sub/g.typ"'],
    ['datos/serie.csv', encode(sampleCSV)],
  ])
  for (const code of Object.values(charts())) {
    files.set('sub/g.typ', code)
    const result = await compile(files)
    assert.deepEqual(result.diagnostics, [])
    assert.match(result.svg, /<path/)
  }
  files.set('sub/g.typ', Object.values(charts()).join('\n\n'))
  const { pdf, diagnostics } = await compile(files, 'pdf')
  assert.deepEqual(diagnostics, [])
  const bytes = Buffer.from(pdf)
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')
  assert.ok(!bytes.includes('/Subtype /Image'))
  files.set('sub/g.typ', '#import "@preview/cetz:9.9.9"')
  assert.equal((await compile(files)).diagnostics[0].file, 'sub/g.typ')
})

import { examples } from './src/editor/examples.js'
import { libraryHint, library } from './src/ai/library.js'
test('las guías de IA se eligen por petición y no se adjuntan ejemplos irrelevantes', () => {
  assert.equal(library.length, 10)
  for (const entry of library) {
    const hint = libraryHint(entry.name, '')
    assert.ok(hint.includes(entry.code))
  }
  assert.ok(libraryHint('Dibuja un pentagrama', '').includes(examples.scoryst))
  assert.ok(!libraryHint('Corrige el texto', '').includes(examples.scoryst))
  assert.ok(libraryHint('Windows shortcuts', '').includes(examples.keyle))
  assert.ok(
    libraryHint('Un mapa de Karnaugh', '').includes(examples['k-mapper']),
  )
})
test('ocho bibliotecas en capítulos, con SVG y PDF', async () => {
  const compile = await createLocalEngine()
  const files = new Map([['main.typ', '#include "sub/e.typ"']])
  for (const [name, code] of Object.entries(examples)) {
    files.set('sub/e.typ', code)
    const result = await compile(files)
    assert.deepEqual(result.diagnostics, [], name)
    assert.ok(/<path|<image [^>]+data:image\/svg/.test(result.svg), name)
    const { pdf, diagnostics } = await compile(files, 'pdf')
    assert.deepEqual(diagnostics, [], name)
    assert.equal(Buffer.from(pdf.subarray(0, 5)).toString(), '%PDF-', name)
  }
})

test('proyecto en blanco numerado con las tres familias locales', async () => {
  const compile = await createLocalEngine()
  for (const font of ['Libertinus Serif', 'DejaVu Sans', 'DejaVu Sans Mono']) {
    const source = blankProject('es').replace(
      'font: "Libertinus Serif"',
      'font: "' + font + '"',
    )
    const { svg, diagnostics } = await compile(
      new Map([['main.typ', source + 'Página A\n#pagebreak()\nPágina B']]),
    )
    assert.deepEqual(diagnostics, [])
    assert.equal(svg.match(/class="typst-page"/g).length, 2)
    assert.match(source, /numbering: "1\/1"/)
  }
})
test('piano apaisado en un solo sistema con claves de sol y fa y acordes', async () => {
  const compile = await createLocalEngine()
  const { files } = templates('es').find((t) => t.files.has('piano.typ'))
  const { svg, diagnostics } = await compile(files)
  assert.deepEqual(diagnostics, [])
  assert.match(svg, /data-page-width="842" data-page-height="596"/)
  const score = Buffer.from(
    svg.match(/data:image\/svg\+xml;base64,([^"]+)/)[1],
    'base64',
  ).toString()
  assert.equal(score.match(/class="system"/g).length, 1)
  assert.equal(score.match(/class="measure"/g).length, 8)
  assert.equal(score.match(/class="chord"/g).length, 9)
  assert.match(score, /E050-/)
  assert.match(score, /E062-/)
})

import { figureSource, outlineSource } from './src/editor/figures.js'
test('las figuras y las tablas mantienen índices distintos y pies literales', async () => {
  const compile = await createLocalEngine()
  const indexed = {
    position: 'center',
    width: 60,
    caption: 'Mediciones',
    number: true,
    outlined: true,
  }
  const table = tableSource([['Voltios'], ['3']], true, {
    style: 'lines',
    align: 'center',
    inset: 3,
  })
  const image = '#image("/f.svg", width: 100%)'
  const source =
    outlineSource(true, true) +
    figureSource('table', table, indexed) +
    figureSource('image', image, { ...indexed, caption: 'Esquema' }) +
    figureSource('image', image, {
      ...indexed,
      caption: 'Privada',
      outlined: false,
    }) +
    figureSource('table', table, {
      ...indexed,
      number: false,
      caption: 'Literal #panic("error")',
    }) +
    figureSource('image', image, { ...indexed, caption: '' })
  const files = new Map([
    ['main.typ', source],
    [
      'f.svg',
      encode(
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="15"><rect width="100" height="15"/></svg>',
      ),
    ],
  ])
  const { diagnostics, svg } = await compile(files)
  assert.deepEqual(diagnostics, [])
  for (const word of ['Mediciones', 'Esquema'])
    assert.equal(svg.split(word).length - 1, 2)
  for (const word of ['Privada', 'Literal'])
    assert.equal(svg.split(word).length - 1, 1)
  assert.equal(outlineSource(false, false), '')
})

import { chartSource, contentsSource } from './src/editor/figures.js'
test('índices por categoría y tabla de contenido con profundidad limitada', async () => {
  const compile = await createLocalEngine()
  let text =
    contentsSource(1) +
    '\n\n' +
    outlineSource(false, false, true, true, true) +
    '\n\n= Capítulo\n== Sección\n'
  for (const [category, caption, code] of [
    ['chart', 'Curva', charts().Barras],
    ['diagram', 'Triángulo', charts()['Geometría']],
    ['score', 'Melodía', examples.scoryst],
  ]) {
    text += chartSource(code, {
      width: 55,
      position: 'right',
      category,
      caption,
      number: true,
      outlined: true,
    })
  }
  const { diagnostics, svg } = await compile(new Map([['main.typ', text]]))
  assert.deepEqual(diagnostics, [])
  for (const word of ['Curva', 'Triángulo', 'Melodía', 'Capítulo'])
    assert.equal(svg.split(word).length - 1, 2, word)
  assert.equal(svg.split('Sección').length - 1, 1)
})

test('IA de proyecto · edición conjunta, aislamiento y validación de rutas', async () => {
  const files = seed()
  files.set('imagen.png', new TextEncoder().encode('privado'))
  const edits = [
    {
      path: 'main.typ',
      changes: [{ find: 'Circuitos eléctricos', replace: 'Lección' }],
    },
    {
      path: 'capitulos/tema1.typ',
      changes: [{ find: 'Impedancia inductiva', replace: 'Ejercicio' }],
    },
  ]
  const options = {
    files,
    selection: { path: 'main.typ', action: 'project', selected: '' },
    instruction: 'Edita los títulos',
    current: () => true,
    compile: await createLocalEngine(),
    ask: async (prompt) => {
      assert.match(prompt, /Impedancia inductiva/)
      assert.doesNotMatch(prompt, /privado/)
      return { files: edits }
    },
  }
  const { changes, svg } = await propose(options)
  assert.equal(changes.size, 2)
  assert.match(svg, /Ejercicio/)
  assert.match(files.get('main.typ'), /Circuitos eléctricos/)
  for (const path of ['imagen.png', '../main.typ', 'otro.typ', 'main.typ']) {
    await assert.rejects(
      propose({
        ...options,
        ask: async () => ({ files: [edits[0], { ...edits[1], path }] }),
      }),
      /Ruta/,
    )
  }
})

test('crea capítulos consecutivos vacíos sin tocar el original ni consumir cuota', async () => {
  const files = new Map([
    ['docs/examen.typ', encode('Original')],
    ['docs/capitulo1.typ', encode('Anterior')],
  ])
  const options = {
    files,
    selection: {
      action: 'cursor',
      path: 'docs/examen.typ',
      before: 'Original',
      after: '',
      selected: '',
      eol: '\n',
    },
    instruction:
      'crea tres capitulos vacios en tres archivos de nombres consecutivos y extensión .typ',
    current: () => true,
    ask: () => assert.fail('envío innecesario'),
    compile: () => assert.fail('archivos vacíos'),
  }
  const { created } = await propose(options)
  assert.deepEqual(
    [...created],
    [2, 3, 4].map((n) => ['docs/capitulo' + n + '.typ', '']),
  )
  assert.equal(files.size, 2)
  const result = await propose({
    ...options,
    instruction: 'Otros capítulos',
    ask: async () => ({
      create: [
        { name: 'a.typ', source: '' },
        { name: 'b.typ', source: '' },
      ],
    }),
  })
  assert.deepEqual([...result.created.keys()], ['docs/a.typ', 'docs/b.typ'])
  await assert.rejects(
    propose({
      ...options,
      instruction: 'archivo',
      ask: async () => ({ create: { name: '../test.typ', source: '' } }),
    }),
    /Ruta/,
  )
})

test('solucionario independiente · cuatro preguntas, recursos relativos y PDF', async () => {
  const { files } = templates(
    'es',
    new Uint8Array(readFileSync('public/templates/' + examHeader)),
  )[3]
  const source = files.get('main.typ')
  files.set('soluciones.typ', 'Previo')
  const compile = await createLocalEngine()
  const options = {
    files,
    selection: {
      action: 'cursor',
      path: 'main.typ',
      before: '',
      after: source,
      selected: '',
      eol: '\n',
    },
    instruction:
      'toma el archivo actual que esta en edición, que es un examen y haz otro que en los huecos en blanco ponga las soluciones',
    current: () => true,
    compile,
  }
  const answers = ['ResultadoA', 'ResultadoB', 'ResultadoC', 'ResultadoD']
  const { created, svg, entry } = await propose({
    ...options,
    ask: async () => ({
      create: { name: 'soluciones.typ', solutions: answers },
    }),
  })
  assert.equal(entry, 'soluciones-2.typ')
  const pages = svg.split('class="typst-page"').slice(1)
  assert.equal(pages.length, 4)
  answers.forEach((value, i) => assert.ok(pages[i].includes(value)))
  assert.equal(files.get('main.typ'), source)
  assert.equal(files.get('soluciones.typ'), 'Previo')
  assert.equal(created.size, 1)
  const { pdf } = await compile(new Map([...files, ...created]), 'pdf', entry)
  assert.equal(Buffer.from(pdf.slice(0, 4)).toString(), '%PDF')
  await assert.rejects(
    propose({ ...options, ask: async () => ({ replacement: 'texto' }) }),
    /copia independiente/,
  )
  await assert.rejects(
    propose({
      ...options,
      ask: async () => ({ create: { name: 'copia.typ', solutions: ['A'] } }),
    }),
    /Faltan soluciones/,
  )
})

import { readDeepSeek } from './src/ai/deepseek.js'
test('DeepSeek · UTF-8 entre paquetes, latidos y corte de transmisión', async () => {
  const stream = (data) =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (const byte of encode(data))
            controller.enqueue(Uint8Array.of(byte))
          controller.close()
        },
      }),
      { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } },
    )
  const chunk =
    ': keep-alive\r\n\r\ndata: {"choices":[{"delta":{"reasoning_content":"omitido"}}]}\n\ndata: {"choices":[{"delta":{"content":"Ω · solución"}}]}\r\n\r\n'
  assert.equal(
    await readDeepSeek(stream(chunk + 'data: [DONE]\n\n')),
    'Ω · solución',
  )
  await assert.rejects(readDeepSeek(stream(chunk)), /interrumpió/)
  await assert.rejects(
    readDeepSeek(
      stream(chunk + 'data: {"choices":[{"finish_reason":"length"}]}\n\n'),
    ),
    /larga/,
  )
})

import { typstExamples, foreignMarkup } from './src/ai/typst-instructions.js'
test('IA · ejemplos Typst válidos y corrección de Markdown y LaTeX', async () => {
  const compile = await createLocalEngine()
  const example = typstExamples.join('\n\n')
  assert.deepEqual(
    (await compile(new Map([['main.typ', example]]), 'check')).diagnostics,
    [],
  )
  assert.equal(foreignMarkup({ source: example }), false)
  assert.equal(foreignMarkup({ replacement: 'Ejemplo: `**literal**`' }), false)
  assert.ok(
    foreignMarkup({ files: [{ changes: [{ replace: '\\section{Título}' }] }] }),
  )
  assert.ok(foreignMarkup({ create: { solutions: ['**Error**'] } }))
  let attempts = 0
  const result = await propose({
    files: seed(),
    selection: {
      path: 'main.typ',
      action: 'create',
      before: '',
      after: '',
      selected: '',
      eol: '\n',
    },
    attachment: { name: 'tema.md', text: '# Tema' },
    instruction: 'Convierte',
    current: () => true,
    compile,
    ask: async (prompt) => {
      if (attempts++) assert.match(prompt, /Convierte el marcado/)
      return { source: ['# Tema', '\\section{Tema}', '= Tema'][attempts - 1] }
    },
  })
  assert.equal(attempts, 3)
  assert.equal(result.created.get('tema.typ'), '= Tema')
})

test('contexto de IA · referencias independientes del destino y metadatos mínimos', async () => {
  const files = seed()
  const main = files.get('main.typ')
  files.set('capitulos/tema1.typ', '#import "@preview/zap:0.6.0"\nOtro capítulo')
  for (const ext of ['md', 'tex', 'txt', 'html', 'csv', 'json'])
    files.set('datos.' + ext, new TextEncoder().encode('ejemplo-' + ext))
  files.set('foto.jpg', 'privado')
  files.set('oculto.pdf', 'privado')
  files.set('v.svg', '<svg width="2cm" viewBox="0 0 30 40"><title>vector</title><image href="data:image/jpeg;base64,PRIVADO"/></svg>')
  const png = Buffer.alloc(54)
  png.writeUInt32BE(0x89504e47)
  png.writeUInt32BE(13, 8)
  png.writeUInt32BE(640, 16)
  png.writeUInt32BE(480, 20)
  png.write('pHYs', 37)
  png.writeUInt32BE(11811, 41)
  png.writeUInt32BE(11811, 45)
  png[49] = 1
  files.set('foto.png', png)
  for (const context of ['file', 'project']) {
    await propose({
      files,
      selection: { path: 'main.typ', action: 'cursor', before: main, selected: '', after: '', context },
      instruction: '¿Qué recursos hay?',
      current: () => true,
      ask: async prompt => {
        assert.doesNotMatch(prompt, /privado/i)
        const doc = JSON.parse(prompt.split('\nDocumento: ')[1])
        assert.equal(doc.before, main)
        assert.deepEqual(doc.images['foto.png'], { format:'png', bytes:54, widthPx:640, heightPx:480, dpi:[300,300] })
        assert.deepEqual(doc.images['v.svg'].viewBox, [0,0,30,40])
        if (context === 'file') {
          assert.doesNotMatch(prompt, /vector|Otro capítulo|ejemplo-md/)
          assert.equal(doc.references, undefined)
          assert.equal(doc.imports, undefined)
        } else {
          assert.deepEqual(doc.imports, ['@preview/zap:0.6.0'])
          assert.match(doc.references['v.svg'], /vector/)
          for (const ext of ['md', 'tex', 'txt', 'html', 'csv', 'json'])
            assert.equal(doc.references['datos.' + ext], 'ejemplo-' + ext)
        }
        return {answer:'ok'}
      },
    })
  }
})

import { errorLog } from './src/compiler/error-log.js'

test('historial · aísla los fallos de IA por modelo y descarta errores manuales heredados', async () => {
  const files = seed()
  const project = {files, async save(name,bytes){files.set(name,bytes)}}
  const manual = {file:'main.typ',message:'manual-only',line:2,column:1,count:1,time:Date.now()}
  const legacy = {...manual,message:'previous-draft'}
  files.set('errores-typst.md',encode('<!-- Auto Typst · historial v1 -->\nmanual-only\n<!-- estado '+JSON.stringify([[manual],[],[],[legacy]])+' -->'))
  const log = errorLog(project)
  assert.equal(log.history().failedDrafts[0].model,'—')
  const error = {...manual, severity:'error', message:'chapter-only', file:'capitulos/tema1.typ'}
  for(const model of ['alpha','beta','alpha'])
    log.recordProposal([error,error,{...error,severity:'warning'}],'main.typ',{provider:'gemini',model})
  const resumed = errorLog(project)
  const {frequencies,failedDrafts}=resumed.history()
  assert.equal(frequencies[0].count,3)
  assert.deepEqual(failedDrafts.map(d=>[d.model,d.count]),[['alpha',2],['beta',1],['—',1]])
  const md = decode(files.get(log.path))
  assert.doesNotMatch(md,/manual-only/)
  assert.match(md,/gemini · alpha/)
  for (const context of ['file','project','attachment']) {
    await propose({
      log:resumed, files, current:()=>true, instruction:'consulta',
      attachment:context==='attachment'?{name:'a.txt',text:'Hola'}:undefined,
      selection:{path:'main.typ',action:'file',before:'',selected:files.get('main.typ'),after:'',context},
      ask:async prompt=>{
        assert.match(prompt,/"provider":"gemini","model":"alpha"/)
        assert.match(prompt,/"frequencies":.*"count":3/)
        assert.doesNotMatch(prompt,/manual-only|<!-- estado /)
        return {answer:'ok'}
      }
    })
  }
  resumed.clear()
  assert.equal(errorLog(project).history(),undefined)
})

test('historial · descuenta diagnósticos existentes aunque se hayan desplazado de línea', async () => {
  const files = seed()
  const log=errorLog({files,async save(name,data){files.set(name,data)}})
  const before = {severity:'error',file:'main.typ',line:1,message:'manual'}
  const options = {
    files, log, origin:{provider:'deepseek',model:'flash'}, maxRetries:0,
    current:()=>true, instruction:'cambio',
    selection:{path:'main.typ',action:'cursor',before:'',selected:'',after:'Original',eol:'\n'},
    ask:async()=>({replacement:'#{'}),
    compile:async(_,mode)=>({diagnostics:mode==='check'?[before]:[{...before,line:2},{...before,message:'IA'}]})
  }
  await assert.rejects(propose(options),/IA/)
  assert.deepEqual(log.history().failedDrafts.map(d=>[d.message,d.provider,d.model]),[['IA','deepseek','flash']])
})

import { providers as aiProviders, modelOptions, authHeaders } from './src/ai/providers.js'
import { attachBody } from './src/ai/attachment.js'

test('IA · orígenes, credenciales y modelos de los proveedores', () => {
  assert.equal(Object.keys(aiProviders).length, 12)
  for (const [provider, definition] of Object.entries(aiProviders)) {
    if (provider === 'generic') continue
    const [model] = definition.models
    assert.ok(model)
    assert.equal(new URL(definition.catalog).protocol, 'https:')
    const merged = modelOptions(provider, [model, 'remote/model', 'remote/model'])
    assert.equal(merged.length, definition.models.length + 1)
    assert.equal(merged[0].label, '★ ☁ ' + model)
    assert.equal(merged.at(-1).label, '☁ remote/model')
    const headers = authHeaders({provider, key:'fixture'})
    if (provider === 'gemini') assert.equal(headers['x-goog-api-key'], 'fixture')
    else if (provider === 'claude') assert.equal(headers['x-api-key'], 'fixture')
    else assert.equal(headers.Authorization, 'Bearer fixture')
  }
})

test('IA · varios adjuntos preservan el texto y el orden del envío', () => {
  for (const provider of ['openai', 'claude', 'gemini']) {
    const body = provider === 'gemini'
      ? {contents:[{parts:[{text:'prompt'}]}]}
      : {messages:[{content:'prompt'}]}
    for (const data of ['Yg==','YQ=='])
      attachBody(body, provider, { data, mime:'image/png', name:'test.png' })
    const parts = body.messages?.[0].content ?? body.contents[0].parts
    assert.equal(parts.length, 3)
    assert.match(JSON.stringify(parts[0]), /YQ==/)
    assert.match(JSON.stringify(parts[1]), /Yg==/)
    assert.equal(parts[2].text, 'prompt')
  }
})

import { readGemini } from './src/ai/gemini-stream.js'

test('Gemini · fragmentos UTF-8, sin razonamiento ni ediciones parciales', async () => {
  function event(text, finishReason) {
    const parts = [{ thought: true, text: 'omitido' }, { text }]
    return 'data: ' + JSON.stringify({
      candidates: [{ content: { parts }, finishReason }],
    }) + '\r\n\r\n'
  }
  const bytes = new TextEncoder().encode(
    ': keep-alive\r\n\r\n' + event('á') + event('β', 'STOP'),
  )
  const response = new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  }))
  const progress = []
  const result = await readGemini(response, n => progress.push(n))
  assert.equal(result.candidates[0].content.parts[0].text, 'áβ')
  assert.deepEqual(progress, [1, 2])
  await assert.rejects(readGemini(new Response(event('parcial'))), /incompleta/)
  await assert.rejects(readGemini(new Response(event('a', 'MAX_TOKENS'))), /larga/)
})

test('ZIP conserva directorios vacíos anidados del árbol', async () => {
  const {pack, unpack} = await import('./src/fs/zip-io.js')
  const files = new Map([['main.typ', encode('Hola')]])
  files.folders = new Set(['material/vacía'])
  const result = await unpack(await (await pack(files)).arrayBuffer())
  assert.ok(result.folders.has('material/vacía'))
  assert.deepEqual([...result.keys()], ['main.typ'])
})

test('el código de imagen copiado compila desde una subcarpeta', async () => {
  const {imageSnippet} = await import('./src/editor/insert.js')
  const compile = await createLocalEngine()
  const path = 'assets/dibujo 1.svg'
  const result = await compile(new Map([
    ['main.typ', '#include "capitulos/uno.typ"'],
    ['capitulos/uno.typ', imageSnippet(path)],
    [path, '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><circle cx="6" cy="6" r="4"/></svg>'],
  ]))
  assert.deepEqual(result.diagnostics, [])
  assert.ok(result.svg)
})

test('renombrar carpetas y mover archivos conserva las referencias directas', async () => {
  const {planMove} = await import('./src/fs/relocate.js')
  const files = new Map([
    ['main.typ', encode('#include "cap/uno.typ"\n// #include "cap/uno.typ"')],
    ['cap/uno.typ', encode('#include "dos.typ"')],
    ['cap/dos.typ', encode('Contenido')],
  ])
  files.folders = new Set(['cap/vacia','extra'])
  const plan=planMove(files,'cap','temas',true)
  assert.ok(plan.folders.has('temas/vacia'))
  assert.equal(decode(plan.edits.get('main.typ')), '#include "/temas/uno.typ"\n// #include "cap/uno.typ"')
  assert.throws(()=>planMove(files,'cap','extra',true))
  assert.throws(()=>planMove(files,'main.typ','otro.typ',false))
  assert.throws(()=>planMove(files,'cap/uno.typ','cap/dos.typ',false))
  const move=planMove(files,'cap/uno.typ','extra/nuevo.typ',false)
  for(const [path,data] of move.edits) files.set(path,data)
  files.set('extra/nuevo.typ',files.get('cap/uno.typ'))
  files.delete('cap/uno.typ')
  const compile=await createLocalEngine()
  const result=await compile(files)
  assert.deepEqual(result.diagnostics,[])
  assert.match(result.svg,/Contenido/)
})
