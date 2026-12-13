import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { decode } from '../fs/opfs-manager.js'
import { words } from '../spellcheck/tokenize.js'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
monaco.languages.register({ id: 'typst', extensions: ['.typ'] })
monaco.languages.setMonarchTokensProvider('typst', {
  tokenizer: {
    root: [
      [/\/\/.*/, 'comment'],
      [/#[-\w]+/, 'keyword'],
      [/"[^"]*"/, 'string'],
      [/^=+.*/, 'type'],
      [/\$[^$]*\$/, 'number'],
      [/@[-\w]+/, 'tag'],
    ],
  },
})

const $ = (s) => document.querySelector(s)
export function setup(project, change, report) {
  const editor = monaco.editor.create($('#editor'), {
    model: null,
    automaticLayout: true,
    minimap: { enabled: false },
    wordWrap: 'on',
    fontSize: 14,
    lineHeight: 22,
    lineNumbersMinChars: 3,
    scrollBeyondLastLine: false,
    padding: { top: 14 },
    unicodeHighlight: { ambiguousCharacters: false },
  })
  const models = new Map(),
    tabs = new Map(),
    states = new Map()
  const worker = new Worker(
    new URL('../spellcheck/hunspell.worker.js', import.meta.url),
    { type: 'module' },
  )
  let active,
    request = 0,
    timeout
  function position() {
    const pos = editor.getPosition()
    if (pos)
      $('#position').textContent =
        'Ln ' +
        pos.lineNumber +
        ' · Col ' +
        pos.column +
        ' · ' +
        words(editor.getValue()).length +
        ' palabras'
  }
  editor.onDidChangeCursorPosition(position)

  function problems() {
    const issues = $('#issues')
    issues.replaceChildren()
    const counts = { error: 0, warning: 0, info: 0 }
    for (const [file, model] of models) {
      for (const marker of monaco.editor.getModelMarkers({
        resource: model.uri,
      })) {
        const {
          severity,
          startLineNumber: line,
          startColumn: col,
          message,
        } = marker
        const button = document.createElement('button')
        button.className =
          severity === 8 ? 'error' : severity === 4 ? 'warning' : 'info'
        counts[button.className]++
        button.textContent = file + ':' + line + ':' + col + '  ' + message
        button.onclick = () => {
          open(file)
          editor.setPosition({ lineNumber: line, column: col })
          editor.revealLineInCenter(line)
          editor.focus()
        }
        issues.append(button)
      }
    }
    $('#counts').textContent =
      counts.error +
      ' errores · ' +
      counts.warning +
      ' avisos · ' +
      counts.info +
      ' ortografía'
    if (!issues.children.length) issues.textContent = 'Sin problemas'
  }
  function mark(diagnostics) {
    for (const [file, model] of models) {
      const entries = diagnostics.filter(
        (d) => d.file === file && d.severity !== 'hint',
      )
      monaco.editor.setModelMarkers(
        model,
        'typst',
        entries.map((d) => ({
          severity: d.severity === 'error' ? 8 : 4,
          message: d.message,
          startLineNumber: d.line || 1,
          startColumn: d.column || 1,
          endLineNumber: d.line || 1,
          endColumn: (d.column || 1) + 1,
        })),
      )
    }
    problems()
    for (const d of diagnostics)
      if (!models.has(d.file))
        $('#issues').append('\n' + d.file + ' ' + d.message)
  }
  function spell() {
    clearTimeout(timeout)
    const id = ++request
    const lang = $('#lang').value
    if (lang === 'Off') return
    timeout = setTimeout(
      () => worker.postMessage({ id, lang, source: editor.getValue() }),
      300,
    )
  }
  $('#lang').onchange = () => {
    for (const model of models.values())
      monaco.editor.setModelMarkers(model, 'spellcheck', [])
    problems()
    spell()
  }
  worker.onerror = (e) => report(e.message)
  worker.onmessage = ({ data: { id, errors, error } }) => {
    if (id !== request) return
    if (error) return report(error)
    const model = editor.getModel()
    monaco.editor.setModelMarkers(
      model,
      'spellcheck',
      errors.map(({ word, offset }) => {
        const { lineNumber, column } = model.getPositionAt(offset)
        return {
          severity: 2,
          startLineNumber: lineNumber,
          endLineNumber: lineNumber,
          startColumn: column,
          endColumn: column + word.length,
          message: 'Revisar «' + word + '»',
        }
      }),
    )
    problems()
  }
  function open(path) {
    if ($('#workspace').hidden) $('[data-panel=workspace]').click()
    if (active) states.set(active, editor.saveViewState())
    active = path
    if (!tabs.has(path)) {
      const tab = document.createElement('button')
      tab.textContent = path
      tab.onclick = () => open(path)
      tabs.set(path, tab)
      $('#tabs').append(tab)
    }
    for (const [name, tab] of tabs)
      tab.classList.toggle('active', name === path)
    editor.setModel(models.get(path))
    if (states.has(path)) editor.restoreViewState(states.get(path))
    position()
    spell()
  }
  function tree() {
    const root = $('#files')
    root.replaceChildren()
    const dirs = new Map()
    for (const [path, bytes] of project.files) {
      let parent = root,
        key = ''
      const parts = path.split('/')
      const name = parts.pop()
      for (const part of parts) {
        key += part + '/'
        if (!dirs.has(key)) {
          const folder = document.createElement('details')
          folder.open = true
          const label = document.createElement('summary')
          label.textContent = part
          folder.append(label)
          parent.append(folder)
          dirs.set(key, folder)
        }
        parent = dirs.get(key)
      }
      const item = document.createElement('button')
      item.textContent = name
      parent.append(item)
      if (!path.endsWith('.typ')) {
        item.disabled = true
        continue
      }
      if (!models.has(path)) {
        const model = monaco.editor.createModel(
          decode(bytes),
          'typst',
          monaco.Uri.from({ scheme: 'file', path: '/' + path }),
        )
        models.set(path, model)
        model.onDidChangeContent(() => {
          change(path, model.getValue())
          if (path === active) {
            position()
            spell()
          }
        })
      }
      item.onclick = () => open(path)
    }
  }
  tree()
  open('main.typ')
  return {
    editor,
    models,
    mark,
    tree,
    open,
    get active() {
      return active
    },
  }
}
