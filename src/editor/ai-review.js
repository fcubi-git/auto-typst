import { t } from '../i18n.js'

// Line numbers refer to the temporary model. A deletion keeps its insertion point.
export function blocks(parts) {
  const result = []
  let line = 1,
    removed = 0
  for (const part of parts) {
    if (part.removed) {
      removed += part.count
      continue
    }
    if (part.added || removed)
      result.push({ line, added: part.added ? part.count : 0, removed })
    removed = 0
    line += part.count
  }
  if (removed) result.push({ line, added: 0, removed })
  return result
}

// View zones display the original text without changing the model or the PDF.
function showRemoved(editor, parts = []) {
  const zones = []
  const observer = new ResizeObserver((entries) => {
    editor.changeViewZones((accessor) => {
      for (const entry of entries) {
        const zone = zones.find((z) => z.content === entry.target)
        if (!zone) continue
        const height = Math.ceil(entry.contentRect.height)
        if (height && height !== zone.heightInPx) {
          zone.heightInPx = height
          accessor.layoutZone(zone.id)
        }
      }
    })
  })
  editor.changeViewZones((accessor) => {
    let line = 0
    for (const part of parts) {
      if (!part.removed) {
        line += part.count
        continue
      }
      const domNode = document.createElement('div')
      const content = document.createElement('div')
      editor.applyFontInfo(content)
      content.className = 'proposal-original'
      content.textContent = part.value.replace(/\r?\n$/, '') || ' '
      domNode.append(content)
      const zone = {
        content,
        domNode,
        afterLineNumber: line,
        heightInPx: part.count * parseFloat(content.style.lineHeight),
      }
      zone.id = accessor.addZone(zone)
      zones.push(zone)
      observer.observe(content)
    }
  })
  return () => {
    observer.disconnect()
    editor.changeViewZones((accessor) =>
      zones.forEach((zone) => accessor.removeZone(zone.id)),
    )
  }
}

export function reviewChanges(ui, differences) {
  const bar = document.getElementById('change-bar')
  const label = bar.querySelector('span')
  const [prev, next] = bar.querySelectorAll('button')
  const changes = []
  for (const [path, parts] of differences) {
    const model = ui.models.get(path)
    const marks = blocks(parts).map(({ line, added, removed }) => {
      const start = Math.min(line, model.getLineCount())
      const end = Math.min(model.getLineCount(), start + Math.max(0, added - 1))
      const kind = !added ? 'deleted' : removed ? 'modified' : 'added'
      const atEnd = line > start && !added
      changes.push({ path, start, added, removed })
      return {
        range: {
          startLineNumber: start,
          startColumn: 1,
          endLineNumber: end,
          endColumn: model.getLineMaxColumn(end),
        },
        options: {
          isWholeLine: true,
          className: atEnd ? 'proposal-deleted-end' : 'proposal-' + kind,
          linesDecorationsClassName: 'proposal-mark ' + kind,
        },
      }
    })
    // These models are disposed when the proposal is accepted or cancelled.
    model.deltaDecorations([], marks)
    if (!marks.length) changes.push({ path, start: 1, added: 0, removed: 0 })
  }
  let index = 0
  function select(i, jump) {
    const target = (i + changes.length) % changes.length
    const { path, start, added, removed } = changes[target]
    if (jump && ui.active !== path) ui.open(path)
    index = target
    prev.disabled = next.disabled = changes.length < 2
    label.textContent =
      t('Cambio') +
      ' ' +
      (index + 1) +
      ' / ' +
      changes.length +
      '   ·   ' +
      path +
      '   +' +
      added +
      '  −' +
      removed
    label.title = label.textContent
    if (jump) {
      ui.editor.setPosition({ lineNumber: start, column: 1 })
      ui.editor.revealLineInCenter(start)
    }
  }
  prev.onclick = () => select(index - 1, true)
  next.onclick = () => select(index + 1, true)
  bar.hidden = false
  const display = () => showRemoved(ui.editor, differences.get(ui.active))
  let clear = display()
  const before = ui.editor.onWillChangeModel(() => clear())
  const listener = ui.editor.onDidChangeModel(() => {
    clear = display()
    const i = changes.findIndex((c) => c.path === ui.active)
    if (i >= 0) select(i, false)
    else {
      label.title = label.textContent = t('Sin cambios') + ' · ' + ui.active
      prev.disabled = next.disabled = false
    }
  })
  const initial = changes.findIndex((c) => c.path === ui.active)
  select(Math.max(initial, 0), true)
  return () => {
    listener.dispose()
    before.dispose()
    clear()
    bar.hidden = true
    prev.onclick = next.onclick = null
    label.textContent = label.title = ''
  }
}
