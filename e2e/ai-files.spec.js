import { connectAI } from './connect.js'
import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'

async function connect(page) {
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'deepseek')
  await page.fill('#key', 'mock')
  await connectAI(page)
}
async function send(page, text) {
  await page.fill('#prompt', text)
  await page.press('#prompt', 'Enter')
}
async function download(page, id) {
  const wait = page.waitForEvent('download')
  if (id === 'export') await page.click('#menu > summary')
  await page.click('#' + id)
  return wait
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
})
test('capítulos locales · aceptar, rechazar y conservar vacíos tras recargar', async ({
  page,
}) => {
  let calls = 0
  await page.route('https://api.deepseek.com/**', (r) => {
    calls++
    return r.abort()
  })
  await connect(page)
  await page.click('[data-context=project]')
  const prompt =
    'crea tres capitulos vacios en tres archivos de nombres consecutivos y extensión .typ'
  await send(page, prompt)
  await expect(page.locator('#diff summary')).toHaveCount(3)
  await page.click('#reject')
  await expect(page.locator('#files [data-path^=capitulo1]')).toHaveCount(0)
  await send(page, prompt)
  await page.click('#accept')
  await expect(page.locator('#files [data-path="capitulo3.typ"]')).toBeVisible()
  expect(calls).toBe(0)
  await page.reload()
  await expect(page.locator('#files [data-path="capitulo1.typ"]')).toBeVisible()
  const zip = await JSZip.loadAsync(
    await readFile(await (await download(page, 'export')).path()),
  )
  for (const n of [1, 2, 3])
    expect(await zip.file('capitulo' + n + '.typ').async('string')).toBe('')
  expect(await zip.file('main.typ').async('string')).not.toContain(
    'capitulo1.typ',
  )
})

test('DeepSeek · solución en un archivo aparte, diferencias plegables y PDF', async ({
  page,
}) => {
  await page.route('https://api.github.com/**', (r) => r.abort())
  await page.click('#menu > summary')
  await page.click('#new-project summary')
  await page.click('#templates')
  await page.click('#cards button:text-is("Examen")')
  await page.click('#proceed')
  await expect(page.locator('.sheet')).toHaveCount(4)
  await connect(page)
  await page.click('[data-context=project]')
  const answers = [
    '*Solución A* $I=2 thin "A"$',
    '*Solución B* $R=4 thin Omega$',
    '*Solución C* 1,8 kWh',
    '*Solución D* 0,599 N',
  ]
  await page.route('https://api.deepseek.com/**', (r) => {
    const body = r.request().postDataJSON()
    expect(body.stream).toBe(true)
    expect(body.messages[0].role).toBe('system')
    expect(body.messages[0].content).toContain('Typst nativo')
    expect(body.messages.at(-1).content).toContain('Ley de Coulomb')
    const text = JSON.stringify({
      create: { name: 'soluciones.typ', solutions: answers },
    })
    const parts = [text.slice(0, 23), text.slice(23)].map(
      (content) =>
        'data: ' +
        JSON.stringify({ choices: [{ delta: { content } }] }) +
        '\n\n',
    )
    return r.fulfill({
      contentType: 'text/event-stream',
      body: parts.join('') + 'data: [DONE]\n\n',
    })
  })
  await send(
    page,
    'toma el archivo actual que esta en edición, que es un examen y haz otro que en los huecos en blanco ponga las soluciones',
  )
  await expect(page.locator('#diff summary')).toContainText('soluciones.typ')
  await expect(page.locator('#diff pre')).toBeHidden()
  await page.click('#diff summary')
  await expect(page.locator('#diff pre')).toContainText('Solución A')
  await page.click('#diff summary')
  await expect(page.locator('#diff pre')).toBeHidden()
  await expect(page.locator('#files [data-path="soluciones.typ"]')).toHaveCount(
    1,
  )
  await page.click('#accept')
  await expect(page.locator('#entrypoint')).toHaveValue('soluciones.typ')
  await expect(page.locator('.sheet')).toHaveCount(4)
  await page.click('.archived-diff summary')
  await expect(page.locator('.archived-diff pre')).toBeVisible()
  const pdf = await download(page, 'download')
  expect(pdf.suggestedFilename()).toBe('soluciones.pdf')
  await page.click('#pdf-close')
  await page.click('#entry-label button[title="main.typ"]')
  const original = await download(page, 'download')
  expect(original.suggestedFilename()).toBe('main.pdf')
  expect(await readFile(await original.path())).not.toEqual(
    await readFile(await pdf.path()),
  )
  const zip = await JSZip.loadAsync(
    await readFile(await (await download(page, 'export')).path()),
  )
  expect(await zip.file('main.typ').async('string')).not.toContain('Solución A')
  expect(await zip.file('soluciones.typ').async('string')).toContain(
    'Solución D',
  )
})

test('DeepSeek · guardar sin consultar, error de red y reenvío sin perder la pregunta', async ({
  page,
}) => {
  let calls = 0
  await page.route('https://api.deepseek.com/**', (r) => {
    const prompt = r.request().postDataJSON().messages.at(-1).content
    expect(prompt).toContain('Mi pregunta')
    calls++
    if (calls === 1) return r.abort('failed')
    if (calls === 2) return r.fulfill({ status: 402, body: 'git-secret' })
    return r.fulfill({
      json: {
        choices: [{ message: { content: JSON.stringify({ answer: 'OK' }) } }],
      },
    })
  })
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'deepseek')
  await page.fill('#key', 'mock')
  await page.click('#settings-form .primary')
  expect(calls).toBe(0)
  await send(page, 'Mi pregunta')
  await expect(page.locator('#history .notice').last()).toContainText(
    'Conexión interrumpida',
  )
  await expect(page.locator('#prompt')).toHaveValue('Mi pregunta')
  expect(calls).toBe(1)
  await page.click('#send')
  await expect(page.locator('#history .notice').last()).toContainText(
    'Saldo insuficiente',
  )
  expect(calls).toBe(2)
  await expect(page.locator('#history .notice').last()).not.toContainText(
    'git-secret',
  )
  await page.click('#send')
  await expect(page.locator('#history .answer')).toHaveText('OK')
  await expect(page.locator('#history .notice')).toHaveCount(2)
  expect(calls).toBe(3)
})

async function readCode(base64) {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const data = new Uint8Array(Buffer.from(base64, 'base64'))
  const doc = await pdf.getDocument({ data }).promise
  const text = await (await doc.getPage(1)).getTextContent()
  const answer = text.items
    .map((i) => i.str)
    .join('')
    .trim()
  expect(answer).toContain('Circuitos')

  await doc.destroy()
  return answer
}

test('adjuntos · conversión aislada, extracción y destino explícito', async ({
  page,
}) => {
  const pdf = await readFile(await (await download(page, 'download')).path())
  await page.click('#pdf-close')
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'openai')
  await page.fill('#key', 'mock')
  const requests = []
  await page.route('https://api.openai.com/**', async (r) => {
    const content = r.request().postDataJSON().messages.at(-1).content
    if (Array.isArray(content)) {
      const answer = await readCode(content[0].file.file_data.split(',')[1])
      return r.fulfill({
        json: {
          choices: [{ message: { content: JSON.stringify({ answer }) } }],
        },
      })
    }
    requests.push(content)
    return r.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({ source: 'Documento convertido' }),
            },
          },
        ],
      },
    })
  })
  await connectAI(page, true)
  await page.setInputFiles('#connection-files', {
    name: 'real.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await page.click('#connection-send')
  await expect(page.locator('#connection-result')).toContainText('Circuitos')
  await expect(page.locator('#connection-result')).toBeVisible()
  await page.click('#connection-close')
  await page.click('#settings-form .primary')
  await expect(page.locator('#attach')).toBeEnabled()
  const { utils, write } = await import('@e965/xlsx')
  const book = utils.book_new()
  utils.book_append_sheet(book, utils.aoa_to_sheet([['Valor123', 17]]), 'Datos')
  const files = [
    ['notas.md', Buffer.from('# Valor123')],
    ['texto.tex', Buffer.from('Valor123')],
    ['sinextension', Buffer.from('Valor123')],
    ['original.pdf', pdf],
  ]
  for (const bookType of ['xls', 'xlsx'])
    files.push(['tabla.' + bookType, write(book, { bookType, type: 'buffer' })])
  for (const [name, path] of [
    ['carta.docx', 'word/document.xml'],
    ['texto.odt', 'content.xml'],
  ]) {
    const zip = new JSZip()
    zip.file(path, '<w:p xmlns:w="urn:test"><w:t>Valor123</w:t></w:p>')
    files.push([name, await zip.generateAsync({ type: 'nodebuffer' })])
  }
  for (const [name, buffer] of files) {
    await page.setInputFiles('#attachment', {
      name,
      mimeType: 'application/octet-stream',
      buffer,
    })
    await expect(page.locator('#destination')).toHaveValue('auto')
    await expect(page.locator('#ai-mode')).toBeHidden()
    await page.click('[popovertarget=chat-options]')
    await page.selectOption('#delivery', 'text')
    await page.keyboard.press('Escape')
    await send(page, 'Convierte este archivo a Typst')
    await expect(page.locator('#accept')).toBeVisible()
    const prompt = requests.at(-1)
    if (name.endsWith('.pdf')) expect(prompt).toContain('Circuitos')
    else {
      expect(prompt).toContain('Valor123')
      expect(prompt).not.toContain('Circuitos')
    }
    await page.click('#reject')
  }
  await page.setInputFiles('#attachment', {
    name: 'main.md',
    mimeType: 'text/plain',
    buffer: Buffer.from('Valor123'),
  })
  await send(page, 'Convierte este archivo a Typst')
  await expect(page.locator('#diff')).toContainText('main-2.typ')
  await page.click('#accept')
  await expect(page.locator('#entrypoint')).toHaveValue('main-2.typ')
  await page.setInputFiles('#attachment', {
    name: 'abc',
    mimeType: 'text/plain',
    buffer: Buffer.from('Valor123'),
  })
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#destination', 'cursor')
  await page.keyboard.press('Escape')
  await send(page, 'Inserta el fragmento')
  await expect(page.locator('#accept')).toHaveText('Aceptar')
  await page.click('#accept')
  const result = await JSZip.loadAsync(
    await readFile(await (await download(page, 'export')).path()),
  )
  expect(await result.file('main-2.typ').async('string')).toBe(
    'Documento convertidoDocumento convertido',
  )
  expect(await result.file('main.typ').async('string')).toContain('Circuitos')
})

test('adjuntos · prueba PDF elegido y rechazo del original sin reenvío', async ({
  page,
}) => {
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'gemini')
  await page.fill('#key', 'mock')
  await page.keyboard.press('Escape')
  const pdf = await readFile(await (await download(page, 'download')).path())
  await page.click('#pdf-close')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  let calls = 0
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (r) => {
      const parts = r.request().postDataJSON().contents[0].parts
      calls++
      expect(parts[0].inlineData.mimeType).toBe('application/pdf')
      if (calls > 1) return r.fulfill({ status: 415 })
      const answer = await readCode(parts[0].inlineData.data)
      expect(parts[1].text).not.toContain(answer)
      return r.fulfill({
        json: {
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ answer }) }] } },
          ],
        },
      })
    },
  )
  await connectAI(page, true)
  await page.setInputFiles('#connection-files', {
    name: 'real.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await page.click('#connection-send')
  await expect(page.locator('#connection-result')).toContainText('Circuitos')
  await expect(page.locator('#connection-result')).toBeVisible()
  await page.click('#connection-close')
  await page.click('#settings-form .primary')
  await expect(page.locator('#attach')).toBeEnabled()
  await page.setInputFiles('#attachment', {
    name: 'prueba.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-'),
  })
  await expect(page.locator('#delivery')).toHaveValue('original')
  await send(page, 'Convierte esto')
  await expect(page.locator('#history .notice').last()).toContainText('415')
  expect(calls).toBe(2)
  await expect(page.locator('#prompt')).toHaveValue('Convierte esto')
  await page.click('#detach')
  await expect(page.locator('#context-label')).toBeVisible()
})

test('adjuntos · una prueba fallida permite probar otro formato y conserva el chat', async ({
  page,
}) => {
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    const parts = r.request().postDataJSON().contents[0].parts
    if (parts[0].inlineData) return r.fulfill({ status: 415 })
    return r.fulfill({
      json: {
        candidates: [{ content: { parts: [{ text: '{"answer":"Hola"}' }] } }],
      },
    })
  })
  await page.click('[data-panel=chat]')
  await expect(page.locator('#attach')).toBeDisabled()
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'gemini')
  await page.fill('#key', 'mock')
  const answer = page.waitForResponse((r) => r.status() === 415)
  await connectAI(page, true)
  await page.setInputFiles('#connection-files', {
    name: 'real.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-'),
  })
  await page.click('#connection-send')
  await answer
  await expect(page.locator('#connection-report')).toContainText('415')
  await page.click('#connection-close')
  await page.click('#settings-form .primary')
  await expect(page.locator('#attach')).toBeEnabled()
  await expect(page.locator('#reply')).toBeEmpty()
  await send(page, 'Saludos')
  await expect(page.locator('#history .answer')).toContainText('Hola')
})

test('adjuntos · recordar el SVG tras rechazar e insertar la respuesta sin otra llamada', async ({
  page,
}) => {
  const calls = []
  const answer = 'Un gato con orejas #rosa y ojos de $5.'
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    const prompt = route.request().postDataJSON().contents[0].parts[0].text
    calls.push(prompt)
    const result = calls.length === 1 ? { answer } : { source: 'Un gato.' }
    return route.fulfill({
      json: {
        candidates: [
          { content: { parts: [{ text: JSON.stringify(result) }] } },
        ],
      },
    })
  })
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'gemini')
  await page.fill('#key', 'mock')
  await page.click('#settings-form .primary')
  await expect(page.locator('#attach')).toBeEnabled()
  await page.setInputFiles('#attachment', {
    name: 'gato.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg><title>Mi gato</title></svg>'),
  })
  await send(page, 'Describe la imagen')
  await expect(page.locator('.insert-response')).toBeVisible()
  expect(calls[0]).toContain('Mi gato')
  for (const prompt of [
    'insertarlo en el punto actual',
    'inserta la descripción donde está el cursor',
  ]) {
    await send(page, prompt)
    await expect(page.locator('#diff summary')).toContainText('main.typ')
    expect(calls.at(-1)).toContain(answer)
    expect(calls.at(-1)).not.toContain('Circuitos')
    await page.click('#reject')
  }
  await page.click('.insert-response')
  await expect(page.locator('#diff')).toContainText(answer)
  await page.click('#accept')
  await expect(page.locator('#attached')).toBeHidden()
  expect(calls).toHaveLength(3)
  const zip = await JSZip.loadAsync(
    await readFile(await (await download(page, 'export')).path()),
  )
  expect(await zip.file('main.typ').async('string')).toContain(answer)
  expect(zip.file('gato.typ')).toBeNull()
})
