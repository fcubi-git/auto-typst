import { t } from '../i18n.js'
const $ = (id) => document.getElementById(id)
export const isImage = (path) => /\.(?:png|jpe?g|svg)$/i.test(path)

export function imagePath(files, name) {
  const filename = name.normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu, '-')
  const base = filename.slice(0, filename.lastIndexOf('.')) || 'imagen'
  const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase()
  let path = 'imagenes/' + base + extension
  let suffix = 2
  while (files.has(path)) path = 'imagenes/' + base + '-' + suffix++ + extension
  return path
}

function raw(editor, edit, block) {
  const range = editor.getSelection()
  const value = editor.getModel().getValueInRange(range) || 'código'
  const tick = String.fromCharCode(96)
  const multiline = block || value.includes('\n')
  // Quoted raw avoids ending the span early when the input contains backticks.
  if (value.includes(tick)) {
    const raw =
      '#raw(' + JSON.stringify(value) + (multiline ? ', block: true' : '') + ')'
    edit(range, multiline ? '\n\n' + raw + '\n\n' : raw)
    return
  }
  const left = multiline ? '\n\n' + tick.repeat(3) + '\n' : tick
  const right = multiline ? '\n' + tick.repeat(3) + '\n\n' : tick
  edit(range, left + value + right, [left.length, left.length + value.length])
}

export function tableSource(rows, header) {
  const columns = Array(rows[0].length).fill('1fr').join(', ')
  const lines = rows.map((row, index) => {
    const cells = row
      .map((value) => {
        // Input is plain text, never executable Typst.
        const content = value.replace(/[\\#\[\]$*_<>@~`=+\/\-]/g, '\\$&')
        return header && index === 0 && content
          ? '[*' + content + '*]'
          : '[' + content + ']'
      })
      .join(', ')
    return header && index === 0
      ? '  table.header(' + cells + '),'
      : '  ' + cells + ','
  })
  return '#table(\n  columns: (' + columns + ',),\n' + lines.join('\n') + '\n)'
}

function setupTable(editor, edit) {
  const dialog = $('table-dialog')
  const form = $('table-form')
  const cells = $('cells')
  const header = $('header-row')
  const values = new Map()
  function grid() {
    if (!$('rows').validity.valid || !$('cols').validity.valid) return
    const columns = $('cols').valueAsNumber
    cells.style.gridTemplateColumns = 'repeat(' + columns + ',minmax(96px,1fr))'
    cells.replaceChildren()
    for (let i = 1; i <= $('rows').valueAsNumber; i++) {
      for (let j = 1; j <= columns; j++) {
        const key = i + ':' + j
        const input = document.createElement('input')
        input.setAttribute('aria-label', t('Fila ') + i + t(', columna ') + j)
        input.placeholder = header.checked && i === 1 ? t('Título ') + j : key
        input.classList.toggle('heading-cell', header.checked && i === 1)
        input.value = values.get(key) ?? ''
        input.oninput = () => values.set(key, input.value)
        cells.append(input)
      }
    }
  }
  $('insert-table').onclick = () => {
    form.reset()
    values.clear()
    grid()
    dialog.showModal()
  }
  for (const field of [$('rows'), $('cols'), header]) field.oninput = grid
  form.onsubmit = (event) => {
    event.preventDefault()
    const rows = Array.from({ length: $('rows').valueAsNumber }, (_, i) =>
      Array.from(
        { length: $('cols').valueAsNumber },
        (_, j) => values.get(i + 1 + ':' + (j + 1)) ?? '',
      ),
    )
    const text = '\n\n' + tableSource(rows, header.checked) + '\n\n'
    const empty = text.indexOf('[]') + 1
    dialog.close()
    edit(
      editor.getSelection().collapseToEnd(),
      text,
      empty ? [empty, empty] : undefined,
    )
  }
}

function setupImages(ui, project, edit) {
  const dialog = $('image-dialog')
  const form = $('image-form')
  const file = $('image-file')
  const preview = $('image-preview')
  const submit = $('image-submit')
  let path,
    url,
    serial = 0
  function clear() {
    serial++
    if (url) URL.revokeObjectURL(url)
    url = null
    path = null
    preview.hidden = true
    submit.disabled = true
    $('image-error').textContent = ''
    $('image-path').textContent = t('PNG, JPG o SVG')
  }
  async function show(pathname, blob) {
    clear()
    const id = serial
    try {
      if (!isImage(pathname))
        throw Error(t('Selecciona un archivo PNG, JPG o SVG.'))
      url = URL.createObjectURL(blob)
      preview.src = url
      await preview.decode()
      if (id !== serial) return
      preview.hidden = false
      path = pathname
      $('image-path').textContent = path
      submit.disabled = false
    } catch (error) {
      if (id === serial)
        $('image-error').textContent =
          t('No se pudo leer la imagen. ') + error.message
    }
  }
  ui.insertImage = (existing) => {
    form.reset()
    clear()
    file.disabled = !!existing
    $('upload-label').hidden = !!existing
    dialog.showModal()
    if (existing) {
      const ext = existing.split('.').pop().toLowerCase()
      const type =
        ext === 'svg'
          ? 'image/svg+xml'
          : ext === 'png'
            ? 'image/png'
            : 'image/jpeg'
      show(existing, new Blob([project.files.get(existing)], { type }))
    }
  }
  $('insert-image').onclick = () => ui.insertImage()
  file.onchange = () => {
    const chosen = file.files[0]
    if (!chosen) return clear()
    show(imagePath(project.files, chosen.name), chosen)
  }
  dialog.onclose = clear
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (!path || submit.disabled) return
    const target = path
    const width = $('image-width').valueAsNumber
    submit.disabled = true
    form.inert = true
    dialog.oncancel = (e) => e.preventDefault()
    try {
      if (!file.disabled) {
        await project.create(
          target,
          new Uint8Array(await file.files[0].arrayBuffer()),
        )
        ui.tree()
      }
      const text =
        '\n\n#image(' +
        JSON.stringify('/' + target) +
        ', width: ' +
        width +
        '%)\n\n'
      dialog.close()
      edit(ui.editor.getSelection().collapseToEnd(), text)
    } catch (error) {
      $('image-error').textContent =
        t('No se pudo insertar la imagen. ') + error.message
      submit.disabled = false
    } finally {
      form.inert = false
      dialog.oncancel = null
    }
  }
}

export function setupInsert(ui, project, edit) {
  $('inline-code').onclick = () => raw(ui.editor, edit, false)
  $('code-block').onclick = () => raw(ui.editor, edit, true)
  setupTable(ui.editor, edit)
  setupImages(ui, project, edit)
}
