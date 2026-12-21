import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalEngine } from './seed-engine.js'
test('regiones · solo marca expresiones reales sin modificar la fuente, el SVG ni el PDF exportados', async () => {
  const compile = await createLocalEngine()
  const source = [
    '// $falso$',
    '`$ejemplo$ #image("falsa")`',
    'Precio: \\$5. 🧲 $a + b$',
    '',
    '$ frac(1, 2) $ <mitad>',
    '',
    '#figure(',
    '  rect(width: 3cm, height: 2cm),',
    '  caption: [Texto de prueba],',
    ') <ejemplo>',
    '',
    'Ver @ejemplo.',
  ].join('\n')
  const files = new Map([
    ['main.typ', '#include "sub/datos.typ"'],
    ['sub/datos.typ', source],
  ])
  const { svg, id, spans } = await compile(files, 'regions')
  assert.ok(svg?.includes(id))
  assert.deepEqual(
    spans.map(({ path, offset, end }) => files.get(path).slice(offset, end)),
    [
      'a + b',
      ' frac(1, 2) ',
      source.slice(source.indexOf('#figure'), source.indexOf(' <ejemplo>')),
    ],
  )
  assert.equal(files.get('sub/datos.typ'), source)
  const final = await compile(files)
  assert.ok(final.svg && !final.svg.includes(id))
  const { pdf } = await compile(files, 'pdf')
  assert.ok(pdf.length > 0)
  assert.equal(Buffer.from(pdf).includes(id), false)
})
