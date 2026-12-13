import {
  createTypstCompiler,
  createTypstRenderer,
  initOptions,
  loadFonts,
  MemoryAccessModel,
} from '@myriaddreamin/typst.ts'

export function seed(broken = false) {
  return new Map([
    [
      'main.typ',
      `#set page(width: 16cm, height: 19cm, margin: 2cm)
#set text(lang: "es", size: 13pt)
= Circuitos eléctricos
#include "capitulos/tema1.typ"
$ Z_L = j omega L $`,
    ],
    [
      'capitulos/tema1.typ',
      `== Impedancia inductiva
En una bobina ideal, la impedancia aumenta con la frecuencia angular.` +
        (broken ? '\n#{ \\textbf{error} }' : ''),
    ],
  ])
}

export async function createEngine({ compilerWasm, rendererWasm, fonts }) {
  const memory = new MemoryAccessModel()
  const compiler = createTypstCompiler()
  const renderer = createTypstRenderer()
  await Promise.all([
    compiler.init({
      getModule: () => ({ module_or_path: compilerWasm }),
      beforeBuild: [
        initOptions.withAccessModel(memory),
        loadFonts(fonts, { assets: false }),
      ],
    }),
    renderer.init({ getModule: () => ({ module_or_path: rendererWasm }) }),
  ])

  return async function compile(files, mode = 'svg') {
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
      mainFilePath: '/@memory/main.typ',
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
