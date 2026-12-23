import { IncompleteResponse } from './incomplete.js'
import { recordUsage } from './usage.js'
import { describeGeminiError } from './gemini-models.js'
import { t } from '../i18n.js'

// Keep incomplete events across TCP chunks. Never apply truncated edits.
export async function readGemini(response, progress, trace) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '',
    text = '',
    finishReason,
    promptFeedback
  function consume(event) {
    const payload = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n')
    if (!payload || payload === '[DONE]') return
    const chunk = JSON.parse(payload)
    recordUsage(trace, chunk)
    if (chunk.error) {
      const code = Number(chunk.error.code) || 500
      if (trace) trace.streamError = code
      throw describeGeminiError(code, chunk.error, trace)
    }
    promptFeedback = chunk.promptFeedback ?? promptFeedback
    const candidate = chunk.candidates?.[0]
    if (!candidate) return
    finishReason = candidate.finishReason ?? finishReason
    for (const part of candidate.content?.parts ?? []) {
      if (!part.thought && part.text) {
        text += part.text
        progress?.(text.length)
      }
    }
  }
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      const events = (buffer + value).split(/\r?\n\r?\n/)
      buffer = events.pop()
      events.forEach(consume)
    }
    consume(buffer)
  } finally {
    await reader.cancel().catch(() => {})
  }
  if (promptFeedback?.blockReason) return { promptFeedback }
  if (finishReason === 'MAX_TOKENS')
    throw new IncompleteResponse(
      t('Respuesta demasiado larga. Divide la petición en partes.'),
    )
  if (finishReason !== 'STOP')
    throw new IncompleteResponse(
      t('La respuesta llegó incompleta. Vuelve a enviar el mensaje.'),
    )
  return { candidates: [{ finishReason, content: { parts: [{ text }] } }] }
}
