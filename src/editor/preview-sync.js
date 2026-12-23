import { graphicMap, graphicAt } from './graphic-map.js'
import { t } from '../i18n.js'
import { previewMap } from './preview-map.js'
const $ = (id) => document.getElementById(id)

export function setupSync(ui, entrypoint, compileRegions) {
  let map,
    runs,
    pending = false,
    timer,
    highlight
  const paper = $('paper')
  const sync = $('locate')
  const status = $('sync-notice')
  function notify(message) {
    clearTimeout(timer)
    status.textContent = t(message)
    status.hidden = false
    timer = setTimeout(() => (status.hidden = true), 3200)
  }
  function index() {
    if (!runs || document.body.classList.contains('reviewing')) return
    return (map ??= previewMap(
      entrypoint(),
      (path) => ui.models.get(path)?.getValue(),
      runs,
    ))
  }
  function locate() {
    if ($('right').hidden) {
      pending = true
      document.querySelector('[data-panel=right]').click()
      return
    }
    const model = ui.editor.getModel(),
      pos = ui.editor.getPosition()
    if (!model || !pos) return
    const start = model.getOffsetAt({ lineNumber: pos.lineNumber, column: 1 })
    const hit = index()?.atCursor(
      ui.active,
      model.getOffsetAt(pos),
      start,
      start + model.getLineLength(pos.lineNumber),
    )
    if (!hit)
      return notify('No se encontró texto de esta línea en la vista previa.')
    const origin = $('preview').getBoundingClientRect()
    const box = hit.node.getBoundingClientRect(),
      viewport = paper.getBoundingClientRect()
    paper.scrollTop +=
      box.top + box.height / 2 - viewport.top - paper.clientHeight / 2
    paper.scrollLeft +=
      box.left +
      box.width * hit.fraction -
      viewport.left -
      paper.clientWidth / 2
    status.hidden = true
    highlight?.remove()
    highlight = document.createElement('div')
    highlight.id = 'reading-mark'
    Object.assign(highlight.style, {
      left: box.left - origin.left - 2 + 'px',
      top: box.top - origin.top - 1 + 'px',
      width: box.width + 4 + 'px',
      height: box.height + 2 + 'px',
    })
    highlight.onanimationend = (e) => e.target.remove()
    $('preview').append(highlight)
  }
  sync.onclick = locate
  ui.editor.onMouseDown(({ event, target }) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      target.position &&
      event.leftButton
    ) {
      ui.editor.setPosition(target.position)
      locate()
    }
  })
  let regions,
    request = 0
  async function pick(e) {
    const sheet = e.target.closest('.sheet')
    if (!sheet || !runs || document.body.classList.contains('reviewing')) return
    const token = ++request
    const active = ui.active
    const cursor = ui.editor.getPosition()
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      sheet.getScreenCTM().inverse(),
    )
    const node = e.target.closest('.typst-text')
    const rect = node?.getBoundingClientRect()
    const sheets = paper.querySelectorAll('.sheet')
    const busy = setTimeout(() => {
      if (token === request) notify('Localizando el bloque de origen…')
    }, 250)
    let hit
    try {
      regions ??= compileRegions().then((result) => graphicMap(result, sheets))
      const boxes = await regions
      hit = graphicAt(boxes.get(sheet), point)
    } catch (error) {
      console.warn('Auto Typst: no se pudo localizar el bloque', error)
    } finally {
      clearTimeout(busy)
    }
    if (token !== request || !sheet.isConnected) return
    status.hidden = true
    if (ui.active !== active || !cursor?.equals(ui.editor.getPosition())) return
    if (!hit && e.type === 'click') return
    if (!hit && node)
      hit = index()?.atText(node, (e.clientX - rect.left) / rect.width)
    if (!hit)
      return notify('No se encontró texto de origen para este elemento.')
    if (!ui.models.has(hit.path)) return
    ui.open(hit.path)
    const model = ui.editor.getModel()
    const start = model.getPositionAt(hit.offset),
      end = model.getPositionAt(hit.end)
    ui.editor.setSelection({
      startLineNumber: start.lineNumber,
      startColumn: start.column,
      endLineNumber: end.lineNumber,
      endColumn: end.column,
    })
    ui.editor.revealPositionInCenter(start)
    ui.editor.focus()
  }
  paper.addEventListener('click', (e) => {
    if (e.detail === 1) pick(e)
  })
  paper.addEventListener('dblclick', pick)
  return function update(next) {
    request++
    regions = null
    highlight?.remove()
    status.hidden = true
    map = null
    runs = next
    sync.disabled = !runs
    if (pending && runs) {
      pending = false
      requestAnimationFrame(locate)
    }
  }
}
