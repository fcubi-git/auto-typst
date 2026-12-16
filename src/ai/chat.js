import { listGeminiModels } from './gemini-models.js'
import { showSvg } from '../editor/svg-image.js'
import { setupIdeas } from './ideas.js'
import { credential, setCredential, onLogout, remembered } from '../session.js'
import { t, locale } from '../i18n.js'
import { providers, endpoint, request, propose } from './byok-agent.js'
import { selectionBridge } from '../editor/selection-bridge.js'
const $ = (id) => document.getElementById(id)

function log(message, type = '') {
  const p = document.createElement('p')
  p.className = type
  p.textContent = message
  $('history').append(p)
  $('messages').scrollTop = $('messages').scrollHeight
}

async function compare(ui, selection, after) {
  const { diffLines } = await import('diff')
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
  const turns = new Map()
  $('view-proposal').onclick = () => {
    if (!pending?.svg) return
    showSvg($('proposed-image'), pending.svg)
    $('proposal-dialog').showModal()
  }
  $('proposal-dialog').onclose = () =>
    $('proposed-image').removeAttribute('src')
  setupIdeas($('idea-dialog'), $('idea-list'), $('prompt'))
  $('ideas').onclick = () => $('idea-dialog').showModal()
  $('prompt').onkeydown = (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
    event.preventDefault()
    if (!event.repeat) $('ask').requestSubmit()
  }
  $('clear-chat').onclick = () => {
    turns.clear()
    $('history').replaceChildren()
    status.textContent = ''
    $('prompt').focus()
  }
  let config,
    pending,
    busy = false
  function update() {
    $('ai-progress').hidden = !busy
    $('send').hidden = busy
    $('byok').textContent = config
      ? t('IA · ') + config.model
      : t('IA desactivada')
    $('prompt').disabled = $('send').disabled = !config || busy || !!pending
    $('clear-chat').disabled = busy || !!pending
    $('ideas').disabled = busy || !!pending
    $('controls').disabled = busy
    $('ai-mode').disabled = busy || !!pending
    $('view-proposal').hidden = !pending?.svg
    if (!pending) $('proposal-dialog').close()
    $('review').hidden = !pending
    $('target').textContent = config
      ? t('Modelo · ') +
        config.model +
        t(' en ') +
        new URL(endpoint(config)).host
      : t('Usa el engranaje para conectar tu proveedor de IA.')
    $('scope').textContent =
      config && $('ai-mode').value === 'project'
        ? t(
            'Se envían todos los archivos .typ del proyecto y su conversación. Hasta 3 reintentos con coste.',
          )
        : config
          ? t(
              'Se envían el archivo activo y su conversación reciente. Hasta 3 reintentos de edición con coste.',
            )
          : t('Sin clave, los archivos permanecen en este dispositivo.')
  }
  $('ai-mode').addEventListener('change', update)
  let lookup, catalog, draftCatalog
  const select = $('models')
  const refresh = $('refresh-models')
  const modelStatus = $('model-status')
  const testGemini = $('test-gemini')
  const profile = () => credential('ai.' + $('provider').value)
  function reusable() {
    const saved = profile()
    if (saved?.provider === 'generic' && saved.url !== $('url').value.trim())
      return null
    return saved
  }
  const inputKey = () => $('key').value.trim() || reusable()?.key
  function keyState() {
    const saved = reusable()
    const permanent = remembered('ai.' + $('provider').value)
    $('key').required = !saved
    $('key').placeholder = saved ? t('Usar la clave actual') : ''
    $('key-state').hidden = !saved || !!$('key').value
    $('key-state').textContent = permanent
      ? t('Clave guardada en este navegador')
      : t('Clave disponible hasta recargar')
  }
  $('url').oninput = keyState
  function stopLookup() {
    lookup?.abort()
    lookup = null
    testGemini.disabled = refresh.disabled = false
    modelStatus.textContent = ''
    modelStatus.classList.remove('error')
  }
  function populate(models, current) {
    select.replaceChildren(
      ...models.map((id) => new Option(id, id)),
      new Option(t('Otro modelo…'), ''),
    )
    select.value =
      current == null
        ? (models[0] ?? '')
        : models.includes(current)
          ? current
          : ''
    $('model').value = current ?? ''
    select.onchange()
  }
  select.onchange = () => {
    $('custom-model').hidden = $('model').disabled = !!select.value
  }
  $('key').oninput = () => {
    keyState()
    stopLookup()
    if (draftCatalog) {
      draftCatalog = null
      populate(providers.gemini.models, select.value || $('model').value.trim())
    }
  }
  refresh.onclick = testGemini.onclick = async (event) => {
    stopLookup()
    if ($('provider').value !== 'gemini') return
    const key = inputKey()
    if (!key) {
      modelStatus.textContent = t('Introduce la clave')
      $('key').focus()
      return
    }
    lookup = new AbortController()
    const { signal } = lookup
    testGemini.disabled = refresh.disabled = true
    modelStatus.textContent = t('Consultando a Google…')
    try {
      if (event.currentTarget === testGemini) {
        const model = select.value || $('model').value.trim()
        if (!model) throw Error(t('Indica el modelo'))
        await request(
          { provider: 'gemini', model, key },
          'Hola. Responde con {"answer":"OK"}.',
          signal,
        )
        if (!signal.aborted)
          modelStatus.textContent = t('El modelo ha respondido correctamente.')
        return
      }
      const models = await listGeminiModels(key, signal)
      if (signal.aborted || !$('settings').open) return
      const current = select.value || $('model').value.trim()
      const missing = current && !models.includes(current)
      draftCatalog = models
      populate(models, current || null)
      modelStatus.textContent =
        t('Modelos recibidos: ') +
        models.length +
        (missing
          ? ' · ' +
            t(
              'El modelo anterior se conserva como manual. Elige otro de la lista si lo prefieres.',
            )
          : '')
    } catch (error) {
      if (signal.aborted) return
      modelStatus.classList.add('error')
      modelStatus.textContent = error.message
    } finally {
      if (!signal.aborted) testGemini.disabled = refresh.disabled = false
    }
  }
  function choose(provider) {
    stopLookup()
    const saved = profile()
    const generic = provider === 'generic'
    $('key').value = ''
    $('ai-remember').checked = remembered('ai.' + provider)
    $('forget').disabled = !saved
    $('gemini-catalog').hidden = provider !== 'gemini'
    if (provider === 'gemini')
      modelStatus.textContent = t(
        'Consulta el catálogo de Google con tu clave. No se envía el documento.',
      )
    $('config-error').textContent = ''
    $('address').hidden = $('url').disabled = !generic
    $('url').value = generic ? (saved?.url ?? '') : ''
    select.parentElement.hidden = generic
    keyState()
    draftCatalog = provider === 'gemini' ? catalog : null
    populate(draftCatalog ?? providers[provider].models, saved?.model)
  }
  $('provider').onchange = () => choose($('provider').value)
  for (const button of document.querySelectorAll('.settings')) {
    button.onclick = () => {
      $('ai-options').open = button.id !== 'options'
      $('settings-form').reset()
      $('provider').value = config?.provider ?? 'gemini'
      choose($('provider').value)
      $('settings').showModal()
    }
  }
  $('settings').onclose = () => {
    stopLookup()
    $('key').value = ''
  }
  $('settings-form').onsubmit = (event) => {
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.model = $('models').value || next.model.trim()
      next.key = inputKey()
      if (!next.key) throw Error(t('Introduce la clave'))
      endpoint(next)
      setCredential('ai', next, $('ai-remember').checked)
      turns.clear()
      if (next.provider === 'gemini') catalog = draftCatalog
      config = next
      $('settings').close()
      update()
    } catch (error) {
      $('config-error').textContent = String(error)
    }
  }
  let controller
  function reset() {
    controller?.abort()
    stopLookup()
    turns.clear()
    catalog = draftCatalog = null
    config = pending = null
    $('key').value = $('prompt').value = ''
    $('history').replaceChildren()
    $('diff').replaceChildren()
    status.textContent = ''
    $('settings').close()
    update()
  }
  onLogout('ai', reset)
  $('forget').onclick = () => {
    const provider = $('provider').value
    setCredential('ai.' + provider, null, false)
    if (provider === 'gemini') catalog = null
    if (provider === config?.provider) reset()
    else choose(provider)
  }
  $('ai-stop').onclick = () => {
    controller?.abort()
    status.textContent = t('Solicitud detenida.')
  }
  $('ask').onsubmit = async (event) => {
    event.preventDefault()
    const instruction = $('prompt').value.trim()
    if (!instruction || busy || !config || pending) return
    const selection = capture()
    const version = revision()
    controller = new AbortController()
    const { signal } = controller
    busy = true
    update()
    log(selection.label + ' · ' + instruction, 'question')
    const thread = selection.action === 'project' ? 'project' : selection.path
    const history = turns.get(thread) ?? []
    status.textContent = ''
    $('ai-stage').textContent = t('Pensando…')
    try {
      const { answer, updated, replacement, svg, changes } = await propose({
        history,
        language: { es: 'español', en: 'English', va: 'valencià' }[locale],
        files: new Map(project.files),
        selection,
        instruction,
        compile: (...args) => {
          $('ai-stage').textContent = t('Compilando…')
          return compile(...args)
        },
        ask: (prompt) => {
          $('ai-stage').textContent = t('Esperando respuesta…')
          return request(config, prompt, signal)
        },
        current: () => !signal.aborted && revision() === version,
      })
      if (signal.aborted) return
      if (answer) {
        turns.set(
          thread,
          [...history, { user: instruction, assistant: answer }].slice(-8),
        )
        log(answer, 'answer')
        status.textContent = ''
        $('prompt').value = ''
        return
      }
      $('diff').replaceChildren()
      if (changes) {
        for (const [path, text] of changes)
          await compare(ui, { path, label: path }, text)
      } else await compare(ui, selection, updated)
      if (signal.aborted) {
        $('diff').replaceChildren()
        return
      }
      if (version !== revision())
        throw Error(t('El documento cambió. Vuelve a solicitar la edición.'))
      pending = {
        thread,
        changes,
        selection,
        replacement,
        version,
        instruction,
        svg,
      }
      status.textContent = t('Compilación correcta. Revisa los cambios.')
      $('prompt').value = ''
    } catch (error) {
      if (!signal.aborted) status.textContent = String(error)
    } finally {
      busy = false
      update()
      $('messages').scrollTop = pending
        ? status.offsetTop
        : $('messages').scrollHeight
      if (
        !pending &&
        !document.querySelector('dialog[open]') &&
        ui.active === selection.path &&
        !ui.editor.hasTextFocus()
      )
        $('prompt').focus()
    }
  }
  function finish(message) {
    const path = pending.thread
    turns.set(
      path,
      [
        ...(turns.get(path) ?? []),
        { user: pending.instruction, assistant: message },
      ].slice(-8),
    )
    pending = null
    $('diff').replaceChildren()
    status.textContent = ''
    log(message)
    update()
  }
  $('reject').onclick = () =>
    finish(t('Propuesta rechazada. Archivos sin cambios.'))
  $('accept').onclick = () => {
    if (!pending) return
    const { selection, replacement, version } = pending
    if (revision() !== version)
      return finish(t('El proyecto cambió. Se descartó la propuesta anterior.'))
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
      return finish(
        t('Cambios aceptados. Puedes deshacerlos en cada archivo.') +
          ' ' +
          [...pending.changes.keys()].join(', '),
      )
    }
    const { path, range } = selection
    ui.open(path)
    ui.editor.pushUndoStop()
    ui.editor.executeEdits('byok', [{ range, text: replacement }])
    ui.editor.pushUndoStop()
    ui.editor.revealPositionInCenterIfOutsideViewport(range.getStartPosition())
    ui.editor.focus()
    finish(
      t('Cambios aceptados en ') + path + t('. Puedes deshacerlos con Ctrl+Z.'),
    )
  }
  function restore() {
    try {
      config = credential('ai')
      if (config) endpoint(config)
    } catch (e) {
      config = null
      status.textContent = String(e)
    }
    update()
  }
  $('migration').addEventListener('close', restore)
  restore()
}
