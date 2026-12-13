import { endpoint, request, propose } from './byok-agent.js'
import { selectionBridge } from '../editor/selection-bridge.js'
const $ = (id) => document.getElementById(id)
const storage = 'auto-typst.byok'

export function chat(ui, project, compile, revision) {
  const capture = selectionBridge(ui, $('selection-badge'))
  const status = $('reply')
  let config,
    busy = false
  function update() {
    $('byok').textContent = config ? 'IA · ' + config.model : 'IA desactivada'
    $('prompt').disabled = $('send').disabled = !config || busy
    $('settings').open = !config
    $('controls').disabled = busy
    $('target').textContent = config
      ? 'Destino: ' + new URL(endpoint(config)).host
      : 'Sin clave. Todo se procesa localmente.'
  }
  $('provider').onchange = () => {
    const gemini = $('provider').value === 'gemini'
    $('address').hidden = gemini
    $('model').value = gemini ? 'gemini-2.5-flash' : 'gpt-4o-mini'
  }
  $('settings-form').onsubmit = (event) => {
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.key = next.key.trim()
      if (!next.key) throw Error('Introduce la clave')
      endpoint(next)
      localStorage.setItem(storage, JSON.stringify(next))
      config = next
      $('key').value = ''
      status.textContent = ''
      update()
    } catch (e) {
      status.textContent = String(e)
    }
  }
  $('forget').onclick = () => {
    localStorage.removeItem(storage)
    config = null
    $('key').value = ''
    status.textContent = ''
    update()
  }
  $('ask').onsubmit = async (event) => {
    event.preventDefault()
    const instruction = $('prompt').value.trim()
    if (!instruction || busy || !config) return
    const selection = capture()
    const version = revision()
    busy = true
    update()
    status.textContent = 'Validando propuesta…'
    try {
      const { edits, replacement } = await propose({
        files: new Map(project.files),
        selection,
        instruction,
        compile,
        ask: (prompt) => request(config, prompt),
        current: () => revision() === version,
      })
      for (const [path, text] of edits) {
        const model = ui.models.get(path)
        model.pushStackElement()
        const operation = {
          range: selection?.range ?? model.getFullModelRange(),
          text: selection ? replacement : text,
        }
        if (ui.active === path) ui.editor.executeEdits('byok', [operation])
        else model.pushEditOperations([], [operation], () => null)
        model.pushStackElement()
      }
      ui.open(selection?.path ?? edits.keys().next().value)
      ui.editor.focus()
      status.textContent =
        'Validado y aplicado en ' +
        [...edits.keys()].join(', ') +
        '. Ctrl+Z deshace por archivo.'
    } catch (e) {
      status.textContent = String(e)
    } finally {
      busy = false
      update()
    }
  }
  try {
    config = JSON.parse(localStorage.getItem(storage))
    if (config) {
      endpoint(config)
      $('provider').value = config.provider
      $('provider').onchange()
      $('model').value = config.model
      $('url').value = config.url
    }
  } catch (e) {
    config = null
    status.textContent = String(e)
  }
  update()
}
