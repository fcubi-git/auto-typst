import { createEngine } from './typst-engine.js'

async function load({ compilerWasm, rendererWasm, fonts }) {
  if (import.meta.env.PROD) {
    // Vite fingerprints this URL by content. Reuse the local copy on reload.
    const response = await fetch(compilerWasm, { cache: 'force-cache' })
    if (!response.ok) throw Error('WASM HTTP ' + response.status)
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    compilerWasm = new Response(stream, {
      headers: { 'Content-Type': 'application/wasm' },
    })
  }
  return createEngine({ compilerWasm, rendererWasm, fonts })
}

let engine
self.onmessage = async ({ data: { assets, files, mode, id } }) => {
  try {
    if (assets) {
      engine = load(assets)
      await engine
      return
    }
    const result = await (await engine)(files, mode)
    postMessage({ id, result })
  } catch (error) {
    postMessage({ id, error: error.stack || String(error) })
  }
}
