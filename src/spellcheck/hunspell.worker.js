import personal from './diccionario.txt?raw'
const exceptions = new Map()
let section
for (const line of personal.split(/\r?\n/)) {
  const value = line.trim()
  if (value.startsWith('[')) {
    section = new Set()
    exceptions.set(value.slice(1, -1), section)
  } else if (value) section.add(value.toLowerCase())
}
import nspell from 'nspell'

const urls = import.meta.glob(
  '../../node_modules/dictionary-*/index.{aff,dic}',
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
)
const cache = new Map()
async function load(lang) {
  const name = { 'ES-ES': 'es', 'EN-GB': 'en-gb', 'CA-ES': 'ca' }[lang]
  const data = await Promise.all(
    ['aff', 'dic'].map(async (ext) => {
      const url =
        urls['../../node_modules/dictionary-' + name + '/index.' + ext]
      if (!url) throw Error('Falta el diccionario ' + lang)
      const response = await fetch(url)
      if (!response.ok) throw Error(response.statusText)
      return response.text()
    }),
  )
  return lang === 'CA-ES' ? catalan(...data) : nspell(...data)
}

self.onmessage = async ({ data: { id, lang, tokens } }) => {
  try {
    if (!cache.has(lang)) cache.set(lang, load(lang))
    const dictionary = await cache.get(lang)
    const errors = tokens.filter(
      ({ word }) =>
        !/^\p{Lu}\p{M}*$/u.test(word) &&
        !exceptions.get(lang)?.has(word.toLowerCase()) &&
        !dictionary.correct(word),
    )
    postMessage({ id, errors })
  } catch (e) {
    cache.delete(lang)
    postMessage({ id, error: String(e) })
  }
}
// Catalan has very productive affixes. Expand only stems that can yield
// a requested word, leaving the actual rule and flag checks to nspell.
function catalan(aff, dic) {
  const entries = new Map()
  for (const line of dic.split('\n').slice(1)) {
    const key = line.split(/[\/\s]/, 1)[0].toLowerCase()
    entries.set(key, entries.has(key) ? entries.get(key) + '\n' + line : line)
  }
  const rules = { PFX: [], SFX: [] }
  for (const line of aff.split('\n')) {
    const [type, , strip, add, condition] = line.split(/\s+/)
    if (rules[type] && condition)
      rules[type].push([
        strip === '0' ? '' : strip,
        add.split('/')[0].replace(/^0$/, '').toLowerCase(),
      ])
  }
  const spell = nspell(aff, '0\n')
  const seen = new Set()
  return {
    correct(word) {
      const key = word.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        const candidates = new Set([key])
        for (const [strip, add] of rules.PFX)
          if (key.startsWith(add)) candidates.add(strip + key.slice(add.length))
        for (const base of [...candidates]) {
          for (const [strip, add] of rules.SFX)
            if (base.endsWith(add))
              candidates.add(base.slice(0, base.length - add.length) + strip)
        }
        const lines = []
        for (const stem of candidates)
          if (entries.has(stem)) {
            lines.push(entries.get(stem))
            entries.delete(stem)
          }
        if (lines.length)
          spell.dictionary(lines.length + '\n' + lines.join('\n'))
      }
      return spell.correct(word)
    },
  }
}
