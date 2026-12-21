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
