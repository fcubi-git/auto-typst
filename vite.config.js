import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

// Keep the 28 MB compiler below common static hosting asset limits.
// A binary extension prevents automatic Content-Encoding handling.
const compiler = '@myriaddreamin/typst-ts-web-compiler/wasm'
const compressedCompiler = {
  name: 'compressed-typst-compiler',
  apply: 'build',
  enforce: 'pre',
  resolveId(id) {
    if (id === compiler + '?url') return '\0typst-compiler-url'
  },
  load(id) {
    if (id !== '\0typst-compiler-url') return
    const source = gzipSync(
      readFileSync(new URL(import.meta.resolve(compiler))),
    )
    const ref = this.emitFile({
      type: 'asset',
      name: 'typst-compiler.bin',
      source,
    })
    return 'export default import.meta.ROLLUP_FILE_URL_' + ref
  },
}
export default defineConfig({
  plugins: [compressedCompiler],
  base: './',
  assetsInclude: ['**/*.wasm'],
  worker: { format: 'es' },
  optimizeDeps: {
    include: ['nspell', 'jszip'],
    exclude: [
      '@myriaddreamin/typst.ts',
      '@myriaddreamin/typst-ts-web-compiler',
      '@myriaddreamin/typst-ts-renderer',
    ],
  },
})
