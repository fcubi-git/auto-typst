import { t } from '../i18n.js'
export function applyEdits(ui, pending) {
  const { selection, replacement } = pending
  if (pending.changes) {
    for (const [path, text] of pending.changes) {
      const model = ui.models.get(path)
      model.pushStackElement()
      model.pushEditOperations(
        [],
        [{ range: model.getFullModelRange(), text }],
        () => null,
      )
      model.pushStackElement()
    }
    return (
      t('Cambios aceptados. Puedes deshacerlos en cada archivo.') +
      ' ' +
      [...pending.changes.keys()].join(', ')
    )
  }
  const { path, range } = selection
  ui.open(path)
  ui.editor.pushUndoStop()
  ui.editor.executeEdits('byok', [{ range, text: replacement }])
  ui.editor.pushUndoStop()
  ui.editor.revealPositionInCenterIfOutsideViewport(range.getStartPosition())
  ui.editor.focus()
  return (
    t('Cambios aceptados en ') + path + t('. Puedes deshacerlos con Ctrl+Z.')
  )
}
