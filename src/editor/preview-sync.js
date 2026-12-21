import { t } from '../i18n.js'
import { previewMap } from './preview-map.js'
const $ = (id) => document.getElementById(id)

export function setupSync(ui, entrypoint) {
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
  paper.addEventListener('dblclick', (e) => {
    const node = e.target.closest('.typst-text')
    if (!e.target.closest('.sheet')) return
    const rect = node?.getBoundingClientRect()
    const hit =
      node && index()?.atText(node, (e.clientX - rect.left) / rect.width)
    if (!hit)
      return notify('No se encontró texto de origen para este elemento.')
    status.hidden = true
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
  })
  return function update(next) {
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
