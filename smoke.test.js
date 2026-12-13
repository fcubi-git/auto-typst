import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/compiler/typst-engine.js'

test('compilación multiarchivo y error en el capítulo', async () => {
  const compile = await createLocalEngine()
  const good = await compile(seed())
  assert.deepEqual(good.diagnostics, [])
  const { pdf } = await compile(seed(), "pdf")
  assert.equal(Buffer.from(pdf.slice(0,4)).toString(), "%PDF")
  assert.match(good.svg, /^<svg[\s\S]*<path/)
  const bad = await compile(seed(true))
  assert.equal(bad.svg, null)
  const error = bad.diagnostics.find(d => d.severity === 'error')
  assert.equal(error.file, 'capitulos/tema1.typ')
  assert.equal(error.line, 3)
  assert.equal(error.column, 4)
  assert.match(error.message, /not valid in code/)
  assert.match((await compile(seed())).svg, /^<svg/)
})

import { words } from './src/spellcheck/tokenize.js'
test('solo revisa el texto de marcado', () => {
  const text = 'Hola // mal\n#set page()\n#let var = 1\n#import "abc"\n#include "def"\n/* comentario */ $ x $ <tag> @tag adiós'
  assert.deepEqual(words(text).map(t=>t.word), ['Hola','adiós'])
})
