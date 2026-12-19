import { createEngine } from './typst-engine.js'

async function load({ packageBase, compilerWasm, rendererWasm, fonts }) {
  if (import.meta.env.PROD) {
    // Vite fingerprints this URL by content. Reuse the local copy on reload.
    const response = await fetch(compilerWasm, { cache: 'force-cache' })
    if (!response.ok) throw Error('WASM HTTP ' + response.status)
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    compilerWasm = new Response(stream, {
      headers: { 'Content-Type': 'application/wasm' },
    })
  }
  return createEngine({
    compilerWasm,
    rendererWasm,
    fonts,
    async loadPackage(name) {
      const response = await fetch(new URL(name + '.bin', packageBase))
      if (!response.ok) throw Error(name + ' HTTP ' + response.status)
      return new Uint8Array(await response.arrayBuffer())
    },
  })
}

let engine
let queue = Promise.resolve()
self.onmessage = (event) => {
  queue = queue.then(() => run(event))
}
const run = async ({ data: { assets, files, mode, entry, id } }) => {
  try {
    if (assets) {
      engine = await load(assets)
      return
    }
    const result = await engine(files, mode, entry)
    postMessage({ id, result })
  } catch (error) {
    postMessage({ id, error: error.stack || String(error) })
  }
}
