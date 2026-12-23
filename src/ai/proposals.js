import { t } from '../i18n.js'
// Changes refer to the unchanged original. Reject ambiguous matches instead of
// letting the model choose a line number or a different project file.
function applyChanges(source, changes) {
  if (!Array.isArray(changes) || !changes.length)
    throw Error(t('Faltan los cambios del archivo.'))
  const spans = changes
    .map(({ find, replace }) => {
      if (
        typeof find !== 'string' ||
        typeof replace !== 'string' ||
        (!find && source)
      )
        throw Error(t('Cambio inválido.'))
      const start = source.indexOf(find)
      if (start === -1 || start !== source.lastIndexOf(find))
        throw Error(
          t(
            'No hay una coincidencia única. Selecciona el fragmento en el editor.',
          ),
        )
      return { start, end: start + find.length, replace }
    })
    .sort((a, b) => a.start - b.start)
  let result = '',
    offset = 0
  for (const { start, end, replace } of spans) {
    if (start < offset || (!source && spans.length > 1))
      throw Error(t('Los cambios se solapan.'))
    result += source.slice(offset, start) + replace
    offset = end
  }
  return result + source.slice(offset)
}

// Empty numbered chapters need no provider request or document upload.
function emptyChapters(instruction, files, path) {
  const match =
    /^(?:crea|genera) (\d{1,2}|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) cap[ií]tulos vac[ií]os(?: en (?:\d+|\p{L}+) (?:archivos|ficheros))?(?: (?:de|con) nombres consecutivos)?(?: (?:y )?(?:extensi[oó]n )?\.typ)?[.!]?$/iu.exec(
      instruction.trim(),
    )
  if (!match) return
  const n =
    Number(match[1]) ||
    [
      'cero',
      'uno',
      'dos',
      'tres',
      'cuatro',
      'cinco',
      'seis',
      'siete',
      'ocho',
      'nueve',
      'diez',
    ].indexOf(match[1].toLowerCase())
  if (n < 1) return
  const directory = path.slice(0, path.lastIndexOf('/') + 1)
  let last = 0
  for (const name of files.keys()) {
    if (!name.startsWith(directory)) continue
    const index = /^capitulo(\d{1,6})\.typ$/i.exec(name.slice(directory.length))
    if (index) last = Math.max(last, Number(index[1]))
  }
  return {
    create: Array.from({ length: n }, (_, i) => ({
      name: 'capitulo' + (last + i + 1) + '.typ',
      source: '',
    })),
  }
}

function sibling(files, path, name) {
  if (
    typeof name !== 'string' ||
    !/^[\p{L}\p{N}_-][\p{L}\p{M}\p{N}_. -]{0,116}\.typ$/u.test(name)
  )
    throw Error(t('Ruta inválida o duplicada'))
  const stem = path.slice(0, path.lastIndexOf('/') + 1) + name.slice(0, -4)
  for (let i = 1; ; i++) {
    const candidate = stem + (i === 1 ? '' : '-' + i) + '.typ'
    if (
      !files.has(candidate) &&
      ![...files.keys()].some((p) => p.startsWith(candidate + '/'))
    )
      return candidate
  }
}

function newDocuments(spec, files, path, original, questions, eol) {
  const entries = Array.isArray(spec) ? spec : [spec]
  if (!entries.length) throw Error(t('Faltan los cambios del archivo.'))
  const created = new Map()
  const available = new Map(files)
  for (const create of entries) {
    const target = sibling(available, path, create?.name)
    let value
    if (create.solutions) {
      const answers = create.solutions
      if (
        !questions.length ||
        !Array.isArray(answers) ||
        answers.length !== questions.length ||
        answers.some((a) => typeof a !== 'string' || !a.trim())
      )
        throw Error(t('Faltan soluciones. Envía una respuesta por pregunta.'))
      value = original
      for (let i = answers.length - 1; i >= 0; i--) {
        const offset = questions[i + 1]?.index ?? original.length
        value =
          value.slice(0, offset) +
          '\n\n' +
          answers[i].trim() +
          '\n\n' +
          value.slice(offset)
      }
    } else
      value =
        typeof create.source === 'string'
          ? create.source
          : applyChanges(original, create.changes)
    created.set(target, value.replace(/\r\n?|\n/g, eol || '\n'))
    available.set(target, true)
  }
  return created
}

export { applyChanges, emptyChapters, newDocuments }
