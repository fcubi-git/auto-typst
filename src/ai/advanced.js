import { formatUsage } from './usage.js'
import { providers } from './providers.js'
import { t, locale } from '../i18n.js'
import { typstInstructions } from './typst-instructions.js'
import { credential } from '../session.js'
const $ = (id) => document.getElementById(id)
export function clean(value, key) {
  let text = String(value)
  for (const secret of [
    key,
    credential('github')?.key,
    ...Object.keys(providers).map((p) => credential('ai.' + p)?.key),
  ])
    if (secret) text = text.replaceAll(secret, '[***]')
  return text.replace(/(?:AIza|AQ\.|github_pat_|ghp_|sk-)[\w.-]{10,}/g, '[***]')
}
export function advanced(current, retry) {
  let report = '',
    prompt = ''
  function refresh() {
    const config = current()
    $('ai-report').textContent = [
      report || clean(config?.model ?? '', config?.key),
      t('Adjuntos') +
        ' · ' +
        (config?.fileTest || config?.pdfVerified
          ? t('Envío con respuesta')
          : t('Sin verificar')),
    ]
      .filter(Boolean)
      .join('\n')
    $('debug-text').value = prompt
    $('copy-prompt').disabled = !prompt
    $('retry-pdf').disabled =
      document.body.classList.contains('reviewing') ||
      !$('ai-progress').hidden ||
      !config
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
              info.http
                ? 'HTTP ' + info.http + ' · CORS ✓'
                : info.timeout || outcome === t('Cancelado')
                  ? ''
                  : t(
                      'Sin respuesta HTTP accesible. CORS, red o tiempo de espera sin determinar.',
                    ),
              info.method,
              info.reason,
              /^[A-Z_]{2,64}$/.test(info.finish) ? info.finish : '',
              Math.round(performance.now() - start) + ' ms',
              formatUsage(info.usage),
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

export function dictation(
  status,
  button = $('dictate'),
  input = $('prompt'),
  change = () => {},
) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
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
    change(false)
    if (!Speech) {
      status.textContent = t('Dictado no disponible en este navegador.')
      change(null)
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
        change(true)
      }
      voice.onerror = () => {
        if (active !== voice) return
        status.textContent = t(
          'No se pudo dictar. Revisa el micrófono y sus permisos.',
        )
        change(null)
      }
      voice.onend = () => {
        if (active === voice) {
          if (status.textContent === t('Escuchando…')) status.textContent = ''
          active = null
          button.setAttribute('aria-pressed', 'false')
        }
      }
      status.textContent = t('Escuchando…')
      button.setAttribute('aria-pressed', 'true')
      voice.start()
    } catch {
      stop()
      status.textContent = t(
        'No se pudo dictar. Revisa el micrófono y sus permisos.',
      )
      change(null)
    }
  }
  return stop
}
