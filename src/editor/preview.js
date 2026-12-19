import { t } from '../i18n.js'
const $ = (id) => document.getElementById(id)
const paper = $('paper')
let pages = [],
  current = 0,
  width = 596,
  height = 842,
  factor = 1

function indicator(index) {
  current = Math.max(0, Math.min(index, pages.length - 1))
  $('page').textContent = pages.length
    ? current + 1 + ' / ' + pages.length
    : '– / –'
  $('prev').disabled = current === 0
  $('next').disabled = current >= pages.length - 1
}
function go(index) {
  indicator(index)
  const sheet = pages[current]
  if (sheet) paper.scrollTop = sheet.offsetTop
}
function resize() {
  if (!pages.length || !paper.clientWidth) return
  const padding = parseFloat(getComputedStyle(paper).paddingLeft) * 2
  const scale = $('scale').value
  const available = (paper.clientWidth - padding) / width
  factor =
    scale === 'width'
      ? available
      : scale === 'fit'
        ? Math.min(available, (paper.clientHeight - padding) / height)
        : ((parseFloat(scale) / 100) * 96) / 72
  for (const sheet of pages)
    sheet.style.width = sheet.getAttribute('width') * factor + 'px'
}
function zoom(step) {
  const percent = Math.max(
    25,
    Math.min(300, Math.round((factor * 75) / 10) * 10 + step),
  )
  const value = percent + '%'
  const select = $('scale')
  if (![...select.options].some((o) => o.value === value))
    select.add(new Option(value, value))
  select.value = value
  select.onchange()
}
$('scale').onchange = () => {
  resize()
  go(current)
}
$('minus').onclick = () => zoom(-10)
$('plus').onclick = () => zoom(10)
$('prev').onclick = () => go(current - 1)
$('next').onclick = () => go(current + 1)
paper.onscroll = () => {
  const mid = paper.scrollTop + paper.clientHeight / 2
  const index = pages.findIndex(
    (sheet) => sheet.offsetTop + sheet.clientHeight > mid,
  )
  indicator(index < 0 ? pages.length - 1 : index)
}
new ResizeObserver(resize).observe(paper)

// Keep one shared glyph dictionary. Each page has its own viewBox and paper size.
export function preview(svg) {
  const template = document.createElement('template')
  template.innerHTML = svg
  const root = template.content.querySelector('svg')
  if (!root) throw Error('Typst no devolvió un SVG válido')
  root.querySelectorAll('script,foreignObject').forEach((el) => el.remove())
  // Document content must not execute code in the origin holding credentials.
  for (const node of [root, ...root.querySelectorAll('*')]) {
    for (const attr of node.getAttributeNames()) {
      if (/^on/i.test(attr)) node.removeAttribute(attr)
    }
  }
  root.querySelectorAll('a').forEach((el) => el.replaceWith(...el.childNodes))
  root.querySelectorAll('style').forEach((style) => {
    if (style.textContent.includes('.tsel')) style.remove()
  })
  const scroll = paper.scrollTop
  const prevCount = pages.length
  pages = [...root.querySelectorAll('.typst-page')].map((group, i) => {
    const sheet = root.cloneNode(false)
    const { pageWidth: w, pageHeight: h } = group.dataset
    group.removeAttribute('transform')
    sheet.removeAttribute('style')
    sheet.setAttribute('class', 'sheet')
    sheet.setAttribute('aria-label', t('Página ') + (i + 1))
    sheet.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
    sheet.setAttribute('width', w)
    sheet.setAttribute('height', h)
    sheet.append(group)
    return sheet
  })
  root.setAttribute('class', 'resources')
  root.removeAttribute('style')
  $('preview').replaceChildren(root, ...pages)
  $('loading').hidden = true
  width = Math.max(...pages.map((s) => Number(s.getAttribute('width'))))
  height = Math.max(...pages.map((s) => Number(s.getAttribute('height'))))
  resize()
  if (prevCount && pages.length > prevCount && current === prevCount - 1)
    go(pages.length - 1)
  else {
    paper.scrollTop = scroll
    indicator(current)
  }
}
