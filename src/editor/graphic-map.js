// SVG coordinates are local to each page. The marked SVG stays in an inert
// template and is never displayed or used for PDF export.
function pageMatrix(node, page) {
  let matrix = new DOMMatrix()
  for (let el = node; el && el !== page; el = el.parentElement) {
    const transforms = el.transform?.baseVal
    if (!transforms) continue
    for (let i = transforms.numberOfItems - 1; i >= 0; i--)
      matrix.preMultiplySelf(transforms.getItem(i).matrix)
  }
  return matrix
}

function sameLayout(original, page) {
  if (
    original.dataset.pageWidth !== page.dataset.pageWidth ||
    original.dataset.pageHeight !== page.dataset.pageHeight
  )
    return false
  // Custom show rules for links can reflow content. Do not guess if the
  // locations of the rendered objects changed during the auxiliary pass.
  const selector = '.typst-image,.typst-text,.typst-shape'
  const before = original.querySelectorAll(selector),
    after = page.querySelectorAll(selector)
  if (before.length !== after.length) return false
  for (let i = 0; i < before.length; i++) {
    const a = pageMatrix(before[i], original),
      b = pageMatrix(after[i], page)
    if (Math.abs(a.e - b.e) > 0.1 || Math.abs(a.f - b.f) > 0.1) return false
  }
  return true
}

export function graphicMap({ svg, spans, id }, sheets) {
  const boxes = new Map()
  if (!svg) return boxes
  const template = document.createElement('template')
  template.innerHTML = svg
  const pages = template.content.querySelectorAll('.typst-page')
  if (pages.length !== sheets.length) return boxes
  pages.forEach((page, i) => {
    const sheet = sheets[i]
    const links = page.querySelectorAll('a')
    if (!links.length || !sameLayout(sheet.firstElementChild, page)) return
    const entries = []
    for (const link of links) {
      const url = link.getAttribute('xlink:href') || link.getAttribute('href')
      const rect = link.querySelector('rect')
      if (!url?.startsWith(id) || !rect) continue
      const span = spans[Number(url.slice(id.length))]
      if (!span) continue
      const inverse = pageMatrix(rect, page).inverse()
      const width = Number(rect.getAttribute('width')),
        height = Number(rect.getAttribute('height'))
      entries.push({ span, inverse, width, height })
    }
    boxes.set(sheet, entries)
  })
  return boxes
}

export function graphicAt(entries, point) {
  if (!entries) return
  let nearest,
    distance = 2
  for (const { span, inverse, width, height } of entries) {
    const { x, y } = point.matrixTransform(inverse)
    // Inline maths can have separate rectangles for each glyph.
    const gap = Math.max(-x, -y, x - width, y - height, 0)
    if (gap < distance) {
      distance = gap
      nearest = span
      if (!gap) break
    }
  }
  return nearest
}
