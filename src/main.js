import './styles.css'
import compilerWasm from '@myriaddreamin/typst-ts-web-compiler/wasm?url'
import rendererWasm from '@myriaddreamin/typst-ts-renderer/wasm?url'
import regular from './fonts/LibertinusSerif-Regular.otf?url'
import bold from './fonts/LibertinusSerif-Bold.otf?url'
import math from './fonts/NewCMMath-Book.otf?url'
import { createEngine, seed } from './compiler/typst-engine.js'

const button = document.querySelector('button')
const status = document.querySelector('output')
const issues = document.querySelector('#issues')
const preview = document.querySelector('#preview')
const files = document.querySelector('#files')
let broken = false
let compile

async function render() {
  button.disabled = true
  const project = seed(broken)
  files.replaceChildren()
  for (const [path, content] of project) {
    const title = document.createElement('h3')
    title.textContent = path
    const code = document.createElement('pre')
    code.textContent = content
    files.append(title, code)
  }
  try {
    compile ??= await createEngine({ compilerWasm, rendererWasm, fonts: [regular, bold, math] })
    const start = performance.now()
    const { svg, diagnostics } = await compile(project)
    preview.innerHTML = svg ?? ''
    if (!svg) preview.textContent = 'Corrige los errores para ver el documento.'
    status.textContent = (svg ? 'Compilado' : 'Error') + ' · ' + Math.round(performance.now() - start) + ' ms'
    issues.textContent = diagnostics.map(d =>
      `${d.severity}  ${d.file}:${d.line}:${d.column}  ${d.message}`
    ).join('\n') || 'Sin problemas'
    issues.classList.toggle('error', !svg)
  } catch (error) {
    status.textContent = 'Fallo del motor'
    issues.textContent = error.stack ?? String(error)
    issues.classList.add('error')
    preview.replaceChildren()
  } finally {
    button.disabled = false
    button.textContent = !compile ? 'Reintentar' : broken ? 'Restaurar capítulo' : 'Inyectar error'
  }
}

button.onclick = () => {
  if (compile) broken = !broken
  render()
}
render()
