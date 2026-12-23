import { locale, t } from './i18n.js'
import { templates, examHeader } from './templates.js'
import { encode } from './fs/opfs-manager.js'
import { pack, unpack } from './fs/zip-io.js'
import { showSvg } from './editor/svg-image.js'
import {
  browse,
  destination,
  deleteTemplate,
  identity,
  safePath,
  saveProject,
} from './github/api.js'
import { suggestion } from './github/projects.js'
import { credential } from './session.js'

const $ = (id) => document.getElementById(id)
const linkKey = (id) => 'auto-typst.template.' + id
const account = () => credential('github')
const unavailable = () =>
  Error(t('Revisa los permisos del token y las reglas de la rama.'))
let config
async function locationInfo() {
  if (config) return config
  const { templatesRepository: repo, templatesBranch: branch = 'main' } =
    await (await fetch('config.json', { cache: 'no-store' })).json()
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) throw unavailable()
  safePath(branch)
  config = { repo, branch }
  return config
}

// GitHub checks the actual token on every write. Never trust a saved login.
async function owner(signal) {
  const user = account()
  if (!user) throw unavailable()
  const { repo } = await locationInfo()
  const login = await identity(user.key, signal)
  if (login.toLowerCase() !== repo.split('/')[0].toLowerCase())
    throw unavailable()
  const target = await destination(user.key, signal, repo)
  if (
    user !== account() ||
    target.isPrivate ||
    target.nameWithOwner.toLowerCase() !== repo.toLowerCase()
  )
    throw unavailable()
  return target
}

async function builtins() {
  const response = await fetch('templates/' + examHeader)
  if (!response.ok) throw Error(examHeader)
  return templates(locale, new Uint8Array(await response.arrayBuffer())).map(
    ({ name, files }) => ({
      name,

      builtin: true,
      files: new Map(
        [...files].map(([path, data]) => [
          path,
          typeof data === 'string' ? encode(data) : data,
        ]),
      ),
    }),
  )
}

// Store complete snapshots. A partially downloaded collection never replaces a good one.
async function snapshots(key) {
  const cache = await caches.open('auto-typst.templates.' + key)
  const url = (name) =>
    new URL('local-templates/item-' + encodeURIComponent(name), location.href)
      .href
  return {
    async list() {
      return Promise.all(
        (await cache.keys()).map(async (request) => ({
          name: decodeURIComponent(
            new URL(request.url).pathname.split('/').pop().slice(5),
          ),
          files: await unpack(await (await cache.match(request)).blob()),
        })),
      )
    },
    async put(name, files) {
      await cache.put(url(name), new Response(await pack(files)))
    },
    remove: (name) => cache.delete(url(name)),
  }
}

async function shared(signal) {
  const { repo, branch } = await locationInfo()
  const entries = await browse(null, signal, { nameWithOwner: repo }, branch)
  const names = templates(locale).map(({ name }) => name)
  const order = names.map((name) => suggestion(name))
  const list = entries.filter(
    (item) =>
      item.folder.split('/').length === 2 &&
      item.folder.startsWith(locale + '/'),
  )
  if (!list.length) throw Error(t('No hay plantillas.'))
  return Promise.all(
    list.map(async (item) => {
      const slug = item.folder.split('/')[1]
      const index = order.indexOf(slug)
      const name =
        names[index] ??
        (slug.charAt(0).toUpperCase() + slug.slice(1)).replaceAll('-', ' ')
      const { files, tracking } = await item.download(signal)
      return {
        name,
        files,
        index: index < 0 ? order.length : index,
        link: { repo, branch, folder: item.folder, tracking, name },
      }
    }),
  ).then((items) => items.sort((a, b) => a.index - b.index))
}

export function setupGallery(project, replace, compile) {
  const cards = $('cards'),
    collection = $('collection'),
    gallery = $('gallery')
  const status = $('collection-status'),
    error = $('gallery-error')
  const dialog = $('template-dialog'),
    form = $('template-form'),
    share = $('share-template')
  const publish = $('publish-base')
  let draft = JSON.parse(localStorage.getItem(linkKey(project.id)))
  let access = new AbortController(),
    loading
  const personal = () => snapshots('personal')
  const sharedCache = (language) =>
    snapshots(JSON.stringify([config.repo, config.branch, language]))
  async function checkDraft() {
    publish.hidden = true
    $('delete-template').hidden = true
    if (!draft || !account()) return
    const signal = access.signal
    try {
      const { repo, branch } = await locationInfo()
      if (
        draft.repo !== repo ||
        draft.branch !== branch ||
        !/^(es|en|va)\/[^/]+$/.test(draft.folder)
      )
        return
      await owner(signal)
      if (!signal.aborted) {
        publish.title = draft.folder
        publish.hidden = false
      }
    } catch {
      /* A draft remains an ordinary local project while disconnected. */
    }
  }
  document.addEventListener('github-account', () => {
    access.abort()
    access = new AbortController()
    dialog.close()
    gallery.close()
    checkDraft()
  })
  checkDraft()

  function button(text, action) {
    const el = document.createElement('button')
    el.textContent = text
    el.onclick = action
    return el
  }
  function card(item, signal) {
    const { files, name, link } = item
    const box = document.createElement('div')
    const use = button(name, () => {
      gallery.close()
      replace(new Map(files), name)
    })
    use.title = t('Usar plantilla')
    const img = document.createElement('img')
    img.alt = ''
    use.prepend(img)
    box.append(use)
    cards.append(box)
    if (link) {
      const edit = button(t('Editar plantilla base'), () => {
        gallery.close()
        replace(new Map(files), t('Base') + ' · ' + name, (id) =>
          localStorage.setItem(linkKey(id), JSON.stringify(link)),
        )
      })
      edit.className = 'edit-base'
      edit.hidden = true
      box.append(edit)
    }
    if (collection.value === 'personal') {
      box.append(
        button(t('Eliminar'), async () => {
          if (!confirm(t('Eliminar') + ' · ' + name + '?')) return
          await (await personal()).remove(name)
          load()
        }),
      )
    }
    if (files.has('piano.typ')) img.className = 'landscape'
    if (item.builtin && files.has('piano.typ')) img.src = 'examples/piano.webp'
    else
      compile(files, 'svg')
        .then(({ svg, diagnostics }) => {
          if (signal.aborted) return
          if (svg) showSvg(img, svg)
          else
            error.textContent =
              name + ' · ' + diagnostics.map((d) => d.message).join(' · ')
        })
        .catch((e) => {
          if (!signal.aborted) error.textContent = e.message
        })
  }
  async function load() {
    loading?.abort()
    loading = new AbortController()
    const signal = loading.signal
    const type = collection.value
    error.textContent = ''
    cards.replaceChildren()
    status.textContent = t('Cargando…')
    try {
      let items,
        note = ''
      if (type === 'personal') items = await (await personal()).list()
      else if (type === 'builtin') items = await builtins()
      else {
        let cache
        try {
          const { repo, branch } = await locationInfo()
          cache = await sharedCache(locale).catch(() => null)
          items = await shared(
            AbortSignal.any([signal, AbortSignal.timeout(12000)]),
          )
          if (signal.aborted) return
          note = repo + ' · ' + branch + ' / ' + locale
          if (cache)
            for (const { name, files } of items)
              cache.put(name, files).catch(() => {})
        } catch {
          if (signal.aborted) return
          items = await cache?.list().catch(() => [])
          if (items?.length)
            note = t('Sin conexión con GitHub. Copias locales.')
          else {
            collection.value = 'builtin'
            note = t('GitHub no disponible. Se muestran las integradas.')
            items = await builtins()
          }
        }
      }
      if (signal.aborted) return
      status.textContent = items.length ? note : t('No hay plantillas.')
      for (const item of items) card(item, signal)
      if (items.some((item) => item.link) && account()) {
        await owner(signal)
          .catch(() => null)
          .then((target) => {
            if (target && !signal.aborted)
              for (const edit of cards.querySelectorAll('.edit-base'))
                edit.hidden = false
          })
      }
    } catch (e) {
      if (!signal.aborted) {
        status.textContent = ''
        error.textContent = e.message
      }
    }
  }
  gallery.onclose = () => loading?.abort()
  collection.onchange = load
  $('templates').onclick = () => {
    collection.value = 'shared'
    gallery.showModal()
    load()
  }

  let editing
  function describe() {
    const visible = share.checked || editing
    const folder = editing
      ? draft.folder
      : suggestion($('template-name').value, locale)
    $('template-note').textContent = visible
      ? t('Público · Se publicarán todos los archivos del proyecto.') +
        ' ' +
        config.repo +
        ' / ' +
        config.branch +
        ' / ' +
        folder +
        ' · ' +
        project.files.size +
        ' · ' +
        [...project.files.keys()].join(', ')
      : t('Copia privada en este navegador.')
    $('template-submit').textContent = t(
      visible ? 'Confirmar publicación' : 'Guardar',
    )
  }
  async function open(update) {
    editing = update
    $('template-title').textContent = t(
      update ? 'Guardar plantilla base' : 'Guardar como plantilla…',
    )
    $('template-name').value = update ? draft.folder : project.title
    $('template-name').disabled = update
    $('delete-template').hidden = !update
    $('template-error').textContent = ''
    $('share-label').hidden = true
    share.checked = false
    describe()
    dialog.showModal()
    if (!update && account()) {
      const signal = access.signal
      try {
        await owner(signal)
        if (!signal.aborted && !editing && dialog.open)
          $('share-label').hidden = false
      } catch {
        /* Personal templates need no GitHub connection. */
      }
    }
  }
  $('save-template').onclick = () => open(false)
  publish.onclick = () => open(true)
  share.onchange = describe
  $('template-name').oninput = describe
  $('delete-template').onclick = async () => {
    if (
      !editing ||
      !draft ||
      !confirm(
        t(
          '¿Eliminar esta plantilla compartida de GitHub? Se conserva el borrador local.',
        ) +
          ' ' +
          draft.folder,
      )
    )
      return
    const signal = access.signal
    dialog.inert = true
    dialog.oncancel = (e) => e.preventDefault()
    try {
      const repo = await owner(signal)
      await deleteTemplate(account().key, signal, repo, draft)
      const [language] = draft.folder.split('/')
      await sharedCache(language)
        .then((cache) => cache.remove(draft.name))
        .catch(() => {})
      localStorage.removeItem(linkKey(project.id))
      draft = null
      publish.hidden = true
      dialog.close()
    } catch (e) {
      $('template-error').textContent = e.message
    } finally {
      dialog.inert = false
      dialog.oncancel = null
    }
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    const name = $('template-name').value.trim()
    const signal = access.signal
    dialog.inert = true
    dialog.oncancel = (e) => e.preventDefault()
    try {
      await project.flush()
      const files = new Map(project.files)
      if (!editing && !name) throw Error(t('Ruta inválida o duplicada'))
      if (!editing && !share.checked) {
        const cache = await personal()
        if ((await cache.list()).some((entry) => entry.name === name))
          throw Error(t('Ruta inválida o duplicada'))
        await cache.put(name, files)
      } else {
        const repo = await owner(signal)
        const { branch } = config
        const folder = editing ? draft.folder : suggestion(name, locale)
        const { ok, diagnostics } = await compile(files, 'check')
        if (!ok || diagnostics.some((d) => d.severity === 'error'))
          throw Error(t('Revisa los errores de compilación.'))
        signal.throwIfAborted()
        if ([...files.keys()].some((path) => path.endsWith('/main.typ')))
          throw Error(
            t('La carpeta contiene otros proyectos. Elige una subcarpeta.'),
          )
        const tracking = await saveProject({
          repo,
          branch,
          folder,
          files,
          signal,
          token: account().key,
          message: 'Auto Typst · ' + folder,
          previous: editing ? draft.tracking : null,
        })
        if (editing && tracking) {
          draft = { ...draft, tracking }
          localStorage.setItem(linkKey(project.id), JSON.stringify(draft))
        }
      }
      dialog.close()
      alert(t('Plantilla guardada.'))
    } catch (e) {
      $('template-error').textContent = e.message
    } finally {
      dialog.inert = false
      dialog.oncancel = null
    }
  }
}
