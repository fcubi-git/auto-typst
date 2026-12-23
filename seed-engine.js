import { readFileSync } from 'node:fs'
import { createEngine } from './src/compiler/typst-engine.js'

// Solo para Vite y las pruebas de Node.
export function createLocalEngine() {
  return createEngine({
    loadPackage: (name) =>
      new Uint8Array(readFileSync('public/packages/' + name + '.bin')),
    compilerWasm: readFileSync(
      new URL(import.meta.resolve('@myriaddreamin/typst-ts-web-compiler/wasm')),
    ),
    rendererWasm: readFileSync(
      new URL(import.meta.resolve('@myriaddreamin/typst-ts-renderer/wasm')),
    ),
    fonts: [
      'LibertinusSerif-Regular.otf',
      'LibertinusSerif-Bold.otf',
      'LibertinusSerif-Italic.otf',
      'LibertinusSerif-BoldItalic.otf',
      'NewCMMath-Book.otf',
      'DejaVuSansMono.ttf',
      'DejaVuSans.ttf',
    ].map((name) => new Uint8Array(readFileSync('src/fonts/' + name))),
  })
}
