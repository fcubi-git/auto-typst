import { test, expect } from '@playwright/test'

test('diagnóstico obligatorio · catálogo combinado, rechazo y persistencia sin revelar la clave', async ({
  page,
}) => {
  const key = 'abcde-privada-de-prueba'
  await page.route('https://openrouter.ai/**', (route) => {
    const req = route.request()
    expect(req.headers().authorization).toBe('Bearer ' + key)
    if (req.method() === 'GET')
      return route.fulfill({
        json: {
          data: [
            { id: 'openrouter/auto' },
            { id: 'example/remote' },
            { id: 'example/remote' },
          ],
        },
      })
    expect(req.postData()).not.toContain('Circuitos eléctricos')
    return route.fulfill({ status: 401, json: { error: { message: key } } })
  })
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#byok')
  await page.selectOption('#provider', 'openrouter')
  await page.fill('#key', key)
  await page.check('#ai-remember')
  await page.click('#settings-form .primary')
  const report = page.locator('#connection-report')
  await expect(report).toContainText('HTTP 401')
  await expect(report).toContainText('abcde••••••')
  await expect(report).not.toContainText('privada')
  await page.click('#connection-model')
  await expect(
    page.locator('#models option[value="openrouter/auto"]'),
  ).toHaveText('★ ☁ openrouter/auto')
  await expect(
    page.locator('#models option[value="example/remote"]'),
  ).toHaveText('☁ example/remote')
  await expect(
    page.locator('#models option[value="openrouter/free"]'),
  ).toHaveText('★ openrouter/free')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('#byok')).toContainText('Sin verificar')
  await page.click('#byok')
  await expect(page.locator('#key')).toHaveAttribute(
    'placeholder',
    'abcde••••••',
  )
})

test('diagnóstico · dos archivos, dictado y sistema aislados del informe', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({
          resultIndex: 0,
          results: [[{ transcript: 'Palabra privada' }]],
        })
        this.onend()
      }
      abort() {}
    }
  })
  let calls = 0
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    const req = route.request()
    if (req.method() === 'GET') return route.abort()
    const body = req.postDataJSON()
    const parts = body.contents[0].parts
    calls++
    let answer
    if (calls === 1) {
      answer = body.systemInstruction.parts[0].text.match(/\d{6}/)[0]
      expect(parts[0].text).not.toContain(answer)
    } else if (calls === 2) {
      expect(parts.map((part) => part.inlineData?.data)).toEqual([
        'YQ==',
        'Yg==',
        undefined,
      ])
      answer = 'Contenido privado'
    } else {
      expect(parts[0].text).toContain('Palabra privada')
      answer = 'OK'
    }
    const text = JSON.stringify({ answer })
    return route.fulfill({
      json: { candidates: [{ content: { parts: [{ text }] } }] },
    })
  })
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#byok')
  await page.fill('#key', 'mock-credencial')
  await page.click('#settings-form .primary')
  const report = page.locator('#connection-report')
  await expect(report).toContainText('Instrucciones de sistema ✓')
  await expect(report).toContainText('Sin respuesta HTTP accesible')
  await page.setInputFiles(
    '#connection-files',
    ['a', 'b'].map((x) => ({
      name: 'privado-' + x + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(x),
    })),
  )
  await page.click('#connection-send')
  await page.click('#connection-confirm')
  page.once('dialog', (d) => d.accept())
  await page.click('#connection-speech')
  await expect(page.locator('#connection-words')).toHaveValue('Palabra privada')
  expect(calls).toBe(2)
  await page.click('#connection-send')
  await expect(page.locator('#connection-result')).toHaveText('OK')
  await expect(report).not.toContainText(/privad|credencial/)
  await expect(report).toContainText('Lectura confirmada')
  await page.click('#connection-close')
  await page.click('[data-panel=chat]')
  await expect(page.locator('#attach')).toBeEnabled()
})
