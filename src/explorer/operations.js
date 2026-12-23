import { setupMove } from './move.js'
import { validateAdditions } from '../fs/paths.js'
import { encode } from '../fs/opfs-manager.js'
import { t } from '../i18n.js'
const $ = (s) => document.querySelector(s)
export function setupFiles({
  project,
  state,
  ui,
  log,
  switchDocument,
  run,
  report,
  render,
  changed,
  include,
}) {
  let prefix = ''
  ui.upload = (folder = '') => {
    prefix = folder ? folder + '/' : ''
    $('#uploads').click()
  }
  function folderTarget() {
    return state.folder
  }
  $('#files').addEventListener('click', (e) => {
    if (e.target.closest('.file-action')) return
    const selected = e.target.closest('summary')
    state.chooseFolder(selected?.dataset.folder ?? '')
    for (const node of document.querySelectorAll('#files summary'))
      node.classList.toggle('chosen', node === selected)
  })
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

    const paths = uploads.map((file) => base + file.name)
    validateAdditions(project.files.keys(), project.files.folders, paths)
    const batch = new Map()
    for (const file of uploads)
      batch.set(base + file.name, new Uint8Array(await file.arrayBuffer()))
    await project.createMany(batch)
    changed()
    ui.tree()
    if ($('#tree').hidden) $('[data-panel=tree]').click()
    await render()
  })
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
        ui.forgetReading(paths)
        ui.forget(paths)
        ui.tree()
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

        validateAdditions(project.files.keys(), project.files.folders, [name])
        if (!path) {
          await project.mkdir(name)
          changed()
          ui.tree()
          $('#create').close()
          return
        }
      }
      if (!path.endsWith('.typ')) path += '.typ'
      if (!$('#folder-field').hidden)
        path = $('#folder-name').value.trim() + '/' + path
      if (path.split('/').pop() === '.typ' || /[\r\n"]/.test(path))
        throw Error(t('Ruta inválida o duplicada'))
      await project.create(path, encode(''))
      changed()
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
