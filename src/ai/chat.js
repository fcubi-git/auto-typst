import { reviewChanges } from '../editor/ai-review.js'
import { editorActions } from './editor-actions.js'
import { applyEdits } from './apply.js'
import { makeQuestion } from './ask.js'
import { updateControls } from './controls.js'
import { log, proposalStep, compare } from './messages.js'
import { conversation } from './conversation.js'
import { settings } from './settings.js'
import { direct, prepare, destination } from './attachment.js'
import { advanced, clean, dictation } from './advanced.js'
import { setupIdeas } from './ideas.js'
import { credential, onLogout } from '../session.js'
import { t, locale } from '../i18n.js'
import { endpoint, propose, retryLimit } from './byok-agent.js'
import {
  selectionBridge,
  attachmentTarget,
} from '../editor/selection-bridge.js'
const $ = (id) => document.getElementById(id)

export function chat(
  ui,
  project,
  compile,
  revision,
  createFromProposal,
  entrypoint,
  compilationLog,
) {
  const ready = editorActions(ui.editor)
  const status = $('reply')
  const turns = conversation()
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
    if (!ui.editor.getSelection()?.isEmpty()) return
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
  const capture = selectionBridge(
    ui,
    $('selection-badge'),
    $('ai-mode'),
    update,
  )
  function update() {
    updateControls({ contexts, config, busy, pending, file, stopVoice })
    ready.set(!$('prompt').disabled && !file)
    $('welcome').hidden =
      !config || !!file || busy || !!pending || !!$('history').childElementCount
  }
  $('ai-mode').addEventListener('change', () => {
    if (ui.editor.getSelection()?.isEmpty())
      $('ai-context').value = ['project', 'create'].includes($('ai-mode').value)
        ? 'project'
        : 'file'
    update()
  })
  $('ai-context').onchange = () => {
    $('ai-mode').value =
      $('ai-context').value === 'project' ? 'project' : 'auto'
    $('ai-mode').dispatchEvent(new Event('change'))
  }
  const { diagnostics, saveStatus, clear } = settings({
    current: () => config,
    update,
    reset,
    activate(next) {
      turns.clear()
      stopVoice()
      config = next
      setFile()
    },
  })
  let controller
  function reset() {
    clear()
    controller?.abort()
    turns.clear()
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
    selection.context = selection.locked ? 'selection' : $('ai-context').value
    if (file) {
      const target = literal
        ? 'cursor'
        : destination($('destination').value, instruction)
      attachmentTarget(
        ui,
        selection,
        file,
        target,
        $('destination').querySelector('option[value=' + target + ']').text,
      )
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
    const history = turns.get(thread)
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
        ask: makeQuestion({
          config,
          signal,
          attachment,
          literal,
          maxRetries,
          debug,
          saveStatus,
          thread,
          stage: $('ai-stage'),
        }),
        current: () => !signal.aborted && revision() === version,
      })
      if (signal.aborted) return
      if (answer) {
        turns.add(thread, instruction, answer)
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
      const drafts = created ?? changes ?? new Map([[selection.path, updated]])
      const differences = new Map()
      for (const [path, text] of drafts) {
        const before = created
          ? !attachment && text && created.size === 1
            ? ui.models.get(selection.path).getValue()
            : ''
          : ui.models.get(path).getValue()
        const label = created ? '+ ' + path : changes ? path : selection.label
        differences.set(path, compare(label, before, text))
      }
      if (signal.aborted) {
        $('diff').replaceChildren()
        return
      }
      if (version !== revision())
        throw Error(t('El documento cambió. Vuelve a solicitar la edición.'))
      const focus =
        entry ??
        (drafts.has(selection.path)
          ? selection.path
          : drafts.keys().next().value)
      const restore = ui.applyDraft(drafts, focus, svg)
      let endReview
      try {
        endReview = reviewChanges(ui, differences)
      } catch {
        endReview = () => {}
        notice(
          t(
            'No se pudieron resaltar los cambios. Revisa la propuesta completa antes de aceptar.',
          ),
        )
      }
      pending = {
        restore() {
          if (!endReview) return
          endReview()
          endReview = null
          restore()
        },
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
    if (!failed && !rejected) turns.add(path, pending.instruction, message)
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
    const { version } = pending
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
    finish(applyEdits(ui, pending))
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
