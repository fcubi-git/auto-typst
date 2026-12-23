import { createEditor } from './appearance.js'
import { explorer } from '../explorer/tree.js'
import { navigation } from './navigation.js'
import 'monaco-editor/editor/contrib/contextmenu/browser/contextmenu.js'
import 'monaco-editor/editor/contrib/clipboard/browser/clipboard.js'
import 'monaco-editor/features/codicon/register.js'
import 'monaco-editor/editor/contrib/find/browser/findController.js'
import './typst-language.js'
import { t } from '../i18n.js'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { decode } from '../fs/opfs-manager.js'
import { copyImageCode } from './insert.js'
import { icon } from './icons.js'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
const $ = (s) => document.querySelector(s)
export function setup(project, change, report, include, compile, state) {
  const editor = createEditor(monaco, report)
  const models = new Map(),
    tabs = new Map(),
    states = new Map()
  const worker = new Worker(
    new URL('../spellcheck/hunspell.worker.js', import.meta.url),
    { type: 'module' },
  )
  let request = 0,
    timeout
  let wordCount = 0
  function position() {
    const pos = editor.getPosition()
    if (pos)
      $('#position').textContent =
        'Ln ' +
        pos.lineNumber +
        ' · Col ' +
        pos.column +
        ' · ' +
        wordCount +
        t(' palabras')
  }
  editor.onDidChangeCursorPosition(position)

  const showProblems = (open) => {
    $('#issues').hidden = !open
    $('#diagnostics').setAttribute('aria-expanded', open)
  }
  $('#diagnostics').onclick = () => showProblems($('#issues').hidden)
  let filter = 'all'
  let hadErrors = false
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
        if (button.className === 'info' && file !== state.active) continue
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
      t(' errores · ') +
      counts.warning +
      t(' avisos · ') +
      counts.info +
      t(' ortografía')
    if (!issues.children.length) issues.textContent = t('Sin problemas')
    if (counts.error && !hadErrors) showProblems(true)
    if (counts.error && !hadErrors) filter = 'error'
    hadErrors = !!counts.error
    const filters = document.createElement('nav')
    filters.id = 'issue-filters'
    for (const [key, label] of Object.entries({
      all: 'Todos',
      error: 'Errores',
      warning: 'Avisos',
      info: 'Ortografía',
    })) {
      const btn = document.createElement('button')
      btn.textContent = t(label) + (key === 'all' ? '' : ' ' + counts[key])
      btn.setAttribute('aria-pressed', key === filter)
      btn.onclick = () => {
        filter = key
        problems()
      }
      filters.append(btn)
    }
    for (const btn of issues.querySelectorAll('button'))
      btn.hidden = filter !== 'all' && btn.className !== filter
    issues.prepend(filters)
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
  const dictionaries = 'auto-typst.dictionary.' + project.id + '.'
  const originalAuto = $('#lang').options[0].text
  function language() {
    const selector = $('#lang')
    const auto = selector.value === 'Auto'
    const declared = (source) =>
      source
        ?.match(/^\s*#set\s+text\s*\([^)]*?\blang\s*:\s*"([a-z-]+)"/im)?.[1]
        ?.toLowerCase()
        .split('-')[0]
    const code =
      declared(editor.getValue()) ||
      declared(models.get('main.typ')?.getValue())
    const resolved = code
      ? { es: 'ES-ES', en: 'EN-GB', ca: 'CA-ES', va: 'CA-ES' }[code] || 'Off'
      : localStorage.getItem('auto-typst.dictionary') || 'Off'
    selector.options[0].text =
      originalAuto +
      (auto
        ? ' · ' +
          (Array.from(selector.options).find((o) => o.value === resolved)
            ?.text || '—')
        : '')
    return auto ? resolved : selector.value
  }
  function spell() {
    clearTimeout(timeout)
    const id = ++request
    const lang = language()
    if (lang === 'Off') {
      monaco.editor.setModelMarkers(editor.getModel(), 'spellcheck', [])
      problems()
    }
    timeout = setTimeout(async () => {
      try {
        const files = new Map([[state.active, editor.getValue()]])
        const tokens = await compile(files, 'words', state.active)
        if (id !== request) return
        wordCount = tokens.length
        position()
        if (lang !== 'Off') worker.postMessage({ id, lang, tokens })
      } catch (error) {
        if (id === request) report(error)
      }
    }, 300)
  }
  $('#lang').onchange = () => {
    localStorage.setItem(dictionaries + state.active, $('#lang').value)
    monaco.editor.setModelMarkers(editor.getModel(), 'spellcheck', [])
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
          message: t('Revisar «') + word + '»',
        }
      }),
    )
    problems()
  }
  const nav = navigation(project, editor, tabs, open, state, (path) =>
    ui.previewFile(path),
  )
  function open(path) {
    if ($('#workspace').hidden) $('[data-panel=workspace]').click()
    if (state.active) states.set(state.active, editor.saveViewState())
    state.active = path
    if (!tabs.has(path)) {
      const tab = document.createElement('button')
      tab.append(icon('FileText'), path.split('/').pop())
      tab.title = path
      tab.onclick = () => open(path)
      nav.tab(tab, path)
      tabs.set(path, tab)
      $('#tabs').append(tab)
    }
    for (const [name, tab] of tabs)
      tab.classList.toggle('active', name === path)
    for (const button of document.querySelectorAll('#files [data-path]'))
      button.classList.toggle('active', button.dataset.path === path)
    tabs.get(path).scrollIntoView({ block: 'nearest', inline: 'nearest' })
    editor.setModel(models.get(path))
    nav.show(path)
    $('#lang').value = localStorage.getItem(dictionaries + path) || 'Auto'
    monaco.editor.setModelMarkers(editor.getModel(), 'spellcheck', [])
    problems()
    if (states.has(path)) editor.restoreViewState(states.get(path))
    wordCount = 0
    position()
    spell()
  }
  function forget(paths) {
    if (paths.includes(state.active)) open('main.typ')
    nav.forget(paths)
    for (const path of paths) {
      tabs.get(path)?.remove()
      tabs.delete(path)
      states.delete(path)
      models.get(path)?.dispose()
      models.delete(path)
    }
    nav.remember()
  }
  let syncingPaths = false

  function tree(files = project.files) {
    for (const [path, bytes] of files) {
      if (!path.endsWith('.typ')) continue
      if (!models.has(path)) {
        const model = monaco.editor.createModel(
          decode(bytes),
          'typst',
          monaco.Uri.from({ scheme: 'file', path: '/' + path }),
        )
        models.set(path, model)
        model.onDidChangeContent(() => {
          if (!syncingPaths) change(path, model.getValue())
          if (path === state.active) spell()
        })
      }
    }
    drawTree(files)
  }
  // Keep the original models and their undo stacks untouched until acceptance.
  function stage(drafts, focus) {
    nav.staging = true
    const original = new Map(models),
      prior = state.active,
      view = editor.saveViewState()
    const files = new Map(project.files)
    const previousTabs = new Set(tabs.keys())
    const staged = []
    for (const [path, text] of drafts) {
      const model = monaco.editor.createModel(text, 'typst')
      models.set(path, model)
      staged.push(model)
      files.set(path, text)
    }
    editor.updateOptions({ readOnly: true })
    tree(files)
    open(focus)
    const before = original.get(focus)?.getValue() ?? ''
    const after = models.get(focus).getValue()
    let index = 0
    while (index < before.length && before[index] === after[index]) index++
    const position = models.get(focus).getPositionAt(index)
    editor.setPosition(position)
    editor.revealPositionInCenter(position)
    const locked = [
      ...document.querySelectorAll(
        '#menus,.ribbon,#preview-active,#add,#add-folder,#tree-upload,#files button:not([data-path$=".typ"]),#entrypoint,#entry-label,#download,#current-project,#locale,#saved,.settings',
      ),
    ].filter((el) => !el.inert)
    for (const el of locked) el.inert = true
    document.body.classList.add('reviewing')
    let done = false
    return () => {
      if (done) return
      done = true
      document.body.classList.remove('reviewing')
      for (const el of locked) el.inert = false
      models.clear()
      for (const [path, model] of original) models.set(path, model)
      tree()
      open(prior)
      editor.restoreViewState(view)
      for (const [path, tab] of tabs)
        if (!previousTabs.has(path)) {
          tab.remove()
          tabs.delete(path)
          states.delete(path)
        }
      for (const model of staged) model.dispose()
      nav.staging = false
      editor.updateOptions({ readOnly: false })
    }
  }
  const ui = {
    get primary() {
      return nav.primary
    },
    tabs,
    editor,
    stage,
    forget,
    relocate({ moved, edits }) {
      ui.moveReading(moved)
      state.relocate(moved)
      nav.relocate(moved)
      for (const [from, to] of moved) {
        const pref = localStorage.getItem(dictionaries + from)
        if (pref) localStorage.setItem(dictionaries + to, pref)
        localStorage.removeItem(dictionaries + from)
      }
      const current = moved.get(state.active) ?? state.active
      const reopened = [...tabs.keys()].filter((p) => moved.has(p))
      const view = editor.saveViewState()
      forget([...moved.keys()])
      ui.tree()
      syncingPaths = true
      try {
        for (const [path, bytes] of edits) {
          if (moved.has(path)) continue
          const model = models.get(path)
          model.pushStackElement()
          model.pushEditOperations(
            [],
            [{ range: model.getFullModelRange(), text: decode(bytes) }],
            () => null,
          )
          model.pushStackElement()
        }
      } finally {
        syncingPaths = false
      }
      for (const path of reopened) open(moved.get(path))
      open(current)
      editor.restoreViewState(view)
    },
    models,
    mark,
    tree,
    open,
    get active() {
      return state.active
    },
  }

  const drawTree = explorer({
    project,
    nav,
    open,
    include,
    copyImage: (path) => copyImageCode(path, editor),
    actionsUI: ui,
    state,
  })
  tree()
  nav.restore(models)
  return ui
}
