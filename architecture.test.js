import test from 'node:test'
import assert from 'node:assert/strict'
import { projectState } from './src/project-state.js'
import { validateAdditions } from './src/fs/paths.js'
import { conversation } from './src/ai/conversation.js'
import { applyChanges } from './src/ai/proposals.js'

test('la vista sigue al capítulo renombrado y recupera el principal al eliminarlo', () => {
  const view = projectState()
  view.primary = 'libro.typ'
  view.active = 'main.typ'
  const a = 'anexos/a.typ',
    b = 'apendices/b.typ'
  assert.equal(view.refresh(['main.typ', 'libro.typ', a]), 'libro.typ')
  assert.equal(view.visible(a), false)
  view.select(a)
  view.relocate(new Map([[a, b]]))
  assert.equal(view.refresh(['main.typ', 'libro.typ', b]), b)
  assert.ok(view.visible(b))
  assert.equal(view.active, 'main.typ')
  assert.equal(view.visible(a), false)
  assert.equal(view.refresh(['main.typ', 'libro.typ']), 'libro.typ')
  assert.equal(view.visible(b), false)
})

test('creación por lotes detecta conflictos entre archivos, carpetas vacías y rutas implícitas', () => {
  for (const paths of [
    ['a', 'a/b'],
    ['a/b', 'a'],
    ['a', 'a'],
    ['../a'],
    ['vacia'],
    ['main.typ/b'],
    ['doc'],
    ['doc/intro.typ'],
    ['assets'],
  ]) {
    assert.throws(() =>
      validateAdditions(
        ['main.typ', 'doc/intro.typ'],
        ['vacia', 'assets/images'],
        paths,
      ),
    )
  }
  validateAdditions(['main.typ'], ['vacia'], ['vacia/a.typ', 'vacia/b.typ'])
})

test('cada adjunto tiene un historial limitado y aislado del proyecto', () => {
  const history = conversation(),
    a = new File([], 'foto.svg'),
    b = new File([], 'foto.svg')
  for (let i = 0; i < 10; i++) history.add(a, String(i), 'ok')
  assert.equal(history.get(a).length, 8)
  assert.equal(history.get(a)[0].user, '2')
  assert.deepEqual(history.get(b), [])
  history.add('project', 'hola', 'bien')
  history.delete(a)
  assert.equal(history.get('project').length, 1)
  history.clear()
  assert.deepEqual(history.get('project'), [])
})
test('la propuesta aplica cambios respecto al original y rechaza ambigüedades', () => {
  assert.equal(
    applyChanges('uno dos', [
      { find: 'uno', replace: 'dos' },
      { find: 'dos', replace: 'tres' },
    ]),
    'dos tres',
  )
  assert.throws(() =>
    applyChanges('uno uno', [{ find: 'uno', replace: 'dos' }]),
  )
})
