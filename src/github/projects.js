import { t } from '../i18n.js'
import { hashBytes, safePath } from './api.js'

const defaultsKey = 'auto-typst.github.defaults'
const prefix = (id) => 'auto-typst.destination.' + id
export const linked = (id) => JSON.parse(localStorage.getItem(prefix(id)))
const key = (id, target) =>
  prefix(id) +
  '.' +
  JSON.stringify([target.repoId, target.branch, target.folder])
export const baseline = (id, target) =>
  JSON.parse(localStorage.getItem(key(id, target)))
export function associate(id, target, tracking) {
  localStorage.setItem(key(id, target), JSON.stringify(tracking))
  localStorage.setItem(prefix(id), JSON.stringify(target))
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event('github-saved'))
}
export async function projectInfo(project, id) {
  const target = linked(id)
  const { data, modified } = await project.inspect(id, !!target)
  if (!target) return { modified, status: 'local' }
  const hashes = new Map(baseline(id, target)?.hashes)
  let status = hashes.size === data.size ? 'saved' : 'pending'
  for (const [path, bytes] of data) {
    if (hashes.get(path) !== (await hashBytes(bytes))) {
      status = 'pending'
      break
    }
  }
  return { modified, status, target }
}
export const defaults = () =>
  JSON.parse(localStorage.getItem(defaultsKey)) ?? {}
export function suggestion(title, root) {
  const slug =
    title
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'typst'
  return [root, slug].filter(Boolean).join('/')
}
export function setupDefaults() {
  const form = document.querySelector('#github-defaults')
  const result = form.querySelector('[role=status]')
  const values = defaults()
  for (const name of ['repo', 'branch', 'root'])
    form.elements[name].value = values[name] ?? ''
  form.oninput = () => (result.textContent = '')
  form.onsubmit = (e) => {
    e.preventDefault()
    try {
      const { repo, branch, root } = Object.fromEntries(
        [...new FormData(form)].map(([k, v]) => [k, v.trim()]),
      )
      if (repo && !/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repo))
        throw Error(t('Escribe propietario/repositorio.'))
      if (root) safePath(root)
      if (branch) safePath(branch)
      localStorage.setItem(defaultsKey, JSON.stringify({ repo, branch, root }))
      result.textContent = t('Preferencias guardadas.')
    } catch (e) {
      result.textContent = e.message
    }
  }
}
