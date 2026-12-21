import { navigation } from './navigation.js'
import 'monaco-editor/features/codicon/register.js'
import 'monaco-editor/editor/contrib/find/browser/findController.js'
import './typst-language.js'
import { locale, t } from '../i18n.js'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import { decode } from '../fs/opfs-manager.js'
import { isImage, copyImageCode } from './insert.js'
import { icon } from './icons.js'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
const $ = (s) => document.querySelector(s)
export function setup(project, change, report, include, compile) {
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
        if (button.className === 'info' && file !== active) continue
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
        const files = new Map([[active, editor.getValue()]])
        const tokens = await compile(files, 'words', active)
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
    localStorage.setItem(dictionaries + active, $('#lang').value)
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
  const nav = navigation(project, editor, tabs, open)
  function open(path) {
    if ($('#workspace').hidden) $('[data-panel=workspace]').click()
    if (active) states.set(active, editor.saveViewState())
    active = path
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
  function action(iconName, label, handler) {
    const button = document.createElement('button')
    button.className = 'file-action'
    button.title = label
    button.setAttribute('aria-label', label)
    button.append(icon(iconName))
    button.onclick = (event) => {
      event.preventDefault()
      event.stopPropagation()
      handler()
    }
    return button
  }
  function forget(paths) {
    if (paths.includes(active)) open('main.typ')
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
  const collator = new Intl.Collator(locale === 'va' ? 'ca' : locale, {
    numeric: true,
    sensitivity: 'base',
  })
  function folderNode(path, name) {
    const folder = document.createElement('details')
    const label = document.createElement('summary')
    const title = document.createElement('span')
    title.append(icon('Folder'), icon('FolderOpen'), name)
    label.dataset.folder = path
    label.append(title)
    folder.append(label)
    if (path) {
      nav.folder(folder, path)
      title.title = path + ' · F2'
      label.append(
        action('Trash2', t('Eliminar') + ' · ' + path, () =>
          ui.remove(path, true),
        ),
      )
    } else {
      label.id = 'root-folder'
      title.title = t('Carpeta raíz')
      folder.open = true
    }
    return folder
  }
  function tree(files = project.files) {
    const root = folderNode('', '/')
    const menu = $('#file-actions')
    menu.hidePopover()
    const dirs = new Map()
    const folders = [...project.files.folders].map((path) => [path + '/', null])
    for (const [path, bytes] of [...folders, ...files]) {
      let parent = root,
        key = ''
      const parts = path.split('/')
      const name = parts.pop()
      for (const part of parts) {
        key += part + '/'
        if (!dirs.has(key)) {
          const folder = folderNode(key.slice(0, -1), part)
          parent.append(folder)
          dirs.set(key, folder)
        }
        parent = dirs.get(key)
      }
      if (!name) continue
      const item = document.createElement('button')
      item.dataset.path = path
      item.draggable = path !== 'main.typ'
      if (item.draggable) item.setAttribute('aria-keyshortcuts', 'F2')
      item.classList.toggle('active', path === active)
      item.append(
        icon(
          path === nav.primary
            ? 'Star'
            : isImage(path)
              ? 'ImageIcon'
              : path.endsWith('.typ')
                ? 'FileText'
                : /\.(xlsx?|csv)$/i.test(path)
                  ? 'FileSpreadsheet'
                  : 'File',
        ),
        name,
      )
      item.title = path
      const row = document.createElement('div')
      row.className = 'row'
      row.append(item)
      parent.append(row)
      if (path !== 'main.typ')
        row.append(
          action('Trash2', t('Eliminar') + ' · ' + path, () =>
            ui.remove(path, false),
          ),
        )
      if (isImage(path)) {
        item.title = t('Vista previa de imagen') + ' · ' + path
        item.onclick = () => ui.insertImage(path)
        const copy = action(
          'FileInput',
          t('Copiar código Typst') + ' · ' + path,
          () => copyImageCode(path, editor),
        )
        copy.className = 'include'
        item.after(copy)
        continue
      }
      if (
        /^errores-typst(-\d+)?\.md$/.test(path) &&
        decode(bytes).startsWith('<!-- Auto Typst · historial v1')
      ) {
        item.onclick = () => $('#show-errors').click()
        continue
      }
      if (!path.endsWith('.typ')) {
        item.onclick = () => item.focus()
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
          if (!syncingPaths) change(path, model.getValue())
          if (path === active) spell()
        })
      }
      item.onclick = () => open(path)
      item.after(
        action('Eye', t('Abrir en vista previa') + ' · ' + path, () =>
          ui.previewFile(path),
        ),
      )
      if (path !== nav.primary) {
        item.after(
          action('Star', t('Usar como principal'), () => {
            nav.primary = path
            ui.tree()
            ui.previewFile(path)
          }),
        )
        const add = document.createElement('button')
        add.className = 'include'
        add.title = t('Incluir ') + path + t(' en ') + nav.primary
        add.setAttribute('aria-label', add.title)
        add.append(icon('FileInput'))
        add.onclick = () => include(path)
        item.after(add)
      }
    }
    // Sort siblings independently, including implicit folders and empty ones.
    for (const parent of [root, ...dirs.values()]) {
      const [, ...children] = parent.children
      children.sort((a, b) => {
        const group =
          Number(a.matches('details')) - Number(b.matches('details'))
        return (
          group ||
          collator.compare(a.firstChild.textContent, b.firstChild.textContent)
        )
      })
      for (const child of children) parent.append(child)
    }
    $('#files').replaceChildren(root)
    for (const row of root.querySelectorAll('.row,summary')) {
      const folder = row.matches('summary')
      const [first, ...actions] = row.children
      const item = folder ? row : first
      const path = folder ? row.dataset.folder : item.dataset.path
      if (folder) {
        actions.unshift(
          action('FilePlus2', t('Nuevo archivo'), () => ui.create(false, path)),
          action('FolderPlus', t('Nueva carpeta'), () => ui.create(true, path)),
          action('Upload', t('Subir archivos…'), () => ui.upload(path)),
        )
      }
      const protectedLog =
        /^errores-typst(-\d+)?\.md$/.test(path) &&
        decode(files.get(path)).startsWith('<!-- Auto Typst · historial v1')
      if (path && path !== 'main.typ' && !protectedLog) {
        actions.unshift(
          action('SquarePen', t('Renombrar') + '…', () => ui.move(item)),
          action('FolderUp', t('Mover…'), () => ui.move(item, true)),
        )
      }
      if (!folder) {
        if (!protectedLog)
          actions.push(
            action('FilePlus2', t('Duplicar'), () => ui.duplicate(path)),
          )
        actions.push(
          action('Download', t('Descargar'), () => {
            const a = document.createElement('a')
            a.href = URL.createObjectURL(new Blob([project.files.get(path)]))
            a.download = path.split('/').pop()
            a.click()
            setTimeout(() => URL.revokeObjectURL(a.href), 30000)
          }),
        )
      }
      const trash = actions.find((a) =>
        a.title.startsWith(t('Eliminar') + ' · '),
      )
      if (trash) actions.push(...actions.splice(actions.indexOf(trash), 1))
      actions.forEach((action) => action.remove())
      const more = document.createElement('button')
      more.className = 'file-action'
      more.textContent = '···'
      more.title = t('Opciones') + ' · ' + (path || '/')
      more.setAttribute('aria-haspopup', 'true')
      more.onclick = row.oncontextmenu = (event) => {
        if (nav.staging) return
        event.preventDefault()
        event.stopPropagation()
        menu.replaceChildren()
        for (const action of actions) {
          const button = document.createElement('button')
          button.append(
            action.firstElementChild.cloneNode(true),
            action.title.split(' · ')[0],
          )
          button.onclick = () => {
            menu.hidePopover()
            action.click()
          }
          menu.append(button)
        }
        const rect = more.getBoundingClientRect()
        const pointer =
          event.type === 'contextmenu' && (event.clientX || event.clientY)
        const x = pointer ? event.clientX : rect.left
        const y = pointer ? event.clientY : rect.bottom + 3
        menu.style.left = menu.style.top = '0px'
        menu.showPopover()
        menu.scrollTop = 0
        menu.style.left =
          Math.max(4, Math.min(innerWidth - menu.offsetWidth - 4, x)) + 'px'
        menu.style.top =
          Math.max(4, Math.min(innerHeight - menu.offsetHeight - 4, y)) + 'px'
      }
      row.append(more)
    }
  }
  // Keep the original models and their undo stacks untouched until acceptance.
  function stage(drafts, focus) {
    nav.staging = true
    const original = new Map(models),
      prior = active,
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
        '#menus,.ribbon,#add,#add-folder,#tree-upload,#files .include,#files button:not([data-path$=".typ"]),#entrypoint,#entry-label,#download,#current-project,#locale,#saved,.settings',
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
  tree()
  nav.restore(models)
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
      nav.relocate(moved)
      for (const [from, to] of moved) {
        const pref = localStorage.getItem(dictionaries + from)
        if (pref) localStorage.setItem(dictionaries + to, pref)
        localStorage.removeItem(dictionaries + from)
      }
      const current = moved.get(active) ?? active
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
      return active
    },
  }
  return ui
}
