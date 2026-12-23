export function showSvg(img, svg) {
  // The renderer emits HTML-compatible SVG, including non-XML text spans.
  const fragment = document.createElement('template')
  fragment.innerHTML = svg
  const root = fragment.content.querySelector('svg')
  root.querySelectorAll('script,foreignObject').forEach((el) => el.remove())
  root.setAttribute('fill', 'none')
  const xml = new XMLSerializer().serializeToString(root)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
  img.onload = img.onerror = () => URL.revokeObjectURL(url)
  img.src = url
}
