import { markRegions } from './preview-regions.js'
import { words } from '../spellcheck/tokenize.js'
import { packageRegistry } from './packages.js'
import {
  createTypstCompiler,
  createTypstRenderer,
  initOptions,
  loadFonts,
  MemoryAccessModel,
} from '@myriaddreamin/typst.ts'

export async function createEngine({
  compilerWasm,
  rendererWasm,
  fonts,
  loadPackage,
}) {
  const memory = new MemoryAccessModel()
  const registry = packageRegistry(memory, loadPackage)
  const compiler = createTypstCompiler()
  const renderer = createTypstRenderer()
  await Promise.all([
    compiler.init({
      getModule: () => ({ module_or_path: compilerWasm }),
      beforeBuild: [
        initOptions.withAccessModel(memory),
        initOptions.withPackageRegistry(registry),
        loadFonts(fonts, { assets: false }),
      ],
    }),
    renderer.init({ getModule: () => ({ module_or_path: rendererWasm }) }),
  ])

  return async function compile(files, mode = 'svg', entry = 'main.typ') {
    if (mode === 'words') return words(compiler, files.get(entry))
    if (mode === 'regions') {
      const { copy, spans, id } = await markRegions(compiler, files)
      if (!spans.length) return { spans }
      const { svg } = await compile(copy, 'svg', entry)
      return { svg, spans, id }
    }
    let output
    do {
      output = await pass(files, mode, entry)
    } while (await registry.retry())
    return output
  }
  async function pass(files, mode, entry) {
    await compiler.reset()
    memory.reset()
    const encoder = new TextEncoder()
    for (const [path, content] of files) {
      const bytes =
        typeof content === 'string' ? encoder.encode(content) : content
      memory.insertFile('/@memory/' + path, bytes, new Date())
    }
    const { result, diagnostics = [] } = await compiler.compile({
      format: mode === 'pdf' ? 1 : 0,
      root: '/@memory',
      mainFilePath: '/@memory/' + entry,
      diagnostics: 'full',
    })
    if (mode === 'pdf')
      return { pdf: result, diagnostics: diagnostics.map(normalize) }
    if (mode === 'check')
      return { ok: Boolean(result), diagnostics: diagnostics.map(normalize) }
    const svg = result
      ? await renderer.renderSvg({ artifactContent: result })
      : null
    return { svg, diagnostics: diagnostics.map(normalize) }
  }
}

function normalize({ path, range, severity, message }) {
  const [row, col] = range?.split('-')[0].split(':').map(Number) ?? []
  return {
    file: path?.replace(/^\/@memory\//, '') ?? '',
    line: row == null ? null : row + 1,
    column: col == null ? null : col + 1,
    severity,
    message,
  }
}
