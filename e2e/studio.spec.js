import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  await expect(page.locator('output')).toContainText('ms')
})
async function download(page, id) {
  const wait = page.waitForEvent('download')
  await page.click('#menu summary')
  await page.click('#' + id)
  return readFile(await (await wait).path())
}
test('OPFS, ZIP, paginación y PDF', async ({ page }) => {
  const zip = new JSZip()
  zip.file('main.typ', '#include "sub/doc.typ"\n#pagebreak()\nFin')
  zip.file('sub/doc.typ', '= Prueba')
  zip.file('sub/img.png', new Uint8Array([0, 255, 1]))
  page.once('dialog', (d) => d.accept())
  await page.setInputFiles('#zip', {
    name: 'prueba.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await expect(page.locator('#page')).toHaveText('1 / 2')
  await page.click('#next')
  await expect(page.locator('#page')).toHaveText('2 / 2')
  await page.click('#files button:text("doc.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' local')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  await expect(page.locator('output')).toContainText('ms')
  const restored = await JSZip.loadAsync(await download(page, 'export'))
  expect(await restored.file('sub/doc.typ').async('string')).toBe(
    '= Prueba local',
  )
  expect([...(await restored.file('sub/img.png').async('uint8array'))]).toEqual(
    [0, 255, 1],
  )
  expect((await download(page, 'pdf')).subarray(0, 4).toString()).toBe('%PDF')
})

test('diagnósticos simultáneos, navegación y paneles', async ({ page }) => {
  await page.click('#files button:text("tema1.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('\n#{ \\textbf{error} }\nHolazzzxyz')
  await expect(page.locator('#issues .error').first()).toBeVisible()
  for (const lang of ['CA-ES', 'EN-GB', 'ES-ES']) {
    await page.selectOption('#lang', lang)
    await expect(
      page.locator('#issues .info').filter({ hasText: 'Holazzzxyz' }),
    ).toBeVisible()
  }
  await page.locator('#issues .error').first().click()
  await expect(page.locator('#position')).toContainText('Ln 3 · Col 4')
  await page.keyboard.press('Control+\\')
  await expect(page.locator('#right')).toBeHidden()
  await page.keyboard.press('Control+\\')
  await expect(page.locator('#right')).toBeVisible()
})

test('BYOK simulado, selección, deshacer y reintento global', async ({
  page,
}) => {
  await page.click('[data-panel=chat]')
  await expect(page.locator('#prompt')).toBeDisabled()
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(
          (e) =>
            e.name.startsWith('http') && !e.name.startsWith(location.origin),
        ),
    ),
  ).toEqual([])
  const calls = []
  await page.route('https://**/*', async (route) => {
    const req = route.request()
    calls.push(req.postDataJSON())
    const text = JSON.stringify({ replacement: 'Reemplazo' })
    const content = JSON.stringify({
      files: { 'main.typ': calls.length === 3 ? '#{' : '= Nuevo' },
    })
    await route.fulfill({
      json: req.url().includes('googleapis')
        ? { candidates: [{ content: { parts: [{ text }] } }] }
        : { choices: [{ message: { content } }] },
    })
  })
  const save = async () => {
    await page.fill('#key', 'mock')
    await page.click('#settings-form .primary')
  }
  await page.click('#chat .settings')
  await save()
  await page.click('#files button:text("tema1.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await expect(page.locator('#selection-badge')).toBeVisible()
  await page.fill('#prompt', 'Cambia la cabecera')
  await page.click('#send')
  await expect(page.locator('#diff ins')).toContainText('Reemplazo')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.click('#reject')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.fill('#prompt', 'Vuelve a cambiar la cabecera')
  await page.click('#send')
  await page.click('#accept')
  await expect(page.locator('.view-lines').first()).toContainText('Reemplazo')
  expect(JSON.stringify(calls[0])).not.toContain('Circuitos eléctricos')
  await page.click('#undo')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.keyboard.press('Control+Home')
  await page.click('#chat .settings')
  await page.selectOption('#provider', 'openai')
  await save()
  await page.fill('#prompt', 'Nuevo título')
  await page.click('#send')
  await expect(page.locator('#diff')).toContainText('main.typ')
  await page.click('#accept')
  await expect(page.locator('.view-lines').first()).toContainText('Nuevo')
  expect(calls).toHaveLength(4)
  await page.click('#chat .settings')
  await page.click('#forget')
  await expect(page.locator('#send')).toBeDisabled()
})

test('hojas A4 continuas, salto manual, deshacer y formato', async ({
  page,
}) => {
  const sheets = page.locator('.sheet')
  const box = await sheets.first().boundingBox()
  expect(box.width / box.height).toBeCloseTo(210 / 297, 2)
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.click('#break')
  await page.keyboard.insertText('Página siguiente')
  await expect(sheets).toHaveCount(2)
  expect((await sheets.last().boundingBox()).y).toBeGreaterThan(
    (await sheets.first().boundingBox()).y + box.height,
  )
  await page.keyboard.press('Shift+Home')
  await page.click('#bold')
  await page.click('#italic')
  await page.click('[data-align=center]')
  const content = await JSZip.loadAsync(await download(page, 'export'))
  expect(await content.file('main.typ').async('string')).toContain(
    '#align(center)[*_Página siguiente_*]',
  )
  await page.click('#undo')
  await page.selectOption('#heading', '2')
  await expect(page.locator('.view-lines').first()).toContainText('== *_Página')
  await expect(page.locator('#issues .error')).toHaveCount(0)
})

test('incluir un capítulo nuevo, desbordamiento y documento maestro', async ({
  page,
}) => {
  await page.click('#add')
  await page.fill('#path', 'anexos/dos')
  await page.click('#create-form .primary')
  await expect(page.locator('#tabs .active')).toContainText('dos.typ')
  await page.keyboard.insertText(
    '= Anexo\n' + 'Texto del anexo.\n\n'.repeat(100),
  )
  await expect(page.locator('.sheet').nth(2)).toBeAttached()
  await page.click('#tabs button:text("main.typ")')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('main.typ').async('string')).toContain(
    '#include "anexos/dos.typ"',
  )
  await page.reload()
  await expect(page.locator('.sheet').nth(2)).toBeAttached()
})

test('proyecto existente, A4 manual y estilos reversibles', async ({
  page,
}) => {
  const zip = new JSZip()
  zip.file(
    'main.typ',
    '#set page(width: 16cm, height: 19cm, margin: 2cm)\nMi texto',
  )
  page.once('dialog', (d) => d.accept())
  await page.setInputFiles('#zip', {
    name: 'viejo.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await expect(page.locator('.sheet')).toHaveAttribute('width', '454')
  await page.click('#menu summary')
  await page.click('#a4')
  await expect(page.locator('.sheet')).toHaveAttribute('width', '596')
  await page.click('#undo')
  await expect(page.locator('.sheet')).toHaveAttribute('width', '454')
  await page.click('#redo')
  await expect(page.locator('.sheet')).toHaveAttribute('height', '842')
  await page.keyboard.press('Control+End')
  await page.click('[data-align=right]')
  await page.click('[data-align=left]')
  await expect(page.locator('.view-lines').first()).toContainText(
    '#align(left)[Mi texto]',
  )
  await page.selectOption('#lang', 'EN-GB')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('#lang')).toHaveValue('EN-GB')
  await expect(page.locator('.sheet')).toHaveAttribute('width', '596')
})

test('la barra lateral conserva el ancho del editor y permite alternar paneles en móvil', async ({
  page,
}) => {
  const editor = page.locator('#editor')
  const original = await editor.boundingBox()
  await page.click('[data-panel=tree]')
  expect((await editor.boundingBox()).width).toBeGreaterThan(original.width)
  await page.setViewportSize({ width: 390, height: 810 })
  await expect(page.locator('#right')).toBeHidden()
  expect((await editor.boundingBox()).width).toBeGreaterThan(300)
  await page.click('[data-panel=right]')
  await expect(page.locator('.sheet')).toBeVisible()
  expect((await page.locator('.sheet').boundingBox()).width).toBeGreaterThan(
    290,
  )
  await page.click('[data-panel=chat]')
  await page.click('#chat .settings')
  await expect(page.locator('#settings')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.click('[data-panel=tree]')
  await page.click('#files button:text("tema1.typ")')
  await expect(page.locator('#tabs .active')).toContainText('tema1.typ')
  await expect(editor).toBeVisible()
})

test('la antigua prueba se abre en A4 sin el error artificial', async ({
  page,
}) => {
  const zip = new JSZip()
  zip.file(
    'main.typ',
    '#set page(width: 16cm, height: 19cm, margin: 2cm)\n#set text(lang: "es", size: 13pt)\n= Circuitos eléctricos\n#include "capitulos/tema1.typ"\n$ Z_L = j omega L $',
  )
  zip.file(
    'capitulos/tema1.typ',
    '== Impedancia inductiva\nEn una bobina ideal, la impedancia aumenta con la frecuencia angular.\n#{ \\textbf{error} }',
  )
  page.once('dialog', (d) => d.accept())
  await Promise.all([
    page.waitForEvent('load'),
    page.setInputFiles('#zip', {
      name: 'anterior.zip',
      mimeType: 'application/zip',
      buffer: await zip.generateAsync({ type: 'nodebuffer' }),
    }),
  ])
  await expect(page.locator('.sheet')).toHaveAttribute('height', '842')
  await expect(page.locator('#issues')).toHaveText('Sin problemas')
  await expect(page.locator('#inject')).toHaveCount(0)
})
