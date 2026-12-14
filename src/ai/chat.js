import { providers, endpoint, request, propose } from './byok-agent.js'
import { selectionBridge } from '../editor/selection-bridge.js'
const $ = (id) => document.getElementById(id)
const storage = 'auto-typst.byok'

function log(message, type = '') {
  const p = document.createElement('p')
  p.className = type
  p.textContent = message
  $('history').append(p)
  $('messages').scrollTop = $('messages').scrollHeight
}

async function compare(ui, selection, after) {
  const { diffLines } = await import('diff')
  $('diff').replaceChildren()
  const { path, label } = selection
  const before = ui.models.get(path).getValue()
  const title = document.createElement('strong')
  title.textContent = label
  const pre = document.createElement('pre')
  const parts = diffLines(before, after, { timeout: 300 }) ?? [
    { removed: true, value: before },
    { added: true, value: after },
  ]
  for (const part of parts) {
    if (!part.added && !part.removed) continue
    const line = document.createElement(part.added ? 'ins' : 'del')
    line.textContent = (part.added ? '+ ' : '− ') + part.value
    pre.append(line)
  }
  $('diff').append(title, pre)
}

export function chat(ui, project, compile, revision) {
  const capture = selectionBridge(ui, $('selection-badge'), $('ai-mode'))
  const status = $('reply')
  let config,
    pending,
    busy = false
  function update() {
    $('byok').textContent = config ? 'IA · ' + config.model : 'IA desactivada'
    $('prompt').disabled = $('send').disabled = !config || busy || !!pending
    $('controls').disabled = busy
    $('ai-mode').disabled = busy || !!pending
    $('review').hidden = !pending
    $('target').textContent = config
      ? 'Modelo · ' + config.model + ' en ' + new URL(endpoint(config)).host
      : 'Usa el engranaje para conectar tu proveedor de IA.'
    $('scope').textContent = config
      ? 'Se envía solo el archivo activo completo. Hasta 3 reintentos con coste.'
      : 'Sin clave, los archivos permanecen en este dispositivo.'
  }
  function choose(provider) {
    const saved = config?.provider === provider ? config : null
    const generic = provider === 'generic'
    $('key').value = ''
    $('config-error').textContent = ''
    $('address').hidden = $('url').disabled = !generic
    $('url').value = generic ? (saved?.url ?? '') : ''
    const models = providers[provider].models
    const select = $('models')
    select.replaceChildren(
      ...models.map((id) => new Option(id, id)),
      new Option('Otro modelo…', ''),
    )
    select.parentElement.hidden = generic
    select.value =
      saved && !models.includes(saved.model)
        ? ''
        : (saved?.model ?? models[0] ?? '')
    $('model').value = saved?.model ?? ''
    select.onchange = () => {
      $('custom-model').hidden = $('model').disabled = !!select.value
    }
    select.onchange()
  }
  $('provider').onchange = () => choose($('provider').value)
  for (const button of document.querySelectorAll('.settings')) {
    button.onclick = () => {
      $('settings-form').reset()
      $('provider').value = config?.provider ?? 'gemini'
      choose($('provider').value)
      $('forget').disabled = !config
      $('settings').showModal()
    }
  }
  $('settings').onclose = () => {
    $('key').value = ''
  }
  $('settings-form').onsubmit = (event) => {
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.model = $('models').value || next.model.trim()
      next.key = next.key.trim()
      if (!next.key) throw Error('Introduce la clave')
      endpoint(next)
      localStorage.setItem(storage, JSON.stringify(next))
      config = next
      $('settings').close()
      update()
    } catch (error) {
      $('config-error').textContent = String(error)
    }
  }
  $('forget').onclick = () => {
    localStorage.removeItem(storage)
    config = null
    pending = null
    status.textContent = ''
    $('settings').close()
    update()
  }
  $('ask').onsubmit = async (event) => {
    event.preventDefault()
    const instruction = $('prompt').value.trim()
    if (!instruction || busy || !config || pending) return
    const selection = capture()
    const version = revision()
    busy = true
    update()
    log(selection.label + ' · ' + instruction, 'question')
    status.textContent = 'Validando propuesta…'
    try {
      const { updated, replacement } = await propose({
        files: new Map(project.files),
        selection,
        instruction,
        compile,
        ask: (prompt) => request(config, prompt),
        current: () => revision() === version,
      })
      await compare(ui, selection, updated)
      if (version !== revision())
        throw Error('El documento cambió. Vuelve a solicitar la edición.')
      pending = { selection, replacement, version }
      status.textContent = 'Compilación correcta. Revisa los cambios.'
      $('prompt').value = ''
    } catch (error) {
      status.textContent = String(error)
    } finally {
      busy = false
      update()
      $('messages').scrollTop = status.offsetTop
    }
  }
  function finish(message) {
    pending = null
    $('diff').replaceChildren()
    status.textContent = ''
    log(message)
    update()
  }
  $('reject').onclick = () =>
    finish('Propuesta rechazada. Archivos sin cambios.')
  $('accept').onclick = () => {
    if (!pending) return
    const { selection, replacement, version } = pending
    if (revision() !== version)
      return finish('El proyecto cambió. Se descartó la propuesta anterior.')
    const { path, range } = selection
    ui.open(path)
    ui.editor.pushUndoStop()
    ui.editor.executeEdits('byok', [{ range, text: replacement }])
    ui.editor.pushUndoStop()
    ui.editor.revealPositionInCenterIfOutsideViewport(range.getStartPosition())
    ui.editor.focus()
    finish('Cambios aceptados en ' + path + '. Puedes deshacerlos con Ctrl+Z.')
  }
  try {
    config = JSON.parse(localStorage.getItem(storage))
    // Older versions used openai for any compatible host.
    if (
      config?.provider === 'openai' &&
      config.url &&
      config.url !== providers.openai.url
    )
      config.provider = 'generic'
    if (config) endpoint(config)
  } catch (e) {
    config = null
    status.textContent = String(e)
  }
  update()
}
