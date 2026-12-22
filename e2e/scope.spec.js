import { test, expect } from '@playwright/test'
import { connectAI } from './connect.js'
test('seleccionar texto bloquea el alcance y quitar la selección restaura Proyecto', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('[data-panel=chat]')
  const project = page.locator('[data-context=project]')
  const file = page.locator('[data-context=file]')
  await project.click()
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await expect(project).toBeDisabled()
  await expect(file).toBeDisabled()
  await expect(page.locator('#selection-badge')).toContainText(
    'Texto seleccionado · 1 línea',
  )
  await expect(page.locator('#ai-mode option')).toHaveText([
    'Editar selección',
    'Completar selección',
  ])
  await page.keyboard.press('ArrowRight')
  await expect(project).toBeEnabled()
  await expect(project).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#ai-mode')).toHaveValue('project')
  await file.click()
  await expect(page.locator('#ai-mode')).toHaveValue('auto')
})

test('menú de IA conserva la selección y el borrador sin enviar', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  let calls = 0
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    calls++
    return r.abort()
  })
  await page.click('[data-panel=chat]')
  await page.fill('#prompt', 'En valenciano')
  await page.click('[data-panel=chat]')
  const first = page.locator('.view-line').first()
  await first.click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await first.click({ button: 'right', position: { x: 12, y: 9 } })
  await page
    .getByText('IA · Completar selección', { exact: true })
    .click({ timeout: 6000 })
  await expect(page.locator('#ai-mode')).toHaveValue('complete')
  await expect(page.locator('#prompt')).toHaveValue(/Continúa.*\nEn valenciano/)
  await expect(page.locator('#prompt')).toBeFocused()
  await expect(page.locator('[data-context=project]')).toBeDisabled()
  expect(calls).toBe(0)
})

test('Archivo actual numera desde el inicio y resume todo con el cursor en medio', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  const docs = []
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    const prompt = r.request().postDataJSON().contents[0].parts[0].text
    if (!prompt.includes('\nDocumento: ')) return r.abort()
    const doc = JSON.parse(prompt.split('\nDocumento: ')[1].split('\n')[0])
    docs.push(doc)
    const text = JSON.stringify(
      docs.length === 1
        ? {
            changes: [
              { find: '#set page(', replace: '#set page(numbering: "1", ' },
            ],
          }
        : { answer: 'Resumen completo' },
    )
    return r.fulfill({
      json: { candidates: [{ content: { parts: [{ text }] } }] },
    })
  })
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.fill('#prompt', 'Pon números de página al documento')
  await page.click('#send')
  await expect(page.locator('#accept')).toBeVisible()
  expect(docs[0].source).toMatch(/^#set page\(/)
  expect(docs[0].source).toContain('#include')
  await page.click('#accept')
  await page.fill('#prompt', 'Resúmeme el documento')
  await page.click('#send')
  await expect(page.locator('#history')).toContainText('Resumen completo')
  expect(docs[1].source).toBe(
    docs[0].source.replace('#set page(', '#set page(numbering: "1", '),
  )
  expect(docs[1].before).toBeUndefined()
})
