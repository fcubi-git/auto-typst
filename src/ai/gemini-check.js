import { request, endpoint } from './byok-agent.js'
import { t } from '../i18n.js'

// Keep the challenge out of the user message, including on alternate models.
export async function checkGemini(
  config,
  signal,
  catalog,
  challenge,
  update,
  log,
  outcome,
) {
  const basic = t('Texto simple')
  const rules = t('Instrucciones de sistema')
  const json = rules + ' + JSON MIME'
  async function probe(model, stage, flags, limitMs) {
    signal.throwIfAborted()
    const target = { ...config, model }
    const trace = { ...flags, limitMs }
    const label = stage + ' · ' + model
    update(label)
    const start = performance.now()
    let ok = false,
      error
    try {
      const result = await request(
        target,
        trace.system ? challenge.prompt : 'Responde OK',
        signal,
        undefined,
        undefined,
        false,
        trace,
      )
      if (!trace.system) ok = /^OK[.!]?$/i.test(result.answer)
      else {
        const answer = trace.plainText
          ? JSON.parse(result.answer)?.answer
          : result?.answer
        ok =
          (trace.plainText || trace.json) && String(answer) === challenge.code
      }
    } catch (e) {
      // Parsing an unexpected answer can expose its contents in a SyntaxError.
      if (!(e instanceof SyntaxError)) error = e
    }
    signal.throwIfAborted()
    const status = trace.streamError || trace.http
    const details = [
      (ok ? '✓ ' : '✗ ') + label,
      'POST ' + endpoint(target, !flags.plainHTTP),
      outcome(trace, error),
      trace.http === 200 && (trace.sse ? 'SSE' : 'HTTP JSON'),
      !ok && !error && t('Respuesta distinta de la esperada'),
      Math.round(performance.now() - start) + ' ms',
    ]
    log(details.filter(Boolean).join(' · '))
    return {
      ok,
      stop:
        trace.blocked ||
        [401, 403, 429].includes(status) ||
        (!trace.http && !trace.timeout),
      status,
    }
  }
  const full = { system: challenge.system }
  const simple = await probe(
    config.model,
    '1/4 · ' + basic,
    { plainHTTP: true, plainText: true },
    20000,
  )
  if (simple.stop) return false
  if (simple.status !== 404) {
    const stream = await probe(
      config.model,
      '2/4 · ' + basic + ' + SSE',
      { plainText: true },
      20000,
    )
    if (stream.stop) return false
    if (simple.ok && stream.status !== 200)
      log(t('El texto simple funcionó, pero falló la petición con streaming.'))
    if (
      stream.status !== 404 &&
      (stream.status === 200 || simple.status === 200)
    ) {
      if (stream.status === 200) {
        const system = await probe(
          config.model,
          '3/4 · ' + rules,
          { ...full, plainText: true },
          30000,
        )
        if (system.stop) return false
      }
      const result = await probe(config.model, '4/4 · ' + json, full, 45000)
      if (result.ok || result.stop) return !!result.ok
    }
  }
  const ids = await catalog
  signal.throwIfAborted()
  const candidates = (ids ?? [])
    .filter((id) => id !== config.model)
    .sort((a, b) => Number(b.includes('flash')) - Number(a.includes('flash')))
    .slice(0, 2)
  for (const id of candidates) {
    const alt = await probe(id, t('Alternativa') + ' · ' + json, full, 25000)
    if (alt.ok) {
      log(t('Puedes seleccionar este modelo en «Cambiar modelo»') + ' · ' + id)
      break
    }
    if (alt.stop) break
  }
  // An alternate model must never validate the user's selected model.
  return false
}
