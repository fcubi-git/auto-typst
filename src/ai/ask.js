import { request } from './transport.js'
import { t } from '../i18n.js'

export function makeQuestion({
  config,
  signal,
  attachment,
  literal,
  maxRetries,
  debug,
  saveStatus,
  thread,
  stage,
}) {
  return (prompt, attempt) => {
    if (literal) return { source: '#text(' + JSON.stringify(literal) + ')' }
    const retry = attempt
      ? t('Corrigiendo con IA') + ' ' + attempt + '/' + maxRetries + ' · '
      : ''
    stage.textContent = retry + t('Esperando respuesta…')

    const start = performance.now()
    let received = 0
    const timer = setInterval(() => {
      if (!signal.aborted)
        stage.textContent =
          retry +
          (received
            ? t('Recibiendo…') + ' ' + received
            : t('Esperando respuesta…')) +
          ' · ' +
          Math.floor((performance.now() - start) / 1000) +
          ' s'
    }, 1000)
    return debug.track(config, prompt, true, async (trace) => {
      try {
        const result = await request(
          config,
          prompt,
          signal,
          (size) => {
            received = size
            if (!signal.aborted)
              stage.textContent = retry + t('Recibiendo…') + ' ' + size
          },
          attachment,
          true,
          trace,
        )
        if (attachment && !signal.aborted && !attempt)
          saveStatus(config, {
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
          saveStatus(config, { verified: false })
        throw error
      } finally {
        clearInterval(timer)
      }
    })
  }
}
