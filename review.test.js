import test from 'node:test'
import assert from 'node:assert/strict'
import { diffLines } from 'diff'
import { blocks } from './src/editor/ai-review.js'

test('revisión · posiciones sobre el borrador al combinar altas, reemplazos y bajas', () => {
  const parts = diffLines(
    'A\r\nB\r\nC\r\nD\r\nE\r\n',
    'X\r\nA\r\nY\r\nZ\r\nC\r\nE\r\n',
  )
  assert.deepEqual(blocks(parts), [
    { line: 1, added: 1, removed: 0 },
    { line: 3, added: 2, removed: 1 },
    { line: 6, added: 0, removed: 1 },
  ])
  assert.deepEqual(blocks(diffLines('A\nB', 'A\n')), [
    { line: 2, removed: 1, added: 0 },
  ])
  assert.deepEqual(blocks(diffLines('', '')), [])
})
