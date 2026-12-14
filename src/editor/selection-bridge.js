import { t } from '../i18n.js'
// Monaco counts UTF-16 offsets and includes the model's actual line endings.
export function selectionBridge(ui, badge, mode) {
  function target() {
    const model = ui.editor.getModel()
    const selection = ui.editor.getSelection()
    const action = mode.value
    const range =
      action === 'end'
        ? model.getFullModelRange().collapseToEnd()
        : action === 'cursor'
          ? selection.collapseToEnd()
          : action === 'file'
            ? model.getFullModelRange()
            : selection
    const start = range.getStartPosition()
    const end = range.getEndPosition()
    const position = (p) => p.lineNumber + ':' + p.column
    const label =
      ui.active +
      (action === 'file'
        ? ''
        : ' · ' +
          position(start) +
          (range.isEmpty() ? '' : ' – ' + position(end)))
    return { path: ui.active, action, range, label }
  }

  let previousPath, hadSelection
  function update() {
    const selection = ui.editor.getSelection()
    if (!selection) return
    const selected = !selection.isEmpty()
    if (previousPath !== ui.active || selected !== hadSelection) {
      mode.replaceChildren()
      if (selected) {
        mode.add(new Option(t('Editar selección'), 'edit'))
        mode.add(new Option(t('Completar selección'), 'complete'))
      } else {
        mode.add(new Option(t('Insertar en el cursor'), 'cursor'))
      }
      mode.add(new Option(t('Insertar al final del archivo'), 'end'))
      mode.add(new Option(t('Editar archivo activo'), 'file'))
      previousPath = ui.active
      hadSelection = selected
    }
    badge.hidden = false
    badge.textContent = target().label
  }
  mode.onchange = update
  ui.editor.onDidChangeCursorSelection(update)
  ui.editor.onDidChangeModel(update)
  update()
  return () => {
    const info = target()
    const model = ui.editor.getModel()
    const source = model.getValue()
    const start = model.getOffsetAt(info.range.getStartPosition())
    const end = model.getOffsetAt(info.range.getEndPosition())
    const before = source.slice(0, start)
    const selected = source.slice(start, end)
    const after = source.slice(end)
    // Complete appends at the right boundary without overwriting the selection.
    if (info.action === 'complete') info.range = info.range.collapseToEnd()
    return { ...info, before, selected, after, eol: model.getEOL() }
  }
}
