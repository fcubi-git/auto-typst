import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/compiler/typst-engine.js'

test('compilación multiarchivo y error en el capítulo', async () => {
  const compile = await createLocalEngine()
  const good = await compile(seed())
  assert.deepEqual(good.diagnostics, [])
  const { pdf } = await compile(seed(), 'pdf')
  assert.equal(Buffer.from(pdf.slice(0, 4)).toString(), '%PDF')
  assert.match(good.svg, /^<svg[\s\S]*<path/)
  const bad = await compile(seed(true))
  assert.equal(bad.svg, null)
  const error = bad.diagnostics.find((d) => d.severity === 'error')
  assert.equal(error.file, 'capitulos/tema1.typ')
  assert.equal(error.line, 3)
  assert.equal(error.column, 4)
  assert.match(error.message, /not valid in code/)
  assert.match((await compile(seed())).svg, /^<svg/)
})

import { words } from './src/spellcheck/tokenize.js'
test('solo revisa el texto de marcado', () => {
  const text =
    'Hola // mal\n#set page()\n#let var = 1\n#import "abc"\n#include "def"\n/* comentario */ $ x $ <tag> @tag adiós'
  assert.deepEqual(
    words(text).map((t) => t.word),
    ['Hola', 'adiós'],
  )
})

import { propose } from './src/ai/byok-agent.js'
import { encode, decode, validatePath } from './src/fs/opfs-manager.js'
test('BYOK limita los reintentos y descarta respuestas obsoletas sin escribir', async () => {
  const files = new Map([['main.typ', encode('Original')]])
  let calls = 0
  const options = {
    files,
    instruction: 'cambio',
    current: () => true,
    ask: async () => {
      calls++
      return { files: { 'main.typ': '#{' } }
    },
    compile: async () => ({
      diagnostics: [{ severity: 'error', message: 'inválido' }],
    }),
  }
  await assert.rejects(propose(options), /inválido/)
  assert.equal(calls, 4)
  await assert.rejects(propose({ ...options, current: () => false }), /cambió/)
  assert.equal(decode(files.get('main.typ')), 'Original')
})
test('rutas relativas seguras', () => {
  for (const path of ['/abs', 'sub/../x', './x', 'a//b', 'a\\b'])
    assert.throws(() => validatePath(path))
})
