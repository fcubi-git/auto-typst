import { defineConfig } from 'vite'
import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/compiler/typst-engine.js'

async function renderSeed() {
  const compile = await createLocalEngine()
  const { svg, diagnostics } = await compile(seed())
  if (!svg) throw new Error(JSON.stringify(diagnostics))
  return svg
}

const preview = await renderSeed()

export default defineConfig({
  plugins: [{
    name: 'seed-preview',
    transformIndexHtml(html) {
      return html.replace('<!-- seed-preview -->', () => preview)
    },
  }],
  base: './',
  assetsInclude: ['**/*.wasm'],
  worker: { format: 'es' },
  optimizeDeps: {
    exclude: [
      '@myriaddreamin/typst.ts',
      '@myriaddreamin/typst-ts-web-compiler',
      '@myriaddreamin/typst-ts-renderer',
    ],
  },
})
