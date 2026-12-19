import { test, expect } from '@playwright/test'
test('paneles, carpetas y vista previa independiente', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('[data-panel=chat]')
  await page.dblclick('[data-panel=workspace]')
  await expect(page.locator('main>section:visible')).toHaveCount(1)
  await page.dblclick('[data-panel=workspace]')
  await page.reload()
  await expect(page.locator('main>section:visible')).toHaveCount(4)
  await page.click('#files [data-path="capitulos/tema1.typ"]')
  await expect(page.locator('#entry-label [aria-pressed=true]')).toHaveText(
    'main.typ',
  )
  await page.click('#files [data-path="capitulos/tema1.typ"] + button')
  await page.click('#file-actions button:has-text("Abrir en vista previa")')
  await expect(page.locator('#entry-label [aria-pressed=true]')).toHaveText(
    'capitulos/tema1.typ',
  )
  await page.click('#entry-label button[title="main.typ"]')
  await expect(page.locator('#tabs .active')).toContainText('tema1.typ')
  await page.click('#files summary span')
  await page.click('#add')
  await expect(page.locator('#path')).toHaveValue('capitulos/')
  await page.keyboard.press('Escape')
  await page.click('#menu > summary')
  await page.click('#cloud-menu summary')
  await expect(page.locator('#link-info')).toBeVisible()
})
