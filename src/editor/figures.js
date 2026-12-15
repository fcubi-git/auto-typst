import { t } from '../i18n.js'

const $ = (id) => document.getElementById(id)
const supplement = (kind) => t(kind === 'table' ? 'Tabla' : 'Figura')

export function outlineSource(images, tables) {
  return ['image', 'table']
    .filter((kind) => (kind === 'image' ? images : tables))
    .map((kind) => {
      const title = t(
        kind === 'image' ? 'Índice de figuras' : 'Índice de tablas',
      )
      return (
        '#outline(target: figure.where(kind: ' +
        kind +
        '), title: [' +
        title +
        '])'
      )
    })
    .join('\n\n')
}

export function figureSource(
  kind,
  source,
  { position, width, caption, number, outlined },
) {
  // Constrain the figure itself so Typst centers the caption under its content.
  let body = source
  if (number) {
    body = [
      '#figure(',
      '  ' + source.slice(1).replaceAll('\n', '\n  ') + ',',
      '  kind: ' + kind + ',',
      '  supplement: [' + supplement(kind) + '],',
      caption
        ? '  caption: [#text(' + JSON.stringify(caption) + ')],'
        : '  caption: figure.caption(separator: [], []),',
      ...(outlined ? [] : ['  outlined: false,']),
      ')',
    ].join('\n')
  } else if (caption) {
    body += '\n#align(center, text(' + JSON.stringify(caption) + '))'
  }
  if (kind === 'table' && number)
    body = '#show figure: set block(breakable: true)\n' + body
  if (kind === 'table' || number || caption) {
    body =
      '#block(width: ' +
      width +
      '%, breakable: ' +
      (kind === 'table') +
      ')[\n' +
      body +
      '\n]'
  }
  return '\n\n#align(' + position + ')[\n' + body + '\n]\n\n'
}

export function setupFormat(kind, update) {
  const form = $(kind + '-form')
  const field = (suffix) => $(kind + '-' + suffix)
  const sample = form.querySelector('.caption-sample')
  function read() {
    return {
      width: field('width').valueAsNumber,
      position: form.elements.position.value,
      caption: field('caption').value.trim(),
      number: field('number').checked,
      outlined: field('outlined').checked,
    }
  }
  function refresh() {
    const options = read()
    field('outlined').disabled = !options.number
    const prefix = options.number ? supplement(kind) + ' …' : ''
    sample.hidden = !prefix && !options.caption
    sample.textContent = [prefix, options.caption].filter(Boolean).join(': ')
    update(options)
  }
  form.addEventListener('input', refresh)
  return { read, refresh }
}

export function setupOutlines(editor, edit) {
  const dialog = $('outlines-dialog')
  const form = $('outlines-form')
  const content = () =>
    outlineSource($('index-images').checked, $('index-tables').checked)
  form.oninput = () => (form.querySelector('.primary').disabled = !content())
  $('insert-outlines').onclick = () => dialog.showModal()
  form.onsubmit = (event) => {
    event.preventDefault()
    if (!content()) return
    dialog.close()
    edit(editor.getSelection().collapseToEnd(), '\n\n' + content() + '\n\n')
  }
}
