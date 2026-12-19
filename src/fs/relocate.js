import { t } from '../i18n.js'

export const parentOf = (path) =>
  path.slice(0, Math.max(0, path.lastIndexOf('/')))
export const join = (parent, name) => (parent ? parent + '/' + name : name)

export function directories(files) {
  const dirs = new Set([''])
  for (const path of [...files.keys(), ...(files.folders ?? [])]) {
    let dir = files.has(path) ? parentOf(path) : path
    while (dir && !dirs.has(dir)) {
      dirs.add(dir)
      dir = parentOf(dir)
    }
  }
  return dirs
}

export function planMove(files, from, to, folder) {
  const dirs = directories(files)
  const invalid = () => {
    throw Error(t('Ruta inválida o duplicada'))
  }
  if (
    !from ||
    !to ||
    from === 'main.typ' ||
    !dirs.has(parentOf(to)) ||
    files.has(to) ||
    dirs.has(to) ||
    /[\x00-\x1f"\\]/.test(to) ||
    to.split('/').some((s) => !s || s === '.' || s === '..')
  )
    invalid()
  if (folder ? !dirs.has(from) || to.startsWith(from + '/') : !files.has(from))
    invalid()
  if (!folder && from.endsWith('.typ') !== to.endsWith('.typ'))
    throw Error(t('Conserva la extensión del archivo Typst.'))
  const rename = (path) =>
    path === from || (folder && path.startsWith(from + '/'))
      ? to + path.slice(from.length)
      : path
  const moved = new Map(),
    edits = new Map()
  for (const [path, bytes] of files) {
    const next = rename(path)
    if (path !== next) moved.set(path, next)
    if (!path.endsWith('.typ')) continue
    const source = new TextDecoder().decode(bytes)
    // Only literal Typst paths. Skip comments, raw examples and other strings.
    const updated = source.replace(
      /\/\/[^\n]*|\/\*[\s\S]*?\*\/|```[\s\S]*?```|`[^`]*`|((?:#(?:include|import)\s+|#?\b(?:image|read|csv|json|yaml|xml|toml)\s*\(\s*))?"((?:[^"\\]|\\.)*)"/g,
      (match, prefix, value) => {
        if (!prefix || value.startsWith('@') || value.includes('\\'))
          return match
        const parts = value.startsWith('/')
          ? []
          : parentOf(path).split('/').filter(Boolean)
        for (const part of value.split('/')) {
          if (part === '..') {
            if (!parts.length) return match
            parts.pop()
          } else if (part && part !== '.') parts.push(part)
        }
        const target = parts.join('/')
        if (!files.has(target)) return match
        const dest = rename(target)
        if (
          target === dest &&
          (value.startsWith('/') || parentOf(path) === parentOf(next))
        )
          return match
        return prefix + JSON.stringify('/' + dest)
      },
    )
    if (source !== updated) edits.set(path, new TextEncoder().encode(updated))
  }
  return {
    moved,
    edits,
    folders: new Set([...dirs].filter(Boolean).map(rename)),
  }
}
