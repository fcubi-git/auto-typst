import { secretField } from '../editor/secret-field.js'
import { listModels, modelOptions } from './providers.js'
import { connection, prefix } from './connection.js'
import { credential, setCredential, remembered } from '../session.js'
import { t } from '../i18n.js'
import { providers, endpoint, retryLimit } from './byok-agent.js'
const $ = (id) => document.getElementById(id)
export function settings({ current, update, activate, reset }) {
  let lookup, draftCatalog, trial
  const catalogs = new Map()
  function saveStatus(profile, changes) {
    if (profile === trial) {
      Object.assign(trial, changes)
      return
    }
    if (profile !== current()) return
    const kind = 'ai.' + profile.provider
    const persist = remembered(kind)
    Object.assign(profile, changes)
    setCredential(kind, profile, persist)
    update()
  }
  const diagnostics = connection(saveStatus, (provider, ids) => {
    if ($('settings').open && trial?.provider === provider) {
      draftCatalog = ids
      populate(trial.model)
    } else catalogs.set(provider, ids)
  })
  const select = $('models')
  const refresh = $('refresh-models')
  const modelStatus = $('model-status')
  const profile = () => credential('ai.' + $('provider').value)
  function reusable() {
    const saved = profile()
    if (saved?.provider === 'generic' && saved.url !== $('url').value.trim())
      return null
    return saved
  }
  const maskKey = secretField($('key'), () => reusable()?.key)
  const inputKey = () => $('key').value.trim() || reusable()?.key
  function keyState() {
    const saved = reusable()
    const permanent = remembered('ai.' + $('provider').value)
    $('key').required = !saved
    $('key').placeholder = saved ? prefix(saved.key) : ''
    $('key-state').hidden = !saved || !!$('key').value
    $('key-state').textContent = permanent
      ? t('Clave guardada en este navegador')
      : t('Clave disponible hasta recargar')
    if (saved)
      $('key-state').textContent +=
        ' · ' + t(saved.verified ? 'Verificado' : 'Sin verificar')
  }
  $('url').oninput = () => {
    maskKey()
    keyState()
  }
  function stopLookup() {
    lookup?.abort()
    lookup = null
    refresh.disabled = false
    modelStatus.textContent = ''
    modelStatus.classList.remove('error')
  }
  function populate(current) {
    const options = modelOptions($('provider').value, draftCatalog ?? [])
    const models = options.map((option) => option.id)
    select.replaceChildren(
      ...options.map(({ id, label }) => new Option(label, id)),
      new Option(t('Otro modelo…'), ''),
    )
    select.value =
      current == null
        ? (models[0] ?? '')
        : models.includes(current)
          ? current
          : ''
    $('model').value = current ?? ''
    select.onchange()
  }
  select.onchange = () => {
    const provider = $('provider').value
    $('endpoint-preview').textContent =
      provider === 'generic'
        ? ''
        : (providers[provider].url ??
          providers[provider].catalog + '/…:streamGenerateContent?alt=sse')
    $('custom-model').hidden = $('model').disabled = !!select.value
  }
  $('key').oninput = () => {
    keyState()
    stopLookup()
    if (draftCatalog) {
      draftCatalog = null
      populate(select.value || $('model').value.trim())
    }
  }
  refresh.onclick = async () => {
    stopLookup()
    const provider = $('provider').value
    if (provider === 'generic') return
    const key = inputKey()
    if (!key) {
      modelStatus.textContent = t('Introduce la clave')
      $('key').focus()
      return
    }
    lookup = new AbortController()
    const { signal } = lookup
    refresh.disabled = true
    modelStatus.textContent = t('Comprobando…')
    try {
      const models = await listModels({ provider, key }, signal)
      if (signal.aborted || !$('settings').open) return
      const current = select.value || $('model').value.trim()
      const missing = current && !models.includes(current)
      draftCatalog = models
      const useCatalog =
        missing && !profile() && current === 'gemini-flash-latest'
      populate(
        useCatalog
          ? (models.find((m) => m.includes('flash')) ?? models[0])
          : current || null,
      )
      modelStatus.textContent =
        t('Modelos recibidos: ') +
        models.length +
        (missing && !useCatalog
          ? ' · ' +
            t(
              'El modelo anterior se conserva como manual. Elige otro de la lista si lo prefieres.',
            )
          : '')
    } catch (error) {
      if (signal.aborted) return
      modelStatus.classList.add('error')
      modelStatus.textContent = error.message
    } finally {
      if (!signal.aborted) refresh.disabled = false
    }
  }
  function choose(provider) {
    trial = null
    maskKey()
    $('key').autocomplete = 'section-' + provider + ' new-password'
    stopLookup()
    const saved = profile()
    const generic = provider === 'generic'
    $('key').value = ''
    $('ai-retries').value = String(retryLimit(saved?.maxRetries))
    $('ai-remember').checked = remembered('ai.' + provider)
    $('forget').disabled = !saved
    $('gemini-notice').hidden = provider !== 'gemini'
    $('gemini-catalog').hidden = generic
    $('model-legend').hidden = generic
    refresh.hidden = generic
    if (provider === 'gemini')
      modelStatus.textContent = t(
        'Consulta el catálogo de Google con tu clave. No se envía el documento.',
      )
    $('config-error').textContent = ''
    $('address').hidden = $('url').disabled = !generic
    $('url').value = generic ? (saved?.url ?? '') : ''
    select.parentElement.hidden = generic
    keyState()
    draftCatalog = catalogs.get(provider) ?? null
    populate(saved?.model)
  }
  $('provider').onchange = () => choose($('provider').value)
  const tabs = Array.from(document.querySelectorAll('#settings [role=tab]'))
  function showTab(tab) {
    if (tab.id !== 'tab-ai') maskKey()
    for (const item of tabs) {
      const selected = tab === item
      item.tabIndex = selected ? 0 : -1
      item.setAttribute('aria-selected', String(selected))
      $(item.getAttribute('aria-controls')).hidden = !selected
    }
  }
  tabs.forEach((tab, index) => {
    tab.onclick = () => showTab(tab)
    tab.onkeydown = (event) => {
      const next = {
        ArrowRight: index + 1,
        ArrowLeft: index - 1,
        Home: 0,
        End: tabs.length - 1,
      }[event.key]
      if (typeof next !== 'number') return
      event.preventDefault()
      const target = tabs[(next + tabs.length) % tabs.length]
      showTab(target)
      target.focus()
    }
  })
  for (const button of document.querySelectorAll('.settings')) {
    button.onclick = () => {
      showTab($(button.id === 'options' ? 'tab-appearance' : 'tab-ai'))
      $('settings-form').reset()
      $('provider').value = current()?.provider ?? 'gemini'
      choose($('provider').value)
      $('settings').showModal()
    }
  }
  $('settings').onclose = () => {
    trial = null
    stopLookup()
    $('key').value = ''
  }
  $('settings-form').onsubmit = (event) => {
    maskKey()
    event.preventDefault()
    try {
      const next = Object.fromEntries(new FormData(event.target))
      next.model = $('models').value || next.model.trim()
      next.maxRetries = retryLimit(Number(next.maxRetries))
      next.key = inputKey()
      if (!next.key) throw Error(t('Introduce la clave'))
      endpoint(next)
      stopLookup()
      const saved = [trial, profile()].find(
        (item) =>
          item?.provider === next.provider &&
          item.key === next.key &&
          item.model === next.model &&
          item.url === next.url,
      )
      next.verified = saved?.verified ?? false
      next.fileTest = saved?.fileTest
      next.pdfVerified = saved?.pdfVerified
      if (event.submitter === $('diagnose')) {
        trial = next
        trial.verified = false
        diagnostics.run(trial)
        return
      }
      setCredential('ai', next, $('ai-remember').checked)
      if (draftCatalog) catalogs.set(next.provider, draftCatalog)
      else catalogs.delete(next.provider)
      activate(next)
      $('settings').close()
      update()
    } catch (error) {
      $('config-error').textContent = String(error)
    }
  }
  $('forget').onclick = () => {
    const provider = $('provider').value
    setCredential('ai.' + provider, null, false)
    catalogs.delete(provider)
    if (provider === current()?.provider) reset()
    else choose(provider)
  }
  return {
    diagnostics,
    saveStatus,
    clear() {
      maskKey()
      stopLookup()
      catalogs.clear()
      draftCatalog = trial = null
      diagnostics.reset()
    },
  }
}
