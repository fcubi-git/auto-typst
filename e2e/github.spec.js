import { connectAI } from './connect.js'
import { test, expect } from '@playwright/test'
import JSZip from 'jszip'
import { readFile } from 'node:fs/promises'

const token = 'github_pat_mock_secret'
const key = 'mock-ai-secret'
const repo = 'account/book'
async function github(page) {
  const state = {
    head: 'a'.repeat(40),
    taken: false,
    commits: [],
    status: 200,
    denied: false,
  }
  await page.route('https://api.github.com/**', async (route) => {
    const req = route.request()
    expect(req.headers().authorization).toBe('Bearer ' + token)
    expect(req.url()).not.toContain(token)
    if (state.status !== 200)
      return route.fulfill({ status: state.status, json: {} })
    if (req.url().endsWith('/user'))
      return route.fulfill({ json: { login: 'account' } })
    if (req.url().includes('/user/repos'))
      return route.fulfill({ json: [{ full_name: repo }] })
    if (req.url().includes('/git/')) {
      const files = [
        ['examenes/ohm/main.typ', Buffer.from('#include "sub/test.typ"')],
        ['examenes/ohm/sub/test.typ', Buffer.from('= Examen de Ohm')],
        ['examenes/ohm/img.png', Buffer.from([255, 0, 254])],
        ['otros/main.typ', Buffer.from('= Otro')],
      ]
      if (req.url().includes('/ref/heads/main'))
        return route.fulfill({ json: { object: { sha: state.head } } })
      if (req.url().includes('/trees/' + state.head))
        return route.fulfill({
          json: {
            truncated: false,
            tree: files.map(([path, bytes], i) => ({
              path,
              mode: '100644',
              size: bytes.length,
              type: 'blob',
              sha: String(i).repeat(40),
            })),
          },
        })
      const index = Number(req.url().split('/').pop()[0])
      expect(index).toBeLessThan(3)
      return route.fulfill({
        json: {
          encoding: 'base64',
          content: files[index][1].toString('base64'),
        },
      })
    }
    const { query, variables } = req.postDataJSON()
    const ref = { name: 'main', target: { oid: state.head } }
    const info = {
      id: 'R',
      nameWithOwner: repo,
      isPrivate: true,
      viewerPermission: 'WRITE',
      defaultBranchRef: ref,
      refs: { nodes: [ref] },
    }
    if (query.includes('Destination'))
      return route.fulfill({ json: { data: { repository: info } } })
    if (query.includes('CheckBranch'))
      return route.fulfill({
        json: {
          data: {
            node: {
              ...info,
              ref,
              base: state.base,
              object: state.taken ? { oid: 'old' } : null,
            },
          },
        },
      })
    expect(variables.input.expectedHeadOid).toBe(state.head)
    if (state.denied)
      return route.fulfill({ json: { errors: [{ type: 'FORBIDDEN' }] } })
    state.commits.push(variables.input)
    state.head = String(state.commits.length).repeat(40)
    state.taken = true
    await route.fulfill({
      json: { data: { createCommitOnBranch: { commit: { oid: state.head } } } },
    })
  })
  return state
}
async function start(page) {
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
}
async function connect(page, remember = false) {
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await page.fill('#gh-token', token)
  await page.setChecked('#gh-remember', remember)
  await page.click('#gh-login > button')
}
async function ai(page) {
  await page.click('aside .settings')
  await page.click('#tab-ai')
  await page.fill('#key', key)
  await connectAI(page)
}
test('GitHub · alta, edición incremental, reanudación, colisión y permisos', async ({
  page,
}) => {
  const state = await github(page)
  await start(page)
  const zip = new JSZip()
  zip.file('main.typ', '#include "sub/a.typ"')
  zip.file('sub/a.typ', 'Árbol')
  zip.file('sub/pic.png', Buffer.from([0, 255, 1]))
  await page.setInputFiles('#zip', {
    name: 'book.zip',
    mimeType: 'application/zip',
    buffer: await zip.generateAsync({ type: 'nodebuffer' }),
  })
  await Promise.all([page.waitForEvent('load'), page.click('#proceed')])
  await expect(page.locator('output')).toContainText('ms')
  await connect(page, true)
  await expect(page.locator('#gh-user')).toHaveText('@account')
  await page.click('#gh-load')
  await expect(page.locator('#gh-branch')).toHaveValue('main')
  await page.fill('#gh-folder', 'apuntes')
  await page.fill('#gh-message', 'Primera edición')
  const status = page.locator('#gh-status')
  state.taken = true
  await page.click('#gh-save')
  await expect(status).toContainText('ya existe')
  state.taken = false
  state.denied = true
  await page.click('#gh-save')
  await expect(status).toContainText('permisos')
  state.denied = false
  await page.click('#gh-save')
  await expect(status).toContainText('guardado')
  expect(state.commits).toHaveLength(1)
  const input = state.commits[0]
  expect(input.message.headline).toBe('Primera edición')
  const files = new Map(
    input.fileChanges.additions.map((f) => [
      f.path,
      Buffer.from(f.contents, 'base64'),
    ]),
  )
  expect(files.size).toBe(3)
  expect(files.get('apuntes/sub/a.typ').toString()).toBe('Árbol')
  expect([...files.get('apuntes/sub/pic.png')]).toEqual([0, 255, 1])
  expect(input.fileChanges.deletions).toBeUndefined()
  await expect(page.locator('#gh-link')).toHaveAttribute(
    'href',
    'https://github.com/' + repo + '/commit/' + state.head,
  )
  await page.click('#gh-save')
  await expect(status).toContainText('No hay cambios')
  await page.keyboard.press('Escape')
  await page.click('#session')
  await page.click('#keep')
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  await page.click('#files button:text("a.typ")')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' verde')
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await expect(page.locator('#gh-folder')).toHaveValue('apuntes')
  await expect(status).toContainText('guardado')
  expect(state.commits[1].fileChanges.additions.map((f) => f.path)).toEqual([
    'apuntes/sub/a.typ',
  ])
  state.head = 'f'.repeat(40)
  await page.click('#gh-save')
  await expect(status).toContainText('rama ha cambiado')
  expect(state.commits).toHaveLength(2)
  state.status = 401
  await page.click('#gh-save')
  await expect(status).toContainText('caducado')
  await expect(page.locator('#gh-token')).toHaveValue('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    token,
  )
})
test('sesión temporal, permanencia opcional y cierre en todas las pestañas', async ({
  page,
  context,
}) => {
  await github(page)
  await start(page)
  await ai(page)
  await connect(page)
  await expect(page.locator('#gh-user')).toBeVisible()
  await page.keyboard.press('Escape')
  const saved = () => page.evaluate(() => JSON.stringify(localStorage))
  expect(await saved()).not.toContain(token)
  expect(await saved()).not.toContain(key)
  expect(
    await page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true })),
    ),
  ).toBe(true)
  await page.click('#session')
  await page.click('#keep')
  expect(await saved()).toContain(token)
  expect(await saved()).toContain(key)
  await page.click('#menu summary')
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#export'),
  ])
  const zip = await JSZip.loadAsync(await readFile(await dl.path()))
  for (const file of zip.file(/./)) {
    const content = await file.async('string')
    expect(content).not.toContain(key)
    expect(content).not.toContain(token)
  }
  const other = await context.newPage()
  await start(other)
  await expect(other.locator('#github-menu')).toHaveClass(/connected/)
  await expect(other.locator('#prompt')).toBeEnabled()
  await page.click('#session')
  await page.click('#logout')
  for (const tab of [page, other]) {
    await expect(tab.locator('#prompt')).toBeDisabled()
    await expect(tab.locator('#github-menu')).not.toHaveClass(/connected/)
    await expect(tab.locator('#preview .sheet')).toBeVisible()
  }
  expect(await saved()).not.toContain(key)
  expect(await saved()).not.toContain(token)
})
test('migración de clave anterior y olvido al recargar', async ({ page }) => {
  await start(page)
  await page.evaluate(
    (key) =>
      localStorage.setItem(
        'auto-typst.byok',
        JSON.stringify({ provider: 'gemini', model: 'test', key }),
      ),
    key,
  )
  await page.reload()
  await page.click('[data-choice=once]')
  await expect(page.locator('#prompt')).toBeEnabled()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    key,
  )
  page.once('dialog', (d) => d.accept())
  await page.reload()
  await expect(page.locator('output')).toContainText('ms')
  await expect(page.locator('#prompt')).toBeDisabled()
})

test('un token rechazado no se guarda y un fallo de red mantiene el proyecto local', async ({
  page,
}) => {
  const state = await github(page)
  state.status = 401
  await start(page)
  await connect(page, true)
  await expect(page.locator('#gh-status')).toContainText('caducado')
  await expect(page.locator('#gh-token')).toHaveValue('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    token,
  )
  state.status = 200
  await page.fill('#gh-token', token)
  await page.click('#gh-login > button')
  await page.click('#gh-load')
  await expect(page.locator('#gh-branch')).toHaveValue('main')
  await page.route('https://api.github.com/graphql', (r) => r.abort())
  await page.click('#gh-save')
  await expect(page.locator('#gh-status')).toContainText('Comprueba GitHub')
  expect(state.commits).toHaveLength(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('#saved')).toHaveText('Guardado local')
  await expect(page.locator('.sheet')).toBeVisible()
})

test('GitHub conserva el código del gráfico y sus datos CSV', async ({
  page,
}) => {
  const state = await github(page)
  await start(page)
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.click('#insert-chart')
  await page.click('[data-chart="Datos CSV"]')
  await page.click('#chart-submit')
  await connect(page)
  await page.click('#gh-load')
  await expect(page.locator('#gh-branch')).toHaveValue('main')
  await page.fill('#gh-folder', 'apuntes')
  await page.click('#gh-save')
  await expect(page.locator('#gh-status')).toContainText('guardado')
  const files = new Map(
    state.commits[0].fileChanges.additions.map((f) => [
      f.path,
      Buffer.from(f.contents, 'base64').toString(),
    ]),
  )
  expect(files.get('apuntes/main.typ')).toContain('csv("/datos/serie.csv")')
  expect(files.get('apuntes/datos/serie.csv')).toContain('x,y\n0,2')
})

test('Mis proyectos · abrir una carpeta, guardar cambios y crear una copia independiente', async ({
  page,
}) => {
  const state = await github(page)
  state.taken = true
  await start(page)
  await page.click('#options')
  await expect(page.locator('#credits')).toContainText('F. Cubí')
  await page.click('#tab-github')
  await page.fill('#github-defaults [name=repo]', repo)
  await page.fill('#github-defaults [name=branch]', 'main')
  await page.fill('#github-defaults [name=root]', 'clase')
  await page.click('#github-defaults button')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+o')
  await page.click('#github-open')
  await page.fill('#gh-token', token)
  await page.check('#gh-remember')
  await page.click('#gh-login > button')
  await expect(page.locator('#gh-results button')).toHaveCount(2)
  await page.click('#gh-results button:text("examenes/ohm")')
  await expect(page.locator('#project-name')).toHaveValue('ohm')
  await page.click('#proceed')
  await expect(page.locator('#current-project')).toHaveText('ohm')
  await expect(page.locator('#files')).toContainText('test.typ')
  await page.click('#menu > summary')
  await page.click('#projects')
  await expect(page.locator('#sync-state')).toContainText('GitHub al día')
  await expect(page.locator('#project-list .saved')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText('\nCambio')
  await page.click('#menu > summary')
  await page.click('#projects')
  await expect(page.locator('#sync-state')).toContainText('GitHub pendiente')
  await expect(page.locator('#project-list .pending')).toHaveCount(1)
  await page.keyboard.press('Escape')
  state.head = 'c'.repeat(40)
  state.base = { oid: 'old' }
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await expect(page.locator('#gh-folder')).toHaveValue('examenes/ohm')
  await expect(page.locator('#gh-status')).toContainText('guardado')
  expect(state.commits[0].fileChanges.additions.map((x) => x.path)).toEqual([
    'examenes/ohm/main.typ',
  ])
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+Shift+s')
  await page.fill('#project-name', 'Examen motores eléctricos')
  await page.click('#proceed')
  await expect(page.locator('#current-project')).toHaveText(
    'Examen motores eléctricos',
  )
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await expect(page.locator('#gh-folder')).toHaveValue(
    'clase/examen-motores-electricos',
  )
  await page.keyboard.press('Escape')
  await page.click('#menu > summary')
  await page.click('#projects')
  await expect(page.locator('#project-list article')).toHaveCount(3)
  await expect(page.locator('#project-list .local')).toHaveCount(2)
  await page
    .locator('article')
    .filter({ hasText: 'Circuitos eléctricos' })
    .locator('.primary')
    .click()
  await expect(page.locator('#files')).toContainText('tema1.typ')
  expect(state.commits).toHaveLength(1)
})

test('Mis proyectos · migrar las dos carpetas de la versión anterior', async ({
  page,
}) => {
  await start(page)
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const active = await root.getFileHandle('active')
    const { name } = JSON.parse(await (await active.getFile()).text())
    const previous = crypto.randomUUID()
    const dir = await root.getDirectoryHandle(previous, { create: true })
    const doc = await (
      await dir.getFileHandle('main.typ', { create: true })
    ).createWritable()
    await doc.write('= Original')
    await doc.close()
    const manifest = await active.createWritable()
    await manifest.write(JSON.stringify({ name, previous }))
    await manifest.close()
  })
  await page.reload()
  await page.click('#menu > summary')
  await page.click('#projects')
  await expect(page.locator('article')).toHaveCount(2)
  await page
    .locator('article')
    .filter({ hasText: 'Proyecto anterior' })
    .locator('.primary')
    .click()
  await expect(page.locator('#current-project')).toHaveText('Proyecto anterior')
  await expect(page.locator('.view-lines').first()).toContainText('Original')
})

test('GitHub · recordar por defecto, alternar tras conectar y olvidar al desconectar', async ({
  page,
}) => {
  await github(page)
  await start(page)
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await expect(page.locator('#gh-remember')).toBeChecked()
  await page.fill('#gh-token', token)
  await page.click('#gh-login > button')
  await expect(page.locator('#gh-retention')).toContainText('Token guardado')
  await expect(page.locator('#gh-token')).toHaveValue('')
  const saved = () =>
    page.evaluate(() => localStorage.getItem('auto-typst.session.github'))
  expect(await saved()).toContain(token)
  await page.uncheck('#gh-remember')
  expect(await saved()).toBeNull()
  await expect(page.locator('#gh-user')).toHaveText('@account')
  await page.check('#gh-remember')
  page.once('dialog', (d) => d.accept())
  await page.reload()
  await expect(page.locator('#github-menu')).toHaveClass(/connected/)
  await page.click('#menu > summary')
  await page.click('#github-menu')
  await expect(page.locator('#gh-user')).toHaveText('@account')
  await expect(page.locator('#gh-remember')).toBeChecked()
  await page.click('#gh-disconnect')
  await expect(page.locator('#gh-token')).toBeVisible()
  expect(await saved()).toBeNull()
})

test('versión visible en la barra inferior y en opciones', async ({ page }) => {
  await start(page)
  const release = page.locator('footer #release')
  const text = (await release.innerText()).trim()
  expect(text).toMatch(/^v\d+\.\d+\s*·\s*\S+ \S+ (?:\p{Extended_Pictographic}\uFE0F?){2}$/u)
  await page.click('#options')
  await expect(page.locator('#release-credit')).toHaveText(text.slice(1))
  await expect(page.locator('#credits')).toContainText('F. Cubí')
  await page.keyboard.press('Escape')
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(release).toBeInViewport({ ratio: 1 })
  }
})

test('Alt y F10 abren Proyecto y Esc devuelve el foco al editor', async ({
  page,
}) => {
  await start(page)
  await expect(page.locator('header > #github')).toHaveCount(0)
  await expect(page.locator('#release')).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  )
  await page.locator('.view-lines').first().click()
  for (const key of ['Alt', 'F10']) {
    await page.keyboard.press(key)
    await expect(page.locator('#menu > summary')).toBeFocused()
    await expect(page.locator('#github-menu')).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(
      page.locator('#menus > details:nth-child(2) > summary'),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('#editor :focus')).toHaveCount(1)
  }
})

test('Proyecto · atajos y copia activa con vínculo independiente', async ({
  page,
}) => {
  const state = await github(page)
  await start(page)
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+s')
  await page.fill('#gh-token', token)
  await page.check('#gh-remember')
  await page.click('#gh-login > button')
  await page.click('#gh-load')
  await page.fill('#gh-folder', 'clase/original')
  await page.click('#gh-save')
  await expect(page.locator('#gh-status')).toContainText('guardado')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+Shift+s')
  await page.fill('#project-name', 'Copia')
  await page.click('#cloud-copy')
  await expect(page.locator('#gh-folder')).toHaveValue('clase/copia')
  await page.fill('#gh-folder', 'clase/original')
  await page.click('#gh-save')
  await expect(page.locator('#gh-status')).toContainText('otra carpeta')
  state.taken = false
  await page.fill('#gh-folder', 'clase/copia')
  await page.click('#gh-save')
  await expect(page.locator('#current-project')).toHaveText('Copia')
  await expect(page.locator('output')).toContainText('ms')
  await page.keyboard.press('Control+o')
  await expect(page.locator('#project-list .saved')).toHaveCount(2)
  await page.fill('#filter-projects', 'original')
  await expect(page.locator('#project-list article:visible')).toHaveCount(1)
  await page.click('#library [data-close]')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' cambio')
  await page.keyboard.press('Control+s')
  await expect(page.locator('#gh-status')).toContainText('guardado')
  expect(state.commits.at(-1).fileChanges.additions[0].path).toBe(
    'clase/copia/main.typ',
  )
})

test('ojos · alternar claves y token sin mezclar proveedores', async ({
  page,
}) => {
  await github(page)
  await start(page)
  const check = async (id, value) => {
    const input = page.locator('#' + id)
    await expect(input).toHaveAttribute('type', 'password')
    await page.click('#' + id + '-eye')
    await expect(input).toHaveAttribute('type', 'text')
    await expect(input).toHaveValue(value)
    await page.click('#' + id + '-eye')
    await expect(input).toHaveAttribute('type', 'password')
  }
  await page.click('#options')
  await page.click('#tab-ai')
  await page.selectOption('#provider', 'deepseek')
  await page.fill('#key', key)
  await check('key', key)
  await connectAI(page)
  await page.click('#options')
  await page.click('#tab-ai')
  await check('key', key)
  await expect(page.locator('#key')).toHaveValue('')
  await page.click('#key-eye')
  await page.selectOption('#provider', 'gemini')
  await expect(page.locator('#key')).toHaveValue('')
  await expect(page.locator('#key')).toHaveAttribute('type', 'password')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+s')
  await page.fill('#gh-token', token)
  await check('gh-token', token)
  await page.click('#gh-login > button')
  await check('gh-stored', token)
  await page.click('#gh-stored-eye')
  await page.keyboard.press('Escape')
  await expect(page.locator('#gh-stored')).toHaveValue('')
  await page.keyboard.press('Control+s')
  await check('gh-stored', token)
  await page.click('#gh-disconnect')
  await expect(page.locator('#gh-stored')).toBeHidden()
})
