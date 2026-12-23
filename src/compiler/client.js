import compilerWasm from '@myriaddreamin/typst-ts-web-compiler/wasm?url'
import rendererWasm from '@myriaddreamin/typst-ts-renderer/wasm?url'
import regular from '../fonts/LibertinusSerif-Regular.otf?url'
import bold from '../fonts/LibertinusSerif-Bold.otf?url'
import italic from '../fonts/LibertinusSerif-Italic.otf?url'
import boldItalic from '../fonts/LibertinusSerif-BoldItalic.otf?url'
import mono from '../fonts/DejaVuSansMono.ttf?url'
import sans from '../fonts/DejaVuSans.ttf?url'
import math from '../fonts/NewCMMath-Book.otf?url'

export function startCompiler(report) {
  const worker = new Worker(new URL('./compile.worker.js', import.meta.url), {
    type: 'module',
  })
  const url = (path) => new URL(path, document.baseURI).href
  const assets = {
    packageBase: url('packages/'),
    compilerWasm: url(compilerWasm),
    rendererWasm: url(rendererWasm),
    fonts: [regular, bold, italic, boldItalic, mono, math, sans].map(url),
  }
  const pending = new Map()
  let serial = 0,
    failure
  const stop = (message) => {
    failure = Error(message)
    for (const task of pending.values()) task.reject(failure)
    pending.clear()
    report(failure)
  }
  worker.onerror = (event) => stop(event.message)
  worker.onmessage = ({ data: { id, result, error } }) => {
    if (!id) return stop(error)
    const task = pending.get(id)
    pending.delete(id)
    if (error) task.reject(Error(error))
    else task.resolve(result)
  }
  worker.postMessage({ assets })
  return (files, mode, entry) =>
    new Promise((resolve, reject) => {
      if (failure) return reject(failure)
      const id = ++serial
      pending.set(id, { resolve, reject })
      worker.postMessage({ files, mode, entry, id })
    })
}
