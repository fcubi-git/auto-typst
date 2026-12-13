import { readFileSync } from 'node:fs'
import { createEngine } from './src/compiler/typst-engine.js'

// Solo para Vite y las pruebas de Node.
export function createLocalEngine() {
  return createEngine({
    compilerWasm: readFileSync(
      new URL(import.meta.resolve('@myriaddreamin/typst-ts-web-compiler/wasm')),
    ),
    rendererWasm: readFileSync(
      new URL(import.meta.resolve('@myriaddreamin/typst-ts-renderer/wasm')),
    ),
    fonts: [
      'LibertinusSerif-Regular',
      'LibertinusSerif-Bold',
      'LibertinusSerif-Italic',
      'LibertinusSerif-BoldItalic',
      'NewCMMath-Book',
    ].map((name) => new Uint8Array(readFileSync('src/fonts/' + name + '.otf'))),
  })
}
