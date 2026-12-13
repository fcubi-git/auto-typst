import { chat } from './ai/chat.js'
import { setup } from './editor/monaco-setup.js'
import { layout } from './editor/layout.js'
import { preview } from './editor/preview.js'
import './styles.css'
import compilerWasm from '@myriaddreamin/typst-ts-web-compiler/wasm?url'
import rendererWasm from '@myriaddreamin/typst-ts-renderer/wasm?url'
import regular from './fonts/LibertinusSerif-Regular.otf?url'
import bold from './fonts/LibertinusSerif-Bold.otf?url'
import math from './fonts/NewCMMath-Book.otf?url'
import { createEngine, seed } from './compiler/typst-engine.js'

import { openProject, encode, decode } from './fs/opfs-manager.js'
import { unpack, pack, download } from './fs/zip-io.js'

const $ = (selector) => document.querySelector(selector)
const report = (error) => {
  $('#issues').textContent = error.stack || String(error)
}
const run = (fn) => (event) =>
  Promise.resolve()
    .then(() => fn(event))
    .catch(report)
let project,
  engine,
  timer,
  ui,
  revision = 0
let chain = Promise.resolve()
function compile(files, mode) {
  const snapshot = new Map(files)
  const task = () => engine(snapshot, mode)
  return (chain = chain.then(task, task))
}

async function render(mode = 'svg') {
  if (mode === 'svg' && $('#right').hidden) mode = 'check'
  const start = performance.now()
  const { svg, diagnostics, pdf } = await compile(project.files, mode)
  $('output').textContent = Math.round(performance.now() - start) + ' ms'
  ui.mark(diagnostics)
  if (mode === 'svg' && !$('#right').hidden) preview(svg)
  if (pdf) download('main.pdf', new Blob([pdf], { type: 'application/pdf' }))
}

async function start() {
  ;[project, engine] = await Promise.all([
    openProject(seed()),
    createEngine({
      compilerWasm: await compilerModule(),
      rendererWasm,
      fonts: [regular, bold, math],
    }),
  ])
  $('#export').onclick = run(async () =>
    download('proyecto.zip', await pack(project.files)),
  )
  $('#pdf').onclick = run(() => render('pdf'))
  $('#load').onclick = () => $('#zip').click()
  $('#zip').onchange = run(async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file || !confirm('¿Reemplazar el proyecto actual con este ZIP?'))
      return
    const next = await unpack(file)
    await project.replace(next)
    location.reload()
  })
  ui = setup(project, change, report)
  const chapter = ui.models.get('capitulos/tema1.typ')
  $('#inject').hidden = !chapter
  if (chapter) {
    const suffix = '\n#{ \\textbf{error} }'
    const label = () =>
      ($('#inject').textContent = chapter.getValue().endsWith(suffix)
        ? 'Quitar error'
        : 'Inyectar error')
    chapter.onDidChangeContent(label)
    label()
    $('#inject').onclick = () => {
      ui.open('capitulos/tema1.typ')
      const text = chapter.getValue()
      chapter.pushStackElement()
      chapter.pushEditOperations(
        [],
        [
          {
            range: chapter.getFullModelRange(),
            text: text.endsWith(suffix)
              ? text.slice(0, -suffix.length)
              : text + suffix,
          },
        ],
        () => null,
      )
      chapter.pushStackElement()
    }
  }
  layout(() => render().catch(report))
  chat(ui, project, compile, () => revision)
  $('#version').textContent = 'WASM 0.7.0'
  $('#saved').textContent = 'Guardado local'
  $('#add').onclick = run(async () => {
    const path = prompt('Ruta del nuevo archivo .typ')
    if (!path) return
    if (!path.endsWith('.typ') || project.files.has(path))
      throw Error('Ruta no válida o duplicada')
    revision++
    await project.save(path, encode(''))
    ui.tree()
    ui.open(path)
    await render()
  })
  await render()
}

function change(path, text) {
  const version = ++revision
  $('#saved').textContent = 'Guardando…'
  project
    .save(path, encode(text))
    .then(() => {
      if (version === revision) $('#saved').textContent = 'Guardado local'
    })
    .catch((error) => {
      $('#saved').textContent = String(error)
      report(error)
    })
  clearTimeout(timer)
  timer = setTimeout(() => render().catch(report), 250)
}
start().catch(report)

async function compilerModule() {
  if (!import.meta.env.PROD) return compilerWasm
  const response = await fetch(compilerWasm)
  if (!response.ok) throw Error('WASM HTTP ' + response.status)
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream, {
    headers: { 'Content-Type': 'application/wasm' },
  })
}
