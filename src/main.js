import { setupSession, warnOnExit } from './session.js'
import { setupGithub } from './github/ui.js'
import { locale, t, translatePage } from './i18n.js'
import { templates } from './templates.js'
import './styles.css'
import './editor/icons.js'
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
translatePage()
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
  pdfExport,
  ui,
  timer,
  revision = 0,
  renderId = 0

async function render() {
  const id = ++renderId
  const mode = $('#right').hidden ? 'check' : 'svg'
  const start = performance.now()
  const version = revision
  const snapshot = new Map(project.files)
  const { svg, ok, diagnostics } = await compile(snapshot, mode)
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
  const model = ui.models.get('main.typ')
  const directive = '#include ' + JSON.stringify(path)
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
  ui.open('main.typ')
  const pos = model.getPositionAt(model.getValue().indexOf(directive))
  ui.editor.setPosition(pos)
  ui.editor.revealLineInCenter(pos.lineNumber)
}

function files() {
  $('#a4').onclick = () => {
    ui.open('main.typ')
    const model = ui.editor.getModel()
    const source = model.getValue()
    // Replace the old demo dimensions, leaving all other page options intact.
    const setup = '#set page(paper: "a4")'
    let next = source.replace(legacyPage, pageSetup)
    if (next === source) {
      const first = /^#set page\(([^()\n]*)\)/m
      if (first.test(source)) {
        next = source.replace(first, (_, options) => {
          const extra = options
            .split(',')
            .map((p) => p.trim())
            .filter(
              (p) => p && !/^(?:width|height|paper|flipped)\s*:|^"/.test(p),
            )
          return '#set page(' + ['paper: "a4"', ...extra].join(', ') + ')'
        })
      } else if (!source.includes('#set page(')) next = setup + '\n' + source
      else
        return alert(
          'La página tiene una configuración personalizada. Edita #set page en main.typ para cambiarla.',
        )
    }
    if (source === next) return
    ui.editor.pushUndoStop()
    ui.editor.executeEdits('a4', [
      { range: model.getFullModelRange(), text: next },
    ])
    ui.editor.pushUndoStop()
  }
  const menu = $('#menu')
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) || e.target.closest('#menu button'))
      menu.open = false
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') menu.open = false
  })
  $('#export').onclick = run(async () =>
    download('proyecto.zip', await pack(project.files)),
  )
  pdfExport = setupPdf(project, compile, ui, () => revision)
  $('#load').onclick = () => $('#zip').click()
  let incoming
  const protect = $('#protect')
  function replace(next) {
    if (next && !next.has('main.typ'))
      throw Error(t('Falta main.typ en la raíz'))
    incoming = next
    $('#warning').hidden = $('#proceed').hidden = next === undefined
    $('#backup-error').textContent = ''
    protect.showModal()
  }
  $('#saved').onclick = () => replace()
  $('#backup').onclick = async () => {
    $('#proceed').disabled = true
    try {
      download('auto-typst.zip', await pack(new Map(project.files)))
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
      await project.replace(incoming)
      internalReload = true
      location.reload()
    } catch (e) {
      protect.inert = false
      protect.oncancel = null
      $('#backup-error').textContent = e.message
    }
  }
  $('#restore').hidden = !project.hasPrevious
  $('#restore').onclick = () => replace(null)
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
  $('#templates').onclick = async () => {
    $('#gallery').showModal()
    if ($('#cards').children.length) return
    for (const { name, files } of templates(locale)) {
      const button = document.createElement('button')
      const img = document.createElement('img')
      img.alt = ''
      button.append(img, name)
      $('#cards').append(button)
      const next = new Map(
        [...files].map(([path, text]) => [path, encode(text)]),
      )
      button.onclick = () => {
        $('#gallery').close()
        replace(next)
      }
      compile(next, 'svg')
        .then(({ svg }) => {
          if (!svg) return
          // The renderer emits HTML-compatible SVG, including non-XML text spans.
          const fragment = document.createElement('template')
          fragment.innerHTML = svg
          const root = fragment.content.querySelector('svg')
          root
            .querySelectorAll('script,foreignObject')
            .forEach((el) => el.remove())
          root.setAttribute('fill', 'none')
          const xml = new XMLSerializer().serializeToString(root)
          const url = URL.createObjectURL(
            new Blob([xml], { type: 'image/svg+xml' }),
          )
          img.onload = img.onerror = () => URL.revokeObjectURL(url)
          img.src = url
        })
        .catch(console.warn)
    }
  }
  $('#zip').onchange = run(async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (file) await replace(await unpack(file))
  })
  $('#new').onclick = run(() =>
    replace(
      new Map([
        [
          'main.typ',
          encode(
            pageSetup +
              '\n#set text(lang: "' +
              (locale === 'va' ? 'ca' : locale) +
              '")\n\n= ' +
              t('Nuevo documento') +
              '\n',
          ),
        ],
      ]),
    ),
  )
  $('#new-file').onclick = $('#add').onclick = () => {
    $('#create-form').reset()
    $('#path-error').textContent = ''
    $('#create').showModal()
  }
  $('#create-form').onsubmit = async (e) => {
    e.preventDefault()
    try {
      let path = $('#path').value.trim()
      if (!path.endsWith('.typ')) path += '.typ'
      validatePath(path)
      if (path === '.typ' || project.files.has(path) || /[\r\n"]/.test(path))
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
  if (
    import.meta.env.PROD &&
    project.files.size === example.size &&
    [...example].every(
      ([p, s]) => project.files.has(p) && decode(project.files.get(p)) === s,
    )
  ) {
    showExample().catch(report)
  }
  const { setup } = await editorModule
  ui = setup(project, change, report, include)
  toolbar(ui, project)
  layout(() => render().catch(report))
  files()
  setupSession()
  chat(ui, project, compile, () => revision)
  setupGithub(project)
  document.querySelectorAll('[data-start]').forEach((el) => (el.inert = false))
  $('#version').textContent = 'WASM 0.7.0'
  $('#saved').textContent = t('Guardado local')
  await render()
}
function change(path, text) {
  pdfExport.onChange()
  const version = ++revision
  $('#saved').textContent = t('Guardando…')
  project
    .save(path, encode(text))
    .then(() => {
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
