import { test, expect } from '@playwright/test'
import JSZip from 'jszip'

test('fase D · miniaturas, salto, posición por documento y sincronización con capítulos', async ({
  page,
}) => {
  const faults = []
  page.on('pageerror', (e) => faults.push(e.message))
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const zip = new JSZip()
  zip.file(
    'main.typ',
    '= Portada\n#pagebreak()\n#include "tema/dos.typ"\n#pagebreak()\n= Final',
  )
  zip.file('tema/dos.typ', '= Electricidad\n\nLa impedancia del circuito')
  const confirm = page.click('#proceed')
  await page.setInputFiles('#zip', {
    name: 'lectura.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await confirm
  const indicator = page.locator('#page')
  await expect(indicator).toHaveText('1 / 3')
  await page.selectOption('#scale', '100%')
  await page.click('#show-thumbs')
  const thumbs = page.locator('#thumbnails button')
  await expect(thumbs).toHaveCount(3)
  await expect(thumbs.nth(1).locator('use')).toBeVisible()
  await thumbs.nth(1).click()
  await expect(indicator).toHaveText('2 / 3')
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'page')
  await page
    .locator('#preview .sheet')
    .nth(1)
    .locator('.typst-text')
    .first()
    .dblclick()
  await expect(page.locator('#tabs .active')).toHaveText('dos.typ')
  await expect(page.locator('#entrypoint')).toHaveValue('main.typ')
  await indicator.click()
  await page.fill('#page-number', '3')
  await page.press('#page-number', 'Enter')
  await expect(indicator).toHaveText('3 / 3')
  await page.click('#locate')
  await expect(page.locator('#reading-mark')).toBeInViewport()
  const highlight = await page.locator('#reading-mark').boundingBox()
  const title = await page
    .locator('#preview .sheet')
    .nth(1)
    .locator('.typst-text')
    .first()
    .boundingBox()
  expect(highlight.y).toBeCloseTo(title.y - 1, 0)
  await expect(indicator).toHaveText('2 / 3')
  await page.locator('#paper').evaluate((el) => (el.scrollTop += 142))
  const scroll = await page.locator('#paper').evaluate((el) => el.scrollTop)
  await page.click('#files [data-path="tema/dos.typ"] + button')
  await page.click('#file-actions button:has-text("Abrir en vista previa")')
  await expect(indicator).toHaveText('1 / 1')
  await expect(page.locator('#scale')).toHaveValue('width')
  await expect(page.locator('#thumbnails')).toBeHidden()
  await page.selectOption('#scale', 'fit')
  await page.click('#entry-label button[title="main.typ"]')
  for (const reload of [false, true]) {
    if (reload) await page.reload()
    await expect(indicator).toHaveText('2 / 3')
    await expect(page.locator('#scale')).toHaveValue('100%')
    await expect(thumbs).toHaveCount(3)
    await expect
      .poll(() => page.locator('#paper').evaluate((el) => el.scrollTop))
      .toBeCloseTo(scroll, 0)
  }
  expect(faults).toEqual([])
})

test('fase D · no enlaza una vista desactualizada ni mueve el cursor en contenido sin texto', async ({
  page,
}) => {
  await page.goto('/')
  const locate = page.locator('#locate')
  await expect(locate).toBeEnabled()
  await page
    .locator('#preview .sheet')
    .first()
    .dblclick({ position: { x: 10, y: 15 } })
  await expect(page.locator('#sync-notice')).toContainText('No se encontró')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('$')
  await expect(page.locator('#loading')).toContainText('Última versión válida')
  await expect(locate).toBeDisabled()
  await page.click('#undo')
  await expect(locate).toBeEnabled()
  await page.click('#show-thumbs')
  await page.setViewportSize({ width: 390, height: 770 })
  await page.click('[data-panel=right]')
  await expect(page.locator('#thumbnails button')).toBeVisible()
  await expect(page.locator('#preview .sheet')).toBeVisible()
  expect(
    await page
      .locator('#right h2')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
})
