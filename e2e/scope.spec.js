import { test, expect } from '@playwright/test'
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
