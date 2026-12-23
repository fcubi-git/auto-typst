import { t } from '../i18n.js'
import { setupSync } from './preview-sync.js'
const $ = (id) => document.getElementById(id)
const paper = $('paper')
const thumbs = $('thumbnails')
const scale = $('scale')
let pages = [],
  geometry = [],
  current = 0,
  width = 596,
  height = 842,
  factor = 1
let key,
  anchor,
  timer,
  updateSync,
  temporary = false

export function setupReader(project, ui, entrypoint, compile) {
  updateSync = setupSync(ui, entrypoint, () => {
    const files = new Map(project.files)
    for (const [path, model] of ui.models) files.set(path, model.getValue())
    return compile(files, 'regions', entrypoint())
  })
  selectDocument(project.id, entrypoint())
  ui.forgetReading = (paths) => {
    for (const path of paths) {
      const removed = readingKey(project.id, path)
      if (key === removed) key = null
      localStorage.removeItem(removed)
    }
  }
  ui.moveReading = (moved) => {
    save()
    for (const [from, to] of moved) {
      const old = readingKey(project.id, from)
      const state = localStorage.getItem(old)
      if (state) localStorage.setItem(readingKey(project.id, to), state)
      localStorage.removeItem(old)
    }
    key = null
  }
}
export function invalidateSync() {
  updateSync?.(null)
}
const readingKey = (project, path) =>
  'auto-typst.reading.' + project + '.' + path
export function selectDocument(project, path) {
  save()
  clearTimeout(timer)
  key = readingKey(project, path)
  temporary = false
  invalidateSync()
  pages = []
  geometry = []
  closeNumber()
  $('preview').replaceChildren()
  thumbs.replaceChildren()
  indicator(0)
  try {
    anchor = JSON.parse(localStorage.getItem(key))
  } catch {
    anchor = null
  }
  chooseScale(anchor?.scale ?? 'width')
  toggleThumbs(!!anchor?.thumbs)
}
// SVG roots have no offsetTop. Measure once per layout, relative to the
// preview rather than the viewport, then binary-search when scrolling.
function pageAt(y) {
  let lo = 0,
    hi = geometry.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (geometry[mid].top <= y) lo = mid + 1
    else hi = mid
  }
  return Math.max(0, lo - 1)
}
function position() {
  if (!geometry.length || !paper.clientWidth || temporary) return anchor
  const i = pageAt(paper.scrollTop + 1)
  const sheet = geometry[i]
  return {
    active: current,
    page: i,
    offset: (paper.scrollTop - sheet.top) / Math.max(1, sheet.height),
    x: paper.scrollLeft / Math.max(1, paper.scrollWidth),
    scale: scale.value,
    thumbs: !thumbs.hidden,
  }
}
function save() {
  if (!key || temporary || !pages.length || !paper.clientWidth) return
  anchor = position()
  try {
    localStorage.setItem(key, JSON.stringify(anchor))
  } catch {
    // Storage may be full. Keep the current reading anchor in memory.
    console.warn('Auto Typst: no se pudo guardar la posición de lectura.')
  }
}
window.addEventListener('pagehide', save)
function remember() {
  if (temporary || !pages.length || !paper.clientWidth) return
  anchor = position()
  clearTimeout(timer)
  timer = setTimeout(save, 180)
}
function indicator(index) {
  current = Math.max(0, Math.min(index, pages.length - 1))
  $('page').textContent = pages.length
    ? current + 1 + ' / ' + pages.length
    : '– / –'
  $('page').disabled = !pages.length
  $('prev').disabled = current === 0
  $('next').disabled = current >= pages.length - 1
  const selected = thumbs.children[current]
  if (selected && !selected.hasAttribute('aria-current')) {
    thumbs.querySelector('[aria-current]')?.removeAttribute('aria-current')
    selected.setAttribute('aria-current', 'page')
    if (
      selected.offsetTop < thumbs.scrollTop ||
      selected.offsetTop + selected.offsetHeight >
        thumbs.scrollTop + thumbs.clientHeight
    )
      thumbs.scrollTop =
        selected.offsetTop - (thumbs.clientHeight - selected.offsetHeight) / 2
    if (
      selected.offsetLeft < thumbs.scrollLeft ||
      selected.offsetLeft + selected.offsetWidth >
        thumbs.scrollLeft + thumbs.clientWidth
    )
      thumbs.scrollLeft =
        selected.offsetLeft - (thumbs.clientWidth - selected.offsetWidth) / 2
  }
}
function go(index) {
  indicator(index)
  const sheet = geometry[current]
  if (sheet) paper.scrollTop = sheet.top
  remember()
}
function visible() {
  if (!geometry.length) return
  const top = paper.scrollTop
  const bottom = top + paper.clientHeight
  const sheet = geometry[current]
  if (sheet && sheet.top >= top - 1 && sheet.top + sheet.height <= bottom + 1)
    return
  const atEnd = top > 0 && bottom >= paper.scrollHeight - 1
  indicator(atEnd ? pages.length - 1 : top < 1 ? 0 : pageAt((top + bottom) / 2))
}
function resize() {
  if (!pages.length || !paper.clientWidth) return
  const padding = parseFloat(getComputedStyle(paper).paddingLeft) * 2
  const available = Math.max(1, paper.clientWidth - padding) / width
  factor =
    scale.value === 'width'
      ? available
      : scale.value === 'fit'
        ? Math.min(
            available,
            Math.max(1, paper.clientHeight - padding) / height,
          )
        : ((parseFloat(scale.value) / 100) * 96) / 72
  for (const sheet of pages)
    sheet.style.width = sheet.getAttribute('width') * factor + 'px'
  const origin = $('preview').getBoundingClientRect().top
  geometry = pages.map((page) => {
    const rect = page.getBoundingClientRect()
    return { top: rect.top - origin, height: rect.height }
  })
  if (Number.isInteger(anchor?.active)) indicator(anchor.active)
  const sheet = geometry[Math.min(anchor?.page ?? 0, pages.length - 1)]
  if (sheet) {
    paper.scrollTop = sheet.top + (anchor?.offset ?? 0) * sheet.height
    paper.scrollLeft = (anchor?.x ?? 0) * paper.scrollWidth
  }
  visible()
  remember()
}
function chooseScale(value) {
  if (![...scale.options].some((o) => o.value === value)) {
    if (
      !/^\d{2,3}%$/.test(value) ||
      parseInt(value) < 25 ||
      parseInt(value) > 300
    )
      value = 'width'
    else scale.add(new Option(value, value))
  }
  scale.value = value
}
function zoom(step) {
  const percent = Math.max(
    25,
    Math.min(300, Math.round((factor * 75) / 10) * 10 + step),
  )
  chooseScale(percent + '%')
  scale.onchange()
}
scale.onchange = () => {
  anchor = position()
  resize()
}
$('minus').onclick = () => zoom(-10)
$('plus').onclick = () => zoom(10)
$('prev').onclick = () => go(current - 1)
$('next').onclick = () => go(current + 1)
const number = $('page-number')
$('page').onclick = () => {
  number.max = pages.length
  number.value = current + 1
  $('page').hidden = true
  number.hidden = false
  number.focus()
  number.select()
}
function closeNumber() {
  number.hidden = true
  $('page').hidden = false
}
number.onblur = closeNumber
number.onkeydown = (e) => {
  if (e.key !== 'Enter' && e.key !== 'Escape') return
  e.preventDefault()
  if (e.key === 'Enter') {
    if (!number.reportValidity()) return
    go(number.valueAsNumber - 1)
  }
  closeNumber()
  $('page').focus()
}
paper.onscroll = () => {
  if (pages.length && paper.clientWidth) {
    visible()
    remember()
  }
}
new ResizeObserver(resize).observe(paper)

function drawThumbs() {
  thumbs.replaceChildren()
  if (thumbs.hidden) return
  const ns = 'http://www.w3.org/2000/svg'
  pages.forEach((sheet, i) => {
    const button = document.createElement('button')
    button.title = t('Página ') + (i + 1)
    button.setAttribute('aria-label', button.title)
    const miniature = document.createElementNS(ns, 'svg')
    miniature.setAttribute('viewBox', sheet.getAttribute('viewBox'))
    miniature.setAttribute('aria-hidden', 'true')
    // Reference the sanitized page group. No duplicate images or glyphs.
    const use = document.createElementNS(ns, 'use')
    use.setAttribute('href', '#' + sheet.firstElementChild.id)
    miniature.append(use)
    button.append(miniature, String(i + 1))
    button.onclick = () => go(i)
    thumbs.append(button)
  })
  indicator(current)
}
function toggleThumbs(show) {
  thumbs.hidden = !show
  $('show-thumbs').setAttribute('aria-pressed', String(show))
  drawThumbs()
  resize()
}
$('show-thumbs').onclick = () => toggleThumbs(thumbs.hidden)

// Keep one shared glyph dictionary. Each page has its own viewBox and paper size.
export function preview(svg, { draft = false, seed = false } = {}) {
  const template = document.createElement('template')
  template.innerHTML = svg
  const root = template.content.querySelector('svg')
  if (!root) throw Error('Typst no devolvió un SVG válido')
  const runs = Array.from(root.querySelectorAll('.tsel'), (span) => ({
    node: span.closest('.typst-text'),
    text: span.textContent,
  })).filter((run) => run.node)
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
  anchor = position()
  geometry = []
  temporary = draft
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
    group.id = 'preview-page-' + i
    sheet.append(group)
    return sheet
  })
  root.setAttribute('class', 'resources')
  root.removeAttribute('style')
  $('preview').replaceChildren(root, ...pages)
  $('loading').hidden = true
  width = Math.max(...pages.map((s) => Number(s.getAttribute('width'))))
  height = Math.max(...pages.map((s) => Number(s.getAttribute('height'))))
  drawThumbs()
  resize()
  updateSync?.(draft || seed ? null : runs)
}
