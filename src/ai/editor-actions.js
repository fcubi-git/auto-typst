import { t } from '../i18n.js'

export function editorActions(editor) {
  const ready = editor.createContextKey('autoTypstChatReady', false)
  const prompt = document.getElementById('prompt')
  const mode = document.getElementById('ai-mode')
  const actions = [
    ['ask', 'Preguntar a la IA…', '', null],
    [
      'explain',
      'IA · Explicar selección',
      'Explica el texto seleccionado sin modificarlo.',
      'edit',
    ],
    [
      'correct',
      'IA · Corregir selección',
      'Corrige la ortografía y la redacción de la selección. Conserva la sintaxis Typst.',
      'edit',
    ],
    [
      'complete',
      'IA · Completar selección',
      'Continúa el texto seleccionado manteniendo el estilo.',
      'complete',
    ],
  ]
  actions.forEach(([id, label, instruction, action], i) => {
    editor.addAction({
      id: 'auto-typst.' + id,
      label: t(label),
      contextMenuGroupId: '2_autoTypst',
      contextMenuOrder: i + 1,
      precondition:
        'autoTypstChatReady' + (action ? ' && editorHasSelection' : ''),
      run() {
        if (prompt.disabled) return
        if (document.getElementById('chat').hidden)
          document.querySelector('[data-panel=chat]').click()
        if (action && !editor.getSelection().isEmpty()) {
          mode.value = action
          mode.dispatchEvent(new Event('change'))
          prompt.value = [t(instruction), prompt.value.trim()]
            .filter(Boolean)
            .join('\n')
        }
        prompt.focus()
      },
    })
  })
  return ready
}
