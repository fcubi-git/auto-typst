import { t } from '../i18n.js'
import { credential, setCredential, onLogout } from '../session.js'
import {
  destination,
  identity,
  repositories,
  saveProject,
  InvalidToken,
} from './api.js'

const $ = (id) => document.getElementById(id)
const field = (name) => $('gh-' + name)

export function setupGithub(project) {
  const dialog = $('github-dialog')
  const prefix = 'auto-typst.destination.' + project.id
  const repoInput = field('repo')
  const branch = field('branch')
  const folder = field('folder')
  let repo,
    controller,
    verified = false
  function status(message = '', error = false) {
    field('status').textContent = message
    field('status').classList.toggle('error', error)
  }
  function account() {
    const user = credential('github')
    $('github').classList.toggle('connected', !!user)
    field('login').hidden = !!user
    field('account').hidden = field('destination').hidden = !user
    field('user').textContent = user ? '@' + user.login : ''
    if (!user) {
      repo = null
      verified = false
      field('fields').disabled = field('fields').hidden = true
      field('login').reset()
      field('destination').reset()
      field('repos').replaceChildren()
      field('branches').replaceChildren()
      field('link').hidden = true
      status()
    }
  }
  function reset() {
    controller?.abort()
    account()
  }
  function disconnect() {
    setCredential('github', null, false)
    reset()
  }
  onLogout('github', reset)
  field('disconnect').onclick = disconnect
  account()

  async function run(task) {
    if (controller) return
    controller = new AbortController()
    const { signal } = controller
    field('link').hidden = true
    status(t('Conectando con GitHub…'))
    for (const form of dialog.querySelectorAll('form')) form.inert = true
    try {
      await task(signal)
    } catch (error) {
      if (!signal.aborted) {
        if (error instanceof InvalidToken) disconnect()
        status(error.message, true)
      }
    } finally {
      controller = null
      for (const form of dialog.querySelectorAll('form')) form.inert = false
    }
  }

  async function connect(signal) {
    const saved = credential('github')
    const key = saved?.key ?? field('token').value.trim()
    if (!key) throw Error(t('Introduce el token.'))
    const login = await identity(key, signal)
    signal.throwIfAborted()
    if (saved && saved.login !== login)
      throw new InvalidToken(t('La cuenta de GitHub ha cambiado.'))
    if (!saved)
      setCredential('github', { key, login }, field('remember').checked)
    field('token').value = ''
    verified = true
    account()
    const last = JSON.parse(localStorage.getItem(prefix))
    if (last?.login === login) {
      repoInput.value = last.repo
      folder.value = last.folder
    }
    status(t('Conexión comprobada.'))
    // Suggestions are optional. A full name can also be entered manually.
    const names = await repositories(key, signal).catch(() => [])
    signal.throwIfAborted()
    field('repos').replaceChildren(
      ...names.map((name) => new Option(name, name)),
    )
    if (!repoInput.value && names.length === 1) repoInput.value = names[0]
    if (last?.login === login) await load(signal, last.branch)
  }
  field('login').onsubmit = (e) => {
    e.preventDefault()
    run(connect)
  }
  function summary() {
    if (!repo) return
    const el = field('summary')
    el.classList.toggle('public', !repo.isPrivate)
    el.textContent = [
      repo.isPrivate
        ? t('Privado')
        : t('Público · Cualquiera podrá ver los archivos'),
      repo.nameWithOwner + ' / ' + branch.value + ' / ' + folder.value,
      project.files.size + t(' archivos'),
    ].join(' · ')
  }
  async function load(signal, preferred) {
    field('fields').disabled = field('fields').hidden = true
    repo = null
    const result = await destination(
      credential('github').key,
      signal,
      repoInput.value.trim(),
    )
    signal.throwIfAborted()
    repo = result
    repoInput.value = repo.nameWithOwner
    field('branches').replaceChildren(
      ...repo.refs.nodes.map((r) => new Option(r.name, r.name)),
    )
    branch.value = preferred || repo.defaultBranchRef.name
    field('fields').disabled = field('fields').hidden = false
    status()
    summary()
  }
  field('load').onclick = () => run((s) => load(s))
  repoInput.oninput = () => {
    repo = null
    field('fields').disabled = field('fields').hidden = true
    field('link').hidden = true
    status()
  }
  branch.oninput = folder.oninput = () => {
    field('link').hidden = true
    status()
    summary()
  }
  field('destination').onsubmit = (e) => {
    e.preventDefault()
    if (!repo) return run((s) => load(s))
    run(async (signal) => {
      const { key: token, login } = credential('github')
      const target = {
        login,
        repo: repo.nameWithOwner,
        branch: branch.value.trim(),
        folder: folder.value.trim(),
      }
      const tracking =
        prefix + '.' + JSON.stringify([repo.id, target.branch, target.folder])
      const previous = JSON.parse(localStorage.getItem(tracking))
      const result = await saveProject({
        ...target,
        repo,
        token,
        signal,
        message: field('message').value.trim(),
        files: new Map(project.files),
        previous,
      })
      signal.throwIfAborted()
      if (result) {
        try {
          localStorage.setItem(tracking, JSON.stringify(result))
          localStorage.setItem(prefix, JSON.stringify(target))
        } catch {
          throw Error(
            t(
              'Commit creado. No se pudo guardar la referencia local. Comprueba GitHub.',
            ),
          )
        }
        field('message').value = ''
      }
      status(
        result
          ? t('Proyecto guardado en GitHub.')
          : t('No hay cambios pendientes.'),
      )
      field('link').href =
        'https://github.com/' +
        repo.nameWithOwner +
        '/commit/' +
        (result ?? previous).oid
      field('link').hidden = false
    })
  }
  dialog.onclose = () => {
    field('login').reset()
  }
  $('github-menu').onclick = $('github').onclick = () => {
    dialog.showModal()
    if (credential('github') && !verified) run(connect)
    else summary()
  }
}
