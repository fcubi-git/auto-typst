import { diffLines } from 'diff'
import { t } from '../i18n.js'
const $ = (id) => document.getElementById(id)

function log(message, type = 'answer', label) {
  const p = document.createElement('p')
  p.className = type
  if (label) {
    const tag = document.createElement('small')
    tag.textContent = label
    p.append(tag)
  }
  p.append(message)
  $('history').append(p)
  $('messages').scrollTop = $('messages').scrollHeight
  return p
}

function proposalStep(step, number, limit) {
  if (step === 'incomplete')
    return log(
      t('Respuesta incompleta. Reintentando…') + ' ' + number + '/' + limit,
      'notice',
      'Auto Typst',
    )
  if (step === 'checking') {
    const messages = [
      'Estoy comprobando por primera vez si el código Typst que propongo compila.',
      'Estoy comprobando el código Typst por segunda vez.',
      'Estoy comprobando el código Typst por tercera vez.',
      'Estoy comprobando el código Typst por cuarta vez.',
    ]
    log(t(messages[number - 1]), 'check-step')
  } else if (step === 'correcting') {
    log(
      t(
        'La propuesta no compila. Voy a rehacerla a partir de los errores de compilación.',
      ),
      'check-step',
    )
  } else if (step === 'markup') {
    log(
      t('He usado LaTeX o Markdown. Voy a convertirlo a Typst.'),
      'check-step',
    )
  } else if (step === 'failed') {
    log(
      t('No he podido generar una propuesta válida. Inténtalo de otra forma.'),
    )
  }
}

function compare(label, before, after) {
  const details = document.createElement('details')
  const summary = document.createElement('summary')
  const title = document.createElement('strong')
  title.textContent = label
  summary.append(title)
  const pre = document.createElement('pre')
  let parts
  try {
    parts = diffLines(before, after, { timeout: 300 })
  } catch {
    /* Use full texts below. */
  }
  if (!parts)
    log(
      t(
        'Comparación detallada no disponible. Se muestran las versiones completas.',
      ),
      'notice',
      'Auto Typst',
    )
  parts ??= [
    { removed: true, value: before },
    { added: true, value: after },
  ]
  for (const part of parts) {
    part.count ??=
      part.value.split('\n').length - Number(part.value.endsWith('\n'))
    if (!part.added && !part.removed) continue
    const line = document.createElement(part.added ? 'ins' : 'del')
    line.textContent = (part.added ? '+ ' : '− ') + part.value
    pre.append(line)
  }
  if (!pre.childNodes.length) pre.textContent = after || t('Archivo vacío')
  details.append(summary, pre)
  $('diff').append(details)
  return parts
}

export { log, proposalStep, compare }
