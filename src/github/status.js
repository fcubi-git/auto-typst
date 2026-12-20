import { linked, baseline } from './projects.js'
import { hashBytes } from './api.js'
import { t } from '../i18n.js'

export function trackStorage(project) {
  const el = document.getElementById('sync-state')
  const hashes = new WeakMap()
  let revision = 0,
    timer,
    failed = false
  function refresh() {
    const id = ++revision
    clearTimeout(timer)
    const target = linked(project.id)
    el.hidden = !target && !failed
    if (el.hidden) return
    el.title = target
      ? [target.repo, target.branch, target.folder].join(' · ')
      : 'GitHub'
    el.className = failed ? 'error' : 'pending'
    el.textContent = failed
      ? t('Error al guardar en GitHub')
      : t('GitHub pendiente')
    if (failed) return
    timer = setTimeout(async () => {
      try {
        const previous = new Map(baseline(project.id, target)?.hashes)
        if (previous.size !== project.files.size) return
        for (const [path, bytes] of project.files) {
          if (!hashes.has(bytes)) hashes.set(bytes, await hashBytes(bytes))
          if (id !== revision || previous.get(path) !== hashes.get(bytes))
            return
        }
        el.textContent = '✓ ' + t('GitHub al día')
        el.className = 'synced'
      } catch {
        if (id === revision) el.textContent = t('Sin comprobar')
      }
    }, 300)
  }
  window.addEventListener('github-failed', () => {
    failed = true
    refresh()
  })
  window.addEventListener('github-saved', () => {
    failed = false
    refresh()
  })
  window.addEventListener('project-written', refresh)
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith('auto-typst.destination.')) refresh()
  })
  refresh()
}
