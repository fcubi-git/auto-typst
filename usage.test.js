import test from 'node:test'
import assert from 'node:assert/strict'
import { propose } from './src/ai/byok-agent.js'
import { formatUsage, recordUsage } from './src/ai/usage.js'
import { readGemini } from './src/ai/gemini-stream.js'
import { readDeepSeek } from './src/ai/deepseek.js'

test('contexto estable antes del historial, los ejemplos y la consulta', async () => {
  const entries = [
    ['main.typ', 'activo'],
    ['z.typ', 'Z'],
    ['a.typ', 'A'],
    ['b.md', 'B'],
    ['a.md', 'A'],
  ]
  const prompts = []
  for (const instruction of ['Hola', 'Dibuja un circuito']) {
    await propose({
      files: new Map(entries.reverse()),
      selection: { path: 'main.typ', action: 'project', selected: '' },
      history: [{ user: instruction }],
      instruction,
      current: () => true,
      ask: async (prompt) => {
        prompts.push(prompt)
        return { answer: 'ok' }
      },
    })
  }
  assert.equal(prompts.length, 2)
  const prefixes = prompts.map(
    (p) =>
      p.split('\nDocumento: ')[0] +
      '\n' +
      p.split('\nDocumento: ')[1].split('\n')[0],
  )
  assert.equal(prefixes[0], prefixes[1])
  assert.match(
    prefixes[0],
    /"files":{"a.typ":"A","z.typ":"Z","main.typ":"activo"}/,
  )
  assert.ok(prompts[1].endsWith('Petición: Dibuja un circuito'))
})

test('consumo ausente, cero explícito y entradas en caché de Claude', () => {
  const trace = {}
  recordUsage(trace, { usage: { prompt_tokens: 120, completion_tokens: 10 } })
  assert.equal(
    formatUsage(trace.usage),
    'Tokens de entrada 120 · Tokens de salida 10',
  )
  recordUsage(trace, { usage: { prompt_tokens_details: { cached_tokens: 0 } } })
  assert.match(formatUsage(trace.usage), /caché 0 \(0 %\)/)
  const claude = {}
  recordUsage(claude, {
    usage: {
      input_tokens: 10,
      cache_creation_input_tokens: 10,
      cache_read_input_tokens: 80,
      output_tokens: 4,
    },
  })
  assert.deepEqual(claude.usage, { input: 100, output: 4, cached: 80 })
  assert.equal(formatUsage(), '')
})

function stream(events) {
  return new Response(
    new ReadableStream({
      start(c) {
        for (const event of events)
          c.enqueue(
            new TextEncoder().encode('data: ' + JSON.stringify(event) + '\n\n'),
          )
        c.close()
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  )
}
test('consumo acumulado tras el último texto de DeepSeek y Gemini', async () => {
  const deep = {},
    gemini = {}
  const text = await readDeepSeek(
    stream([
      { choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }] },
      {
        choices: [],
        usage: {
          prompt_tokens: 20,
          prompt_cache_hit_tokens: 10,
          completion_tokens: 4,
        },
      },
    ]),
    null,
    deep,
  )
  assert.equal(text, 'ok')
  await readGemini(
    stream([
      {
        candidates: [
          { finishReason: 'STOP', content: { parts: [{ text: 'ok' }] } },
        ],
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 1 },
      },
      {
        usageMetadata: {
          promptTokenCount: 20,
          cachedContentTokenCount: 10,
          candidatesTokenCount: 4,
        },
      },
    ]),
    null,
    gemini,
  )
  assert.deepEqual(deep.usage, { input: 20, output: 4, cached: 10 })
  assert.deepEqual(gemini.usage, deep.usage)
})
