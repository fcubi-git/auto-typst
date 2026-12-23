import { IncompleteResponse } from './incomplete.js'
import { recordUsage } from './usage.js'
import { t } from '../i18n.js'

export function deepSeekFailure(status) {
  const hint = {
    400: 'Revisa el modelo y el tamaño de la solicitud.',
    401: 'Comprueba la clave de DeepSeek.',
    402: 'Saldo insuficiente en DeepSeek.',
    403: 'Revisa el acceso a la API de DeepSeek.',
    404: 'Comprueba el identificador del modelo.',
    422: 'Revisa el modelo y el tamaño de la solicitud.',
    429: 'Demasiadas solicitudes. Espera antes de reintentar.',
  }
  return Error(
    'DeepSeek · HTTP ' +
      status +
      ' · ' +
      t(hint[status] ?? 'El servicio no está disponible. Inténtalo más tarde.'),
  )
}

// Only concatenate final content. Reasoning and keep-alive comments are not JSON output.
export async function readDeepSeek(response, progress, trace) {
  let text = '',
    finished = false
  function consume(choice) {
    if (choice?.finish_reason === 'length')
      throw new IncompleteResponse(
        t('Respuesta demasiado larga. Divide la petición en partes.'),
      )
    if (choice?.finish_reason && choice.finish_reason !== 'stop')
      throw Error(t('DeepSeek no pudo completar la respuesta.'))
    const part = choice?.delta?.content ?? choice?.message?.content
    if (part) {
      text += part
      progress?.(text.length)
    }
    if (choice?.finish_reason === 'stop') finished = true
  }
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const data = await response.json()
    recordUsage(trace, data)
    consume(data.choices?.[0])
    return text
  }
  let buffer = '',
    doneMarker = false
  function line(raw) {
    if (!raw.startsWith('data:')) return
    const data = raw.slice(5).trim()
    if (data === '[DONE]') {
      doneMarker = finished = true
      return
    }
    if (!data) return
    const event = JSON.parse(data)
    if (event.error) throw Error(t('DeepSeek no pudo completar la respuesta.'))
    recordUsage(trace, event)
    consume(event.choices?.[0])
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    while (!doneMarker) {
      const { value, done } = await reader.read()
      if (done) {
        line(buffer)
        break
      }
      const lines = (buffer + value).split('\n')
      buffer = lines.pop()
      for (const row of lines) line(row)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  if (!finished)
    throw new IncompleteResponse(
      t('Se interrumpió la respuesta de DeepSeek. Vuelve a enviar el mensaje.'),
    )
  return text
}
