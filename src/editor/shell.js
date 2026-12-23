import { icon } from './icons.js'
import { t } from '../i18n.js'

const $ = (s) => document.querySelector(s)
function control(label, symbol, run) {
  const button = document.createElement('button')
  button.title = t(label)
  button.setAttribute('aria-label', button.title)
  button.append(icon(symbol))
  button.onclick = run
  return button
}

export function studioShell(ui) {
  $('#about-version').textContent = $('#release').textContent.trim()
  $('#about-open').onclick = () => $('#about').showModal()
  const grid = $('main')
  for (const selector of [
    '#current-project',
    '#tabs',
    '#entry-label',
    '.chat-title',
  ]) {
    const content = $(selector),
      panel = content.closest('section')
    const head = document.createElement('div')
    head.className = 'panel-head'
    content.before(head)
    const close = control('Ocultar panel', 'X', () =>
      $('[data-panel=' + panel.id + ']').click(),
    )
    const maximize = control('Maximizar panel', 'Maximize2', () =>
      grid.dispatchEvent(new CustomEvent('maximize', { detail: panel.id })),
    )
    const restore = control('Restaurar paneles', 'Minimize2', maximize.onclick)
    head.append(content)
    if (panel.id === 'workspace') {
      const preview = control('Abrir en vista previa', 'Eye', () =>
        ui.previewFile(ui.active),
      )
      preview.id = 'preview-active'
      head.append(preview)
    }
    head.append(maximize, restore, close)
    function state() {
      const solo =
        grid.querySelectorAll(':scope>section:not([hidden])').length === 1
      maximize.hidden = close.hidden = solo
      restore.hidden = !solo
    }
    grid.addEventListener('panels', state)
    state()
  }
  const ribbon = $('.ribbon'),
    more = $('#ribbon-more'),
    extra = $('#extra-tools')
  const items = [...ribbon.children].filter((el) => el !== extra && el !== more)
  function fit() {
    extra.hidePopover()
    more.hidden = true
    more.before(...items)
    if (ribbon.scrollWidth <= ribbon.clientWidth) return
    more.hidden = false
    for (const item of [...items].reverse()) {
      if (
        ribbon.scrollWidth <= ribbon.clientWidth &&
        more.previousElementSibling?.tagName !== 'EM'
      )
        break
      extra.prepend(item)
    }
  }
  extra.addEventListener('click', (event) => {
    if (event.target.closest('button')) extra.hidePopover()
  })
  new ResizeObserver(fit).observe(ribbon)
  new MutationObserver(fit).observe($('#publish-base'), {
    attributes: true,
    attributeFilter: ['hidden'],
  })
  fit()
}
