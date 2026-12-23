const $ = (s) => document.querySelector(s)
export function createEditor(monaco, report) {
  const dark = $('#dark')
  dark.checked = document.documentElement.classList.contains('dark')
  const theme = () => (dark.checked ? 'studio-dark' : 'studio')
  dark.onchange = () => {
    document.documentElement.classList.toggle('dark', dark.checked)
    monaco.editor.setTheme(theme())
    localStorage.setItem('auto-typst.theme', dark.checked ? 'dark' : 'light')
  }
  const family = $('#editor-font')
  const size = $('#editor-size')
  const sample = $('#editor-sample')
  const fonts = {
    default: 'Consolas, "Liberation Mono", monospace',
    jetbrains: '"JetBrains Mono", monospace',
    source: '"Source Code Pro", monospace',
  }
  for (let px = 10; px <= 32; px++) size.add(new Option(px + ' px', String(px)))
  family.value = localStorage.getItem('auto-typst.font') || 'default'
  size.value = localStorage.getItem('auto-typst.fontSize') || '14'
  if (!family.value) family.value = 'default'
  if (!size.value) size.value = '14'
  function typography() {
    const fontSize = Number(size.value)
    const fontFamily = fonts[family.value]
    sample.style.fontFamily = fontFamily
    sample.style.fontSize = size.value + 'px'
    if (family.value !== 'default')
      document.fonts
        .load(fontSize + 'px ' + fontFamily)
        .then(() => monaco.editor.remeasureFonts())
        .catch(report)
    return { fontSize, fontFamily, lineHeight: Math.round(fontSize * 1.62) }
  }
  const editor = monaco.editor.create($('#editor'), {
    model: null,
    theme: theme(),
    matchBrackets: 'always',
    bracketPairColorization: { enabled: true },
    automaticLayout: true,
    minimap: { enabled: false },
    wordWrap: 'on',
    ...typography(),
    autoIndent: 'none',
    renderLineHighlight: 'none',
    folding: false,
    lineDecorationsWidth: 12,
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    scrollbar: { verticalScrollbarSize: 8 },
    wordWrapBreakAfterCharacters: ' \t-',

    lineNumbersMinChars: 3,
    scrollBeyondLastLine: false,
    padding: { top: 14 },
    unicodeHighlight: { ambiguousCharacters: false },
  })
  family.onchange = size.onchange = () => {
    editor.updateOptions(typography())
    localStorage.setItem('auto-typst.font', family.value)
    localStorage.setItem('auto-typst.fontSize', size.value)
  }
  return editor
}
