import test from 'node:test'
import assert from 'node:assert/strict'
import { previewMap } from './src/editor/preview-map.js'

test('vista previa · repeticiones, Unicode y capítulos anidados', () => {
  const files = new Map([
    [
      'main.typ',
      '= Inicio\n// #include "fantasma.typ"\n#include "tema/dos.typ"\n= Final',
    ],
    ['tema/dos.typ', '📖 Repetido\n#include "../anexo.typ"\nRepetido'],
    ['anexo.typ', 'Ángulo y potencia'],
    ['fantasma.typ', 'Fantasma'],
  ])
  const runs = [
    'Inicio',
    'Repetido',
    'Ángulo y potencia',
    'Repetido',
    'Final',
  ].map((text, node) => ({ node, text }))
  const map = previewMap('main.typ', (p) => files.get(p), runs)
  assert.equal(map.atText(1, 0.5).offset, 3)
  assert.equal(map.atText(2, 0.9).path, 'anexo.typ')
  assert.equal(map.atText(2, 0.9).offset, 9)
  assert.equal(
    map.atText(3, 0.5).offset,
    files.get('tema/dos.typ').lastIndexOf('Repetido'),
  )
  assert.equal(map.atCursor('anexo.typ', 9, 0, 17).node, 2)
  assert.equal(map.atCursor('fantasma.typ', 0, 0, 99), undefined)
  assert.equal(map.atCursor('main.typ', 12, 10, 20), undefined)
})
test('vista previa · código sin correspondencia y ciclos de inclusión', () => {
  const map = previewMap('main.typ', () => '#include "main.typ"\nTexto', [
    { node: 1, text: 'Texto' },
    { node: 2, text: 'Generado' },
  ])
  assert.equal(map.atText(1, 0).path, 'main.typ')
  assert.equal(map.atText(2, 0), undefined)
})
