import { t } from '../i18n.js'
// Monaco counts UTF-16 offsets and includes the model's actual line endings.
export function selectionBridge(ui, badge, mode, onSelection) {
  function target(instruction = '', context) {
    const model = ui.editor.getModel()
    const selection = ui.editor.getSelection()
    const locked = !selection.isEmpty()
    let action = locked
      ? mode.value === 'complete'
        ? 'complete'
        : 'edit'
      : mode.value
    if (action === 'auto') {
      action = selection.isEmpty() ? 'cursor' : 'edit'
      if (instruction && selection.isEmpty()) {
        if (/\b(?:al final|at the end|append)\b/i.test(instruction))
          action = 'end'
        else if (
          context === 'project' &&
          /\b(?:proyecto|projecte?|archivos|files|fitxers)\b/i.test(instruction)
        )
          action = 'project'
        else if (
          /\b(?:corrige|corregir|revisa|modifica|reescribe|rewrite|fix|correct|corregeix|millora|mejora)\b/i.test(
            instruction,
          ) &&
          !/\bcursor\b/i.test(instruction)
        )
          action = 'file'
      }
    }
    const range =
      action === 'end'
        ? model.getFullModelRange().collapseToEnd()
        : action === 'cursor'
          ? selection.collapseToEnd()
          : action === 'file' || action === 'create'
            ? model.getFullModelRange()
            : selection
    const start = range.getStartPosition()
    const end = range.getEndPosition()
    const position = (p) => p.lineNumber + ':' + p.column
    const label =
      action === 'project'
        ? t('Proyecto completo') + ' · ' + ui.models.size + ' .typ'
        : ui.active +
          (action === 'file' || action === 'create'
            ? ''
            : ' · ' +
              position(start) +
              (range.isEmpty() ? '' : ' – ' + position(end)))
    return { path: ui.active, action, range, label, locked }
  }

  let previousPath,
    hadSelection = false,
    priorMode = 'auto'
  function update() {
    const selection = ui.editor.getSelection()
    if (!selection) return
    const selected = !selection.isEmpty()
    const changed = selected !== hadSelection
    if (previousPath !== ui.active || changed) {
      if (selected && !hadSelection) priorMode = mode.value || 'auto'
      const restore = hadSelection
        ? priorMode
        : mode.value === 'project'
          ? 'project'
          : 'auto'
      mode.replaceChildren()
      if (selected) {
        mode.add(new Option(t('Editar selección'), 'edit'))
        mode.add(new Option(t('Completar selección'), 'complete'))
      } else {
        for (const [id, title] of Object.entries({
          auto: 'Según la petición',
          cursor: 'Insertar en el cursor',
          end: 'Insertar al final del archivo',
          file: 'Editar archivo activo',
          create: 'Crear archivo desde el actual',
          project: 'Editar proyecto completo',
        }))
          mode.add(new Option(t(title), id))
        mode.value = restore
      }
      previousPath = ui.active
      hadSelection = selected
    }
    badge.hidden = false
    badge.classList.toggle('locked', selected)
    const count =
      selection.endLineNumber -
      selection.startLineNumber +
      (selection.endColumn === 1 ? 0 : 1)
    badge.textContent =
      (selected
        ? t('Texto seleccionado') +
          ' · ' +
          count +
          ' ' +
          t(count === 1 ? 'línea' : 'líneas') +
          ' · '
        : '') + target().label
    if (changed) onSelection()
  }
  mode.onchange = update
  ui.editor.onDidChangeCursorSelection(update)
  ui.editor.onDidChangeModel(update)
  update()
  return (instruction, context) => {
    const info = target(instruction, context)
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

export function attachmentTarget(ui, selection, file, target, label) {
  if (selection.locked) {
    selection.action = 'edit'
    selection.label = file.name + ' · ' + selection.label
    return
  }
  selection.action = target === 'new' ? 'create' : 'cursor'
  selection.label = file.name + ' · ' + label
  if (selection.action === 'cursor') {
    const model = ui.editor.getModel()
    const pos = ui.editor.getPosition()
    const offset = model.getOffsetAt(pos)
    selection.range = model
      .getFullModelRange()
      .setStartPosition(pos.lineNumber, pos.column)
      .collapseToStart()
    selection.before = model.getValue().slice(0, offset)
    selection.selected = ''
    selection.after = model.getValue().slice(offset)
    selection.label +=
      ' · ' + ui.active + ' ' + pos.lineNumber + ':' + pos.column
  }
}
