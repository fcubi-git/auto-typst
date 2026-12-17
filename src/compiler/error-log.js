import { t } from '../i18n.js'

const identity = ({ file, line, column, message, proposal }) =>
  JSON.stringify([file, line, column, message, proposal])

// Only diagnostics from the last completed revision can be current.
// A failed AI draft has never been part of the user's document.
export function errorLog(id, revision, storage = localStorage) {
  const key = 'auto-typst.errors.' + id
  let entries = []
  let active = new Set()
  let version
  let volatile = false
  try {
    const saved = JSON.parse(storage.getItem(key) || '[]')
    if (Array.isArray(saved)) entries = saved.slice(0, 50)
  } catch {
    volatile = true
  }
  function save() {
    try {
      if (entries.length) storage.setItem(key, JSON.stringify(entries))
      else storage.removeItem(key)
      volatile = false
    } catch {
      volatile = true
    }
  }
  function record(diagnostics, proposal = false) {
    const batch = new Map()
    for (const { severity, file, line, column, message } of diagnostics) {
      if (severity !== 'error') continue
      const item = { file, line, column, message: message.slice(0, 320), proposal }
      batch.set(identity(item), item)
    }
    const previous = version === revision() ? active : new Set()
    if (!proposal) {
      version = revision()
      active = new Set(batch.keys())
    }
    if (!batch.size || (!proposal && [...batch.keys()].every(k => previous.has(k))))
      return
    const time = Date.now()
    entries = [
      ...Array.from(batch.values(), item => ({ ...item, time })),
      ...entries.filter(item => !batch.has(identity(item))),
    ].slice(0, 50)
    save()
  }
  function list() {
    return entries.map(item => ({
      ...item,
      current: version === revision() && active.has(identity(item)),
    }))
  }
  return {
    record, list,
    get volatile() { return volatile },
    clear() {
      entries = []
      active.clear()
      save()
    },
    context(files, path, project) {
      return list()
        .filter(item => project ? files.has(item.file) : item.file === path)
        .sort((a, b) => Number(b.current) - Number(a.current))
        .slice(0, 8)
        .map(({ file, line, column, message, proposal, current }) => ({
          file, line, column, message,
          status: current ? 'current' : proposal ? 'failed_draft' : 'past',
        }))
    },
  }
}

export function mountErrorLog(log) {
  const dialog = document.getElementById('error-log')
  const rows = dialog.querySelector('ol')
  const clear = document.getElementById('clear-errors')
  function refresh() {
    const items = log.list()
    rows.replaceChildren()
    dialog.querySelector('p').hidden = !log.volatile
    clear.disabled = !items.length && !log.volatile
    if (!items.length) rows.textContent = t('Sin errores registrados.')
    for (const item of items) {
      const row = document.createElement('li')
      const label = document.createElement('strong')
      label.textContent = t(item.current ? 'Actual' : item.proposal ? 'Propuesta de IA' : 'Anteriormente')
      const location = [item.file, item.line, item.column].filter(Boolean).join(':')
      row.append(label, ' · ' + new Date(item.time).toLocaleString(),
        document.createElement('br'), location + ' · ' + item.message)
      rows.append(row)
    }
  }
  document.getElementById('show-errors').onclick = () => {
    refresh()
    dialog.showModal()
  }
  clear.onclick = () => {
    log.clear()
    refresh()
  }
}
