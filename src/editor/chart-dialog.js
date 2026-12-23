import { chartSource, setupFormat } from './figures.js'
import { showSvg } from './svg-image.js'
import { library } from '../ai/library.js'
import { t } from '../i18n.js'
import { charts, sampleCSV } from './charts.js'
import { encode } from '../fs/opfs-manager.js'

const $ = (id) => document.getElementById(id)
export function setupCharts(ui, project, edit, compile) {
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
    if (source.value && source.value !== '/')
      return {
        path: source.value,
        bytes: project.files.get(source.value),
        existing: true,
      }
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
    return { path, bytes }
  }

  const modal = $('chart-format')
  const form = $('chart-form')
  const preview = $('chart-preview')
  const status = $('chart-status')
  const submit = $('chart-submit')
  let pending
  const format = setupFormat('chart', ({ position, width }) => {
    preview.style.width = width + '%'
    preview.style.marginInline =
      position === 'center'
        ? 'auto'
        : position === 'right'
          ? 'auto 0'
          : '0 auto'
  })

  for (const button of dialog.querySelectorAll('[data-chart]')) {
    button.onclick = async () => {
      const name = button.dataset.chart
      const request = {}
      pending = request
      form.reset()
      if (name === 'Partitura horizontal') $('chart-category').value = 'score'
      format.refresh()
      $('chart-title').textContent = t(name)
      submit.disabled = true
      preview.hidden = true
      status.classList.remove('error')
      status.textContent = t('Preparando vista previa…')
      modal.showModal()
      try {
        const data = name === 'Datos CSV' ? await csvPath() : null
        if (pending !== request || !modal.open) return
        const code = samples.get(name) ?? charts(data?.path)[name]
        // Preview in an isolated VFS, even if the user's document has errors.
        const drawing = chartSource(code, { width: 100, position: 'center' })
        const files = new Map([
          [
            'main.typ',
            encode(
              '#set page(width: 17cm, height: auto, margin: 3pt)' + drawing,
            ),
          ],
        ])
        if (data) files.set(data.path, data.bytes)
        const { svg, diagnostics } = await compile(files, 'svg')
        if (pending !== request || !modal.open) return
        if (!svg) throw Error(diagnostics.map((d) => d.message).join(' · '))
        showSvg(preview, svg)
        preview.hidden = false
        status.textContent = ''
        request.code = code
        request.data = data
        submit.disabled = false
      } catch (e) {
        if (pending !== request || !modal.open) return
        status.classList.add('error')
        status.textContent = e.message
      }
    }
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (submit.disabled || !pending?.code) return
    const { code, data } = pending
    const text = chartSource(code, format.read())
    form.inert = true
    modal.oncancel = (e) => e.preventDefault()
    try {
      if (data && !data.existing) {
        await project.create(data.path, data.bytes)
        data.existing = true
        ui.tree()
      }
      modal.close()
      dialog.close()
      edit(ui.editor.getSelection().collapseToEnd(), text)
    } catch (e) {
      status.classList.add('error')
      status.textContent = e.message
    } finally {
      form.inert = false
      modal.oncancel = null
    }
  }
}
