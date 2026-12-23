import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/seed.js'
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
  plugins: [
    compressedCompiler,
    {
      name: 'version-manifest',
      apply: 'build',
      generateBundle() {
        const html = readFileSync(
          new URL('./index.html', import.meta.url),
          'utf8',
        )
        const [, version, nombre] = html.match(
          /id="release"[^>]*>v(\d+\.\d+) · ([^<]+)/,
        )
        this.emitFile({
          type: 'asset',
          fileName: 'version.json',
          source: JSON.stringify({ version, nombre }),
        })
      },
    },
    {
      name: 'seed-preview',
      resolveId(id) {
        if (id === 'virtual:seed-preview') return '\0' + id
      },
      async load(id) {
        if (id !== '\0virtual:seed-preview') return
        const compile = await createLocalEngine()
        const { svg, diagnostics } = await compile(seed())
        if (!svg) throw Error(JSON.stringify(diagnostics))
        return (
          'export default ' +
          JSON.stringify(svg.replace(/<script[\s\S]*?<\/script>/g, ''))
        )
      },
    },
  ],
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
