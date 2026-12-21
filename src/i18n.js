import messages from './messages.json' with { type: 'json' }
const preference =
  globalThis.window?.localStorage?.getItem('auto-typst.locale') ?? 'es'
export const locale = ['en', 'va'].includes(preference) ? preference : 'es'
/** @type {Record<string,string[]>} */
const dictionary = messages
/** @param {string} source */
export function t(source) {
  if (locale === 'es') return source
  return dictionary[source]?.[locale === 'en' ? 0 : 1] ?? source
}
// Translate the static shell once, before mounting any user content.
export function translatePage() {
  document.documentElement.lang = locale === 'va' ? 'ca-valencia' : locale
  ;/** @type {HTMLSelectElement} */ (document.getElementById('locale')).value =
    locale
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('#locale') && el.id !== 'locale') continue
    for (const attr of ['title', 'aria-label', 'placeholder', 'alt']) {
      if (el.hasAttribute(attr))
        el.setAttribute(attr, t(el.getAttribute(attr) ?? ''))
    }
    for (const node of el.childNodes) {
      if (!(node instanceof Text) || !node.data.trim()) continue
      const value = node.data.trim()
      node.data = node.data.replace(value, t(value.replace(/\s+/g, ' ')))
    }
  }
}
