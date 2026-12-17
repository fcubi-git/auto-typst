import { secretField } from '../editor/secret-field.js'
import { direct, prepare } from './attachment.js'
import { listGeminiModels } from './gemini-models.js'
import { advanced, dictation } from './advanced.js'
import { setupIdeas } from './ideas.js'
import { credential, setCredential, onLogout, remembered } from '../session.js'
import { t, locale } from '../i18n.js'
import { providers, endpoint, request, propose } from './byok-agent.js'
import { selectionBridge } from '../editor/selection-bridge.js'
const $ = (id) => document.getElementById(id)

function log(message, type = 'answer', label) {
  const p = document.createElement('p')
  p.className = type
  if (label) {
    const tag = document.createElement('small')
    tag.textContent = label
    p.append(tag)
  }
  p.append(message)
  $('history').append(p)
  $('messages').scrollTop = $('messages').scrollHeight
}

async function compare(label, before, after) {
  const { diffLines } = await import('diff')
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  const title = document.createElement('strong')
  title.textContent = label
  summary.append(title)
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
  if (!pre.childNodes.length) pre.textContent = after || t('Archivo vacío')
  details.append(summary, pre)
  $('diff').append(details)
}

export function chat(
  ui,
  project,
  compile,
  revision,
  createFromProposal,
  entrypoint,
  compilationLog,
) {
  const capture = selectionBridge(ui, $('selection-badge'), $('ai-mode'))
  const status = $('reply')
  const turns = new Map()
  const stopVoice = dictation(status)
  const debug = advanced(
    () => config,
    () => checkAttachments(config, true),
  )
  const mobile = document.createElement('div')
  mobile.id = 'mobile-review'
  for (const id of ['reject', 'accept']) {
    const button = document.createElement('button')
    button.className = $(id).className
    button.textContent = $(id).textContent
    button.onclick = () => $(id).click()
    mobile.append(button)
  }
  document.body.append(mobile)
  setupIdeas($('idea-dialog'), $('idea-list'), $('prompt'))
  $('solutions-idea').onclick = () => {
    $('ai-mode').value = 'create'
    $('ai-mode').dispatchEvent(new Event('change'))
    $('prompt').value = t(
      'Crea una copia del examen en soluciones.typ con cada solución razonada debajo del enunciado correspondiente. Conserva el original.',
    )
    $('idea-dialog').close()
    $('prompt').focus()
  }
  $('ideas').onclick = () => $('idea-dialog').showModal()
  $('prompt').onkeydown = (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
    event.preventDefault()
    if (!event.repeat) $('ask').requestSubmit()
  }
  let file
  function setFile(next) {
    file = next
    $('attachment').value = ''
    $('attachment-name').textContent = file?.name || ''
    $('destination').value = 'new'
    $('delivery').value =
      file &&
      direct(config?.provider, file) &&
      (file.type === 'application/pdf' || file.type.startsWith('image/'))
        ? 'original'
        : 'text'
    update()
  }
  $('attach').onclick = () => $('attachment').click()
  $('attachment').onchange = () => {
    if ($('attachment').disabled || !$('attachment').files.length) return
    setFile($('attachment').files[0])
    $('prompt').focus()
  }
  $('detach').onclick = () => setFile()
  $('clear-chat').onclick = () => {
    debug.reset()
    stopVoice()
    setFile()
    turns.clear()
    $('history').replaceChildren()
    status.textContent = ''
    $('prompt').focus()
  }
  let config,
    pending,
    busy = false
  function update() {
    $('attached').hidden = !file
    $('ai-mode').hidden = !!file
    $('context-label').hidden = !!file
    $('ai-context').disabled = busy || !!pending
    $('ideas').hidden = !!file
    for (const id of ['attach', 'detach', 'destination', 'delivery'])
      $(id).disabled = busy
    $('attach').disabled = $('attachment').disabled =
      busy || !!pending || !config?.pdfVerified
    const original = $('delivery').options[1]
    original.disabled = !file || !direct(config?.provider, file)
    if (original.disabled) $('delivery').value = 'text'
    $('prompt').placeholder = file
      ? t('Convierte este archivo a Typst…')
      : t('Pregunta o pide un cambio…')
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
    $('dictate').disabled = $('prompt').disabled
    if (pending || busy) stopVoice()
    $('review').hidden = !pending
    $('ask').hidden = !!pending
    $('accept').disabled = $('reject').disabled = busy
    $('target').textContent = config
      ? t('Modelo · ') +
        config.model +
        t(' en ') +
        new URL(endpoint(config)).host
      : t('Usa el engranaje para conectar tu proveedor de IA.')
    $('scope').textContent =
      file && config
        ? t(
            'Se envía el adjunto al proveedor, sin el proyecto ni el historial. Hasta 3 reintentos con coste.',
          )
        : config && $('ai-context').value === 'project'
          ? t(
              'Se envían todos los archivos de texto (incluidos SVG), metadatos de imágenes y conversación. Hasta 3 reintentos con coste.',
            )
          : config
            ? t(
                'Se envían el archivo activo, metadatos de imágenes del proyecto y conversación. Hasta 3 reintentos con coste.',
              )
            : t('Sin clave, los archivos permanecen en este dispositivo.')
    if (config && !file) $('scope').textContent += ' ' + t(
      $('ai-context').value === 'project' ? 'Historial de compilación' : 'Incluye hasta 8 errores del contexto.',
    )
  }
  $('ai-mode').addEventListener('change', () => {
    if ($('ai-mode').value === 'project') $('ai-context').value = 'project'
    update()
  })
  $('ai-context').onchange = () => {
    if ($('ai-context').value === 'file' && $('ai-mode').value === 'project') {
      $('ai-mode').value = 'file'
      $('ai-mode').dispatchEvent(new Event('change'))
    } else update()
  }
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
  const maskKey = secretField($('key'), () => reusable()?.key)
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
  $('url').oninput = () => {
    maskKey()
    keyState()
  }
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
    const provider = $('provider').value
    if (provider !== 'gemini' && provider !== 'deepseek') return
    const key = inputKey()
    if (!key) {
      modelStatus.textContent = t('Introduce la clave')
      $('key').focus()
      return
    }
    lookup = new AbortController()
    const { signal } = lookup
    testGemini.disabled = refresh.disabled = true
    modelStatus.textContent = t(
      provider === 'deepseek' ? 'Probando DeepSeek…' : 'Consultando a Google…',
    )
    try {
      if (event.currentTarget === testGemini) {
        const model = select.value || $('model').value.trim()
        if (!model) throw Error(t('Indica el modelo'))
        const trial = { provider, model, key }
        const hello = 'Hola. Responde en JSON con {"answer":"OK"}.'
        await debug.track(trial, hello, false, (trace) =>
          request(trial, hello, signal, undefined, undefined, false, trace),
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
      const useCatalog =
        missing && !profile() && current === 'gemini-flash-latest'
      populate(
        models,
        useCatalog
          ? (models.find((m) => m.includes('flash')) ?? models[0])
          : current || null,
      )
      modelStatus.textContent =
        t('Modelos recibidos: ') +
        models.length +
        (missing && !useCatalog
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
    maskKey()
    $('key').autocomplete = 'section-' + provider + ' new-password'
    stopLookup()
    const saved = profile()
    const generic = provider === 'generic'
    $('key').value = ''
    $('ai-remember').checked = remembered('ai.' + provider)
    $('forget').disabled = !saved
    $('gemini-catalog').hidden = !['gemini', 'deepseek'].includes(provider)
    refresh.hidden = provider !== 'gemini'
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
  let probe
  async function checkAttachments(profile, force = false) {
    probe?.abort()
    debug.probe('')
    if (
      !profile ||
      profile.provider === 'deepseek' ||
      (profile.pdfVerified && !force)
    )
      return
    const kind = 'ai.' + profile.provider
    const persist = remembered(kind)
    if (force) {
      config = profile = { ...profile, pdfVerified: false }
      setCredential(kind, config, persist)
      update()
    }
    debug.probe(t('Comprobando…'), true)
    probe = new AbortController()
    const { signal } = probe
    try {
      const code = String(
        100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000),
      )
      const { pdf } = await compile(
        new Map([['main.typ', '#set text(size: 30pt)\n' + code]]),
        'pdf',
      )
      if (signal.aborted || !pdf) return
      const sample = await prepare(
        new File([pdf], 'test.pdf', { type: 'application/pdf' }),
        true,
      )
      const result = await request(
        profile,
        'Lee el número de seis cifras del PDF y responde solo en JSON {"answer":"número"}',
        signal,
        undefined,
        sample,
      )
      if (
        signal.aborted ||
        config !== profile ||
        String(result.answer).trim() !== code
      )
        return
      config = { ...profile, pdfVerified: true }
      setCredential(kind, config, persist)
      update()
    } catch {
      // A failed probe must not block text chat.
    } finally {
      if (!signal.aborted) debug.probe('')
    }
  }
  $('settings-form').onsubmit = (event) => {
    maskKey()
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.model = $('models').value || next.model.trim()
      next.key = inputKey()
      if (!next.key) throw Error(t('Introduce la clave'))
      endpoint(next)
      const saved = credential('ai.' + next.provider)
      if (
        saved?.pdfVerified &&
        saved.key === next.key &&
        saved.model === next.model &&
        saved.url === next.url
      )
        next.pdfVerified = true
      setCredential('ai', next, $('ai-remember').checked)
      turns.clear()
      if (next.provider === 'gemini') catalog = draftCatalog
      stopVoice()
      config = next
      setFile()
      checkAttachments(config)
      $('settings').close()
      update()
    } catch (error) {
      $('config-error').textContent = String(error)
    }
  }
  let controller
  function reset() {
    maskKey()
    controller?.abort()
    stopLookup()
    turns.clear()
    catalog = draftCatalog = null
    probe?.abort()
    pending?.restore()
    config = pending = null
    stopVoice()
    debug.reset()
    debug.probe('')
    setFile()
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
    stopVoice()
    const selection = capture()
    selection.context = $('ai-context').value
    if (file) {
      selection.action = $('destination').value === 'new' ? 'create' : 'cursor'
      selection.label =
        file.name + ' · ' + $('destination').selectedOptions[0].text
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
    const version = revision()
    controller = new AbortController()
    const { signal } = controller
    busy = true
    update()
    log(instruction, 'question', selection.label)
    $('prompt').value = ''
    status.classList.remove('error')
    const thread = file
      ? Symbol()
      : selection.context === 'project'
        ? 'project'
        : selection.path
    const history = turns.get(thread) ?? []
    status.textContent = ''
    $('ai-stage').textContent = t('Pensando…')
    try {
      const attachment = file
        ? await prepare(file, $('delivery').value === 'original')
        : undefined
      if (signal.aborted) return
      const {
        answer,
        updated,
        replacement,
        svg,
        changes,
        created,
        entry,
        local,
      } = await propose({
        attachment,
        log: compilationLog,
        history,
        entrypoint: entrypoint(),
        language: { es: 'español', en: 'English', va: 'valencià' }[locale],
        files: new Map(project.files),
        selection,
        instruction,
        compile: (...args) => {
          $('ai-stage').textContent = t('Compilando…')
          return compile(...args)
        },
        ask: (prompt, attempt) => {
          const retry = attempt ? t('Corrigiendo con IA') + ' ' + attempt + '/3 · ' : ''
          $('ai-stage').textContent = retry + t('Esperando respuesta…')
          return debug.track(config, prompt, true, (trace) =>
            request(
              config,
              prompt,
              signal,
              (size) => {
                if (!signal.aborted)
                  $('ai-stage').textContent = retry + t('Recibiendo…') + ' ' + size
              },
              attachment,
              true,
              trace,
            ),
          )
        },
        current: () => !signal.aborted && revision() === version,
      })
      if (signal.aborted) return
      if (answer) {
        if (!attachment)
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
      if (created) {
        for (const [path, text] of created) {
          const before =
            !attachment && text && created.size === 1
              ? ui.models.get(selection.path).getValue()
              : ''
          await compare('+ ' + path, before, text)
        }
      } else if (changes) {
        for (const [path, text] of changes)
          await compare(path, ui.models.get(path).getValue(), text)
      } else
        await compare(
          selection.label,
          ui.models.get(selection.path).getValue(),
          updated,
        )
      if (signal.aborted) {
        $('diff').replaceChildren()
        return
      }
      if (version !== revision())
        throw Error(t('El documento cambió. Vuelve a solicitar la edición.'))
      const drafts = created ?? changes ?? new Map([[selection.path, updated]])
      const focus =
        entry ??
        (drafts.has(selection.path)
          ? selection.path
          : drafts.keys().next().value)
      const restore = ui.applyDraft(drafts, focus, svg)
      pending = {
        restore,
        thread,
        changes,
        created,
        entry,
        selection,
        replacement,
        version,
        instruction,
        svg,
      }
      status.textContent = local
        ? t('Capítulos preparados en este dispositivo sin consumir cuota.')
        : created
          ? t('Archivos nuevos. El original se conserva.')
          : t('Compilación correcta. Revisa los cambios.')
      $('accept').textContent = t('Aceptar')
      $('prompt').value = ''
    } catch (error) {
      if (!signal.aborted) {
        status.textContent = error.message
        status.classList.add('error')
      }
      if (config) $('prompt').value = instruction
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
    pending.restore()
    const path = pending.thread
    if (typeof path === 'string')
      turns.set(
        path,
        [
          ...(turns.get(path) ?? []),
          { user: pending.instruction, assistant: message },
        ].slice(-8),
      )
    pending = null
    if (file) setFile()
    const archive = document.createElement('div')
    archive.className = 'archived-diff'
    for (const detail of [...$('diff').children]) {
      detail.open = false
      archive.append(detail)
    }
    $('history').append(archive)
    status.textContent = ''
    log(message)
    update()
    $('messages').scrollTop = $('messages').scrollHeight
  }
  $('reject').onclick = () =>
    finish(t('Propuesta rechazada. Archivos sin cambios.'))
  $('accept').onclick = async () => {
    if (!pending || busy) return
    pending.restore()
    const { selection, replacement, version } = pending
    if (revision() !== version)
      return finish(t('El proyecto cambió. Se descartó la propuesta anterior.'))
    if (pending.created) {
      const proposal = pending
      busy = true
      update()
      $('ai-progress').hidden = true
      try {
        await createFromProposal(proposal.created, proposal.entry)
        if (pending === proposal)
          finish(
            t('Archivos creados') +
              ' · ' +
              [...proposal.created.keys()].join(', '),
          )
      } catch (error) {
        if (pending === proposal) finish(error.message)
      } finally {
        busy = false
        update()
      }
      return
    }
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
      checkAttachments(config)
    } catch (e) {
      config = null
      status.textContent = String(e)
    }
    update()
  }
  $('migration').addEventListener('close', restore)
  restore()
}
