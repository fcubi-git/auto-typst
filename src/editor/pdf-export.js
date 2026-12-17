import { t } from '../i18n.js'
const $ = (id) => document.getElementById(id)

// An export always belongs to the revision selected by the user. Never
// silently substitute an older document when the current one is invalid.
export function setupPdf(project, compile, ui, revision, entrypoint, log) {
  const notice = $('pdf-notice')
  const link = $('pdf-link')
  const open = $('pdf-open')
  const previous = $('pdf-previous')
  const buttons = [$('download'), $('pdf'), previous]
  let lastValid,
    url,
    busy = false
  function reset() {
    if (url) {
      const old = url
      setTimeout(() => URL.revokeObjectURL(old), 60000)
      url = null
    }
    link.hidden = open.hidden = previous.hidden = true
    notice.hidden = true
  }
  $('pdf-close').onclick = reset
  async function generate(saved = false) {
    if (busy) return
    const version = revision()
    const entry = entrypoint()
    const files = saved ? lastValid : new Map(project.files)
    busy = true
    reset()
    for (const button of buttons) button.disabled = true
    notice.hidden = false
    $('pdf-message').textContent = t('Preparando el PDF…')
    try {
      const { pdf, diagnostics } = await compile(files, 'pdf', entry)
      if (notice.hidden || entry !== entrypoint()) return
      const error = diagnostics.find((d) => d.severity === 'error')
      if (error || !pdf?.length) {
        if (!saved && revision() === version) {
          log.record(diagnostics, false, entry)
          ui.mark(diagnostics)
        }
        const detail = error
          ? error.file + t(' · línea ') + error.line + ' · ' + error.message
          : t('El motor no devolvió un PDF.')
        $('pdf-message').textContent = t('No se pudo exportar. ') + detail
        previous.hidden = saved || !lastValid
        return
      }
      url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
      link.href = open.href = url
      link.download =
        entry.split('/').pop().slice(0, -4) +
        (saved ? '-ultima-valida.pdf' : '.pdf')
      link.hidden = open.hidden = false
      $('pdf-message').textContent = saved
        ? t('PDF de la última versión válida.')
        : t('PDF preparado · ') + link.download
      // Keep native links available for browsers that block an async click.
      link.click()
    } catch (error) {
      $('pdf-message').textContent =
        t('No se pudo exportar el PDF. ') + error.message
    } finally {
      busy = false
      for (const button of buttons) button.disabled = false
    }
  }
  $('download').onclick = $('pdf').onclick = () => generate()
  previous.onclick = () => generate(true)
  return {
    switchDocument() {
      lastValid = null
      reset()
    },
    remember(files) {
      lastValid = files
    },
    onChange() {
      if (!busy && !notice.hidden) reset()
    },
  }
}
