import './styles.css'
import compilerWasm from '@myriaddreamin/typst-ts-web-compiler/wasm?url'
import rendererWasm from '@myriaddreamin/typst-ts-renderer/wasm?url'
import regular from './fonts/LibertinusSerif-Regular.otf?url'
import bold from './fonts/LibertinusSerif-Bold.otf?url'
import math from './fonts/NewCMMath-Book.otf?url'
import { createEngine, seed } from './compiler/typst-engine.js'

import { openProject, encode, decode } from './fs/opfs-manager.js'
import { unpack, pack, download } from './fs/zip-io.js'

const $ = selector => document.querySelector(selector)
const report = error => { $('#issues').textContent = error.stack || String(error) }
const run = fn => event => Promise.resolve().then(() => fn(event)).catch(report)
let project, engine, timer
let chain = Promise.resolve()
function compile(files, mode) {
  const snapshot = new Map(files)
  const task = () => engine(snapshot, mode)
  return chain = chain.then(task, task)
}

async function render(mode = 'svg') {
  const start = performance.now()
  const {svg, diagnostics, pdf} = await compile(project.files, mode)
  $('output').textContent = Math.round(performance.now()-start) + ' ms'
  $('#issues').textContent = diagnostics.map(d => d.file+':'+d.line+' '+d.message).join('\n') || 'Sin problemas'
  if (mode === 'svg') $('#preview').innerHTML = svg || ''
  if (pdf) download('main.pdf', new Blob([pdf], {type:'application/pdf'}))
}

async function start() {
  ;[project, engine] = await Promise.all([openProject(seed()), createEngine({
    compilerWasm, rendererWasm, fonts: [regular, bold, math],
  })])
  $('#export').onclick = run(async () => download('proyecto.zip', await pack(project.files)))
  $('#pdf').onclick = run(() => render('pdf'))
  $('#load').onclick = () => $('#zip').click()
  $('#zip').onchange = run(async event => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file || !confirm('¿Reemplazar el proyecto actual con este ZIP?')) return
    const next = await unpack(file)
    await project.replace(next)
    location.reload()
  })
  const input = document.createElement('textarea')
  input.value = decode(project.files.get('main.typ'))
  input.oninput = run(async () => {
    await project.save('main.typ', encode(input.value))
    await render()
  })
  $('#files').append(input)
  await render()
}
start().catch(report)
