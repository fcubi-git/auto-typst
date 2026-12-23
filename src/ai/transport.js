import { IncompleteResponse } from './incomplete.js'
import { recordUsage } from './usage.js'
import { typstInstructions } from './typst-instructions.js'
import { readGemini } from './gemini-stream.js'
import { attachBody } from './attachment.js'
import { deepSeekFailure, readDeepSeek } from './deepseek.js'
import { geminiBase, geminiError } from './gemini-models.js'
import { t } from '../i18n.js'
import { providers, authHeaders } from './providers.js'
export { providers }

export function endpoint({ provider, model, url }, stream = false) {
  if (!model.trim()) throw Error(t('Indica el modelo'))
  if (provider === 'gemini')
    return (
      geminiBase +
      '/' +
      encodeURIComponent(model) +
      (stream ? ':streamGenerateContent?alt=sse' : ':generateContent')
    )
  if (provider !== 'generic') {
    if (!providers[provider]?.url) throw Error(t('Proveedor desconocido'))
    return providers[provider].url
  }
  const target = new URL(url)
  if (
    target.protocol !== 'https:' &&
    !(
      target.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(target.hostname)
    )
  )
    throw Error(t('El endpoint debe usar HTTPS'))
  return target.href
}

export async function request(
  config,
  prompt,
  signal,
  progress,
  attachment,
  editing = false,
  trace,
) {
  if (!config.key) throw Error(t('Falta la clave'))
  const gemini = config.provider === 'gemini'
  const headers = { 'Content-Type': 'application/json', ...authHeaders(config) }
  const deep = config.provider === 'deepseek'
  const body = providerBody(
    config,
    prompt,
    attachment,
    editing,
    trace,
    gemini,
    deep,
  )
  const streaming = gemini && !trace?.plainHTTP
  if (gemini && trace?.plainText) delete body.generationConfig
  const url = endpoint(config, streaming)
  const timeout = AbortSignal.timeout(
    trace?.limitMs ?? (trace?.system ? 90000 : deep || gemini ? 240000 : 60000),
  )
  if (trace && gemini)
    trace.method = streaming ? 'streamGenerateContent' : 'generateContent'
  let data
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: gemini ? 'origin' : 'no-referrer',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    data = await readResponse(response, {
      attachment,
      trace,
      deep,
      gemini,
      progress,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted && trace) trace.timeout = true
    if (timeout.aborted || error.name === 'TimeoutError')
      throw Error(t('Tiempo de espera agotado. Prueba un modelo más rápido.'), {
        cause: error,
      })
    if (error instanceof TypeError) {
      if (gemini)
        throw Error(t('No se pudo conectar con Google.'), { cause: error })
      throw Error(
        new URL(url).host +
          ' · ' +
          t(
            'Conexión interrumpida. Comprueba la red y los permisos del navegador. Se conserva tu mensaje.',
          ),
        { cause: error },
      )
    }
    if (error instanceof SyntaxError)
      throw new IncompleteResponse(
        t('La respuesta llegó incompleta. Vuelve a enviar el mensaje.'),
        { cause: error },
      )
    throw error
  }
  return parseResult(data, config, trace, gemini, deep)
}
function providerBody(
  config,
  prompt,
  attachment,
  editing,
  trace,
  gemini,
  deep,
) {
  const body = gemini
    ? {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }
    : { model: config.model, messages: [{ role: 'user', content: prompt }] }
  if (config.provider === 'claude') body.max_tokens = 8192
  if (deep) {
    body.stream = true
    body.response_format = { type: 'json_object' }
  }
  if (editing || trace?.system) {
    const rules = editing ? typstInstructions : trace.system
    if (gemini) body.systemInstruction = { parts: [{ text: rules }] }
    else if (config.provider === 'claude') body.system = rules
    else body.messages.unshift({ role: 'system', content: rules })
  }
  const parts = Array.isArray(attachment)
    ? [...attachment].reverse()
    : [attachment]
  for (const part of parts)
    if (part?.data) attachBody(body, config.provider, part)
  return body
}
async function readResponse(
  response,
  { attachment, trace, deep, gemini, progress },
) {
  if (trace) {
    trace.http = response.status
    trace.sse = !!response.headers
      .get('content-type')
      ?.includes('text/event-stream')
  }
  if (!response.ok && gemini) throw await geminiError(response, trace)
  if (attachment?.data && [400, 413, 415, 422].includes(response.status))
    throw Error(
      t(
        'Solicitud con adjunto rechazada. Prueba extraer texto o cambiar de modelo. HTTP ',
      ) + response.status,
    )
  if (!response.ok && deep) throw deepSeekFailure(response.status)
  if (!response.ok) throw Error(t('Proveedor HTTP ') + response.status)
  if (deep) return readDeepSeek(response, progress, trace)
  else if (
    gemini &&
    response.headers.get('content-type')?.includes('text/event-stream')
  )
    return readGemini(response, progress, trace)
  const data = await response.json()
  recordUsage(trace, data)
  return data
}
function parseResult(data, config, trace, gemini, deep) {
  if (trace && gemini)
    trace.finish =
      data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason
  if (
    data.choices?.[0]?.finish_reason === 'length' ||
    data.stop_reason === 'max_tokens' ||
    data.candidates?.[0]?.finishReason === 'MAX_TOKENS'
  )
    throw new IncompleteResponse(
      t('Respuesta demasiado larga. Divide la petición en partes.'),
    )
  const text = deep
    ? data
    : gemini
      ? data.candidates?.[0]?.content?.parts
          ?.filter((part) => !part.thought)
          .map((part) => part.text ?? '')
          .join('')
      : config.provider === 'claude'
        ? data.content?.find((part) => part.type === 'text')?.text
        : data.choices?.[0]?.message?.content
  if (!text && gemini && data.promptFeedback?.blockReason)
    throw Error(t('Gemini ha bloqueado esta solicitud.'))
  if (!text) throw new IncompleteResponse(t('Respuesta vacía del proveedor'))
  try {
    if (trace) trace.generated = true
    if (gemini && trace?.plainText) return { answer: text.trim() }
    const parsed = JSON.parse(
      text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''),
    )
    if (trace) trace.json = true
    return parsed
  } catch {
    if (deep || /^\s*\{/.test(text))
      throw new IncompleteResponse(
        t('La respuesta llegó incompleta. Vuelve a enviar el mensaje.'),
      )
    return { answer: text }
  }
}
