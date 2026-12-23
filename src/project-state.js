// The preview can follow another file while the editor stays on a chapter.
export function projectState() {
  /** @type {string | undefined} */
  let selected
  /** @type {Set<string>} */
  const opened = new Set()
  /** @type {Set<string>} */
  const closed = new Set()
  return {
    active: '',
    primary: 'main.typ',
    folder: '',
    /** @param {string} path */
    chooseFolder(path) {
      this.folder = path
    },

    get current() {
      return selected ?? 'main.typ'
    },
    /** @param {string} path */
    select(path) {
      selected = path
      closed.delete(path)
      opened.add(path)
    },
    /** @param {string} path */
    closePreview(path) {
      opened.delete(path)
      closed.add(path)
    },
    /** @param {string} path */
    visible(path) {
      return !closed.has(path) && (!path.includes('/') || opened.has(path))
    },
    /** @param {Iterable<string>} paths */
    refresh(paths) {
      const existing = new Set(paths)
      for (const path of closed) if (!existing.has(path)) closed.delete(path)
      for (const path of opened) if (!existing.has(path)) opened.delete(path)
      if (!selected || !existing.has(selected)) this.select(this.primary)
      return this.current
    },
    /** @param {Map<string,string>} moved */
    relocate(moved) {
      for (const [from, to] of moved) {
        if (closed.delete(from)) closed.add(to)
        if (opened.delete(from)) opened.add(to)
        if (selected === from) selected = to
      }
    },
  }
}
