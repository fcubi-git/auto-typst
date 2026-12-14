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

async function read(dir, files, prefix = '') {
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory')
      await read(handle, files, prefix + name + '/')
    else
      files.set(
        prefix + name,
        new Uint8Array(await (await handle.getFile()).arrayBuffer()),
      )
  }
}

export async function openProject(seed, onEmpty) {
  const root = await navigator.storage.getDirectory()
  const files = new Map()
  let dir,
    previous,
    pending = Promise.resolve()
  const queue = (task) => (pending = pending.then(task, task))

  // Read the latest bytes only when a queued write starts. Monaco can
  // produce hundreds of change events for one paste.
  const scheduled = new Map()
  const dirty = new Set()

  // Switch the manifest only after the entire new project is on disk.
  async function replace(next) {
    if (!next.has('main.typ')) throw Error(t('Falta main.typ en la raíz'))
    const name = crypto.randomUUID()
    const target = await root.getDirectoryHandle(name, { create: true })
    for (const [path, data] of next) await write(target, path, data)
    const obsolete = previous
    await write(root, 'active', JSON.stringify({ name, previous: dir?.name }))
    previous = dir?.name
    dir = target
    dirty.clear()
    files.clear()
    for (const entry of next) files.set(...entry)
    if (obsolete)
      await root.removeEntry(obsolete, { recursive: true }).catch(console.warn)
  }

  let manifest
  try {
    manifest = await root.getFileHandle('active')
  } catch (error) {
    if (error.name !== 'NotFoundError') throw error
  }
  if (manifest) {
    const data = await (await manifest.getFile()).text()
    const state = data.startsWith('{') ? JSON.parse(data) : { name: data }
    previous = state.previous
    dir = await root.getDirectoryHandle(state.name)
    await read(dir, files)
  } else {
    // The sample is safe to show as soon as we know storage is empty.
    onEmpty?.()
    await replace(new Map([...seed].map(([p, s]) => [p, encode(s)])))
  }

  return {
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
    replace: (next) =>
      queue(async () => {
        if (dirty.size)
          throw Error(t('Guarda una copia ZIP antes de continuar.'))
        if (next) return replace(next)
        const restored = await root.getDirectoryHandle(previous)
        await restored.getFileHandle('main.typ')
        await write(
          root,
          'active',
          JSON.stringify({ name: previous, previous: dir.name }),
        )
      }),
    create(path, data) {
      return queue(async () => {
        if (files.has(path)) throw Error('Ya existe ' + path)
        await write(dir, path, data)
        files.set(path, data)
      })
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
