import { connectAI } from './connect.js'
import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  await expect(page.locator('output')).toContainText('ms')
})
async function download(page, id) {
  const wait = page.waitForEvent('download')
  await page.click('#menu summary')
  await page.click('#' + id)
  return readFile(await (await wait).path())
}
test('OPFS, ZIP, paginación y PDF', async ({ page }) => {
  const zip = new JSZip()
  zip.file('main.typ', '#include "sub/doc.typ"\n#pagebreak()\nFin')
  zip.file('sub/doc.typ', '= Prueba')
  zip.file('sub/img.png', new Uint8Array([0, 255, 1]))
  const confirmImport = page.click('#proceed')
  await page.setInputFiles('#zip', {
    name: 'prueba.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await confirmImport
  await expect(page.locator('#page')).toHaveText('1 / 2')
  await page.click('#next')
  await expect(page.locator('#page')).toHaveText('2 / 2')
  await page.click('#files button:text("doc.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' local')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  await expect(page.locator('output')).toContainText('ms')
  const restored = await JSZip.loadAsync(await download(page, 'export'))
  expect(await restored.file('sub/doc.typ').async('string')).toBe(
    '= Prueba local',
  )
  expect([...(await restored.file('sub/img.png').async('uint8array'))]).toEqual(
    [0, 255, 1],
  )
  expect((await download(page, 'pdf')).subarray(0, 4).toString()).toBe('%PDF')
})

test('diagnósticos simultáneos, navegación y paneles', async ({ page }) => {
  await page.click('#files button:text("tema1.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('\n#{ \\textbf{error} }\nHolazzzxyz')
  await expect(page.locator('#issues .error').first()).toBeVisible()
  // Al detectar el primer error, el panel selecciona solo «Errores».
  await page.click('#issue-filters button:has-text("Todos")')
  for (const lang of ['CA-ES', 'EN-GB', 'ES-ES']) {
    await page.selectOption('#lang', lang)
    await expect(
      page.locator('#issues .info').filter({ hasText: 'Holazzzxyz' }),
    ).toBeVisible()
  }
  await page.locator('#issues .error').first().click()
  await expect(page.locator('#position')).toContainText('Ln 3 · Col 4')
  await page.keyboard.press('Control+\\')
  await expect(page.locator('#right')).toBeHidden()
  await page.keyboard.press('Control+\\')
  await expect(page.locator('#right')).toBeVisible()
})

test('BYOK simulado, selección, deshacer y reintento en el capítulo activo', async ({
  page,
}) => {
  await page.click('[data-panel=chat]')
  await expect(page.locator('#prompt')).toBeDisabled()
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(
          (e) =>
            e.name.startsWith('http') && !e.name.startsWith(location.origin),
        ),
    ),
  ).toEqual([])
  const calls = []
  await page.route('https://**/*', async (route) => {
    if (route.request().postData()?.includes('Lee el número de seis cifras'))
      return route.abort()
    const req = route.request()
    calls.push(req.postDataJSON())
    const text = JSON.stringify({ replacement: 'Reemplazo' })
    const content = JSON.stringify({
      changes: [
        {
          find: 'Impedancia inductiva',
          replace: calls.length === 3 ? '#{' : 'Nuevo',
        },
      ],
    })
    await route.fulfill({
      json: req.url().includes('googleapis')
        ? { candidates: [{ content: { parts: [{ text }] } }] }
        : { choices: [{ message: { content } }] },
    })
  })
  const save = async () => {
    await page.fill('#key', 'mock')
    await connectAI(page)
  }
  await page.click('#options')
  await page.click('#tab-ai')
  await save()
  await page.click('#files button:text("tema1.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await expect(page.locator('#selection-badge')).toBeVisible()
  await page.fill('#prompt', 'Cambia la cabecera')
  await page.click('#send')
  await expect(page.locator('#diff ins')).toContainText('Reemplazo')
  await expect(page.locator('.view-lines').first()).toContainText('Reemplazo')
  await page.click('#reject')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.fill('#prompt', 'Vuelve a cambiar la cabecera')
  await page.click('#send')
  await page.click('#accept')
  await expect(page.locator('.view-lines').first()).toContainText('Reemplazo')
  expect(JSON.stringify(calls[0])).toContain('Circuitos eléctricos')
  await page.click('#undo')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
  await page.keyboard.press('Control+Home')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'openai')
  await save()
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#ai-mode', 'file')
  await page.keyboard.press('Escape')
  await page.fill('#prompt', 'Nuevo título')
  await page.click('#send')
  await expect(page.locator('#diff')).toContainText('capitulos/tema1.typ')
  expect(JSON.stringify(calls)).toContain('Circuitos eléctricos')
  await expect(page.locator('#history')).toContainText('La propuesta no compila')
  await expect(page.locator('#history')).toContainText('por segunda vez')
  await page.click('#accept')
  await expect(page.locator('.view-lines').first()).toContainText('Nuevo')
  expect(calls).toHaveLength(4)
  await page.click('#show-errors')
  await expect(page.locator('#error-log ol')).toContainText('Propuestas fallidas de IA · 22')
  await page.keyboard.press('Escape')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.click('#forget')
  await expect(page.locator('#send')).toBeDisabled()
})

test('hojas A4 continuas, salto manual, deshacer y formato', async ({
  page,
}) => {
  const sheets = page.locator('.sheet')
  const box = await sheets.first().boundingBox()
  expect(box.width / box.height).toBeCloseTo(210 / 297, 2)
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.click('#break')
  await page.keyboard.insertText('Página siguiente')
  await expect(sheets).toHaveCount(2)
  expect((await sheets.last().boundingBox()).y).toBeGreaterThan(
    (await sheets.first().boundingBox()).y + box.height,
  )
  await page.keyboard.press('Shift+Home')
  await page.click('#bold')
  await page.click('#italic')
  await page.click('[data-align=center]')
  const content = await JSZip.loadAsync(await download(page, 'export'))
  expect(await content.file('main.typ').async('string')).toContain(
    '#align(center)[*_Página siguiente_*]',
  )
  await page.click('#undo')
  await page.selectOption('#heading', '2')
  await expect(page.locator('.view-lines').first()).toContainText('== *_Página')
  await expect(page.locator('#issues .error')).toHaveCount(0)
})

test('incluir un capítulo nuevo, desbordamiento y documento maestro', async ({
  page,
}) => {
  await page.click('#add')
  await page.fill('#path', 'anexos/dos')
  await page.click('#create-form .primary')
  await expect(page.locator('#tabs .active')).toContainText('dos.typ')
  await page.keyboard.insertText(
    '= Anexo\n' + 'Texto del anexo.\n\n'.repeat(100),
  )
  await expect(page.locator('.sheet').nth(2)).toBeAttached()
  await page.click('#tabs button:text("main.typ")')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('main.typ').async('string')).toContain(
    '#include "anexos/dos.typ"',
  )
  await page.reload()
  await expect(page.locator('.sheet').nth(2)).toBeAttached()
})

test('proyecto existente, tamaño personalizado y estilos reversibles', async ({
  page,
}) => {
  const zip = new JSZip()
  zip.file(
    'main.typ',
    '#set page(width: 16cm, height: 19cm, margin: 2cm)\nMi texto',
  )
  const confirmImport = page.click('#proceed')
  await page.setInputFiles('#zip', {
    name: 'viejo.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await confirmImport
  await expect(page.locator('.sheet')).toHaveAttribute('width', '454')
  await page.click('#menu summary')
  await expect(page.locator('#a4')).toHaveCount(0)
  await page.click('#menu summary')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.click('[data-align=right]')
  await page.click('[data-align=left]')
  await expect(page.locator('.view-lines').first()).toContainText(
    '#align(left)[Mi texto]',
  )
  await page.selectOption('#lang', 'EN-GB')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('#lang')).toHaveValue('EN-GB')
  await expect(page.locator('.sheet')).toHaveAttribute('width', '454')
})

test('la barra lateral conserva el ancho del editor y permite alternar paneles en móvil', async ({
  page,
}) => {
  const editor = page.locator('#editor')
  const original = await editor.boundingBox()
  await page.click('[data-panel=tree]')
  expect((await editor.boundingBox()).width).toBeGreaterThan(original.width)
  await page.setViewportSize({ width: 390, height: 810 })
  await expect(page.locator('#right')).toBeHidden()
  expect((await editor.boundingBox()).width).toBeGreaterThan(300)
  await page.click('[data-panel=right]')
  await expect(page.locator('.sheet')).toBeVisible()
  expect((await page.locator('.sheet').boundingBox()).width).toBeGreaterThan(
    290,
  )
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await expect(page.locator('#settings')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.click('[data-panel=tree]')
  await page.click('#files button:text("tema1.typ")')
  await expect(page.locator('#tabs .active')).toContainText('tema1.typ')
  await expect(editor).toBeVisible()
})

test('la antigua prueba se abre en A4 sin el error artificial', async ({
  page,
}) => {
  const zip = new JSZip()
  zip.file(
    'main.typ',
    '#set page(width: 16cm, height: 19cm, margin: 2cm)\n#set text(lang: "es", size: 13pt)\n= Circuitos eléctricos\n#include "capitulos/tema1.typ"\n$ Z_L = j omega L $',
  )
  zip.file(
    'capitulos/tema1.typ',
    '== Impedancia inductiva\nEn una bobina ideal, la impedancia aumenta con la frecuencia angular.\n#{ \\textbf{error} }',
  )
  const confirmImport = page.click('#proceed')
  await Promise.all([
    confirmImport,
    page.waitForEvent('load'),
    page.setInputFiles('#zip', {
      name: 'anterior.zip',
      mimeType: 'application/zip',
      buffer: await zip.generateAsync({ type: 'nodebuffer' }),
    }),
  ])
  await expect(page.locator('.sheet')).toHaveAttribute('height', '842')
  await expect(page.locator('#issues')).toContainText('Sin problemas')
  await expect(page.locator('#issues .error, #issues .warning, #issues .info')).toHaveCount(0)
  await expect(page.locator('#inject')).toHaveCount(0)
})

async function endOfFile(page) {
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
}

async function checkPdf(page, control, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.click(control),
  ])
  expect(file.suggestedFilename()).toBe(name)
  const data = await readFile(await file.path())
  expect(data.subarray(0, 5).toString()).toBe('%PDF-')
  expect(data.subarray(-20).toString()).toContain('%%EOF')
}

test('un dólar sin cerrar mantiene la hoja estable y permite exportar la última versión válida', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await endOfFile(page)
  await page.keyboard.insertText('$')
  await expect(page.locator('#loading')).toContainText('Última versión válida')
  await expect(page.locator('#issues .error').first()).toBeVisible()
  const frames = await page.evaluate(async () => {
    const samples = []
    for (let i = 0; i < 15; i++) {
      await new Promise(requestAnimationFrame)
      const sheet = document.querySelector('.sheet').getBoundingClientRect()
      const banner = document.querySelector('#loading').getBoundingClientRect()
      samples.push(
        [sheet.width, sheet.top, banner.top, banner.height].join(','),
      )
    }
    return [...new Set(samples)]
  })
  expect(frames).toHaveLength(1)
  await page.click('#download')
  await expect(page.locator('#pdf-message')).toContainText('main.typ · línea')
  await page.click('#show-errors')
  await expect(page.locator('#error-log ol')).toHaveText('Sin errores registrados.')
  await page.keyboard.press('Escape')
  await checkPdf(page, '#pdf-previous', 'main-ultima-valida.pdf')
  await page.click('#undo')
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#issues .error')).toHaveCount(0)
  await checkPdf(page, '#download', 'main.pdf')
  await expect(page.locator('#pdf-open')).toHaveAttribute('href', /^blob:/)
  await checkPdf(page, '#pdf-link', 'main.pdf')
})

test('la escritura manual no contamina el historial de IA', async ({ page }) => {
  await endOfFile(page)
  await page.keyboard.insertText('$')
  await expect(page.locator('#issues .error').first()).toBeVisible()
  await page.click('#undo')
  await expect(page.locator('#issues .error')).toHaveCount(0)
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#show-errors')
  await expect(page.locator('#error-log ol')).toContainText('Sin errores registrados')
  await page.keyboard.press('Escape')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(zip.file('errores-typst.md')).toBeNull()
})

test('código en línea, bloque y tabla con texto literal', async ({ page }) => {
  await endOfFile(page)
  await page.keyboard.insertText(' ')
  await page.click('#inline-code')
  await page.keyboard.insertText('valor')
  await page.keyboard.press('Control+End')
  await page.click('#code-block')
  await page.keyboard.insertText('const n = 2')
  await page.keyboard.press('Control+End')
  await page.click('#insert-table')
  await page.fill('#rows', '2')
  await page.fill('#cols', '2')
  const cells = page.locator('#cells input')
  await expect(cells).toHaveCount(4)
  await cells.first().fill('Precio $')
  await cells.last().fill('#x')
  await page.click('#table-form .primary')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  const source = await zip.file('main.typ').async('string')
  expect(source).toContain('`valor`')
  expect(source).toContain('```\nconst n = 2\n```')
  expect(source).toContain('table.header([*Precio \\$*]')
  expect(source).toContain('[\\#x]')
  const pdf = await download(page, 'pdf')
  expect(pdf.includes('DejaVuSansMono')).toBe(true)
  await page.click('#undo')
  const changed = await JSZip.loadAsync(await download(page, 'export'))
  expect(await changed.file('main.typ').async('string')).not.toContain(
    '#table(',
  )
})

test('inserta una imagen desde un capítulo, la conserva y permite reutilizarla', async ({
  page,
}) => {
  await page.click('#files button:text("tema1.typ")')
  await endOfFile(page)
  await page.click('#insert-image')
  const buffer = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="70"><rect width="100" height="70" fill="green"/></svg>',
  )
  await page.setInputFiles('#image-file', {
    name: 'figura.svg',
    mimeType: 'image/svg+xml',
    buffer,
  })
  await page.click('#image-form .format-panel summary')
  await page.fill('#image-width', '35')
  await page.click('#image-submit')
  const images = page.locator('.sheet image.typst-image')
  await expect(images).toHaveCount(1)
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await page.reload()
  await expect(images).toHaveCount(1)
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('imagenes/figura.svg').async('nodebuffer')).toEqual(
    buffer,
  )
  expect(await zip.file('capitulos/tema1.typ').async('string')).toContain(
    '#image("/imagenes/figura.svg", width: 35%)',
  )
  await endOfFile(page)
  await page.click('#files [data-path="imagenes/figura.svg"]')
  await page.click('#image-submit')
  await expect(images).toHaveCount(2)
  await page.click('#undo')
  await expect(images).toHaveCount(1)
  await checkPdf(page, '#download', 'main.pdf')
})

test('los paneles abiertos tienen iconos blancos y una barra lateral incluso al pasar el ratón', async ({
  page,
}) => {
  const button = page.locator('[data-panel=tree]')
  const mark = () =>
    button.evaluate((el) => getComputedStyle(el, '::before').content)
  await button.hover()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)')
  expect(await mark()).not.toBe('none')
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(button).not.toHaveCSS('color', 'rgb(255, 255, 255)')
  expect(await mark()).toBe('none')
  await page.setViewportSize({ width: 390, height: 810 })
  await page.click('[data-panel=right]')
  await expect(page.locator('aside [aria-pressed=true]')).toHaveAttribute(
    'data-panel',
    'right',
  )
})

test('perfiles de IA y URL genérica', async ({ page }) => {
  const calls = []
  await page.route('https://**/*', async (route) => {
    if (route.request().postData()?.includes('Lee el número de seis cifras'))
      return route.abort()
    const req = route.request()
    calls.push(req)
    const text = JSON.stringify({ replacement: 'Documento ' })
    await route.fulfill({
      json: req.url().includes('anthropic')
        ? { content: [{ type: 'text', text }] }
        : { choices: [{ message: { content: text } }] },
    })
  })
  await page.click('[data-panel=chat]')
  for (const [provider, host] of [
    ['deepseek', 'api.deepseek.com'],
    ['claude', 'api.anthropic.com'],
    ['openai', 'api.openai.com'],
    ['generic', 'example.org'],
  ]) {
    await page.click('#options')
    await page.click('#tab-ai')
    await page.selectOption('#provider', provider)
    const generic = provider === 'generic'
    await expect(page.locator('#url')).toBeVisible({ visible: generic })
    if (generic) {
      await page.fill('#url', 'https://example.org/v1/chat/completions')
      await page.fill('#model', 'custom')
    }
    const model = generic ? 'custom' : await page.inputValue('#models')
    expect(model).toBeTruthy()
    await page.fill('#key', 'mock')
    await connectAI(page)
    await page.fill('#prompt', 'Título en el cursor')
    await page.click('#send')
    await page.click('#reject')
    const req = calls.at(-1)
    expect(new URL(req.url()).host).toBe(host)
    expect(req.postDataJSON().model).toBe(model)
    if (provider === 'claude') expect(req.headers()['x-api-key']).toBe('mock')
  }
})

test('la IA respeta los dos lados de una selección, el cursor y el final del capítulo', async ({
  page,
}) => {
  const contexts = []
  const replies = ['faltante', ' con texto', '\n\nÚltimo párrafo']
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      const prompt = route.request().postDataJSON().contents[0].parts[0].text
      contexts.push(JSON.parse(prompt.split('\nDocumento: ')[1].split('\n')[0]))
      const text = JSON.stringify({ replacement: replies.shift() })
      await route.fulfill({
        json: { usageMetadata: { promptTokenCount: 400, cachedContentTokenCount: 100 }, candidates: [{ content: { parts: [{ text }] } }] },
      })
    },
  )
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  await page.click('#files button:text("tema1.typ")')
  await endOfFile(page)
  const intro = 'Inicio remoto\n\n' + 'Párrafo.\n'.repeat(20)
  await page.keyboard.insertText('\n\n' + intro + 'Antes  después.')
  await page.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  const ask = async (instruction) => {
    await page.fill('#prompt', instruction)
    await page.click('#send')
    await page.click('#accept')
  }
  await expect(page.locator('#ai-mode')).toHaveValue('auto')
  await ask('Añade una palabra en el cursor')
  expect(contexts[0].before.endsWith(intro + 'Antes ')).toBe(true)
  expect(contexts[0].after).toBe(' después.')
  await page.keyboard.press('Control+End')
  await page.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 8; i++) await page.keyboard.press('Shift+ArrowRight')
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#ai-mode', 'complete')
  await page.keyboard.press('Escape')
  await ask('Completa')
  expect(contexts[1]).toEqual({ ...contexts[0], selected: 'faltante' })
  await page.keyboard.press('Control+Home')
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#ai-mode', 'end')
  await page.keyboard.press('Escape')
  await ask('Añade un párrafo')
  expect(contexts[2].after).toBe('')
  expect(contexts[2].before.endsWith('Antes faltante con texto después.')).toBe(
    true,
  )
  expect(JSON.stringify(contexts)).toContain('Circuitos eléctricos')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('capitulos/tema1.typ').async('string')).toBe(
    contexts[2].before + '\n\nÚltimo párrafo',
  )
  await page.click("[popovertarget=chat-options]")
  await page.click("#advanced")
  await expect(page.locator("#ai-report")).toContainText("Tokens de caché 100 (25 %)")
})

test('chat con memoria, Intro y Mayús + Intro sin modificar el documento', async ({
  page,
}) => {
  const prompts = []
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      prompts.push(route.request().postDataJSON().contents[0].parts[0].text)
      const text = JSON.stringify({ answer: 'Respuesta ' + prompts.length })
      await route.fulfill({
        json: { candidates: [{ content: { parts: [{ text }] } }] },
      })
    },
  )
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  await page.fill('#prompt', 'Hola')
  await page.press('#prompt', 'Shift+Enter')
  await expect(page.locator('#prompt')).toHaveValue('Hola\n')
  await page.keyboard.insertText('¿Qué significa?')
  await page.press('#prompt', 'Enter')
  await expect(page.locator('#history .answer')).toHaveText('Respuesta 1')
  await expect(page.locator('#review')).toBeHidden()
  await page.fill('#prompt', '¿Por qué?')
  await page.press('#prompt', 'Enter')
  await expect(page.locator('#history .answer')).toHaveCount(2)
  expect(prompts[1]).toContain('Respuesta 1')
  for (const context of ['project', 'file']) {
    await page.click('[data-context=' + context + ']')
    await page.fill('#prompt', '¿Qué archivos conoces?')
    await page.press('#prompt', 'Enter')
    await expect(page.locator('#history .answer')).toHaveCount(
      context === 'project' ? 3 : 4,
    )
  }
  expect(prompts[2]).toContain('Impedancia inductiva')
  expect(prompts[2]).not.toContain('Respuesta 1')
  expect(prompts[3]).toContain('Impedancia inductiva')
  expect(prompts[3]).not.toContain('Respuesta 3')
  expect(prompts[3]).toContain('Respuesta 1')
  await page.click('#clear-chat')
  await expect(page.locator('#history')).toBeEmpty()
})
test('idiomas, copia ZIP y recuperación del proyecto anterior', async ({
  page,
}) => {
  await endOfFile(page)
  await page.keyboard.insertText(' Texto guardado')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  for (const [lang, label] of [
    ['en', 'Template'],
    ['va', 'Plantilla'],
    ['es', 'Plantilla'],
  ]) {
    await Promise.all([
      page.waitForEvent('load'),
      page.selectOption('#locale', lang),
    ])
    await expect(page.locator('#templates')).toHaveText(label)
    await expect(page.locator('output')).toContainText('ms')
  }
  await page.click('#menu summary')
  await page.click('#new-project summary')
  await page.click('#templates')
  await expect(page.locator('#cards button:visible')).toHaveCount(7)
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('#cards img')].every(
        (i) => i.naturalWidth > 0,
      ),
    null,
    { timeout: 6000 },
  )
  await page.click('#cards button:first-child')
  await page.press('#protect', 'Escape')
  await expect(page.locator('#protect')).toBeHidden()
  await page.click('#menu summary')
  await page.click('#new-project summary')
  await page.click('#templates')
  await page.click('#cards button:first-child')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#backup'),
  ])
  const zip = await JSZip.loadAsync(await readFile(await file.path()))
  expect(await zip.file('main.typ').async('string')).toContain('Texto guardado')
  await page.click('#proceed')
  await expect(page.locator('.sheet')).toHaveCount(2)
  await page.click('#menu summary')
  await page.click('#projects')
  await page.click('#restore')
  await page.click('#proceed')
  await expect(page.locator('output')).toContainText('ms')
  const restored = await JSZip.loadAsync(await download(page, 'export'))
  expect(await restored.file('main.typ').async('string')).toContain(
    'Texto guardado',
  )
})

test('libro con capítulos independientes e índice automático', async ({
  page,
}) => {
  await page.click('#menu summary')
  await page.click('#new-project summary')
  await page.click('#templates')
  await page.getByRole('button', { name: 'Libro con capítulos' }).click()
  await page.click('#proceed')
  const pages = page.locator('.sheet')
  await expect(pages).toHaveCount(5)
  // The preview strips foreignObject text and renders letters as SVG glyphs.
  const glyphs = (index) =>
    pages
      .nth(index)
      .locator('use')
      .evaluateAll((nodes) =>
        nodes
          .map((n) => n.getAttribute('xlink:href') ?? n.getAttribute('href'))
          .join(','),
      )
  const counts = await Promise.all([glyphs(1), glyphs(3)])
  await page.click('#files button:text("02.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Home')
  await page.keyboard.press('Shift+End')
  await page.keyboard.insertText('= Experimentos')
  await expect.poll(() => glyphs(1)).not.toBe(counts[0])
  await expect.poll(() => glyphs(3)).not.toBe(counts[1])
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(zip.file(/\.typ$/)).toHaveLength(4)
  expect(await zip.file('capitulos/02.typ').async('string')).toContain(
    '= Experimentos',
  )
  await checkPdf(page, '#download', 'main.pdf')
})

test('gráficos bajo demanda, CSV, PDF y ZIP', async ({ page }) => {
  const packages = []
  page.on('request', (req) => {
    if (req.url().includes('/packages/'))
      packages.push(req.url().split('/').pop())
  })
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  await endOfFile(page)
  const paths = page.locator('#preview path')
  const before = await paths.count()
  await page.click('#insert-chart')
  expect(packages).toEqual([])
  await page.selectOption('#chart-source', '/')
  await page.setInputFiles('#chart-upload', {
    name: 'medida.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('x,y\n0,2\n1,4\n2,1\n'),
  })
  await page.click('[data-chart="Datos CSV"]')
  await page.click('#chart-submit')
  await expect.poll(() => paths.count()).toBeGreaterThan(before)
  expect(packages).toContain('lilaq-0.6.0.bin')
  expect(packages).not.toContain('cetz-0.5.2.bin')
  await page.click('#insert-chart')
  await page.click('[data-chart="Geometría"]')
  await page.click('#chart-submit')
  await expect.poll(() => packages).toContain('cetz-0.5.2.bin')
  await checkPdf(page, '#download', 'main.pdf')
  expect(new Set(packages).size).toBe(packages.length)
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('datos/medida.csv').async('string')).toBe(
    'x,y\n0,2\n1,4\n2,1\n',
  )
  expect(await zip.file('main.typ').async('string')).toContain(
    'csv("/datos/medida.csv")',
  )
})

test('Monaco ilumina ambas posiciones de cada par anidado y distingue sintaxis', async ({
  page,
}) => {
  await endOfFile(page)
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText('#{text([hola])}')
  const pairs = page.locator('#editor .bracket-match')
  for (const key of ['Home', 'ArrowRight', 'ArrowRight'])
    await page.keyboard.press(key)
  await expect(pairs).toHaveCount(2)
  const positions = () =>
    pairs.evaluateAll((nodes) =>
      nodes.map((el) => el.offsetLeft).sort((a, b) => a - b),
    )
  const outer = await positions()
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await expect
    .poll(async () => (await positions())[0])
    .toBeGreaterThan(outer[0])
  const middle = await positions()
  await page.keyboard.press('ArrowRight')
  await expect
    .poll(async () => (await positions())[0])
    .toBeGreaterThan(middle[0])
  await expect(
    page
      .locator('.view-line span')
      .filter({ hasText: /^text$/ })
      .last(),
  ).toHaveCSS('color', 'rgb(106, 51, 164)')
})
test('galería de partitura y sugerencia editable de atajos con validación', async ({
  page,
}) => {
  const { examples } = await import('../src/editor/examples.js')
  const prompts = []
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      prompts.push(route.request().postDataJSON().contents[0].parts[0].text)
      const text = JSON.stringify({ replacement: '\n\n' + examples.keyle })
      await route.fulfill({
        json: { candidates: [{ content: { parts: [{ text }] } }] },
      })
    },
  )
  await endOfFile(page)
  const paths = page.locator('#preview image.typst-image')
  const count = await paths.count()
  await page.click('#insert-chart')
  await expect(page.locator('#library-charts button')).toHaveCount(8)
  await page.click('[data-chart="Partitura horizontal"]')
  await page.click('#chart-submit')
  await expect.poll(() => paths.count()).toBeGreaterThan(count)
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#ai-mode', 'cursor')
  await page.keyboard.press('Escape')
  await page.fill('#prompt', 'Para 1º de ESO.')
  await page.click('#ideas')
  await expect(page.locator('#idea-list button')).toHaveCount(10)
  await page.click('[data-library="keyle"]')
  await expect(page.locator('#prompt')).toHaveValue(
    /^Para 1º de ESO.\n.*Windows/,
  )
  expect(prompts).toHaveLength(0)
  await page.press('#prompt', 'Enter')
  await expect(page.locator('#accept')).toBeVisible()
  await expect(page.locator('body')).toHaveClass(/reviewing/)
  await expect(page.locator('#preview .sheet').first()).toBeVisible()
  expect(prompts[0]).toContain('keyle.config()')
  expect(prompts[0]).not.toContain('pintorita.render(')
  await page.click('#accept')
  await checkPdf(page, '#download', 'main.pdf')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  const source = await zip.file('main.typ').async('string')
  expect(source).toContain('@preview/scoryst')
  expect(source).toContain('@preview/keyle')
})

test('tema oscuro, proyecto en blanco y configuración sin clave', async ({
  page,
}) => {
  await page.click('#options')
  await page.check('#dark')
  await page.keyboard.press('Escape')
  await expect(page.locator('.monaco-editor').first()).toHaveClass(/vs-dark/)
  await expect(page.locator('.sheet').first()).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  )
  await page.click('#menu > summary')
  await page.click('#new-project summary')
  await page.click('#new')
  await page.click('#proceed')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.locator('#editor .view-lines').first()).toContainText(
    'DejaVu Sans',
  )
  await expect(page.locator('output')).toContainText('ms')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('main.typ').async('string')).toContain(
    'numbering: "1/1"',
  )
  await page.click('#options')
  await page.uncheck('#dark')
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})
test('examen con cabecera original solo en primera página y ZIP autocontenido', async ({
  page,
}) => {
  const name = 'cabecera-docum-vinalopo-26-27.png'
  const bytes = await readFile('public/templates/' + name)
  await page.click('#menu > summary')
  await page.click('#new-project summary')
  await page.click('#templates')
  await page.getByRole('button', { name: 'Examen', exact: true }).click()
  await page.click('#proceed')
  await expect(page.locator('.sheet')).toHaveCount(4)
  await expect(page.locator('.sheet image.typst-image')).toHaveCount(1)
  await expect(
    page.locator('.sheet').first().locator('image.typst-image'),
  ).toHaveCount(1)
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('imagenes/' + name).async('nodebuffer')).toEqual(bytes)
  expect(await zip.file('main.typ').async('string')).toContain('Ley de Coulomb')
  await checkPdf(page, '#download', 'main.pdf')
})

test('pies, índices y formato de tablas e imágenes en el documento', async ({
  page,
}) => {
  await endOfFile(page)
  await page.click('#insert-outlines')
  await page.check('#index-images')
  await page.check('#index-tables')
  await page.click('#outlines-form .primary')
  await page.click('#insert-table')
  await page.click('#table-form .format-panel summary')
  await page.fill('#table-width', '72')
  await page.click('#table-styles label:has([value=bands])')
  await expect(page.locator('#table-styles [value=bands]')).toBeChecked()
  await page.click('#table-form .position label:has([value=right])')
  await expect(
    page.locator('#table-form .position [value=right]'),
  ).toBeChecked()
  await page.selectOption('#cell-align', 'center')
  await page.click('#table-form .caption-panel summary')
  await page.fill('#table-caption', 'Tensiones #1')
  await page.check('#table-number')
  await page.click('#table-form .primary')
  await page.keyboard.press('Control+End')
  await page.click('#insert-image')
  await page.setInputFiles('#image-file', {
    name: 'uno.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="10"><rect width="60" height="10"/></svg>',
    ),
  })
  await page.click('#image-form .format-panel summary')
  await page.fill('#image-alt', 'Montaje')
  await page.click('#image-form .caption-panel summary')
  await page.fill('#image-caption', 'Circuito $A')
  await page.check('#image-number')
  await page.uncheck('#image-outlined')
  await page.check('#image-frame')
  await page.click('#image-submit')
  await expect(page.locator('.sheet image.typst-image')).toHaveCount(1)
  await expect(page.locator('output')).toContainText('ms')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  const source = await zip.file('main.typ').async('string')
  for (const part of [
    'figure.where(kind: image)',
    'figure.where(kind: table)',
    '#align(right)',
    'width: 72%',
    'calc.even(y)',
    'align: center',
    'Tensiones #1',
    'Circuito $A',
    'outlined: false',
    'alt: "Montaje"',
  ])
    expect(source).toContain(part)
  expect((await download(page, 'pdf')).subarray(0, 4).toString()).toBe('%PDF')
})

test('vista previa cancelable, formatos plegados e índices seleccionables', async ({
  page,
}) => {
  await endOfFile(page)
  await page.click('#insert-chart')
  await page.click('[data-chart="Datos CSV"]')
  await expect(page.locator('#chart-preview')).toBeVisible()
  await page.click('#chart-form .actions [data-close]')
  await expect(page.locator('#files')).not.toContainText('serie.csv')
  await page.click('[data-chart="Geometría"]')
  await expect(page.locator('#chart-form details[open]')).toHaveCount(0)
  await expect(page.locator('#chart-preview')).toBeVisible()
  await page.click('#chart-form .format-panel summary')
  await page.fill('#chart-width', '55')
  await page.click('#chart-form .position label:has([value=left])')
  await page.click('#chart-form .caption-panel summary')
  await page.check('#chart-number')
  await expect(page.locator('#chart-category')).toHaveValue('image')
  await page.selectOption('#chart-category', 'diagram')
  await page.fill('#chart-caption', 'Triángulo inscrito')
  await page.click('#chart-submit')
  await page.click('#insert-outlines')
  await page.selectOption('#index-depth', '2')
  await page.check('#index-diagrams')
  await page.click('#outlines-form .primary')
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(zip.file('datos/serie.csv')).toBeNull()
  const src = await zip.file('main.typ').async('string')
  for (const part of [
    'width: 55%',
    '#align(left)',
    'Triángulo inscrito',
    'supplement: [Esquema]',
    'figure.where(kind: "diagram")',
    'title: [Tabla de contenido], depth: 2',
  ])
    expect(src).toContain(part)
  expect(src).not.toContain('figure.where(kind: table)')
  expect((await download(page, 'pdf')).subarray(0, 4).toString()).toBe('%PDF')
})

test('Gemini · catálogo paginado con clave temporal, filtros y conservación del modelo', async ({
  page,
}) => {
  const key = 'ficticia-catalogo'
  const calls = []
  let denied = false
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      const req = route.request()
      const url = new URL(req.url())
      calls.push(url)
      expect(req.method()).toBe('GET')
      expect(req.headers()['x-goog-api-key']).toBe(key)
      expect(req.url()).not.toContain(key)
      expect(req.postData()).toBeNull()
      if (denied) return route.fulfill({ status: 403, json: {} })
      const model = (id, method = 'generateContent') => ({
        name: 'models/' + id,
        supportedGenerationMethods: [method],
      })
      await route.fulfill({
        json: url.searchParams.has('pageToken')
          ? { models: [model('gemini-test-chat'), model('gemini-4-hydrogen')] }
          : {
              models: [
                model('gemini-4-hydrogen'),
                model('gemini-test-tts'),
                model('gemini-other', 'embedContent'),
              ],
              nextPageToken: 'next+page',
            },
      })
    },
  )
  await page.click('#options')
  await page.click('#tab-ai')
  await expect(page.locator('#models')).toHaveValue('gemini-flash-latest')
  await page.click('#refresh-models')
  expect(calls).toHaveLength(0)
  await page.fill('#key', key)
  await page.click('#refresh-models')
  await expect(page.locator('#model-status')).toContainText('recibidos: 2')
  expect(calls[1].searchParams.get('pageToken')).toBe('next+page')
  await expect(page.locator('#models option')).toHaveCount(6)
  await page.selectOption('#models', 'gemini-test-chat')
  await connectAI(page)
  await page.click('#options')
  await page.click('#tab-ai')
  await expect(page.locator('#key')).toHaveValue('')
  await expect(page.locator('#models')).toHaveValue('gemini-test-chat')
  denied = true
  await page.click('#refresh-models')
  await expect(page.locator('#model-status')).toContainText('permisos')
  await expect(page.locator('#models')).toHaveValue('gemini-test-chat')
  denied = false
  await page.selectOption('#models', '')
  await page.fill('#model', 'gemini-privado')
  await page.click('#refresh-models')
  await expect(page.locator('#model-status')).toContainText('manual')
  await expect(page.locator('#model')).toHaveValue('gemini-privado')
  await connectAI(page)
  await expect(page.locator('#byok')).toContainText('gemini-privado')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    key,
  )
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'generic')
  await expect(page.locator('#refresh-models')).toBeHidden()
  await expect(page.locator('#key')).toHaveAttribute('required', '')
})

test('IA · claves independientes, recarga, prueba de Gemini y olvido selectivo', async ({
  page,
}) => {
  await page.route('https://generativelanguage.googleapis.com/**', (r) =>
    r.abort(),
  )
  const gem = 'gemini-ficticia',
    deep = 'deepseek-ficticia'
  await page.evaluate(
    (key) =>
      localStorage.setItem(
        'auto-typst.session.ai',
        JSON.stringify({ provider: 'gemini', model: 'gemini-4-hydrogen', key }),
      ),
    gem,
  )
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#options')
  await page.click('#tab-ai')
  await expect(page.locator('#ai-remember')).toBeChecked()
  await page.selectOption('#provider', 'deepseek')
  await expect(page.locator('#ai-remember')).not.toBeChecked()
  await page.fill('#key', deep)
  await connectAI(page)
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'gemini')
  await expect(page.locator('#key-state')).toContainText('guardada')
  await page.selectOption('#provider', 'deepseek')
  await expect(page.locator('#key-state')).toContainText('recargar')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    deep,
  )
  await page.check('#ai-remember')
  await connectAI(page)
  page.once('dialog', (d) => d.accept())
  await page.reload()
  await expect(page.locator('#byok')).toContainText('deepseek')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'gemini')
  await expect(page.locator('#key')).toHaveValue('')
  await expect(page.locator('#ai-remember')).toBeChecked()
  let quota = true
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      const req = route.request()
      expect(req.headers()['x-goog-api-key']).toBe(gem)
      if(req.method()==='GET') return route.abort()
      expect(req.postData()).not.toContain('Circuitos')
      expect(req.headers().referer).toBe(new URL('/', page.url()).href)
      if (quota)
        return route.fulfill({ status: 429, json: { error: { message: gem } } })
      await route.fulfill({
        json: {
          candidates: [{ content: { parts: [{ text: '{"answer":"OK"}' }] } }],
        },
      })
    },
  )
  await page.click('#diagnose')
  await expect(page.locator('#connection-report')).toContainText('cuota')
  await expect(page.locator('#connection-report')).not.toContainText(gem)
  await page.click('#connection-close')
  quota = false
  await page.click('#diagnose')
  await expect(page.locator('#connection-state')).toContainText('Sin verificar')
  await page.click('#connection-close')
  await page.click('#forget')
  const stored = await page.evaluate(() => JSON.stringify(localStorage))
  expect(stored).not.toContain(gem)
  expect(stored).toContain(deep)
  await page.keyboard.press('Escape')
  await page.click('#session')
  await page.click('#logout')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    deep,
  )
})

test('IA · espera visible, cancelación y diagnóstico sin mostrar la clave', async ({
  page,
}) => {
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  let count = 0
  await page.route(
    'https://generativelanguage.googleapis.com/**',
    async (route) => {
      if (route.request().postData()?.includes('Lee el número de seis cifras'))
        return route.abort()
      if (++count === 1) await gate
      await route
        .fulfill({
          status: 400,
          json: {
            error: {
              message: 'private-data',
              details: [{ reason: 'API_KEY_INVALID' }],
            },
          },
        })
        .catch(() => {})
    },
  )
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'secret-mock')
  await connectAI(page)
  await page.fill('#prompt', 'Hola')
  await page.click('#send')
  await expect.poll(() => count).toBe(1)
  await expect(page.locator('#ai-progress .spinner')).toBeVisible()
  await expect(page.locator('#ai-stage')).toContainText('Esperando')
  await page.click('#ai-stop')
  release()
  await expect(page.locator('#ai-progress')).toBeHidden()
  await expect(page.locator('#prompt')).toHaveValue('Hola')
  await page.click('#send')
  await expect(page.locator('#history .notice').last()).toContainText('no válida')
  await expect(page.locator('#history .notice').last()).not.toContainText('private-data')
  await expect(page.locator('#ai-progress')).toBeHidden()
})

test('menús de edición, inserción y disposición', async ({ page }) => {
  async function choose(menu, selector) {
    await page.click('#' + menu + '-menu summary')
    await page.click(selector, { timeout: 5000 })
  }
  await endOfFile(page)
  await choose('insert', '#equation')
  await expect(page.locator('.view-lines').first()).toContainText('x^2')
  await choose('edit', '[data-command=undo]')
  await expect(page.locator('.view-lines').first()).not.toContainText('x^2')
  await choose('edit', '[data-command=redo]')
  await choose('edit', '[data-find^="editor"]')
  await expect(page.locator('.find-widget .replace-part')).toBeVisible({
    timeout: 4000,
  })
  await page.locator('.find-widget .find-part textarea').fill('x^2')
  await page.locator('.find-widget .replace-part textarea').fill('a^2')
  await page.locator('.find-widget .replace-part textarea').press('Enter')
  await expect(page.locator('.view-lines').first()).toContainText('a^2', {
    timeout: 3000,
  })
  await page.keyboard.press('Escape')
  await page.click('[data-panel=chat]')
  await expect(page.locator('#chat')).toBeVisible()
  await page.dblclick('[data-panel=workspace]')
  await expect(page.locator('#editor')).toBeVisible()
  await expect(page.locator('#chat')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('#chat')).toBeVisible()
  await page.dblclick('[data-panel=right]')
  await expect(page.locator('#workspace')).toBeHidden()
  await choose('edit', '[data-find="actions.find"]')
  await expect(page.locator('.find-widget')).toBeVisible()
})
test('árbol de proyecto crea carpeta y añade documentos al ZIP', async ({
  page,
}) => {
  await page.click('#add-folder')
  await page.fill('#folder-name', 'material')
  await page.fill('#path', 'lista')
  await page.click('#create-form .primary')
  await expect(
    page.locator('#files [data-path="material/lista.typ"]'),
  ).toBeVisible()
  await page.setInputFiles('#uploads', {
    name: 'datos.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('x,y'),
  })
  await expect(page.locator('#files [data-path="datos.csv"]')).toBeVisible()
  const zip = await JSZip.loadAsync(await download(page, 'export'))
  expect(await zip.file('datos.csv').async('string')).toBe('x,y')
  expect(zip.file('material/lista.typ')).toBeTruthy()
})

test('ortografía distingue los argumentos de Typst de la prosa anidada', async ({
  page,
}) => {
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText(
    [
      '#let accent = blue',
      '#align(center)[#text(fill: accent)[Hola]]',
      '#figure(image("archivo.png", width: 40%), caption: [Mi figura])',
      '#caja-inventada(anchura: narrow, stroke: thick + accent, witdh: 2pt)',
      '#table(columns: 2, [Texto], [Holazzzxyz])',
      'P, I, W, Ω. $ P = U I $',
    ].join('\n'),
  )
  await page.selectOption('#lang', 'ES-ES')
  const notices = page.locator('#issues .info')
  await expect(notices).toHaveCount(1)
  await expect(notices).toContainText('main.typ:5:30  Revisar «Holazzzxyz»')
  await expect(page.locator('#position')).toContainText('9 palabras')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText('#align(center)[Hola]')
  await expect(notices).toHaveCount(0)
  await expect(page.locator('#issues .error')).toHaveCount(0)
})

test('diccionario · excepciones por idioma y revisión de erratas', async ({
  page,
}) => {
  for (const [lang, words] of [
    ['ES-ES', 'Typst fasor fasores fasorial fasoriales WebAssembly'],
    ['EN-GB', 'Typst phasor phasors microcontroller multimeter WebAssembly'],
    ['CA-ES', 'Typst fasorial fasorials LaTeX Markdown WebAssembly'],
  ]) {
    await page.locator('.view-lines').first().click()
    await page.keyboard.press('Control+a')
    await page.keyboard.insertText(words + ' Holazzzxyz')
    await page.selectOption('#lang', lang)
    await expect(page.locator('#issues .info')).toHaveCount(1)
    await expect(page.locator('#issues .info')).toContainText('Holazzzxyz')
  }
})

test('avanzado · dictado, respuesta de Gemini y copia sin credenciales', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({
          resultIndex: 0,
          results: [[{ transcript: 'Dibuja un circuito' }]],
        })
        this.onend()
      }
      abort() {}
    }
  })
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  let turns = 0
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    if (r.request().postData().includes('Lee el número de seis cifras'))
      return r.abort()
    turns++
    return r.fulfill({
      status: 403,
      json: {
        error: {
          message: 'confidencial',
          details: [{ reason: 'API_KEY_HTTP_REFERRER_BLOCKED' }],
        },
      },
    })
  })
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock-credencial')
  await connectAI(page)
  page.once('dialog', (d) => d.accept())
  await page.click('#dictate')
  await expect(page.locator('#prompt')).toHaveValue('Dibuja un circuito')
  expect(turns).toBe(0)
  await page.fill('#prompt', 'Dibuja un circuito mock-credencial')
  await page.click('#send')
  await expect(page.locator('#history .notice').last()).toContainText('403')
  await page.click('[popovertarget=chat-options]')
  await page.click('#advanced')
  await expect(page.locator('#ai-report')).toContainText(
    'API_KEY_HTTP_REFERRER_BLOCKED',
  )
  await page.click('#copy-report')
  const read = () => page.evaluate(() => navigator.clipboard.readText())
  expect(await read()).not.toMatch(
    /mock-credencial|confidencial|Dibuja|Circuitos/,
  )
  await page.click('#ai-debug summary')
  await page.click('#copy-prompt')
  expect(await read()).toContain('Dibuja un circuito')
  expect(await read()).not.toContain('mock-credencial')
  await page.keyboard.press('Escape')
  await page.click('#clear-chat')
  await expect(page.locator('#debug-text')).toHaveValue('')
})
