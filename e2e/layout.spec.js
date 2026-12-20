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

test('fase A · menús y diccionarios independientes', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const lang = page.locator('#lang')
  const chapter = page.locator('[data-path="capitulos/tema1.typ"]')
  await lang.selectOption('ES-ES')
  await chapter.click()
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText(
    '#set text(lang: "en")\nElectrical measurements and voltage calculations. Spelingzzzz',
  )
  await expect(lang.locator('option:checked')).toContainText('Inglés')
  await expect(page.locator('#issues .info')).toHaveCount(1)
  await page.click('#diagnostics')
  await page.click('#issue-filters button:has-text("Ortografía")')
  await expect(page.locator('#issues .info')).toContainText('Spelingzzzz')
  await lang.selectOption('EN-GB')
  await page.click('[data-path="main.typ"]')
  await expect(lang).toHaveValue('ES-ES')
  await expect(page.locator('#issues')).not.toContainText('Spelingzzzz')
  await chapter.click({ button: 'right' })
  await page.click('#file-actions button:has-text("Renombrar")')
  await page.fill('#move-name', 'tema2.typ')
  await page.press('#move-name', 'Enter')
  await page.click('[data-path="capitulos/tema2.typ"]')
  await expect(lang).toHaveValue('EN-GB')
  await page.click('#files summary .file-action')
  await expect(page.locator('#file-actions')).toContainText('Mover')
  await page.keyboard.press('Escape')
  await page.click('[data-path="capitulos/tema2.typ"] + button')
  await page.click('#file-actions button:has-text("Duplicar")')
  await expect(
    page.locator('[data-path="capitulos/tema2-2.typ"]'),
  ).toBeVisible()
})

test('fase B · paneles, herramientas y créditos', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  await page.click('[data-panel=chat]')
  await page.click('#workspace .panel-head > button:visible >> nth=0')
  await expect(page.locator('main>section:visible')).toHaveCount(1)
  await page.click('#workspace .panel-head > button:visible')
  await expect(page.locator('main>section:visible')).toHaveCount(4)
  for (const width of [1366, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 760 })
    await expect
      .poll(() =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll('header,.ribbon,#tree h2,#right h2'),
          ].every((e) => e.scrollWidth <= e.clientWidth),
        ),
      )
      .toBe(true)
  }
  await page.click('#ribbon-more')
  await expect(page.locator('#extra-tools #insert-table')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.click('#help-menu summary')
  await page.click('#about-open')
  await expect(page.locator('#about')).toContainText('F. Cubí')
  await expect(page.locator('.brand img')).toHaveJSProperty('naturalWidth', 193)
  await expect(page.locator('.about-logo')).toHaveJSProperty(
    'naturalWidth',
    2688,
  )
  await expect(page.locator('#about-version')).toHaveText(
    await page.locator('#release').innerText(),
  )
})

test('fase C · principal, pestañas, esquema y carpetas', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  const file = page.locator('#files [data-path="capitulos/tema1.typ"]')
  await file.click()
  await page.locator('#tabs button').first().dragTo(page.locator('#tabs button').last())
  await expect(page.locator('#breadcrumbs')).toContainText(
    'capitulos / tema1.typ',
  )
  await page.click('#files [data-path="capitulos/tema1.typ"] + button')
  await page.click('#file-actions button:has-text("Usar como principal")')
  await expect(page.locator('#entrypoint')).toHaveValue('capitulos/tema1.typ')
  await page.click('#files summary span')
  await page.click('#tabs button[title="main.typ"]')
  await page.reload()
  await expect(page.locator('#entrypoint')).toHaveValue('capitulos/tema1.typ')
  await expect(page.locator('#tabs .active')).toContainText('main.typ')
  await expect(page.locator('#tabs button')).toHaveCount(2)
  await expect(file).toBeHidden()
  await expect(page.locator('#tabs button').first()).toContainText('tema1.typ')
  await page.click('#tabs button[title="main.typ"] span')
  await expect(page.locator('#tabs .active')).toContainText('tema1.typ')
  await page.locator('#headings button').first().click()
  await page.click('#files [data-path="main.typ"]')
  await page.locator('#tabs .active').click({button:'right'})
  await page.click('#tab-actions button:has-text("Cerrar las demás pestañas")')
  await expect(page.locator('#tabs button')).toHaveCount(1)
})
