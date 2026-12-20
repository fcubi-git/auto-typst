import { planMove, parentOf, directories } from './relocate.js'
import { t } from '../i18n.js'
export const encode = (text) => new TextEncoder().encode(text)
export const decode = (bytes) => new TextDecoder().decode(bytes)

export function validatePath(path) {
  if (
    !path ||
    path.includes('\\') ||
    path.includes('\0') ||
    path.split('/').some((part) => !part || part === '.' || part === '..')
  ) {
    throw Error('Ruta inválida: ' + path)
  }
}

async function write(dir, path, data) {
  validatePath(path)
  const parts = path.split('/')
  const name = parts.pop()
  for (const part of parts)
    dir = await dir.getDirectoryHandle(part, { create: true })
  const handle = await dir.getFileHandle(name, { create: true })
  const stream = await handle.createWritable()
  await stream.write(data)
  await stream.close()
}

async function directory(dir, path, create = false) {
  if (!path) return dir
  validatePath(path)
  for (const part of path.split('/'))
    dir = await dir.getDirectoryHandle(part, { create })
  return dir
}

async function read(dir, files, prefix = '') {
  if (prefix && files) (files.folders ??= new Set()).add(prefix.slice(0, -1))
  let modified = 0
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory')
      modified = Math.max(
        modified,
        await read(handle, files, prefix + name + '/'),
      )
    else {
      const file = await handle.getFile()
      modified = Math.max(modified, file.lastModified)
      if (files)
        files.set(prefix + name, new Uint8Array(await file.arrayBuffer()))
    }
  }
  return modified
}

async function catalog(root) {
  let manifest
  try {
    manifest = await root.getFileHandle('active')
  } catch (e) {
    if (e.name === 'NotFoundError') return { projects: [] }
    throw e
  }
  const data = await (await manifest.getFile()).text()
  const state = data.startsWith('{') ? JSON.parse(data) : { name: data }
  state.projects ??= [state.name, state.previous]
    .filter(Boolean)
    .map((id, i) => ({
      id,
      title: t(i ? 'Proyecto anterior' : 'Proyecto actual'),
    }))
  return state
}

function checkTitle(projects, title, id) {
  if (
    !title ||
    projects.some(
      (p) => p.id !== id && p.title.toLowerCase() === title.toLowerCase(),
    )
  )
    throw Error(t('Elige un nombre único para el proyecto.'))
}

export async function openProject(seed, onEmpty) {
  const root = await navigator.storage.getDirectory()
  const files = new Map()
  let dir,
    previous,
    pending = Promise.resolve()
  const queue = (task) => {
    pending = pending.then(task, task)
    const notify = () => window.dispatchEvent(new Event('project-written'))
    if (typeof window !== 'undefined') pending.then(notify, notify)
    return pending
  }

  // Read the latest bytes only when a queued write starts. Monaco can
  // produce hundreds of change events for one paste.
  const scheduled = new Map()
  const dirty = new Set()

  const locked = (task) =>
    navigator.locks.request('auto-typst.catalog', async () =>
      task(await catalog(root)),
    )
  const persist = (state) => write(root, 'active', JSON.stringify(state))
  async function add(state, next, title) {
    if (!next.has('main.typ')) throw Error(t('Falta main.typ en la raíz'))
    checkTitle(state.projects, title)
    const id = crypto.randomUUID()
    const target = await root.getDirectoryHandle(id, { create: true })
    for (const folder of next.folders ?? [])
      await directory(target, folder, true)
    for (const [path, data] of next) await write(target, path, data)
    state.projects.push({ id, title })
    state.previous = dir?.name
    state.name = id
    await persist(state)
    return id
  }
  const state = await locked(async (state) => {
    if (!state.name) {
      onEmpty?.()
      await add(
        state,
        new Map([...seed].map(([p, s]) => [p, encode(s)])),
        t('Circuitos eléctricos'),
      )
    }
    return state
  })
  previous = state.previous
  dir = await root.getDirectoryHandle(state.name)
  files.folders = new Set()
  await read(dir, files)
  // Keep writes bound to this tab's directory until the page reloads.
  return {
    title: state.projects.find((p) => p.id === dir.name).title,
    async list() {
      return (await catalog(root)).projects
    },
    async inspect(id, withFiles) {
      const data = withFiles ? new Map() : null
      const modified = await read(await root.getDirectoryHandle(id), data)
      return { modified, data }
    },
    rename(id, title) {
      return locked(async (state) => {
        checkTitle(state.projects, title, id)
        state.projects.find((p) => p.id === id).title = title
        await persist(state)
      })
    },
    files,
    get id() {
      return dir.name
    },
    get unsaved() {
      return dirty.size > 0
    },
    get hasPrevious() {
      return !!previous
    },
    async flush() {
      await pending
      if (dirty.size) throw Error(t('Guarda una copia ZIP antes de continuar.'))
    },
    replace: (next, title, id = previous) =>
      queue(() =>
        locked(async (state) => {
          if (dirty.size)
            throw Error(t('Guarda una copia ZIP antes de continuar.'))
          if (next) return add(state, next, title)
          if (!state.projects.some((p) => p.id === id))
            throw Error(t('Falta main.typ en la raíz'))
          await (await root.getDirectoryHandle(id)).getFileHandle('main.typ')
          await persist({ ...state, name: id, previous: dir.name })
        }),
      ),
    mkdir(path) {
      validatePath(path)
      return queue(() =>
        locked(async () => {
          if (
            files.has(path) ||
            files.folders.has(path) ||
            [...files.keys()].some((p) => p.startsWith(path + '/'))
          )
            throw Error(t('Ruta inválida o duplicada'))
          await directory(dir, path, true)
          files.folders.add(path)
        }),
      )
    },
    relocate(from, to, folder) {
      return queue(() =>
        locked(async () => {
          if (dirty.size)
            throw Error(t('Guarda una copia ZIP antes de continuar.'))
          const plan = planMove(files, from, to, folder)
          const { moved, edits, folders } = plan
          const actual = new Map()
          await read(dir, actual)
          const diskDirs = directories(actual)
          const stale = () => {
            throw Error(t('El proyecto cambió. Vuelve a solicitar la edición.'))
          }
          if (actual.has(to) || diskDirs.has(to)) stale()
          if (
            folder &&
            [...diskDirs].some(
              (p) => p.startsWith(from + '/') && !directories(files).has(p),
            )
          )
            stale()
          if (
            folder &&
            [...actual.keys()].some(
              (p) => p.startsWith(from + '/') && !moved.has(p),
            )
          )
            stale()
          for (const path of new Set([...moved.keys(), ...edits.keys()])) {
            const disk = actual.get(path),
              bytes = files.get(path)
            if (
              !disk ||
              bytes.length !== disk.length ||
              bytes.some((b, i) => disk[i] !== b)
            )
              stale()
          }
          const source = await directory(dir, parentOf(from))
          const target = await directory(dir, parentOf(to))
          const changed = []
          try {
            if (folder)
              for (const path of folders)
                if (path === to || path.startsWith(to + '/'))
                  await directory(dir, path, true)
            for (const [old, path] of moved)
              await write(dir, path, edits.get(old) ?? files.get(old))
            for (const [path, bytes] of edits)
              if (!moved.has(path)) {
                changed.push(path)
                await write(dir, path, bytes)
              }
            await source.removeEntry(from.split('/').pop(), {
              recursive: folder,
            })
          } catch (error) {
            for (const path of changed) await write(dir, path, files.get(path))
            await target
              .removeEntry(to.split('/').pop(), { recursive: folder })
              .catch(() => {})
            throw error
          }
          for (const [path, bytes] of edits) files.set(path, bytes)
          for (const [old, path] of moved) {
            files.set(path, files.get(old))
            files.delete(old)
          }
          files.folders = folders
          return plan
        }),
      )
    },
    remove(path, folder, confirmed) {
      validatePath(path)
      if (path === 'main.typ') throw Error(t('Falta main.typ en la raíz'))
      return queue(() =>
        locked(async () => {
          if (dirty.size)
            throw Error(t('Guarda una copia ZIP antes de continuar.'))
          const parts = path.split('/')
          const name = parts.pop()
          const parentPath = parts.join('/')
          const parent = await directory(dir, parentPath)
          if (folder) {
            const actual = new Map()
            await read(
              await parent.getDirectoryHandle(name),
              actual,
              path + '/',
            )
            if (
              actual.size !== confirmed.length ||
              confirmed.some((p) => !actual.has(p))
            )
              throw Error(
                t('El proyecto cambió. Vuelve a solicitar la edición.'),
              )
          } else await parent.getFileHandle(name)
          await parent.removeEntry(name, { recursive: folder })
          for (const p of [...files.keys()])
            if (folder ? p.startsWith(path + '/') : p === path) files.delete(p)
          for (const p of files.folders)
            if (p === path || p.startsWith(path + '/')) files.folders.delete(p)
          if (parentPath) files.folders.add(parentPath)
        }),
      )
    },
    create(path, data) {
      return this.createMany(new Map([[path, data]]))
    },
    createMany(entries) {
      return queue(() =>
        locked(async () => {
          const writes = []
          for (const [path, data] of entries) {
            validatePath(path)
            const parts = path.split('/')
            const name = parts.pop()
            let parent = dir
            for (const part of parts)
              parent = await parent.getDirectoryHandle(part, { create: true })
            let exists = files.has(path)
            try {
              await parent.getFileHandle(name)
              exists = true
            } catch (e) {
              if (e.name !== 'NotFoundError') throw e
            }
            if (exists)
              throw Error(t('Ruta inválida o duplicada') + ' · ' + path)
            writes.push({ parent, name, data })
          }
          const started = []
          try {
            for (const item of writes) {
              started.push(item)
              await write(item.parent, item.name, item.data)
            }
          } catch (error) {
            await Promise.allSettled(
              started.map((item) => item.parent.removeEntry(item.name)),
            )
            throw error
          }
          for (const [path, data] of entries) files.set(path, data)
        }),
      )
    },
    save(path, data) {
      validatePath(path)
      files.set(path, data)
      dirty.add(path)
      if (!scheduled.has(path)) {
        scheduled.set(
          path,
          queue(async () => {
            scheduled.delete(path)
            const latest = files.get(path)
            await write(dir, path, latest)
            if (files.get(path) === latest) dirty.delete(path)
          }),
        )
      }
      return scheduled.get(path)
    },
  }
}
