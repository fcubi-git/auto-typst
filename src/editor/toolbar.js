import { setupCharts } from './chart-dialog.js'
import { setupInsert } from './insert.js'
const $ = (id) => document.getElementById(id)
export function toolbar(ui, project, compile) {
  const { editor } = ui
  function edit(range, text, selection) {
    if ($('workspace').hidden) ui.open(ui.active)
    const model = editor.getModel()
    const offset = model.getOffsetAt(range.getStartPosition())
    editor.pushUndoStop()
    editor.executeEdits('toolbar', [{ range, text }])
    editor.pushUndoStop()
    const [from, to] = selection ?? [text.length, text.length]
    const first = model.getPositionAt(offset + from)
    const last = model.getPositionAt(offset + to)
    editor.setSelection({
      startLineNumber: first.lineNumber,
      startColumn: first.column,
      endLineNumber: last.lineNumber,
      endColumn: last.column,
    })
    editor.revealPositionInCenterIfOutsideViewport(first)
    editor.focus()
    sync()
  }
  setupInsert(ui, project, edit)
  setupCharts(ui, project, edit, compile)
  function wrap(mark) {
    const model = editor.getModel()
    const range = editor.getSelection()
    const text = model.getValueInRange(range)
    const start = model.getOffsetAt(range.getStartPosition())
    const end = model.getOffsetAt(range.getEndPosition())
    const source = model.getValue()
    if (source[start - 1] === mark && source[end] === mark) {
      const outer = range
        .setStartPosition(...coords(model.getPositionAt(start - 1)))
        .setEndPosition(...coords(model.getPositionAt(end + 1)))
      edit(outer, text, [0, text.length])
    } else if (
      text.length >= 2 &&
      text.startsWith(mark) &&
      text.endsWith(mark)
    ) {
      edit(range, text.slice(1, -1), [0, text.length - 2])
    } else {
      const inner = text || 'texto'
      edit(range, mark + inner + mark, [1, inner.length + 1])
    }
  }
  function coords(pos) {
    return [pos.lineNumber, pos.column]
  }
  function lines(transform) {
    const model = editor.getModel()
    const selection = editor.getSelection()
    const last =
      selection.endColumn === 1 && !selection.isEmpty()
        ? selection.endLineNumber - 1
        : selection.endLineNumber
    const range = selection
      .setStartPosition(selection.startLineNumber, 1)
      .setEndPosition(last, model.getLineMaxColumn(last))
    const result = transform(model.getValueInRange(range))
    edit(range, result)
  }
  $('heading').onchange = () => {
    const level = Number($('heading').value)
    lines((text) =>
      text
        .split('\n')
        .map(
          (line) =>
            (level ? '='.repeat(level) + ' ' : '') + line.replace(/^=+\s+/, ''),
        )
        .join('\n'),
    )
  }
  document.querySelectorAll('[data-align]').forEach(
    (button) =>
      (button.onclick = () => {
        lines((text) => {
          const content = text.replace(
            /^#align\((?:left|center|right)\)\[([\s\S]*)\]$/,
            '$1',
          )
          return '#align(' + button.dataset.align + ')[' + content + ']'
        })
      }),
  )
  document.querySelectorAll('[data-list]').forEach(
    (button) =>
      (button.onclick = () => {
        const prefix = button.dataset.list + ' '
        lines((text) =>
          text
            .split('\n')
            .map((line) =>
              line.startsWith(prefix)
                ? line.slice(2)
                : prefix + line.replace(/^[-+] /, ''),
            )
            .join('\n'),
        )
      }),
  )
  $('equation').onclick = () => {
    const range = editor.getSelection()
    const value = editor.getModel().getValueInRange(range) || 'x^2 + y^2 = z^2'
    edit(range, '$ ' + value + ' $', [2, value.length + 2])
  }
  $('bold').onclick = () => wrap('*')
  $('italic').onclick = () => wrap('_')
  $('break').onclick = () =>
    edit(editor.getSelection().collapseToEnd(), '\n\n#pagebreak()\n\n')
  for (const action of ['undo', 'redo'])
    $(action).onclick = () => {
      if ($('workspace').hidden) ui.open(ui.active)
      editor.focus()
      editor.trigger('toolbar', action)
      sync()
    }
  function sync() {
    const model = editor.getModel()
    const position = editor.getPosition()
    if (!model || !position) return
    const line = model.getLineContent(position.lineNumber)
    $('heading').value = String(/^={1,6}(?=\s)/.exec(line)?.[0].length ?? 0)
    $('undo').disabled = !model.canUndo()
    $('redo').disabled = !model.canRedo()
    for (const action of ['undo', 'redo'])
      document.querySelector('[data-command="' + action + '"]').disabled =
        $(action).disabled
  }
  editor.onDidChangeCursorPosition(sync)
  editor.onDidChangeModelContent(() => queueMicrotask(sync))
  editor.onDidChangeModel(() => queueMicrotask(sync))
  sync()
}
