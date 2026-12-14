import { library } from '../ai/library.js'
import { t } from '../i18n.js'
import { charts, sampleCSV } from './charts.js'
import { encode } from '../fs/opfs-manager.js'

const $ = (id) => document.getElementById(id)
export function setupCharts(ui, project, edit) {
  const dialog = $('chart-dialog')
  const source = $('chart-source')
  const upload = $('chart-upload')
  const error = $('chart-error')
  const samples = new Map()
  for (const entry of library) {
    if (['cetz', 'lilaq'].includes(entry.name)) continue
    samples.set(entry.label, entry.code)
    const button = document.createElement('button')
    button.dataset.chart = entry.label
    const img = document.createElement('img')
    img.alt = ''
    img.loading = 'lazy'
    img.src = 'examples/' + entry.name + '.webp'
    const note = document.createElement('small')
    note.textContent = entry.name
    button.append(img, t(entry.label), note)
    $('library-charts').append(button)
  }
  $('insert-chart').onclick = () => {
    error.textContent = ''
    upload.value = ''
    source.replaceChildren(new Option(t('Datos de ejemplo'), ''))
    for (const path of project.files.keys()) {
      if (/\.csv$/i.test(path)) source.add(new Option(path, path))
    }
    source.add(new Option(t('Subir CSV…'), '/'))
    source.onchange()
    dialog.showModal()
  }
  source.onchange = () => {
    upload.hidden = source.value !== '/'
    error.textContent = ''
  }
  async function csvPath() {
    if (source.value && source.value !== '/') return source.value
    const file = source.value === '/' ? upload.files[0] : null
    if (file === undefined) throw Error(t('Elige un archivo CSV.'))
    const bytes = file
      ? new Uint8Array(await file.arrayBuffer())
      : encode(sampleCSV)
    const base =
      'datos/' +
      (file?.name.replace(/\.csv$/i, '').replace(/[^\p{L}\p{N}_-]/gu, '-') ||
        'serie')
    let path = base + '.csv'
    let suffix = 2
    while (project.files.has(path)) path = base + '-' + suffix++ + '.csv'
    await project.create(path, bytes)
    ui.tree()
    return path
  }
  for (const button of dialog.querySelectorAll('[data-chart]')) {
    button.onclick = async () => {
      dialog.inert = true
      dialog.oncancel = (e) => e.preventDefault()
      try {
        const name = button.dataset.chart
        const path = name === 'Datos CSV' ? await csvPath() : undefined
        const code = samples.get(name) ?? charts(path)[name]
        dialog.close()
        edit(ui.editor.getSelection().collapseToEnd(), '\n\n' + code + '\n\n')
      } catch (e) {
        error.textContent = e.message
      } finally {
        dialog.inert = false
        dialog.oncancel = null
      }
    }
  }
}
