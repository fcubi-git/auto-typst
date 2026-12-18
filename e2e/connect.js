import { expect } from '@playwright/test'

// Isolate the optional diagnostics from each scenario's chat mocks.
export async function connectAI(page, keepOpen = false) {
  const pattern = 'https://**/*'
  const handshake = async (route) => {
    const req = route.request()
    if (req.method() === 'GET') return route.fulfill({ status: 403, json: {} })
    const body = req.postDataJSON()
    const code = JSON.stringify(body).match(/\d{6}/)?.[0]
    const text = JSON.stringify({ answer: code })
    return route.fulfill({
      json: {
        choices: [{ message: { content: text } }],
        candidates: [{ content: { parts: [{ text }] } }],
        content: [{ type: 'text', text }],
      },
    })
  }
  await page.route(pattern, handshake)
  await page.click('#diagnose')
  await expect(page.locator('#connection-state')).toContainText('Verificado')
  await page.unroute(pattern, handshake)
  if (!keepOpen) {
    await page.click('#connection-close')
    await page.click('#settings-form .primary')
  }
}
