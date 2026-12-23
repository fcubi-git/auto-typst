import { setupLibrary } from './fs/library.js'
import { setupGallery } from './gallery.js'
import { setupGithub } from './github/ui.js'
import { locale, t } from './i18n.js'
import { blankProject } from './templates.js'
import { unpack, pack, download } from './fs/zip-io.js'
import { encode } from './fs/opfs-manager.js'
const $ = (s) => document.querySelector(s)
export async function projectDialogs({ project, compile, run, reload }) {
  $('#export').onclick = run(async () =>
    download('proyecto.zip', await pack(project.files)),
  )
  $('#load').onclick = () => $('#zip').click()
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
      reload()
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
}
