import { t } from '../i18n.js'

const $ = (id) => document.getElementById(id)
// The first two kinds are native Typst functions. Custom kinds are strings
// kept independent of the UI locale so chapters share the same counters.
const categories = {
  image: ['Figura', 'Índice de figuras'],
  table: ['Tabla', 'Índice de tablas'],
  chart: ['Gráfico', 'Índice de gráficos'],
  diagram: ['Esquema', 'Índice de esquemas'],
  score: ['Partitura', 'Índice de partituras'],
}
const keys = Object.keys(categories)
const supplement = (kind) => t(categories[kind][0])
const typstKind = (kind) =>
  ['image', 'table'].includes(kind) ? kind : JSON.stringify(kind)

export function outlineSource(...enabled) {
  return keys
    .filter((_, i) => enabled[i])
    .map(
      (kind) =>
        '#outline(target: figure.where(kind: ' +
        typstKind(kind) +
        '), title: [' +
        t(categories[kind][1]) +
        '])',
    )
    .join('\n\n')
}

export function chartSource(code, options) {
  // Lilaq, Scoryst, Keyle and Pintorita use the available width directly.
  // Scale fixed-coordinate diagrams proportionally and reserve the real height.
  const responsive = /@preview\/(lilaq|scoryst|keyle|pintorita):/.test(code)
  const drawing = responsive
    ? code.replace('width: 80%', 'width: 100%')
    : `#layout(size => {
  let drawing = ${code.slice(1)}
  let factor = size.width / measure(drawing).width * 100%
  scale(x: factor, y: factor, reflow: true, drawing)
})`
  return figureSource('chart', drawing, options)
}

export function figureSource(
  kind,
  source,
  {
    position,
    width,
    caption,
    number,
    outlined,
    category = kind === 'chart' ? 'image' : kind,
  },
) {
  // Constrain the figure itself so Typst centers the caption under its content.
  let body = source
  if (number) {
    body = [
      '#figure(',
      '  ' + source.slice(1).replaceAll('\n', '\n  ') + ',',
      '  kind: ' + typstKind(category) + ',',
      '  supplement: [' + supplement(category) + '],',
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
  if (kind !== 'image' || number || caption) {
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

export function mountFigureControls() {
  for (const host of document.querySelectorAll('[data-format]')) {
    const controls = $('figure-controls').content.cloneNode(true)
    for (const node of controls.querySelectorAll('[id]'))
      node.id = node.id.replace('image-', host.dataset.format + '-')
    controls.querySelector('input[type=number]').defaultValue =
      host.dataset.width
    controls.querySelector('.format-panel').append(...host.childNodes)
    host.append(controls)
  }
}

export function setupFormat(kind, update) {
  const form = $(kind + '-form')
  const field = (suffix) => $(kind + '-' + suffix)
  const category = field('category')
  const defaultCategory = kind === 'table' ? 'table' : 'image'
  for (const key of keys)
    category.add(
      new Option(
        supplement(key),
        key,
        key === defaultCategory,
        key === defaultCategory,
      ),
    )
  form.addEventListener('reset', () => {
    for (const panel of form.querySelectorAll('details')) panel.open = false
  })
  const sample = form.querySelector('.caption-sample')
  function read() {
    return {
      category: category.value,
      width: field('width').valueAsNumber,
      position: form.elements.position.value,
      caption: field('caption').value.trim(),
      number: field('number').checked,
      outlined: field('outlined').checked,
    }
  }
  function refresh() {
    const options = read()
    category.disabled = !options.number
    field('outlined').disabled = !options.number
    const prefix = options.number ? supplement(options.category) + ' …' : ''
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
  const depth = $('index-depth')
  const content = () =>
    [
      $('index-content').checked ? contentsSource(depth.value) : '',
      outlineSource(...keys.map((k) => $('index-' + k + 's').checked)),
    ]
      .filter(Boolean)
      .join('\n\n')
  form.oninput = () => {
    depth.disabled = !$('index-content').checked
    form.querySelector('.primary').disabled = !content()
  }
  $('insert-outlines').onclick = () => dialog.showModal()
  form.onsubmit = (event) => {
    event.preventDefault()
    if (!content()) return
    dialog.close()
    edit(editor.getSelection().collapseToEnd(), '\n\n' + content() + '\n\n')
  }
}

export function contentsSource(depth) {
  return (
    '#outline(title: [' +
    t('Tabla de contenido') +
    ']' +
    (depth ? ', depth: ' + depth : '') +
    ')'
  )
}
