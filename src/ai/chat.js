import { secretField } from '../editor/secret-field.js'
import { direct, prepare, destination } from './attachment.js'
import { listModels, modelOptions } from './providers.js'
import { connection, prefix } from './connection.js'
import { advanced, clean, dictation } from './advanced.js'
import { setupIdeas } from './ideas.js'
import { credential, setCredential, onLogout, remembered } from '../session.js'
import { t, locale } from '../i18n.js'
import {
  providers,
  endpoint,
  request,
  propose,
  retryLimit,
} from './byok-agent.js'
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
  return p
}

function proposalStep(step, number) {
  if (step === 'checking') {
    const messages = [
      'Estoy comprobando por primera vez si el código Typst que propongo compila.',
      'Estoy comprobando el código Typst por segunda vez.',
      'Estoy comprobando el código Typst por tercera vez.',
      'Estoy comprobando el código Typst por cuarta vez.',
    ]
    log(t(messages[number - 1]), 'check-step')
  } else if (step === 'correcting') {
    log(
      t(
        'La propuesta no compila. Voy a rehacerla a partir de los errores de compilación.',
      ),
      'check-step',
    )
  } else if (step === 'markup') {
    log(
      t('He usado LaTeX o Markdown. Voy a convertirlo a Typst.'),
      'check-step',
    )
  } else if (step === 'failed') {
    log(
      t('No he podido generar una propuesta válida. Inténtalo de otra forma.'),
    )
  }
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
  function notice(message) {
    log(clean(message, config?.key), 'notice', 'Auto Typst')
  }
  const stopVoice = dictation(status, $('dictate'), $('prompt'), (result) => {
    if (result === null) {
      notice(status.textContent)
      status.textContent = ''
    }
  })
  const debug = advanced(
    () => config,
    () => {
      $('ai-debug').close()
      diagnostics.run(config)
    },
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
  const contexts = document.querySelectorAll('[data-context]')
  for (const button of contexts)
    button.onclick = () => {
      $('ai-context').value = button.dataset.context
      $('ai-context').onchange()
    }
  let file
  function setFile(next) {
    if (file) turns.delete(file)
    for (const button of $('history').querySelectorAll('.insert-response'))
      button.remove()
    file = next
    $('attachment').value = ''
    $('attachment-name').textContent = file?.name || ''
    $('destination').value = 'auto'
    $('delivery').value =
      file &&
      file.type !== 'image/svg+xml' &&
      !/\.svg$/i.test(file.name) &&
      !(
        config?.fileTest?.mode === 'text' &&
        config.fileTest.types?.includes(file.type)
      ) &&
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
    for (const button of $('history').querySelectorAll('.insert-response'))
      button.disabled = busy || !!pending
    for (const button of contexts) {
      button.disabled = busy || !!pending
      button.setAttribute(
        'aria-pressed',
        button.dataset.context === $('ai-context').value,
      )
    }
    $('file-options').hidden = !file
    $('attached').hidden = !file
    $('ai-mode').hidden = !!file
    $('context-label').hidden = !!file
    $('ai-context').disabled = busy || !!pending
    $('ideas').hidden = !!file
    for (const id of ['attach', 'detach', 'destination', 'delivery'])
      $(id).disabled = busy
    $('attach').disabled = $('attachment').disabled =
      busy || !!pending || !config?.key
    const original = $('delivery').options[1]
    original.disabled = !file || !direct(config?.provider, file)
    if (original.disabled) $('delivery').value = 'text'
    $('prompt').placeholder = file
      ? t('Convierte este archivo a Typst…')
      : t('Pregunta o pide un cambio…')
    $('ai-progress').hidden = !busy
    $('send').hidden = busy
    $('byok').textContent = config
      ? t('IA · ') +
        config.model +
        (config.verified ? '' : ' · ' + t('Sin verificar'))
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
        ? t('Se envían el adjunto y su conversación, sin los demás documentos.')
        : config && $('ai-context').value === 'project'
          ? t(
              'Se envían todos los archivos de texto (incluidos SVG), metadatos de imágenes y conversación.',
            )
          : config
            ? t(
                'Se envían el archivo activo, metadatos de imágenes del proyecto y conversación.',
              )
            : t('Sin clave, los archivos permanecen en este dispositivo.')
    if (config)
      $('scope').textContent +=
        ' ' +
        t('Incluye los fallos de propuestas de IA del proyecto.') +
        ' ' +
        t('Reintentos automáticos') +
        ' · ' +
        retryLimit(config.maxRetries)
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
  let lookup, draftCatalog, trial
  const catalogs = new Map()
  function saveStatus(profile, changes) {
    if (profile === trial) {
      Object.assign(trial, changes)
      return
    }
    if (profile !== config) return
    const kind = 'ai.' + profile.provider
    const persist = remembered(kind)
    Object.assign(config, changes)
    setCredential(kind, config, persist)
    update()
  }
  const diagnostics = connection(saveStatus, (provider, ids) => {
    if ($('settings').open && trial?.provider === provider) {
      draftCatalog = ids
      populate(trial.model)
    } else catalogs.set(provider, ids)
  })
  const select = $('models')
  const refresh = $('refresh-models')
  const modelStatus = $('model-status')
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
    $('key').placeholder = saved ? prefix(saved.key) : ''
    $('key-state').hidden = !saved || !!$('key').value
    $('key-state').textContent = permanent
      ? t('Clave guardada en este navegador')
      : t('Clave disponible hasta recargar')
    if (saved)
      $('key-state').textContent +=
        ' · ' + t(saved.verified ? 'Verificado' : 'Sin verificar')
  }
  $('url').oninput = () => {
    maskKey()
    keyState()
  }
  function stopLookup() {
    lookup?.abort()
    lookup = null
    refresh.disabled = false
    modelStatus.textContent = ''
    modelStatus.classList.remove('error')
  }
  function populate(current) {
    const options = modelOptions($('provider').value, draftCatalog ?? [])
    const models = options.map((option) => option.id)
    select.replaceChildren(
      ...options.map(({ id, label }) => new Option(label, id)),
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
    const provider = $('provider').value
    $('endpoint-preview').textContent =
      provider === 'generic'
        ? ''
        : (providers[provider].url ??
          providers[provider].catalog + '/…:streamGenerateContent?alt=sse')
    $('custom-model').hidden = $('model').disabled = !!select.value
  }
  $('key').oninput = () => {
    keyState()
    stopLookup()
    if (draftCatalog) {
      draftCatalog = null
      populate(select.value || $('model').value.trim())
    }
  }
  refresh.onclick = async () => {
    stopLookup()
    const provider = $('provider').value
    if (provider === 'generic') return
    const key = inputKey()
    if (!key) {
      modelStatus.textContent = t('Introduce la clave')
      $('key').focus()
      return
    }
    lookup = new AbortController()
    const { signal } = lookup
    refresh.disabled = true
    modelStatus.textContent = t('Comprobando…')
    try {
      const models = await listModels({ provider, key }, signal)
      if (signal.aborted || !$('settings').open) return
      const current = select.value || $('model').value.trim()
      const missing = current && !models.includes(current)
      draftCatalog = models
      const useCatalog =
        missing && !profile() && current === 'gemini-flash-latest'
      populate(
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
      if (!signal.aborted) refresh.disabled = false
    }
  }
  function choose(provider) {
    trial = null
    maskKey()
    $('key').autocomplete = 'section-' + provider + ' new-password'
    stopLookup()
    const saved = profile()
    const generic = provider === 'generic'
    $('key').value = ''
    $('ai-retries').value = String(retryLimit(saved?.maxRetries))
    $('ai-remember').checked = remembered('ai.' + provider)
    $('forget').disabled = !saved
    $('gemini-notice').hidden = provider !== 'gemini'
    $('gemini-catalog').hidden = generic
    $('model-legend').hidden = generic
    refresh.hidden = generic
    if (provider === 'gemini')
      modelStatus.textContent = t(
        'Consulta el catálogo de Google con tu clave. No se envía el documento.',
      )
    $('config-error').textContent = ''
    $('address').hidden = $('url').disabled = !generic
    $('url').value = generic ? (saved?.url ?? '') : ''
    select.parentElement.hidden = generic
    keyState()
    draftCatalog = catalogs.get(provider) ?? null
    populate(saved?.model)
  }
  $('provider').onchange = () => choose($('provider').value)
  const tabs = Array.from(document.querySelectorAll('#settings [role=tab]'))
  function showTab(tab) {
    if (tab.id !== 'tab-ai') maskKey()
    for (const item of tabs) {
      const selected = tab === item
      item.tabIndex = selected ? 0 : -1
      item.setAttribute('aria-selected', String(selected))
      $(item.getAttribute('aria-controls')).hidden = !selected
    }
  }
  tabs.forEach((tab, index) => {
    tab.onclick = () => showTab(tab)
    tab.onkeydown = (event) => {
      const next = {
        ArrowRight: index + 1,
        ArrowLeft: index - 1,
        Home: 0,
        End: tabs.length - 1,
      }[event.key]
      if (typeof next !== 'number') return
      event.preventDefault()
      const target = tabs[(next + tabs.length) % tabs.length]
      showTab(target)
      target.focus()
    }
  })
  for (const button of document.querySelectorAll('.settings')) {
    button.onclick = () => {
      showTab($(button.id === 'options' ? 'tab-appearance' : 'tab-ai'))
      $('settings-form').reset()
      $('provider').value = config?.provider ?? 'gemini'
      choose($('provider').value)
      $('settings').showModal()
    }
  }
  $('settings').onclose = () => {
    trial = null
    stopLookup()
    $('key').value = ''
  }
  $('settings-form').onsubmit = (event) => {
    maskKey()
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.model = $('models').value || next.model.trim()
      next.maxRetries = retryLimit(Number(next.maxRetries))
      next.key = inputKey()
      if (!next.key) throw Error(t('Introduce la clave'))
      endpoint(next)
      stopLookup()
      const saved = [trial, profile()].find(
        (item) =>
          item?.provider === next.provider &&
          item.key === next.key &&
          item.model === next.model &&
          item.url === next.url,
      )
      next.verified = saved?.verified ?? false
      next.fileTest = saved?.fileTest
      next.pdfVerified = saved?.pdfVerified
      if (event.submitter === $('diagnose')) {
        trial = next
        trial.verified = false
        diagnostics.run(trial)
        return
      }
      setCredential('ai', next, $('ai-remember').checked)
      turns.clear()
      if (draftCatalog) catalogs.set(next.provider, draftCatalog)
      else catalogs.delete(next.provider)
      stopVoice()
      config = next
      setFile()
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
    catalogs.clear()
    draftCatalog = null
    diagnostics.reset()
    pending?.restore()
    config = pending = null
    stopVoice()
    debug.reset()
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
    catalogs.delete(provider)
    if (provider === config?.provider) reset()
    else choose(provider)
  }
  $('ai-stop').onclick = () => {
    controller?.abort()
    status.textContent = t('Solicitud detenida.')
  }
  $('ask').onsubmit = (event) => {
    event.preventDefault()
    return submit()
  }
  async function submit(literal) {
    const instruction = literal
      ? t('Insertar respuesta en el cursor')
      : $('prompt').value.trim()
    if (!instruction || busy || !config || pending) return
    stopVoice()
    $('chat-options').hidePopover()
    const selection = capture(file ? '' : instruction, $('ai-context').value)
    selection.context = $('ai-context').value
    if (file) {
      const target = literal
        ? 'cursor'
        : destination($('destination').value, instruction)
      selection.action = target === 'new' ? 'create' : 'cursor'
      selection.label =
        file.name +
        ' · ' +
        $('destination').querySelector('option[value=' + target + ']').text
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
    const maxRetries = literal ? 0 : retryLimit(config.maxRetries)
    controller = new AbortController()
    const { signal } = controller
    busy = true
    update()
    log(instruction, 'question', selection.label)
    if (!literal) $('prompt').value = ''
    status.classList.remove('error')
    const thread = file
      ? file
      : selection.context === 'project'
        ? 'project'
        : selection.path
    const history = turns.get(thread) ?? []
    status.textContent = ''
    $('ai-stage').textContent = t('Pensando…')
    try {
      const attachment = literal
        ? { name: file.name }
        : file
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
        log: literal ? undefined : compilationLog,
        origin: {
          provider: config.provider,
          model: clean(config.model, config.key),
        },
        maxRetries,
        onStep: proposalStep,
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
          if (literal)
            return { source: '#text(' + JSON.stringify(literal) + ')' }
          const retry = attempt
            ? t('Corrigiendo con IA') + ' ' + attempt + '/' + maxRetries + ' · '
            : ''
          $('ai-stage').textContent = retry + t('Esperando respuesta…')
          const current = config
          const start = performance.now()
          let received = 0
          const timer = setInterval(() => {
            if (!signal.aborted)
              $('ai-stage').textContent =
                retry +
                (received
                  ? t('Recibiendo…') + ' ' + received
                  : t('Esperando respuesta…')) +
                ' · ' +
                Math.floor((performance.now() - start) / 1000) +
                ' s'
          }, 1000)
          return debug.track(current, prompt, true, async (trace) => {
            try {
              const result = await request(
                config,
                prompt,
                signal,
                (size) => {
                  received = size
                  if (!signal.aborted)
                    $('ai-stage').textContent =
                      retry + t('Recibiendo…') + ' ' + size
                },
                attachment,
                true,
                trace,
              )
              if (attachment && !signal.aborted && !attempt)
                saveStatus(current, {
                  fileTest: {
                    mode: attachment.data ? 'original' : 'text',
                    count: 1,
                    types: [thread.type || 'application/octet-stream'],
                  },
                })
              return result
            } catch (error) {
              if (
                !signal.aborted &&
                (trace.timeout || [401, 403, 404, 429].includes(trace.http))
              )
                saveStatus(current, { verified: false })
              throw error
            } finally {
              clearInterval(timer)
            }
          })
        },
        current: () => !signal.aborted && revision() === version,
      })
      if (signal.aborted) return
      if (answer) {
        turns.set(
          thread,
          [...history, { user: instruction, assistant: answer }].slice(-8),
        )
        const bubble = log(answer, 'answer')
        if (attachment) {
          const insert = document.createElement('button')
          insert.type = 'button'
          insert.className = 'insert-response'
          insert.textContent = t('Insertar respuesta en el cursor')
          insert.onclick = () => submit(answer)
          bubble.append(document.createElement('br'), insert)
        }
        status.textContent = ''
        if (!literal) $('prompt').value = ''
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
      if (!literal) $('prompt').value = ''
    } catch (error) {
      if (!signal.aborted) {
        status.textContent = ''
        notice(error.message)
      }
      if (config && !literal) $('prompt').value = instruction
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
  function finish(message, failed = false, rejected = false) {
    pending.restore()
    const path = pending.thread
    if (!failed && !rejected)
      turns.set(
        path,
        [
          ...(turns.get(path) ?? []),
          { user: pending.instruction, assistant: message },
        ].slice(-8),
      )
    pending = null
    if (file && !failed && !rejected) setFile()
    const archive = document.createElement('div')
    archive.className = 'archived-diff'
    for (const detail of [...$('diff').children]) {
      detail.open = false
      archive.append(detail)
    }
    $('history').append(archive)
    status.textContent = ''
    if (failed) notice(message)
    else log(message)
    update()
    $('messages').scrollTop = $('messages').scrollHeight
  }
  $('reject').onclick = () =>
    finish(t('Propuesta rechazada. Archivos sin cambios.'), false, true)
  $('accept').onclick = async () => {
    if (!pending || busy) return
    pending.restore()
    const { selection, replacement, version } = pending
    if (revision() !== version)
      return finish(
        t('El proyecto cambió. Se descartó la propuesta anterior.'),
        true,
      )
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
        if (pending === proposal) finish(error.message, true)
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
    } catch (e) {
      config = null
      notice(String(e))
    }
    update()
  }
  $('migration').addEventListener('close', restore)
  restore()
}
