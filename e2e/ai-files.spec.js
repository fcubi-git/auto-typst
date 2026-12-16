import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'

async function connect(page) {
  await page.click('[data-panel=chat]')
  await page.click('#chat .settings')
  await page.selectOption('#provider', 'deepseek')
  await page.fill('#key', 'mock')
  await page.click('#settings-form .primary')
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
  const answers = [
    '*Solución A* $I=2 thin "A"$',
    '*Solución B* $R=4 thin Omega$',
    '*Solución C* 1,8 kWh',
    '*Solución D* 0,599 N',
  ]
  await page.route('https://api.deepseek.com/**', (r) => {
    const body = r.request().postDataJSON()
    expect(body.stream).toBe(true)
    expect(body.messages[0].content).toContain('Ley de Coulomb')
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
    0,
  )
  await page.click('#accept')
  await expect(page.locator('#entrypoint')).toHaveValue('soluciones.typ')
  await expect(page.locator('.sheet')).toHaveCount(4)
  await page.click('.archived-diff summary')
  await expect(page.locator('.archived-diff pre')).toBeVisible()
  const pdf = await download(page, 'download')
  expect(pdf.suggestedFilename()).toBe('soluciones.pdf')
  await page.click('#pdf-close')
  await page.selectOption('#entrypoint', 'main.typ')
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

test('DeepSeek · probar modelo, error de red y reenvío sin perder la pregunta', async ({
  page,
}) => {
  let calls = 0
  await page.route('https://api.deepseek.com/**', (r) => {
    const prompt = r.request().postDataJSON().messages[0].content
    calls++
    if (calls === 1) expect(prompt).not.toContain('Circuitos eléctricos')
    if (calls === 2) return r.abort('failed')
    if (calls === 3) return r.fulfill({ status: 402, body: 'git-secret' })
    return r.fulfill({
      json: {
        choices: [{ message: { content: JSON.stringify({ answer: 'OK' }) } }],
      },
    })
  })
  await page.click('[data-panel=chat]')
  await page.click('#chat .settings')
  await page.selectOption('#provider', 'deepseek')
  await page.fill('#key', 'mock')
  await page.click('#test-gemini')
  await expect(page.locator('#model-status')).toContainText('correctamente')
  await page.click('#settings-form .primary')
  await send(page, 'Mi pregunta')
  await expect(page.locator('#reply')).toContainText('Conexión interrumpida')
  await expect(page.locator('#prompt')).toHaveValue('Mi pregunta')
  await page.click('#send')
  await expect(page.locator('#reply')).toContainText('Saldo insuficiente')
  await expect(page.locator('#reply')).not.toContainText('git-secret')
  await page.click('#send')
  await expect(page.locator('#history .answer')).toHaveText('OK')
  expect(calls).toBe(4)
})
