import { t } from './i18n.js'

export function watchVersion(project, reload) {
  const button = document.getElementById('update-app')
  const current = document
    .getElementById('release')
    .textContent.trim()
    .split(' ')[0]
    .slice(1)
  const minute = 60000
  let lastActivity = Date.now(),
    busy = false,
    lastCheck = 0
  async function check() {
    if (
      busy ||
      document.hidden ||
      !navigator.onLine ||
      Date.now() - lastCheck < 10000
    )
      return
    busy = true
    lastCheck = Date.now()
    try {
      const response = await fetch('./version.json', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) return
      const { version } = await response.json()
      if (typeof version !== 'string' || !/^\d+\.\d+$/.test(version)) return
      button.hidden =
        version.localeCompare(current, 'en', { numeric: true }) <= 0
      button.textContent = t('Actualizar') + ' · v' + version
    } catch {
      // Static hosts may be offline or may not have a version manifest.
    } finally {
      busy = false
    }
  }
  function resume() {
    if (document.hidden) return
    if (Date.now() - lastActivity >= minute) void check()
    lastActivity = Date.now()
  }
  for (const event of [
    'focus',
    'pointerdown',
    'keydown',
    'pointermove',
    'scroll',
  ])
    window.addEventListener(event, resume, { passive: true })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      void check()
      lastActivity = Date.now()
    }
  })
  window.addEventListener('online', check)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void check()
  })
  setInterval(check, 30 * minute)
  const blocked = () =>
    document.body.classList.contains('reviewing') ||
    !document.getElementById('ai-progress').hidden ||
    document.getElementById('prompt').value.trim() ||
    !document.getElementById('attached').hidden
  button.onclick = async () => {
    if (blocked())
      return alert(
        t(
          'Termina la solicitud o revisión y retira el borrador y los adjuntos antes de actualizar.',
        ),
      )
    if (
      !confirm(
        t(
          '¿Actualizar Auto Typst? Se recargará la página y se perderán el chat y el historial de deshacer.',
        ),
      )
    )
      return
    button.disabled = true
    try {
      await project.flush()
      if (!blocked() && !project.unsaved) reload()
    } catch {
      alert(t('Guarda una copia ZIP antes de continuar.'))
    } finally {
      button.disabled = false
    }
  }
}
