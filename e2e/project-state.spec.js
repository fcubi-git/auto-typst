import { test, expect } from '@playwright/test'

test('D.5 · F2 y Supr mantienen la vista independiente del documento en edición', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const chapter = page.locator('#files [data-path="capitulos/tema1.typ"]')
  await chapter.click({ button: 'right' })
  await page
    .locator('#file-actions button:has-text("Abrir en vista previa")')
    .click()
  await expect(page.locator('#entrypoint')).toHaveValue('capitulos/tema1.typ')
  await chapter.press('F2')
  await page.fill('#move-name', 'anexo.typ')
  await page.selectOption('#move-dest', '')
  await page.press('#move-name', 'Enter')
  await expect(page.locator('#entrypoint')).toHaveValue('anexo.typ')
  await expect(page.locator('#tabs .active')).toHaveAttribute(
    'title',
    'main.typ',
  )
  await page.locator('#files [data-path="anexo.typ"]').press('Delete')
  await page.click('#delete-confirm')
  await expect(page.locator('#entrypoint')).toHaveValue('main.typ')
  await expect(
    page.locator('#entry-label button[title="anexo.typ"]'),
  ).toHaveCount(0)
})

test('cerrar vistas previas sin cerrar el archivo en edición', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const chapter = page.locator('#files [data-path="capitulos/tema1.typ"]')
  const open = async (file) => {
    await file.click({ button: 'right' })
    await page
      .locator('#file-actions button:has-text("Abrir en vista previa")')
      .click()
  }
  await open(chapter)
  const main = page.locator('#files [data-path="main.typ"]')
  const closeMain = page.locator('#entry-label [title="main.typ"] + button')
  await closeMain.click()
  await expect(closeMain).toHaveCount(0)
  await expect(page.locator('#entrypoint')).toHaveValue('capitulos/tema1.typ')
  await page.click('#tabs .active', { button: 'right' })
  await page.click('#tab-actions button:has-text("Abrir en vista previa")')
  await closeMain.click()
  await expect(page.locator('#entrypoint')).toHaveValue('capitulos/tema1.typ')
  await expect(page.locator('#tabs .active')).toHaveAttribute(
    'title',
    'main.typ',
  )
  await page.click('#entry-label .close-preview')
  await expect(page.locator('#right')).toBeHidden()
  await page.click('#preview-active')
  await expect(page.locator('#entrypoint')).toHaveValue('main.typ')
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  await expect(page.locator('#right')).toBeVisible()
  await expect(main).toBeVisible()
})

test('doble clic en el árbol abre editor y vista del mismo capítulo', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('[data-panel=right]')
  const path = 'capitulos/tema1.typ'
  await page.locator('#files [data-path="capitulos/tema1.typ"]').dblclick()
  await expect(page.locator('#tabs .active')).toHaveAttribute('title', path)
  await expect(page.locator('#entrypoint')).toHaveValue(path)
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
})
