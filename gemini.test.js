import test from 'node:test'
import assert from 'node:assert/strict'
import { checkGemini } from './src/ai/gemini-check.js'

const model = 'gemini-selected'
const config = { provider: 'gemini', model, key: 'private-fixture' }
const challenge = {
  system: 'rules 123456',
  code: '123456',
  prompt: 'return code',
}
const reply = (text) => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
})
function mock(t, respond) {
  const calls = [],
    lines = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url, body })
    return respond(url, body, calls.length)
  })
  const run = (signal = new AbortController().signal) =>
    checkGemini(
      config,
      signal,
      Promise.resolve([model, 'gemini-pro', 'gemini-flash', 'gemini-other']),
      challenge,
      () => {},
      (s) => lines.push(s),
      (trace, e) => [trace.reason, e?.message].join(' '),
    )
  return { calls, lines, run }
}
test('Gemini · aísla transporte, sistema y JSON sin enviar documentos', async (t) => {
  const { calls, run } = mock(t, (url, body, n) => {
    const data = reply(n <= 2 ? 'OK' : '{"answer":"123456"}')
    return n === 1
      ? Response.json(data)
      : new Response('data: ' + JSON.stringify(data) + '\n\n', {
          headers: { 'Content-Type': 'text/event-stream' },
        })
  })
  assert.equal(await run(), true)
  assert.equal(calls.length, 4)
  assert.match(calls[0].url, /:generateContent$/)
  assert.deepEqual(calls[0].body, {
    contents: [{ parts: [{ text: 'Responde OK' }] }],
  })
  assert.deepEqual(calls[1].body, calls[0].body)
  assert.match(calls[1].url, /:streamGenerateContent\?alt=sse/)
  assert.equal(calls[2].body.systemInstruction.parts[0].text, challenge.system)
  assert.equal(calls[2].body.generationConfig, undefined)
  assert.equal(
    calls[3].body.generationConfig.responseMimeType,
    'application/json',
  )
})
test('Gemini · 404 prueba otra opción sin verificar el modelo original', async (t) => {
  const { calls, lines, run } = mock(t, (_, body, n) =>
    n === 1
      ? Response.json({ error: { status: 'NOT_FOUND' } }, { status: 404 })
      : Response.json(reply('{"answer":"123456"}')),
  )
  assert.equal(await run(), false)
  assert.equal(calls.length, 2)
  assert.match(calls[1].url, /gemini-flash:/)
  assert.match(lines.join(' '), /NOT_FOUND.*Cambiar modelo/)
  assert.equal(config.model, model)
})
test('Gemini · 503 con saturación, dos alternativas como máximo y sin secretos', async (t) => {
  const { calls, lines, run } = mock(t, () =>
    Response.json(
      {
        error: {
          status: 'UNAVAILABLE',
          message: 'overloaded private-fixture',
          details: [{ reason: 'PRIVATE_FIXTURE' }],
        },
      },
      { status: 503 },
    ),
  )
  assert.equal(await run(), false)
  assert.equal(calls.length, 4)
  assert.match(lines.join(' '), /UNAVAILABLE.*saturación/)
  assert.doesNotMatch(lines.join(' '), /private/i)
})
test('Gemini · se detiene ante cuota, incluso dentro de SSE', async (t) => {
  const { calls, lines, run } = mock(t, (_, body, n) =>
    n === 1
      ? Response.json(reply('OK'))
      : new Response(
          'data: {"error":{"code":429,"status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"25s"}]}}\n\n',
          { headers: { 'Content-Type': 'text/event-stream' } },
        ),
  )
  assert.equal(await run(), false)
  assert.equal(calls.length, 2)
  assert.match(lines.join(' '), /RESOURCE_EXHAUSTED.*25 s/)
})
test('Gemini · cancelar impide nuevas llamadas', async (t) => {
  const cancel = new AbortController()
  const { calls, run } = mock(t, () => {
    cancel.abort()
    return Response.json(reply('OK'))
  })
  await assert.rejects(run(cancel.signal), { name: 'AbortError' })
  assert.equal(calls.length, 1)
})

test('Gemini · un código incorrecto nunca verifica el chat', async (t) => {
  const { run, lines, calls } = mock(t, (_, body) =>
    Response.json(reply(body.systemInstruction ? '{"answer":"999999"}' : 'OK')),
  )
  assert.equal(await run(), false)
  assert.equal(calls.length, 6)
  assert.match(lines.join(' '), /Respuesta distinta/)
  assert.doesNotMatch(lines.join(' '), /999999/)
})

test('Gemini · la espera agotada permite probar el otro transporte', async (t) => {
  t.mock.method(AbortSignal, 'timeout', () =>
    AbortSignal.abort(new DOMException('timeout', 'TimeoutError')),
  )
  const { calls, run } = mock(t, () => {
    throw new DOMException('timeout', 'TimeoutError')
  })
  assert.equal(await run(), false)
  assert.equal(calls.length, 4)
  assert.match(calls[1].url, /streamGenerateContent/)
})
