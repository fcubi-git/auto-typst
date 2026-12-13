import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#preview svg')).toBeVisible()
})
async function download(page, id) {
  const wait = page.waitForEvent('download')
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
  await expect(page.locator('#preview svg')).toBeVisible()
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
  await page.click('#inject')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('\nHolazzzxyz')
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
      files: { 'main.typ': calls.length === 2 ? '#{' : '= Nuevo' },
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
  await save()
  await page.click('#files button:text("tema1.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await expect(page.locator('#selection-badge')).toBeVisible()
  await page.fill('#prompt', 'Cambia la cabecera')
  await page.click('#send')
  await expect(page.locator('#reply')).toContainText('Validado')
  await expect(page.locator('.view-lines').first()).toContainText('Reemplazo')
  expect(JSON.stringify(calls[0])).not.toContain('Circuitos eléctricos')
  await page.keyboard.press('Control+z')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.keyboard.press('Control+Home')
  await page.click('#settings summary')
  await page.selectOption('#provider', 'openai')
  await save()
  await page.click('#send')
  await expect(page.locator('#reply')).toContainText('main.typ')
  expect(calls).toHaveLength(3)
  await page.click('#settings summary')
  await page.click('#forget')
  await expect(page.locator('#send')).toBeDisabled()
})
