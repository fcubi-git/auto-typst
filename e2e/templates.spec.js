import { connectAI } from './connect.js'
import { test, expect } from '@playwright/test'

async function open(page) {
  await page.click('#menu > summary')
  await page.click('#new-project summary')
  await page.click('#templates')
}
async function start(page, login) {
  const repo = 'fcubi-git/auto-typst',
    sha = 'a'.repeat(40)
  const commits = []
  const source = '= Original'
  let online = true,
    head = sha
  if (login)
    await page.addInitScript(() =>
      localStorage.setItem(
        'auto-typst.session.github',
        JSON.stringify({ login: 'fcubi-git', key: 'test-only' }),
      ),
    )
  await page.route('https://raw.githubusercontent.com/**', (r) => {
    expect(r.request().headers().authorization).toBeUndefined()
    return r.fulfill({ body: source })
  })
  await page.route('https://api.github.com/**', (r) => {
    const req = r.request()
    if (req.url().includes('/git/')) {
      expect(req.headers().authorization).toBeUndefined()
      if (!online) return r.abort()
      if (req.url().includes('/ref/'))
        return r.fulfill({ json: { object: { sha } } })
      return r.fulfill({
        json: {
          tree: [
            {
              type: 'blob',
              path: 'es/examen/main.typ',
              size: source.length,
              sha,
              mode: '100644',
            },
          ],
        },
      })
    }
    expect(req.headers().authorization).toBe('Bearer test-only')
    if (req.url().endsWith('/user')) return r.fulfill({ json: { login } })
    const { query, variables } = req.postDataJSON()
    const ref = { name: 'plantillas', target: { oid: head } }
    const repository = {
      id: 'R',
      nameWithOwner: repo,
      isPrivate: false,
      viewerPermission: 'ADMIN',
      defaultBranchRef: ref,
      refs: { nodes: [ref] },
    }
    if (query.includes('Destination'))
      return r.fulfill({ json: { data: { repository } } })
    if (query.includes('CheckBranch'))
      return r.fulfill({
        json: {
          data: {
            node: {
              ...repository,
              ref,
              object: variables.expression.endsWith(':es/examen')
                ? { oid: 'old' }
                : null,
            },
          },
        },
      })
    commits.push(variables.input)
    return r.fulfill({
      json: {
        data: { createCommitOnBranch: { commit: { oid: 'b'.repeat(40) } } },
      },
    })
  })
  await page.goto('/')
  await expect(page.locator('output')).toContainText('ms')
  return {
    commits,
    advance() {
      head = 'c'.repeat(40)
    },
    offline() {
      online = false
    },
  }
}
test('base compartida · propietario, borrador aislado y confirmación', async ({
  page,
}) => {
  const { commits } = await start(page, 'fcubi-git')
  await open(page)
  await page.click('.edit-base', { timeout: 6000 })
  await page.click('#proceed')
  await expect(page.locator('#publish-base')).toBeVisible()
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+End')
  await page.keyboard.insertText(' editado')
  await page.click('#publish-base')
  expect(commits).toHaveLength(0)
  await expect(page.locator('#template-note')).toContainText('es/examen')
  page.once('dialog', (d) => d.accept())
  await page.click('#template-submit')
  await expect(page.locator('#template-dialog')).toBeHidden({ timeout: 5000 })
  expect(commits).toHaveLength(1)
  expect(commits[0].branch.branchName).toBe('plantillas')
  const [entry] = commits[0].fileChanges.additions
  expect(entry.path).toBe('es/examen/main.typ')
  expect(Buffer.from(entry.contents, 'base64').toString()).toContain('editado')
})
test('base compartida · compañero, caché y plantilla personal', async ({
  page,
}) => {
  const state = await start(page, 'compañero')
  await open(page)
  await expect(page.locator('#cards img')).toHaveCount(1)
  await expect(page.locator('.edit-base')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.click('#menu > summary')
  await page.click('#save-template')
  await page.fill('#template-name', 'Práctica 1')
  await expect(page.locator('#share-label')).toBeHidden()
  page.once('dialog', (d) => d.accept())
  await page.click('#template-submit')
  await expect(page.locator('#template-dialog')).toBeHidden()
  state.offline()
  await open(page)
  await expect(page.locator('#collection-status')).toContainText(
    'Copias locales',
  )
  await page.selectOption('#collection', 'personal')
  await page.click('#cards button:text-is("Práctica 1")')
  await page.click('#proceed')
  await expect(page.locator('#current-project')).toContainText('Práctica 1')
  await expect(page.locator('#publish-base')).toBeHidden()
  expect(state.commits).toHaveLength(0)
})
test('IA de proyecto · revisión conjunta, rechazo, aceptación y deshacer', async ({
  page,
}) => {
  await page.goto('/')
  await page.route('https://generativelanguage.googleapis.com/**', (r) => {
    const prompt = r.request().postData()
    if (prompt.includes('Lee el número de seis cifras')) return r.abort()
    expect(prompt).toContain('Circuitos eléctricos')
    expect(prompt).toContain('Impedancia inductiva')
    const text = JSON.stringify({
      files: [
        {
          path: 'main.typ',
          changes: [{ find: 'Circuitos eléctricos', replace: 'Lección' }],
        },
        {
          path: 'capitulos/tema1.typ',
          changes: [{ find: 'Impedancia inductiva', replace: 'Ejercicio' }],
        },
      ],
    })
    return r.fulfill({
      json: { candidates: [{ content: { parts: [{ text }] } }] },
    })
  })
  await page.click('[data-panel=chat]')
  await page.click('#options')
  await page.click('#tab-ai')
  await page.fill('#key', 'mock')
  await connectAI(page)
  await expect(page.locator('#ai-context')).toHaveValue('file')
  await page.click('[data-context=project]')
  await expect(page.locator('#ai-mode')).toHaveValue('project')
  await page.click('[data-context=file]')
  await page.click('[popovertarget=chat-options]')
  await page.selectOption('#ai-mode', 'project')
  await page.keyboard.press('Escape')
  await expect(page.locator('#ai-context')).toHaveValue('project')
  await expect(page.locator('#scope')).toContainText('todos los archivos')
  for (const action of ['reject', 'accept']) {
    await page.fill('#prompt', 'Cambia ambos títulos')
    await page.click('#send')
    await expect(page.locator('#diff strong')).toHaveText([
      'main.typ',
      'capitulos/tema1.typ',
    ])
    await expect(page.locator('.view-lines').first()).toContainText('Lección')
    await expect(page.locator('.proposal-modified').first()).toBeVisible()
    await expect(page.locator('.proposal-original')).toContainText('Circuitos eléctricos')
    await expect(page.locator('.proposal-original')).toBeVisible()
    await expect(page.locator('.proposal-original')).toHaveCSS('background-color', 'rgb(255, 226, 230)')
    await expect(page.locator('.proposal-modified').first()).toHaveCSS('background-color', 'rgba(32, 184, 118, 0.22)')
    await page.click('#change-bar button:last-child')
    await expect(page.locator('#change-bar')).toContainText('2 / 2')
    await expect(page.locator('.proposal-original')).toContainText('Impedancia inductiva')
    await expect(page.locator('.view-lines').first()).toContainText('Ejercicio')
    await page.click('#' + action)
    await expect(page.locator('#change-bar')).toBeHidden()
    await expect(page.locator('.proposal-modified')).toHaveCount(0)
    await expect(page.locator('.proposal-original')).toHaveCount(0)
    await expect(page.locator('.view-lines').first()).toContainText(
      action === 'reject' ? 'Circuitos' : 'Lección',
    )
  }
  await page.click('#files button:text("tema1.typ")')
  await expect(page.locator('.view-lines').first()).toContainText('Ejercicio')
  await page.click('#undo')
  await expect(page.locator('.view-lines').first()).toContainText('Impedancia')
})
test('base compartida · una revisión ajena bloquea la sobrescritura', async ({
  page,
}) => {
  const state = await start(page, 'fcubi-git')
  await open(page)
  await page.click('.edit-base')
  await page.click('#proceed')
  await page.click('#publish-base')
  state.advance()
  await page.click('#template-submit')
  await expect(page.locator('#template-error')).toContainText(
    'rama ha cambiado',
  )
  expect(state.commits).toHaveLength(0)
})
test('base compartida · borrar exige confirmación y respeta el borrador local', async ({
  page,
}) => {
  const state = await start(page, 'fcubi-git')
  await open(page)
  await page.click('.edit-base')
  await page.click('#proceed')
  await page.click('#publish-base')
  page.once('dialog', (d) => d.dismiss())
  await page.click('#delete-template')
  expect(state.commits).toHaveLength(0)
  page.once('dialog', (d) => d.accept())
  await page.click('#delete-template')
  await expect(page.locator('#publish-base')).toBeHidden()
  expect(state.commits[0].fileChanges.deletions).toEqual([
    { path: 'es/examen/main.typ' },
  ])
  await expect(page.locator('.view-lines').first()).toContainText('Original')
})
test('publicar una plantilla nueva exige elegir la colección pública', async ({
  page,
}) => {
  const state = await start(page, 'fcubi-git')
  await page.click('#menu > summary')
  await page.click('#save-template')
  await page.fill('#template-name', 'Práctica nueva')
  await expect(page.locator('#share-template')).not.toBeChecked()
  await page.check('#share-template')
  await expect(page.locator('#template-note')).toContainText(
    'es/practica-nueva',
  )
  page.once('dialog', (d) => d.accept())
  await page.click('#template-submit')
  await expect(page.locator('#template-dialog')).toBeHidden({ timeout: 5000 })
  expect(
    state.commits[0].fileChanges.additions.map((entry) => entry.path).sort(),
  ).toEqual([
    'es/practica-nueva/capitulos/tema1.typ',
    'es/practica-nueva/main.typ',
  ])
  await expect(page.locator('#publish-base')).toBeHidden()
})
