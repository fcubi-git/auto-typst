const $ = (id) => document.getElementById(id)
let page = 0,
  zoom = 100
function show() {
  const svg = $('preview').querySelector('svg')
  const pages = [...$('preview').querySelectorAll('.typst-page')]
  page = Math.max(0, Math.min(pages.length - 1, page))
  $('page').textContent = pages.length
    ? page + 1 + ' / ' + pages.length
    : 'Sin vista'
  $('prev').disabled = page === 0
  $('next').disabled = page >= pages.length - 1
  $('scale').textContent = zoom + '%'
  $('preview').style.width = zoom + '%'
  pages.forEach((g, i) => {
    g.style.display = i === page ? '' : 'none'
    if (i === page) {
      g.removeAttribute('transform')
      const { pageWidth: w, pageHeight: h } = g.dataset
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
      svg.setAttribute('width', w)
      svg.setAttribute('height', h)
    }
  })
}
$('prev').onclick = () => {
  page--
  show()
}
$('next').onclick = () => {
  page++
  show()
}
$('minus').onclick = () => {
  zoom = Math.max(40, zoom - 10)
  show()
}
$('plus').onclick = () => {
  zoom = Math.min(300, zoom + 10)
  show()
}
export function preview(svg) {
  const fragment = document.createElement('template')
  fragment.innerHTML = svg || ''
  fragment.content
    .querySelectorAll('script,foreignObject')
    .forEach((el) => el.remove())
  for (const a of fragment.content.querySelectorAll('a'))
    a.replaceWith(...a.childNodes)
  $('preview').replaceChildren(fragment.content)
  show()
}
