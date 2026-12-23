import { secretField } from '../editor/secret-field.js'
import {
  linked,
  baseline,
  associate,
  defaults,
  suggestion,
  setupDefaults,
} from './projects.js'
import { t } from '../i18n.js'
import { credential, setCredential, onLogout, remembered } from '../session.js'
import {
  browse,
  destination,
  identity,
  repositories,
  saveProject,
  InvalidToken,
} from './api.js'

const $ = (id) => document.getElementById(id)
const field = (name) => $('gh-' + name)

export function setupGithub(project, accept, reload) {
  setupDefaults()
  const dialog = $('github-dialog')
  let opening = false,
    copyTitle,
    quick
  const results = field('results')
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
  const remember = field('remember')
  const preference = 'auto-typst.github.remember'
  function retention() {
    const connected = !!credential('github')
    field('retention').textContent = remember.checked
      ? t(
          connected
            ? 'Token guardado sin cifrar en este navegador.'
            : 'Al conectar, el token se guardará sin cifrar. Desmarca esta opción en equipos compartidos.',
        )
      : t('El token se olvidará al recargar o cerrar.')
  }
  remember.onchange = () => {
    const user = credential('github')
    try {
      if (user) setCredential('github', user, remember.checked)
      localStorage.setItem(preference, String(remember.checked))
    } catch {
      if (user) remember.checked = remembered('github')
      status(t('No se pudo guardar la sesión.'), true)
    }
    retention()
  }
  function showStorage() {
    const connected = !!credential('github')
    // Keep the same control accessible after login and on a restored session.
    if (connected) field('account').after(field('storage'))
    else
      field('login').querySelector(':scope > button').before(field('storage'))
    remember.checked = connected
      ? remembered('github')
      : localStorage.getItem(preference) !== 'false'
    retention()
  }
  const maskInput = secretField(field('token'))
  const maskStored = secretField(
    field('stored'),
    () => credential('github')?.key,
  )
  function account() {
    maskInput()
    maskStored()
    field('stored-field').hidden = !credential('github')
    const user = credential('github')
    $('github-menu').classList.toggle('connected', !!user)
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
    showStorage()
    document.dispatchEvent(new Event('github-account'))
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
    status(t('Conexión comprobada.'))
    // Suggestions are optional. A full name can also be entered manually.
    const names = await repositories(key, signal).catch(() => [])
    signal.throwIfAborted()
    field('repos').replaceChildren(
      ...names.map((name) => new Option(name, name)),
    )
    if (!repoInput.value && names.length === 1) repoInput.value = names[0]
    await prepare(signal)
  }
  async function prepare(signal) {
    const prefs = defaults()
    const last = linked(project.id)
    const target =
      !opening && last?.login === credential('github').login ? last : null
    repoInput.value =
      target?.repo ||
      prefs.repo ||
      (field('repos').options.length === 1
        ? field('repos').options[0].value
        : '')
    folder.value = copyTitle
      ? suggestion(
          copyTitle,
          target?.folder.split('/').slice(0, -1).join('/') ?? prefs.root,
        )
      : target?.folder || suggestion(project.title, prefs.root)
    if (target || prefs.repo) await load(signal, target?.branch || prefs.branch)
    else status()
    if (
      quick &&
      target &&
      repo?.isPrivate &&
      repo.id === target.repoId &&
      branch.value === target.branch &&
      folder.value === target.folder &&
      baseline(project.id, target)
    )
      await save(signal)
    if (opening && repo) await explore(signal)
  }
  async function explore(signal) {
    results.replaceChildren()
    const { key, login } = credential('github')
    const name = branch.value.trim()
    const projects = await browse(key, signal, repo, name)
    signal.throwIfAborted()
    status(
      projects.length
        ? t('Elige una carpeta para crear una copia local vinculada.')
        : t('No hay carpetas con main.typ en esta rama.'),
    )
    const local = (await project.list())
      .map((p) => linked(p.id))
      .filter(
        (target) =>
          target?.repo === repo.nameWithOwner && target.branch === name,
      )
    signal.throwIfAborted()
    for (const { folder, download } of projects) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent =
        folder +
        (local.some((l) => l.folder === folder)
          ? ' · ' + t('Ya en Mis proyectos')
          : '')
      button.onclick = () =>
        run(async (signal) => {
          const target = {
            login,
            repo: repo.nameWithOwner,
            repoId: repo.id,
            branch: name,
            folder,
          }
          const { files, tracking } = await download(signal)
          signal.throwIfAborted()
          dialog.close()
          await accept(files, folder.split('/').pop(), (id) =>
            associate(id, target, tracking),
          )
        })
      results.append(button)
    }
  }
  field('login').onsubmit = (e) => {
    e.preventDefault()
    run(connect)
  }
  function summary() {
    if (!repo || opening) return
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
    results.replaceChildren()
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
    branch.value = preferred || defaults().branch || repo.defaultBranchRef.name
    field('fields').disabled = field('fields').hidden = false
    status()
    summary()
  }
  field('load').onclick = () => run((s) => load(s))
  repoInput.oninput = () => {
    results.replaceChildren()
    repo = null
    field('fields').disabled = field('fields').hidden = true
    field('link').hidden = true
    status()
  }
  branch.oninput = folder.oninput = () => {
    results.replaceChildren()
    field('link').hidden = true
    status()
    summary()
  }
  field('destination').onsubmit = (e) => {
    e.preventDefault()
    if (!repo) return run((s) => load(s))
    if (opening) return run(explore)
    run(save)
  }
  async function save(signal) {
    const { key: token, login } = credential('github')
    const target = {
      login,
      repoId: repo.id,
      repo: repo.nameWithOwner,
      branch: branch.value.trim(),
      folder: folder.value.trim(),
    }
    const last = linked(project.id)
    if (
      copyTitle &&
      last?.repoId === target.repoId &&
      last.branch === target.branch &&
      (target.folder === last.folder ||
        target.folder.startsWith(last.folder + '/'))
    )
      throw Error(t('La copia necesita otra carpeta.'))
    const previous = copyTitle ? null : baseline(project.id, target)
    const files = new Map(project.files)
    const result = await saveProject({
      ...target,
      repo,
      token,
      signal,
      message: field('message').value.trim(),
      files,
      previous,
    }).catch((error) => {
      if (!signal.aborted) window.dispatchEvent(new Event('github-failed'))
      throw error
    })
    signal.throwIfAborted()
    if (copyTitle && result) {
      const id = await project.replace(files, copyTitle)
      try {
        associate(id, target, result)
      } catch {
        alert(
          t('Copia local creada. No se pudo guardar el vínculo con GitHub.'),
        )
      }
      reload()
      return
    }
    if (!result) associate(project.id, target, previous)
    if (result) {
      try {
        associate(project.id, target, result)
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
  }
  dialog.onclose = () => {
    controller?.abort()
    field('login').reset()
  }
  function show(open, title) {
    copyTitle = title
    quick = !open && !title && !!credential('github')
    $('library').close()
    opening = open
    repo = null
    results.replaceChildren()
    field('heading').textContent = t(
      open
        ? 'Abrir desde GitHub'
        : title
          ? 'Guardar copia como…'
          : 'Guardar en GitHub',
    )
    field('fields').disabled = field('fields').hidden = true
    field('write').hidden = field('write').disabled = open
    field('browse').hidden = field('browse').disabled = !open
    field('link').hidden = true
    field('destination').reset()
    status()
    showStorage()
    dialog.showModal()
    if (credential('github')) run(verified ? prepare : connect)
  }
  $('link-info').onclick = () => {
    const link = linked(project.id)
    alert(
      link
        ? [link.repo, link.branch, link.folder].join(' · ')
        : t('Proyecto sin vínculo con GitHub'),
    )
  }
  $('github-open').onclick = () => show(true)
  $('github-menu').onclick = () => show(false)
  return (title) => show(false, title)
}
