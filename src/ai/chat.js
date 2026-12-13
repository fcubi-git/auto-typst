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

async function compare(ui, edits) {
  const { diffLines } = await import('diff')
  $('diff').replaceChildren()
  for (const [path, after] of edits) {
    const before = ui.models.get(path).getValue()
    const title = document.createElement('strong')
    title.textContent = path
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
}

export function chat(ui, project, compile, revision) {
  const capture = selectionBridge(ui, $('selection-badge'))
  const status = $('reply')
  let config,
    pending,
    busy = false
  function update() {
    $('byok').textContent = config ? 'IA · ' + config.model : 'IA desactivada'
    $('prompt').disabled = $('send').disabled = !config || busy || !!pending
    $('controls').disabled = busy
    $('review').hidden = !pending
    $('target').textContent = config
      ? 'Modelo · ' + config.model + ' en ' + new URL(endpoint(config)).host
      : 'Usa el engranaje para conectar tu proveedor de IA.'
    $('scope').textContent = config
      ? 'Se envía la selección y hasta 15 líneas a cada lado, o todos los .typ si no seleccionas texto. Hasta 3 reintentos de pago.'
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
    log(instruction, 'question')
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
      for (const [path, text] of edits)
        if (ui.models.get(path).getValue() === text) edits.delete(path)
      if (!edits.size) throw Error('La propuesta no contiene cambios.')
      await compare(ui, edits)
      if (version !== revision())
        throw Error('El documento cambió. Vuelve a solicitar la edición.')
      pending = { edits, selection, replacement, version }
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
    const { edits, selection, replacement, version } = pending
    if (revision() !== version)
      return finish('El proyecto cambió. Se descartó la propuesta anterior.')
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
    finish(
      'Cambios aceptados en ' +
        [...edits.keys()].join(', ') +
        '. Puedes deshacerlos por archivo.',
    )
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
