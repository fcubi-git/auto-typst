import { watchVersion } from './update.js'
import { setupFiles } from './explorer/operations.js'
import { projectDialogs } from './project-dialogs.js'
import { projectState } from './project-state.js'
import { studioShell } from './editor/shell.js'
import { trackStorage } from './github/status.js'
import { errorLog, mountErrorLog } from './compiler/error-log.js'
import { setupSession, warnOnExit } from './session.js'
import { t, translatePage } from './i18n.js'
import './styles.css'
import './editor/shell.css'
import './editor/navigation.css'
import './editor/preview.css'
import { icon, mountIcons } from './editor/icons.js'
import { mountFigureControls } from './editor/figures.js'
import { layout } from './editor/layout.js'
import { toolbar } from './editor/toolbar.js'
import { setupPdf } from './editor/pdf-export.js'
import {
  preview,
  setupReader,
  selectDocument,
  invalidateSync,
} from './editor/preview.js'
import { chat } from './ai/chat.js'
import { startCompiler } from './compiler/client.js'
import { seed, pageSetup, legacyPage } from './seed.js'
import { openProject, encode, decode } from './fs/opfs-manager.js'

const $ = (selector) => document.querySelector(selector)
const report = (error) => {
  $('#issues').hidden = false
  $('#diagnostics').setAttribute('aria-expanded', 'true')
  $('#issues').textContent = error.stack || String(error)
  if (!$('#loading').hidden)
    $('#loading').textContent = t(
      'No se pudo generar la vista. Consulta Problemas.',
    )
}
const run = (fn) => (event) =>
  Promise.resolve()
    .then(() => fn(event))
    .catch(report)
mountFigureControls()
mountIcons()
translatePage()
$('#release-credit').textContent = $('#release').textContent.trim().slice(1)
document.documentElement.classList.toggle(
  'dark',
  localStorage.getItem('auto-typst.theme') === 'dark',
)
const accents = document.querySelectorAll('#accents input')
for (const input of accents) {
  if (input.value === localStorage.getItem('auto-typst.accent'))
    input.checked = true
  input.onchange = () => {
    document.documentElement.dataset.accent = input.value
    localStorage.setItem('auto-typst.accent', input.value)
  }
}
document.documentElement.dataset.accent = $('#accents input:checked').value
const example = seed()
const seedPreview =
  import.meta.env.PROD && innerWidth > 750
    ? import('virtual:seed-preview').catch(report)
    : null
const projectReady = openProject(example, showExample)
const editorModule = import('./editor/monaco-setup.js')
const compile = startCompiler(report)
let internalReload = false
window.addEventListener('beforeunload', (event) => {
  if (project?.unsaved || (!internalReload && warnOnExit())) {
    event.preventDefault()
    event.returnValue = true
  }
})
let project,
  log,
  pdfExport,
  ui,
  timer,
  revision = 0,
  renderId = 0

const state = projectState()
const entrypoint = () => state.current
function refreshEntries() {
  const current = state.refresh(ui.models.keys())
  const select = $('#entrypoint')
  select.replaceChildren(
    ...[...ui.models.keys()].map((path) => new Option(path, path)),
  )
  select.value = current
  const tabs = $('#entry-label')
  tabs.replaceChildren()
  const paths = [...ui.models.keys()].filter((path) => state.visible(path))
  for (const [index, path] of paths.entries()) {
    const button = document.createElement('button')
    button.textContent = path
    button.title = path
    button.setAttribute('aria-pressed', path === entrypoint())
    button.onclick = () => ui.previewFile(path)
    const close = document.createElement('button')
    close.className = 'close-preview'
    close.title = t('Cerrar') + ' · ' + path
    close.setAttribute('aria-label', close.title)
    close.append(icon('X'))
    close.onclick = () => {
      const next = paths[index + 1] ?? paths[index - 1]
      if (!next) {
        if (
          !$('#workspace').hidden ||
          document.querySelectorAll('main>section:not([hidden])').length > 1
        )
          $('[data-panel=right]').click()
        else {
          $('[data-panel=workspace]').click()
          if (!$('#right').hidden) $('[data-panel=right]').click()
        }
        return
      }
      state.closePreview(path)
      if (path === entrypoint()) ui.previewFile(next)
      else refreshEntries()
      tabs.querySelector('[aria-pressed=true]')?.focus()
    }
    button.onauxclick = (e) => {
      if (e.button === 1) close.click()
    }
    tabs.append(button, close)
  }
  const active = tabs.querySelector('[aria-pressed=true]')
  if (active)
    tabs.scrollLeft = Math.max(
      0,
      active.offsetLeft - tabs.offsetLeft - tabs.clientWidth / 2,
    )
}
function switchDocument() {
  refreshEntries()
  revision++
  pdfExport.switchDocument()
  selectDocument(project.id, entrypoint())
  $('#loading').hidden = false
  $('#loading').textContent = t('Compilando…')
  render().catch(report)
}
async function createFromProposal(created, entry) {
  await project.createMany(
    new Map([...created].map(([path, text]) => [path, encode(text)])),
  )
  ui.tree()
  ui.open(entry ?? created.keys().next().value)
  if (entry) {
    state.select(entry)
    switchDocument()
  } else {
    revision++
    render().catch(report)
  }
}
let staged = false
async function render() {
  if (staged) return
  const id = ++renderId
  const mode = $('#right').hidden ? 'check' : 'svg'
  const start = performance.now()
  const version = revision
  const snapshot = new Map(project.files)
  const notice = setTimeout(() => {
    if (version === revision && id === renderId)
      $('output').textContent = t('Compilando…')
  }, 900)
  const { svg, ok, diagnostics } = await compile(snapshot, mode, entrypoint())
    .catch((error) => {
      if (id === renderId) $('output').textContent = t('Error de compilación')
      throw error
    })
    .finally(() => clearTimeout(notice))
  if (version !== revision || id !== renderId) return
  ui.mark(diagnostics)
  const failed = diagnostics.some((d) => d.severity === 'error')
  if (!failed && (ok || svg)) pdfExport.remember(snapshot)
  $('output').textContent = failed
    ? t('Error de compilación')
    : Math.round(performance.now() - start) + ' ms'
  if (mode === 'svg' && !$('#right').hidden) {
    if (svg) preview(svg)
    else {
      const message = $('#preview').childElementCount
        ? t('Última versión válida. Revisa los errores.')
        : t('Revisa los errores de compilación.')
      if ($('#loading').textContent !== message)
        $('#loading').textContent = message
      $('#loading').hidden = false
    }
  }
}

function include(path) {
  const model = ui.models.get(ui.primary)
  const directive =
    '#include ' + JSON.stringify(ui.primary.includes('/') ? '/' + path : path)
  if (!model.getValue().includes(directive)) {
    model.pushStackElement()
    model.pushEditOperations(
      [],
      [
        {
          range: model.getFullModelRange().collapseToEnd(),
          text: '\n\n' + directive + '\n',
        },
      ],
      () => null,
    )
    model.pushStackElement()
  }
  ui.open(ui.primary)
  const pos = model.getPositionAt(model.getValue().indexOf(directive))
  ui.editor.setPosition(pos)
  ui.editor.revealLineInCenter(pos.lineNumber)
}

async function showExample() {
  const initial = await seedPreview
  if (
    initial &&
    !revision &&
    !$('#preview').childElementCount &&
    !$('#right').hidden
  )
    preview(initial.default, { seed: true })
}

async function start() {
  project = await projectReady
  trackStorage(project)
  log = errorLog(project, () => ui.tree(), report)
  mountErrorLog(log)
  const main = decode(project.files.get('main.typ'))
  const chapter = 'capitulos/tema1.typ'
  // Only migrate the original sample, never rewrite a user's custom page size.
  if (
    main ===
      legacyPage +
        '\n#set text(lang: "es", size: 13pt)\n= Circuitos eléctricos\n#include "capitulos/tema1.typ"\n$ Z_L = j omega L $' &&
    project.files.has(chapter)
  ) {
    const original =
      '== Impedancia inductiva\nEn una bobina ideal, la impedancia aumenta con la frecuencia angular.'
    if (
      decode(project.files.get(chapter)) ===
      original + '\n#{ \\textbf{error} }'
    )
      await project.save(chapter, encode(original))
    await project.save('main.typ', encode(main.replace(legacyPage, pageSetup)))
  }
  const { setup } = await editorModule
  ui = setup(project, change, report, include, compile, state)
  refreshEntries()
  setupReader(project, ui, entrypoint, compile)
  if (
    import.meta.env.PROD &&
    ui.primary === 'main.typ' &&
    project.files.size === example.size &&
    [...example].every(
      ([p, s]) => project.files.has(p) && decode(project.files.get(p)) === s,
    )
  ) {
    showExample().catch(report)
  }
  ui.previewFile = (path) => {
    if (staged) return
    const hidden = $('#right').hidden
    if (hidden) $('[data-panel=right]').click()
    if (entrypoint() === path) {
      if (!hidden) render().catch(report)
      return
    }
    state.select(path)
    switchDocument()
  }
  const tree = ui.tree
  ui.tree = () => {
    tree()
    refreshEntries()
  }
  $('#entrypoint').onchange = (e) => {
    state.select(e.target.value)
    switchDocument()
  }
  toolbar(ui, project, compile)
  layout(() => render().catch(report), ui)
  studioShell(ui)
  setupSession()
  pdfExport = setupPdf(project, compile, ui, () => revision, entrypoint)

  function reload() {
    internalReload = true
    location.reload()
  }
  watchVersion(project, reload)
  await projectDialogs({
    project,
    compile,
    run,
    reload,
  })
  setupFiles({
    state,
    project,
    ui,
    log,
    switchDocument,
    run,
    report,
    render,
    include,
    changed() {
      revision++
    },
  })
  ui.applyDraft = (drafts, focus, svg) => {
    const restore = ui.stage(drafts, focus)
    staged = true
    renderId++
    const scroll = $('#paper').scrollTop
    if (svg) preview(svg, { draft: true })
    return () => {
      restore()
      staged = false
      $('#paper').scrollTop = scroll
      render().catch(report)
    }
  }
  chat(
    ui,
    project,
    compile,
    () => revision,
    createFromProposal,
    entrypoint,
    log,
  )
  document.querySelectorAll('[data-start]').forEach((el) => (el.inert = false))
  $('#version').textContent = 'WASM 0.7.0'
  $('#saved').textContent = t('Guardado local')
  await render()
}
function change(path, text) {
  invalidateSync()
  pdfExport.onChange()
  const version = ++revision
  $('#saved').textContent = t('Guardando…')
  const tab = ui.tabs.get(path)
  if (tab) tab.dataset.pending = version
  project
    .save(path, encode(text))
    .then(() => {
      if (tab?.dataset.pending === String(version)) delete tab.dataset.pending
      if (version === revision && !project.unsaved)
        $('#saved').textContent = t('Guardado local')
    })
    .catch((error) => {
      $('#saved').textContent = t('Error de guardado · Descargar ZIP')
      if (!$('#protect').open && !document.querySelector('dialog[open]'))
        $('#saved').click()
      report(error)
    })
  clearTimeout(timer)
  timer = setTimeout(() => render().catch(report), 200)
}
for (const button of document.querySelectorAll('[data-close]'))
  button.onclick = () => button.closest('dialog').close()
start().catch(report)
