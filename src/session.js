import { t } from './i18n.js'

const $ = (id) => document.getElementById(id)
const prefix = 'auto-typst.session.'
const legacy = 'auto-typst.byok'
const logoutKey = prefix + 'logout'
const kinds = ['ai', 'github']
const active = new Map()
const resets = new Map()
let generation = localStorage.getItem(logoutKey)
let acknowledged = false

export function credential(kind) {
  return active.get(kind)
}

export function setCredential(kind, value, remember) {
  if (remember) localStorage.setItem(prefix + kind, JSON.stringify(value))
  else localStorage.removeItem(prefix + kind)
  if (value) active.set(kind, value)
  else active.delete(kind)
  acknowledged = false
  $('session').classList.toggle('connected', active.size > 0)
}

export function onLogout(kind, reset) {
  resets.set(kind, reset)
}

export function warnOnExit() {
  return active.size > 0 && !acknowledged
}

function clearSession() {
  active.clear()
  acknowledged = false
  for (const reset of resets.values()) reset()
  $('session').classList.remove('connected')
  for (const id of [
    'session-dialog',
    'migration',
    'settings',
    'github-dialog',
  ]) {
    $(id).close()
  }
}

function syncLogout() {
  const current = localStorage.getItem(logoutKey)
  if (current !== generation) {
    generation = current
    clearSession()
  }
}

export function setupSession() {
  for (const kind of kinds) {
    const key = prefix + kind
    try {
      const data = JSON.parse(localStorage.getItem(key))
      if (data?.key) active.set(kind, data)
    } catch {
      localStorage.removeItem(key)
    }
  }
  $('session').classList.toggle('connected', active.size > 0)
  $('session').onclick = () => {
    $('keep').disabled = !active.size
    $('session-error').textContent = ''
    $('session-dialog').showModal()
  }
  $('keep').onclick = () => {
    try {
      for (const [kind, value] of active) setCredential(kind, value, true)
      acknowledged = true
      $('session-dialog').close()
    } catch {
      $('session-error').textContent = t('No se pudo guardar la sesión.')
    }
  }
  $('logout').onclick = () => {
    for (const kind of kinds) localStorage.removeItem(prefix + kind)
    localStorage.removeItem(legacy)
    generation = crypto.randomUUID()
    localStorage.setItem(logoutKey, generation)
    clearSession()
  }
  window.addEventListener('storage', syncLogout)
  window.addEventListener('pageshow', syncLogout)
  document.addEventListener('visibilitychange', syncLogout)

  // A legacy key is used only after an explicit choice.
  if (localStorage.getItem(legacy)) {
    const dialog = $('migration')
    dialog.oncancel = (e) => e.preventDefault()
    dialog.addEventListener('click', (event) => {
      const choice = event.target.dataset.choice
      if (!choice) return
      try {
        const config = JSON.parse(localStorage.getItem(legacy))
        if (choice !== 'forget' && config?.key)
          setCredential('ai', config, choice === 'keep')
      } catch {
        localStorage.removeItem(prefix + 'ai')
      }
      localStorage.removeItem(legacy)
      dialog.close()
    })
    dialog.showModal()
  }
}
