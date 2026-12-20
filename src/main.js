import {studioShell} from './editor/shell.js'
import { trackStorage } from './github/status.js'
import { setupMove } from './editor/move.js'
import { errorLog, mountErrorLog } from './compiler/error-log.js'
import { setupLibrary } from './fs/library.js'
import { setupGallery } from './gallery.js'
import { setupSession, warnOnExit } from './session.js'
import { setupGithub } from './github/ui.js'
import { locale, t, translatePage } from './i18n.js'
import { blankProject } from './templates.js'
import './styles.css'
import './editor/shell.css'
import './editor/navigation.css'
import { mountIcons } from './editor/icons.js'
import { mountFigureControls } from './editor/figures.js'
import { layout } from './editor/layout.js'
import { toolbar } from './editor/toolbar.js'
import { setupPdf } from './editor/pdf-export.js'
import { preview } from './editor/preview.js'
import { chat } from './ai/chat.js'
import { startCompiler } from './compiler/client.js'
import { seed, pageSetup, legacyPage } from './seed.js'
import { openProject, encode, decode, validatePath } from './fs/opfs-manager.js'
import { unpack, pack, download } from './fs/zip-io.js'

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

const entrypoint = () => $('#entrypoint').value || ui?.primary || 'main.typ'
const openedPreviews = new Set()
function refreshEntries() {
  const current = entrypoint()
  const select = $('#entrypoint')
  select.replaceChildren(
    ...[...ui.models.keys()].map((path) => new Option(path, path)),
  )
  select.value = current
  if (!select.value) select.value = ui.primary
  openedPreviews.add(entrypoint())
  const tabs = $('#entry-label')
  tabs.replaceChildren()
  for (const path of ui.models.keys()) {
    if (path.includes('/') && !openedPreviews.has(path)) continue
    const button = document.createElement('button')
    button.textContent = path
    button.title = path
    button.setAttribute('aria-pressed', path === entrypoint())
    button.onclick = () => ui.previewFile(path)
    tabs.append(button)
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
  $('#preview').replaceChildren()
  $('#loading').hidden = false
  $('#loading').textContent = t('Compilando…')
  $('#paper').scrollTop = 0
  render().catch(report)
}
async function createFromProposal(created, entry) {
  await project.createMany(
    new Map([...created].map(([path, text]) => [path, encode(text)])),
  )
  ui.tree()
  ui.open(entry ?? created.keys().next().value)
  if (entry) {
    $('#entrypoint').value = entry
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
  const directive = '#include ' + JSON.stringify(ui.primary.includes('/') ? '/' + path : path)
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

async function files() {
  let prefix = ''
  ui.upload = (folder = '') => {
    prefix = folder ? folder + '/' : ''
    $('#uploads').click()
  }
  function folderTarget() {
    return $('#files summary.chosen')?.dataset.folder || ''
  }
  $('#files').addEventListener('click', (e) => {
    if (e.target.closest('.file-action')) return
    const selected = e.target.closest('summary')
    for (const node of document.querySelectorAll('#files summary'))
      node.classList.toggle('chosen', node === selected)
    $('#root-folder').setAttribute('aria-pressed', !selected)
  })
  $('#root-folder').onclick = () => $('#files').click()
  $('#collapse').onclick = () => {
    $('#root-folder').click()
    for (const dir of document.querySelectorAll('#files details'))
      dir.open = false
  }
  $('#tree-upload').onclick = () => ui.upload(folderTarget())
  $('#uploads').oncancel = () => {
    prefix = ''
  }
  $('#uploads').onchange = run(async (event) => {
    const uploads = [...event.target.files]
    const base = prefix
    prefix = ''
    event.target.value = ''
    if (!uploads.length) return
    const paths = new Set(project.files.keys())
    for (const file of uploads) {
      validatePath(base + file.name)
      if (
        paths.has(base + file.name) ||
        [...paths].some((path) => path.startsWith(base + file.name + '/'))
      )
        throw Error(t('Ruta inválida o duplicada') + ' · ' + base + file.name)
      paths.add(base + file.name)
    }
    try {
      for (const file of uploads) {
        await project.create(
          base + file.name,
          new Uint8Array(await file.arrayBuffer()),
        )
        revision++
      }
    } finally {
      ui.tree()
      if ($('#tree').hidden) $('[data-panel=tree]').click()
      await render()
    }
  })
  $('#export').onclick = run(async () =>
    download('proyecto.zip', await pack(project.files)),
  )
  pdfExport = setupPdf(project, compile, ui, () => revision, entrypoint)
  $('#load').onclick = () => $('#zip').click()
  function reload() {
    internalReload = true
    location.reload()
  }
  setupLibrary(project, reload)
  let incoming, associate
  const nameInput = $('#project-name')
  const names = new Set(
    (await project.list()).map((p) => p.title.toLowerCase()),
  )

  const protect = $('#protect')
  const copyToCloud = setupGithub(project, replace, reload)
  $('#cloud-copy').onclick = () => {
    const title = nameInput.value.trim()
    if (!title || names.has(title.toLowerCase())) {
      $('#backup-error').textContent = t(
        'Elige un nombre único para el proyecto.',
      )
      return
    }
    protect.close()
    copyToCloud(title)
  }
  $('#save-as').onclick = () => {
    replace(project.files, project.title + ' — ' + t('Copia'))
    $('#cloud-copy').hidden = false
    $('#proceed').textContent = t('Guardar solo aquí')
  }
  function replace(next, title = t('Proyecto en blanco'), link) {
    if (next && !next.has('main.typ'))
      throw Error(t('Falta main.typ en la raíz'))
    $('#cloud-copy').hidden = true
    $('#proceed').textContent = t('Continuar')
    incoming = next
    associate = link
    $('#project-label').hidden = !next
    let suggested = title
    for (let i = 2; names.has(suggested.toLowerCase()); i++)
      suggested = title + ' ' + i
    nameInput.value = suggested
    $('#warning').hidden = $('#proceed').hidden = next === undefined
    $('#backup-error').textContent = ''
    protect.showModal()
    if (next) nameInput.select()
  }
  $('#saved').onclick = () => replace()
  $('#backup').onclick = async () => {
    $('#proceed').disabled = true
    try {
      download('auto-typst.zip', await pack(project.files))
    } catch (e) {
      $('#backup-error').textContent = e.message
    } finally {
      $('#proceed').disabled = false
    }
  }
  $('#proceed').onclick = async () => {
    protect.inert = true
    protect.oncancel = (e) => e.preventDefault()
    try {
      const id = await project.replace(incoming, nameInput.value.trim())
      try {
        associate?.(id)
      } catch {
        alert(
          t('Copia local creada. No se pudo guardar el vínculo con GitHub.'),
        )
      }
      reload()
    } catch (e) {
      protect.inert = false
      protect.oncancel = null
      $('#backup-error').textContent = e.message
    }
  }
  $('#restore').hidden = !project.hasPrevious
  $('#restore').onclick = () => {
    $('#library').close()
    replace(null)
  }
  $('#locale').disabled = false
  $('#locale').onchange = run(async () => {
    document.body.inert = true
    try {
      await project.flush()
      localStorage.setItem('auto-typst.locale', $('#locale').value)
      internalReload = true
      location.reload()
    } catch (e) {
      document.body.inert = false
      $('#locale').value = locale
      replace()
      $('#backup-error').textContent = e.message
    }
  })
  setupGallery(project, replace, compile)
  $('#zip').onchange = run(async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (file) replace(await unpack(file), file.name.replace(/\.zip$/i, ''))
  })
  $('#new').onclick = () =>
    replace(new Map([['main.typ', encode(blankProject(locale))]]))
  setupMove(project, ui, log, switchDocument)
  ui.create = create
  ui.remove = (path, folder) => {
    const paths = [...project.files.keys()].filter((p) =>
      folder ? p.startsWith(path + '/') : p === path,
    )
    const dialog = $('#delete-path')
    $('#delete-target').textContent = path + (folder ? '/' : '')
    $('#delete-count').textContent = t('Archivos') + ' · ' + paths.length
    $('#delete-confirm').onclick = run(async () => {
      if (!dialog.open || dialog.inert) return
      dialog.inert = true
      try {
        await project.remove(path, folder, paths)
        if (paths.includes(log.path)) log.removed()
        for (const path of paths)
          localStorage.removeItem(
            'auto-typst.dictionary.' + project.id + '.' + path,
          )
        ui.forget(paths)
        ui.tree()
        if (!$('#entrypoint').value) $('#entrypoint').value = 'main.typ'
        switchDocument()
      } finally {
        dialog.inert = false
        dialog.close()
      }
    })
    dialog.showModal()
  }
  $('#add-folder').onclick = () => create(true, folderTarget())
  $('#add').onclick = () => create(false, folderTarget())
  function create(folder, parent = '') {
    $('#create-form').reset()
    $('#create-title').textContent = t(
      folder ? 'Nueva carpeta' : 'Nuevo archivo',
    )
    $('#folder-field').hidden = !folder
    $('#folder-name').required = folder
    $('#path').required = !folder
    $('#path').placeholder = folder
      ? t('Primer archivo (opcional)')
      : 'capitulos/tema2.typ'
    $('#create-form .primary').textContent = t(
      folder ? 'Nueva carpeta' : 'Crear archivo',
    )
    const field = folder ? $('#folder-name') : $('#path')
    field.value = parent ? parent + '/' : ''
    $('#link').closest('label').hidden = folder
    $('#path').oninput = () => {
      $('#link').closest('label').hidden = folder && !$('#path').value.trim()
    }
    $('#path-error').textContent = ''
    $('#create').showModal()
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }
  $('#create-form').onsubmit = async (e) => {
    e.preventDefault()
    try {
      let path = $('#path').value.trim()
      if (!$('#folder-field').hidden) {
        const name = $('#folder-name').value.trim()
        validatePath(name)
        if (
          project.files.folders.has(name) ||
          [...project.files.keys()].some(
            (p) => p === name || p.startsWith(name + '/'),
          )
        )
          throw Error(t('Ruta inválida o duplicada'))
        if (!path) {
          await project.mkdir(name)
          revision++
          ui.tree()
          $('#create').close()
          return
        }
      }
      if (!path.endsWith('.typ')) path += '.typ'
      if (!$('#folder-field').hidden)
        path = $('#folder-name').value.trim() + '/' + path
      validatePath(path)
      if (
        path.split('/').pop() === '.typ' ||
        project.files.has(path) ||
        /[\r\n"]/.test(path)
      )
        throw Error(t('Ruta inválida o duplicada'))
      if (
        [...project.files.keys()].some(
          (p) => path.startsWith(p + '/') || p.startsWith(path + '/'),
        )
      )
        throw Error(t('La ruta coincide con un archivo o carpeta existente'))
      revision++
      await project.create(path, encode(''))
      ui.tree()
      if ($('#link').checked) include(path)
      ui.open(path)
      $('#create').close()
      ui.editor.focus()
      await render()
    } catch (error) {
      if ($('#create').open) $('#path-error').textContent = error.message
      else report(error)
    }
  }
}
async function showExample() {
  const initial = await seedPreview
  if (
    initial &&
    !revision &&
    !$('#preview').childElementCount &&
    !$('#right').hidden
  )
    preview(initial.default)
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
  ui = setup(project, change, report, include, compile)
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
    if ($('#right').hidden) $('[data-panel=right]').click()
    if (entrypoint() === path) return
    $('#entrypoint').value = path
    switchDocument()
  }
  const tree = ui.tree
  ui.tree = () => {
    tree()
    refreshEntries()
  }
  refreshEntries()
  $('#entrypoint').onchange = switchDocument
  toolbar(ui, project, compile)
  layout(() => render().catch(report), ui)
  studioShell()
  setupSession()
  await files()
  ui.applyDraft = (drafts, focus, svg) => {
    const restore = ui.stage(drafts, focus)
    staged = true
    renderId++
    const scroll = $('#paper').scrollTop
    if (svg) preview(svg)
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
