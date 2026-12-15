import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalEngine } from './seed-engine.js'
import { seed } from './src/compiler/typst-engine.js'

test('compilación multiarchivo y error en el capítulo', async () => {
  const compile = await createLocalEngine()
  const good = await compile(seed())
  assert.deepEqual(good.diagnostics, [])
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
