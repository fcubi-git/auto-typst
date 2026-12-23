import test from 'node:test'
import assert from 'node:assert/strict'
import { propose } from './src/ai/byok-agent.js'

const files = new Map([
  ['main.typ', 'A texto B'],
  ['otro.typ', 'CONTEXTO'],
])
const selection = {
  path: 'main.typ',
  locked: true,
  context: 'selection',
  action: 'edit',
  before: 'A ',
  after: ' B',
  selected: 'texto',
  eol: '\n',
}
const options = {
  files,
  selection,
  instruction: 'crea tres capítulos vacíos',
  current: () => true,
  compile: () => assert.fail('Fuera de alcance'),
}
test('selección bloqueada incluso con órdenes de creación o respuestas mixtas', async () => {
  for (const bad of [
    { create: { name: 'otro2.typ', source: 'nuevo' } },
    { files: [{ path: 'otro.typ' }] },
    { changes: [] },
    { path: 'otro.typ' },
  ]) {
    await assert.rejects(
      propose({ ...options, ask: async () => ({ ...bad, replacement: 'ok' }) }),
      /alcance/,
    )
  }
  await assert.rejects(
    propose({ ...options, selection: { ...selection, action: 'project' } }),
    /alcance/,
  )
})
test('archivo permite consultar el proyecto pero nunca crear ni modificar otro archivo', async () => {
  const file = {
    ...selection,
    action: 'file',
    locked: false,
    context: 'file',
    before: '',
    selected: 'A texto B',
    after: '',
  }
  await assert.rejects(
    propose({ ...options, selection: file }),
    /elige Proyecto/,
  )
  for (const answer of [
    { files: [] },
    { create: { name: 'nuevo.typ', source: 'x' } },
  ]) {
    await assert.rejects(
      propose({
        ...options,
        selection: file,
        instruction: 'edita',
        ask: async (prompt) => {
          assert.match(prompt, /CONTEXTO/)
          return answer
        },
      }),
      /alcance|elige Proyecto/,
    )
  }
})
test('la selección conserva límites y contexto en cada reintento', async () => {
  let calls = 0
  const result = await propose({
    ...options,
    ask: async (prompt) => {
      assert.match(prompt, /CONTEXTO/)
      assert.doesNotMatch(prompt, /capitulo1.typ/)
      return { replacement: ++calls === 1 ? '$' : 'nuevo' }
    },
    compile: async (candidate) => {
      assert.equal(candidate.get('otro.typ'), 'CONTEXTO')
      return {
        diagnostics:
          calls === 1
            ? [{ severity: 'error', file: 'main.typ', message: 'dólar' }]
            : [],
        svg: '<svg/>',
      }
    },
  })
  assert.equal(calls, 2)
  assert.equal(result.updated, 'A nuevo B')
})

import { IncompleteResponse } from './src/ai/incomplete.js'
test('las respuestas incompletas respetan el límite y no reintentan fallos HTTP', async () => {
  for (const [limit, error, expected] of [
    [0, new IncompleteResponse(), 1],
    [2, new IncompleteResponse(), 3],
    [3, Error('HTTP 429'), 1],
  ]) {
    let calls = 0
    const steps = []
    await assert.rejects(
      propose({
        ...options,
        instruction: 'Corrige',
        maxRetries: limit,
        ask: async () => {
          calls++
          throw error
        },
        onStep: (...args) => steps.push(args),
      }),
      error,
    )
    assert.equal(calls, expected)
    assert.equal(steps.length, expected - 1)
  }
})
