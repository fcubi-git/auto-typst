import { t, locale } from '../i18n.js'
import { typstInstructions } from './typst-instructions.js'
import { credential } from '../session.js'
const $ = (id) => document.getElementById(id)
function clean(value, key) {
  let text = String(value)
  for (const secret of [
    key,
    credential('github')?.key,
    ...['gemini', 'claude', 'openai', 'generic', 'deepseek'].map(
      (p) => credential('ai.' + p)?.key,
    ),
  ])
    if (secret) text = text.replaceAll(secret, '[***]')
  return text.replace(/(?:AIza|AQ\.|github_pat_|ghp_|sk-)[\w.-]{10,}/g, '[***]')
}
export function advanced(current, retry) {
  let report = '',
    prompt = '',
    pdf = '',
    checking = false
  function refresh() {
    const config = current()
    $('ai-report').textContent = [
      report || clean(config?.model ?? '', config?.key),
      'PDF · ' +
        (config?.pdfVerified ? t('Verificado') : pdf || t('Sin verificar')),
    ]
      .filter(Boolean)
      .join('\n')
    $('debug-text').value = prompt
    $('copy-prompt').disabled = !prompt
    $('retry-pdf').disabled =
      document.body.classList.contains('reviewing') ||
      !$('ai-progress').hidden ||
      !config ||
      checking ||
      config.provider === 'deepseek'
  }
  function reset() {
    report = prompt = ''
    $('debug-status').textContent = ''
    refresh()
  }
  $('advanced').onclick = () => {
    refresh()
    $('ai-debug').showModal()
  }
  $('retry-pdf').onclick = () => retry()
  for (const [button, source] of [
    ['copy-report', 'ai-report'],
    ['copy-prompt', 'debug-text'],
  ]) {
    $(button).onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          $(source).value || $(source).textContent,
        )
        $('debug-status').textContent = t('Copiado')
      } catch {
        const range = document.createRange()
        range.selectNodeContents($(source))
        window.getSelection().removeAllRanges()
        window.getSelection().addRange(range)
        $(source).select?.()
        $('debug-status').textContent = t('Usa Ctrl+C para copiar.')
      }
    }
  }
  let serial = 0
  return {
    reset() {
      serial++
      reset()
    },
    probe(value, busy = false) {
      pdf = value
      checking = busy
      refresh()
    },
    async track(config, text, editing, call) {
      $('debug-status').textContent = ''
      const id = ++serial
      const info = {}
      const start = performance.now()
      prompt = clean(
        (editing ? typstInstructions + '\n\n' : '') + text,
        config.key,
      )
      const label = clean(config.provider + ' · ' + config.model, config.key)
      report = label + ' · …'
      refresh()
      let outcome = 'OK'
      try {
        return await call(info)
      } catch (error) {
        outcome =
          error.name === 'AbortError'
            ? t('Cancelado')
            : clean(error.message, config.key)
        throw error
      } finally {
        if (id === serial) {
          report = clean(
            [
              label,
              info.http ? 'HTTP ' + info.http : '',
              info.reason,
              /^[A-Z_]{2,64}$/.test(info.finish) ? info.finish : '',
              Math.round(performance.now() - start) + ' ms',
              outcome,
            ]
              .filter(Boolean)
              .join('\n'),
            config.key,
          )
          refresh()
        }
      }
    },
  }
}

export function dictation(status) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  const button = $('dictate'),
    input = $('prompt')
  let active
  function stop() {
    const old = active
    active = null
    button.setAttribute('aria-pressed', 'false')
    old?.abort()
  }
  button.onclick = () => {
    if (active) {
      active.stop()
      return
    }
    if (!Speech) {
      status.textContent = t('Dictado no disponible en este navegador.')
      return
    }
    if (!sessionStorage.getItem('auto-typst.voice')) {
      if (
        !confirm(
          t(
            'El navegador puede enviar audio a su servicio de reconocimiento de voz. ¿Activar el dictado?',
          ),
        )
      )
        return
      sessionStorage.setItem('auto-typst.voice', '1')
    }
    try {
      const voice = new Speech()
      active = voice
      voice.lang = { es: 'es-ES', va: 'ca-ES', en: 'en-GB' }[locale]
      voice.onresult = (e) => {
        if (active !== voice || input.disabled) return
        const text = e.results[e.resultIndex][0].transcript
        const prefix = input.value.slice(0, input.selectionStart)
        input.setRangeText(
          (/\S$/.test(prefix) ? ' ' : '') + text,
          input.selectionStart,
          input.selectionEnd,
          'end',
        )
        input.focus()
      }
      voice.onerror = () => {
        if (active === voice)
          status.textContent = t(
            'No se pudo dictar. Revisa el micrófono y sus permisos.',
          )
      }
      voice.onend = () => {
        if (active === voice) {
          active = null
          button.setAttribute('aria-pressed', 'false')
        }
      }
      status.textContent = ''
      voice.start()
      button.setAttribute('aria-pressed', 'true')
    } catch {
      stop()
      status.textContent = t(
        'No se pudo dictar. Revisa el micrófono y sus permisos.',
      )
    }
  }
  return stop
}
