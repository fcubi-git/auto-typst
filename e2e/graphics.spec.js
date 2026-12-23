import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { charts } from '../src/editor/charts.js'
import { chartSource } from '../src/editor/figures.js'

test('clic en imagen, figura, fórmulas, CeTZ y Lilaq dentro de un capítulo', async ({
  page,
  context,
}) => {
  const faults = []
  page.on('pageerror', (e) => faults.push(e.message))
  page.on('console', (m) => {
    if (m.text().includes('Auto Typst:')) console.log(m.text())
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const zip = new JSZip()
  const image = '#image("/dibujo.svg",width:30%)'
  const figure =
    '#figure(\n  image("/dibujo.svg",width:40%),\n  caption:[Paisaje],\n)'
  const geometry = chartSource(charts().Geometría, {
    position: 'center',
    width: 60,
  })
  const diagram = charts().Barras
  const body = [
    image,
    figure + ' <paisaje>',
    'Texto $a+b$ aquí.',
    '$ Z_L = j omega L $',
    '#pagebreak()',
    geometry,
    '#pagebreak()',
    diagram,
  ].join('\n\n')
  zip.file('main.typ', '#include "sub/anexo.typ"')
  zip.file('sub/anexo.typ', body)
  zip.file(
    'dibujo.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="70"><rect width="100" height="70" fill="green"/></svg>',
  )
  const confirm = page.click('#proceed')
  await page.setInputFiles('#zip', {
    name: 'figuras.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await confirm
  await expect(page.locator('#page')).toHaveText('1 / 3')
  await page.selectOption('#scale', 'fit')
  async function check(target, expected) {
    await target.scrollIntoViewIfNeeded()
    const box = await target.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(page.locator('#tabs .active')).toHaveText('anexo.typ', {
      timeout: 6000,
    })
    await page.keyboard.press('Control+c')
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()), {
        timeout: 2000,
      })
      .toBe(expected)
  }
  const pages = page.locator('#preview .sheet')
  const images = pages.first().locator('.typst-image')
  await check(images.first(), image)
  await check(images.last(), figure)
  const text = pages.first().locator('.typst-text')
  await check(text.last(), ' Z_L = j omega L ')
  // The inline equation follows the caption and the word Texto.
  await check(text.nth(3), 'a+b')
  await check(
    pages.nth(1).locator('.typst-shape').first(),
    geometry.match(/cetz\.canvas\(\{[\s\S]*?\}\)/)[0],
  )
  await check(
    pages.nth(2).locator('.typst-shape').first(),
    diagram.match(/lq\.diagram\(.+\)/)[0],
  )
  expect(faults).toEqual([])
})
