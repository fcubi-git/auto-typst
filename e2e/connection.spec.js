import { test, expect } from '@playwright/test'

test('diagnóstico opcional · catálogo combinado, rechazo y persistencia sin revelar la clave', async ({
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
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'openrouter')
  await page.fill('#key', key)
  await page.check('#ai-remember')
  await page.click('#diagnose')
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
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    key,
  )
  await page.click('#settings-form .primary')
  await page.reload()
  await expect(page.locator('#byok')).toContainText('Sin verificar')
  await page.click('#options')
  await page.click('#tab-ai')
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
    if (!body.generationConfig)
      return route.fulfill({
        json: { candidates: [{ content: { parts: [{ text: 'OK' }] } }] },
      })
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
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock-credencial')
  await page.click('#diagnose')
  const report = page.locator('#connection-report')
  await expect(report).toContainText('✓ 4/4 · Instrucciones de sistema')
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
  await expect(page.locator('#connection-result')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.click('#connection-speech')
  await expect(page.locator('#connection-words')).toHaveValue('Palabra privada')
  expect(calls).toBe(2)
  await page.click('#connection-send')
  await expect(page.locator('#connection-result')).toHaveText('OK')
  await expect(report).not.toContainText(/privad|credencial/)
  await expect(report).toContainText('Adjuntos × 2')
  await page.click('#connection-close')
  await page.click('#settings-form .primary')
  await page.click('[data-panel=chat]')
  await expect(page.locator('#attach')).toBeEnabled()
})

test('Gemini · catálogo disponible y POST pendiente no bloquean archivos ni dictado', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({
          resultIndex: 0,
          results: [[{ transcript: 'Prueba de voz' }]],
        })
        this.onend()
      }
      abort() {}
    }
  })
  let release
  const pause = new Promise((resolve) => {
    release = resolve
  })
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      const req = route.request()
      if (req.method() === 'GET')
        return route.fulfill({
          json: {
            models: [
              {
                name: 'models/gemini-flash-latest',
                supportedGenerationMethods: ['generateContent'],
              },
            ],
          },
        })
      const body = req.postDataJSON()
      const answer =
        body.systemInstruction?.parts[0].text.match(/\d{6}/)?.[0] ?? 'OK'
      if (body.systemInstruction) await pause
      return route.fulfill({
        json: {
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ answer }) }] } },
          ],
        },
      })
    },
  )
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock-credencial')
  await page.click('#diagnose')
  try {
    await expect(page.locator('#connection-report')).toContainText(
      'Modelo incluido',
    )
    await expect(page.locator('#connection-upload')).toBeEnabled({
      timeout: 1500,
    })
    await expect(page.locator('#connection-speech')).toBeEnabled()
    const picker = page.waitForEvent('filechooser')
    await page.click('#connection-upload')
    await (
      await picker
    ).setFiles({
      name: 'prueba.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('abc'),
    })
    await page.click('#connection-send')
    await expect(page.locator('#connection-result')).toHaveText('OK')
    page.once('dialog', (d) => d.accept())
    await page.click('#connection-speech')
    await expect(page.locator('#connection-words')).toHaveValue('Prueba de voz')
    await page.click('#connection-send')
    await expect(page.locator('#connection-report')).toContainText(
      '✓ Dictado · HTTP 200',
    )
    await expect(page.locator('#connection-state')).toContainText('POST')
  } finally {
    release()
  }
  await expect(page.locator('#connection-state')).toContainText('Verificado')
})

test('pestañas de opciones y Gemini · un chat agotado retira la verificación', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal)
    AbortSignal.timeout = (ms) => timeout(ms === 240000 ? 200 : ms)
  })
  let streaming = false
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      const req = route.request()
      if (req.method() === 'GET') return route.abort()
      streaming = req.url().endsWith(':streamGenerateContent?alt=sse')
      const body = req.postDataJSON()
      if (!body.systemInstruction)
        return route.fulfill({
          json: { candidates: [{ content: { parts: [{ text: 'OK' }] } }] },
        })
      const system = body.systemInstruction.parts[0].text
      if (!system.includes('campo answer igual')) return
      const code = system.match(/\d{6}/)[0]
      const chunk = {
        candidates: [
          {
            content: { parts: [{ text: JSON.stringify({ answer: code }) }] },
            finishReason: 'STOP',
          },
        ],
      }
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: ' + JSON.stringify(chunk) + '\n\n',
      })
    },
  )
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  await expect(page.locator('#appearance')).toBeVisible()
  await page.click('#tab-github')
  await expect(page.locator('#github-defaults')).toBeVisible()
  await expect(page.locator('#appearance')).toBeHidden()
  await page.press('#tab-github', 'ArrowRight')
  await expect(page.locator('#settings-form')).toBeVisible()
  await expect(page.locator('#github-defaults')).toBeHidden()
  await page.fill('#key', 'mock-credencial')
  await page.click('#diagnose')
  await expect(page.locator('#connection-state')).toContainText('Verificado')
  expect(streaming).toBe(true)
  await page.click('#connection-close')
  await page.click('#settings-form .primary')
  await page.click('[data-panel=chat]')
  await page.fill('#prompt', 'Mi pregunta')
  await page.click('#send')
  await expect(page.locator('#history .notice').last()).toContainText('Tiempo de espera')
  await expect(page.locator('#byok')).toContainText('Sin verificar')
  await expect(page.locator('#prompt')).toHaveValue('Mi pregunta')
})

test('Gemini · recibir JSON equivocado no verifica el chat', async ({
  page,
}) => {
  await page.route('https://generativelanguage.googleapis.com/**', (route) =>
    route.request().method() === 'GET'
      ? route.abort()
      : route.fulfill({
          json: {
            candidates: [
              { content: { parts: [{ text: '{"answer":"incorrecto"}' }] } },
            ],
          },
        }),
  )
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock-credencial')
  await page.click('#diagnose')
  await expect(page.locator('#connection-state')).toContainText('Sin verificar')
})

test('Apariencia · pestañas estables, color y fuente persistentes', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  const box = () => page.locator('#settings').boundingBox()
  const original = await box()
  for (const id of ['github', 'ai', 'appearance']) {
    await page.click('#tab-' + id)
    expect(await box()).toEqual(original)
    await expect(page.locator('#tab-' + id)).toHaveAttribute(
      'aria-selected',
      'true',
    )
  }
  await page.check('#accents input[value=violet]')
  await page.click('#tab-editor')
  await page.selectOption('#editor-font', 'jetbrains')
  await page.selectOption('#editor-size', '19')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet')
  const line = page.locator('#editor .view-lines').first()
  await expect(line).toHaveCSS('font-size', '19px')
  await expect(line).toHaveCSS('font-family', /JetBrains Mono/)
})
