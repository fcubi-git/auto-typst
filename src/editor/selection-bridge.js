export function selectionBridge(ui, badge) {
  function capture() {
    const range = ui.editor.getSelection()
    if (!range || range.isEmpty()) return null
    const model = ui.editor.getModel()
    const source = model.getValue()
    const start = model.getOffsetAt(range.getStartPosition())
    const end = model.getOffsetAt(range.getEndPosition())
    const lines = source.split('\n')
    return {
      path: ui.active,
      range,
      before: lines
        .slice(
          Math.max(0, range.startLineNumber - 16),
          range.startLineNumber - 1,
        )
        .join('\n'),
      selected: source.slice(start, end),
      after: lines
        .slice(range.endLineNumber, range.endLineNumber + 15)
        .join('\n'),
      assemble: (text) => source.slice(0, start) + text + source.slice(end),
    }
  }
  function update() {
    const range = ui.editor.getSelection()
    badge.hidden = !range || range.isEmpty()
    badge.textContent = badge.hidden
      ? ''
      : '✂ Archivo ' +
        ui.active +
        ' (líneas ' +
        range.startLineNumber +
        '–' +
        range.endLineNumber +
        ')'
  }
  ui.editor.onDidChangeCursorSelection(update)
  ui.editor.onDidChangeModel(update)
  update()
  return capture
}
