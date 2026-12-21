import { t } from '../i18n.js'
/** @param {string} path */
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

/** Reject file/folder collisions before writing anything to OPFS.
 * @param {Iterable<string>} files
 * @param {Iterable<string>} folders
 * @param {Iterable<string>} additions
 */
export function validateAdditions(files, folders, additions) {
  const names = new Set(files),
    dirs = new Set(folders)
  /** @param {string} path */
  function parents(path) {
    for (let i = path.indexOf('/'); i >= 0; i = path.indexOf('/', i + 1)) {
      const parent = path.slice(0, i)
      if (names.has(parent))
        throw Error(t('La ruta coincide con un archivo o carpeta existente'))
      dirs.add(parent)
    }
  }
  for (const path of [...names, ...dirs]) parents(path)
  for (const path of additions) {
    validatePath(path)
    if (names.has(path) || dirs.has(path))
      throw Error(t('Ruta inválida o duplicada') + ' · ' + path)
    parents(path)
    names.add(path)
  }
}
