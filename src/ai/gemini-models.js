import { t } from '../i18n.js'

export const geminiBase =
  'https://generativelanguage.googleapis.com/v1beta/models'

export async function listGeminiModels(key, signal, trace = {}) {
  const ids = new Set()
  const pages = new Set()
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(20000)])
  let token = ''
  do {
    if (pages.has(token))
      throw Error(t('No se pudo completar la lista de modelos.'))
    pages.add(token)
    const url = new URL(geminiBase)
    url.searchParams.set('pageSize', '1000')
    if (token) url.searchParams.set('pageToken', token)
    delete trace.http
    const response = await fetch(url, {
      headers: { 'x-goog-api-key': key },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'origin',
      signal: timeout,
    }).catch(() => {
      trace.timeout = timeout.aborted && !signal.aborted
      throw Error(t('No se pudo conectar con Google.'))
    })
    trace.http = response.status
    if (!response.ok) throw await geminiError(response, trace)
    const data = await response.json().catch(() => null)
    if (!Array.isArray(data?.models))
      throw Error(t('No se pudo completar la lista de modelos.'))
    for (const model of data.models) {
      if (!model?.supportedGenerationMethods?.includes('generateContent'))
        continue
      const id = model.name?.match(/^models\/(gemini-[a-zA-Z0-9._-]+)$/)?.[1]
      // Some media-only models also advertise generateContent.
      if (
        id &&
        !/(?:^|-)(?:image|tts|live|audio|robotics|computer-use|embedding|transcribe)(?:-|$)/i.test(
          id,
        )
      )
        ids.add(id)
    }
    token = data.nextPageToken
  } while (token)
  if (!ids.size)
    throw Error(t('Google no devolvió modelos Gemini compatibles.'))
  return [...ids].sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
}

// Never echo upstream error details, which may contain credentials or input.
export async function geminiError(response, trace) {
  const { status } = response
  const data = await response.json().catch(() => null)
  return describeGeminiError(
    status,
    data?.error,
    trace,
    response.headers.get('retry-after'),
  )
}

export function describeGeminiError(status, error, trace, retry) {
  const reason = error?.details?.find?.((item) => item?.reason)?.reason
  const details = Array.isArray(error?.details) ? error.details : []
  const delay = retry || details.find((item) => item?.retryDelay)?.retryDelay
  const codes = [error?.status, reason].filter((code) =>
    [
      'INVALID_ARGUMENT',
      'PERMISSION_DENIED',
      'UNAUTHENTICATED',
      'NOT_FOUND',
      'FAILED_PRECONDITION',
      'RESOURCE_EXHAUSTED',
      'INTERNAL',
      'UNAVAILABLE',
      'DEADLINE_EXCEEDED',
      'API_KEY_HTTP_REFERRER_BLOCKED',
      'API_KEY_INVALID',
      'API_KEY_EXPIRED',
      'API_KEY_SERVICE_BLOCKED',
      'SERVICE_DISABLED',
      'BILLING_DISABLED',
      'RATE_LIMIT_EXCEEDED',
      'QUOTA_EXCEEDED',
    ].includes(code),
  )
  if (typeof delay === 'string' && /^\d{1,7}(?:\.\d+)?s?$/.test(delay))
    codes.push('Retry-After ' + parseFloat(delay) + ' s')
  if (trace) trace.reason = codes.join(' · ')
  const msg = error?.message ?? ''
  if (trace)
    trace.blocked =
      codes.some((c) =>
        /API_KEY|BILLING_DISABLED|SERVICE_DISABLED|RESOURCE_EXHAUSTED|PERMISSION_DENIED/.test(
          c,
        ),
      ) ||
      /leaked|reported as compromised|api key (not valid|expired)/i.test(msg)
  let label
  if (/leaked|reported as compromised/i.test(msg))
    label =
      'Google ha bloqueado una clave expuesta. Revócala y crea otra en AI Studio.'
  else if (
    reason === 'API_KEY_HTTP_REFERRER_BLOCKED' ||
    /refer(r)?er/i.test(msg)
  )
    label =
      'Google bloquea este sitio. Revisa los sitios web permitidos para la clave.'
  else if (
    reason === 'API_KEY_INVALID' ||
    status === 401 ||
    /api key (not valid|expired)/i.test(msg)
  )
    label =
      'Clave de Gemini no válida o caducada. Revisa la clave en AI Studio.'
  else if (status === 429 || error?.status === 'RESOURCE_EXHAUSTED')
    label =
      'Gemini ha alcanzado un límite. Revisa la cuota del modelo y del proyecto en AI Studio.'
  else if (status === 404)
    label = 'Modelo no disponible. Actualiza los modelos y elige otro.'
  else if (/location|region/i.test(msg))
    label = 'Gemini no está disponible en esta región.'
  else if (status === 403)
    label = 'Comprueba la clave de Gemini y sus permisos.'
  else if (status === 400)
    label =
      'Google rechazó la petición. Revisa la clave y la compatibilidad del modelo.'
  else if (status === 503 && /high demand|overload|capacity/i.test(msg))
    label = 'Google indica saturación del modelo. Reintenta más tarde.'
  else if (status >= 500) label = 'Gemini no está disponible temporalmente.'
  else label = 'No se pudo conectar con Google.'
  return Error('Gemini · HTTP ' + status + ' · ' + t(label))
}
