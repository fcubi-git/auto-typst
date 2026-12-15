import { t } from '../i18n.js'

export const geminiBase =
  'https://generativelanguage.googleapis.com/v1beta/models'

export async function listGeminiModels(key, signal) {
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
    const response = await fetch(url, {
      headers: { 'x-goog-api-key': key },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: timeout,
    }).catch(() => {
      throw Error(t('No se pudo conectar con Google.'))
    })
    if ([400, 401, 403].includes(response.status))
      throw Error(t('Comprueba la clave de Gemini y sus permisos.'))
    if (response.status === 429)
      throw Error(t('Google ha limitado las consultas. Inténtalo más tarde.'))
    if (!response.ok) throw Error(t('Proveedor HTTP ') + response.status)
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
