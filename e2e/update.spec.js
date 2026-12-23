import { test, expect } from '@playwright/test'
import { connectAI } from './connect.js'

test('al volver de inactividad ofrece actualizar sin recargar ni perder la propuesta', async ({
  page,
}) => {
  await page.route('**/version.json', (r) =>
    r.fulfill({ json: { version: '0.99' } }),
  )
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.evaluate(() => {
    const now = Date.now
    Date.now = () => now() + 65000
    window.dispatchEvent(new Event('focus'))
    Date.now = now
  })
  await expect(page.locator('#update-app')).toContainText('0.99')
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  let calls = 0
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    if (!r.request().postData()?.includes('Documento: ')) return r.abort()
    calls++
    const text =
      calls === 1
        ? '{"changes":['
        : JSON.stringify({
            changes: [{ find: 'Circuitos eléctricos', replace: 'Lección' }],
          })
    return r.fulfill({
      json: { candidates: [{ content: { parts: [{ text }] } }] },
    })
  })
  await page.fill('#prompt', 'Modifica el título')
  await page.click('#send')
  await expect(page.locator('#accept')).toBeVisible()
  expect(calls).toBe(2)
  await expect(page.locator('#history .notice')).toContainText(
    'Reintentando… 1/',
  )
  let warning
  page.once('dialog', async (d) => {
    warning = d.message()
    await d.accept()
  })
  await page.click('#update-app')
  expect(warning).toContain('revisión')
  await page.click('#accept')
  await expect(page.locator('#history')).toContainText('Respuesta incompleta')
  await expect(page.locator('.view-lines').first()).toContainText('Lección')
})
test('al recuperar visibilidad comprueba la versión sin caché', async ({
  page,
}) => {
  await page.route('**/version.json', (r) =>
    r.fulfill({ json: { version: '1.0' } }),
  )
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  )
  await expect(page.locator('#update-app')).toBeVisible()
  page.once('dialog', (d) => d.dismiss())
  await page.click('#update-app')
  await expect(page.locator('#update-app')).toBeVisible()
})
