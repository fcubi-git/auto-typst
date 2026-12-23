import { icon } from './icons.js'
import { t } from '../i18n.js'

export function secretField(input, saved) {
  const box = document.createElement('span')
  box.className = 'secret-field'
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.id = input.id + '-eye'
  toggle.setAttribute('aria-controls', input.id)
  input.before(box)
  box.append(input, toggle)
  input.spellcheck = false
  input.autocapitalize = 'none'
  let borrowed = false
  function display(visible) {
    // A stored credential is never submitted as a new value just by viewing it.
    if (visible && !input.value && saved?.()) {
      input.value = saved()
      borrowed = true
    } else if (!visible && borrowed) {
      input.value = ''
      borrowed = false
    }
    input.type = visible ? 'text' : 'password'
    toggle.title = t(visible ? 'Ocultar clave' : 'Mostrar clave')
    toggle.setAttribute('aria-label', toggle.title)
    toggle.setAttribute('aria-pressed', String(visible))
    toggle.replaceChildren(icon(visible ? 'EyeOff' : 'Eye'))
    if (visible) input.scrollLeft = 0
  }
  input.addEventListener('input', () => {
    borrowed = false
  })
  toggle.onclick = (e) => {
    e.preventDefault()
    display(input.type === 'password')
  }
  const hide = () => display(false)
  input.closest('dialog').addEventListener('close', hide)
  input.closest('details')?.addEventListener('toggle', (e) => {
    if (!e.target.open) hide()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hide()
  })
  hide()
  return hide
}
