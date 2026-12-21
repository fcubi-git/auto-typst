import { direct } from './attachment.js'
import { endpoint, retryLimit } from './byok-agent.js'
import { t } from '../i18n.js'
const $ = (id) => document.getElementById(id)
export function updateControls({
  contexts,
  config,
  busy,
  pending,
  file,
  stopVoice,
}) {
  for (const button of $('history').querySelectorAll('.insert-response'))
    button.disabled = busy || !!pending
  for (const button of contexts) {
    button.disabled = busy || !!pending
    button.setAttribute(
      'aria-pressed',
      button.dataset.context === $('ai-context').value,
    )
  }
  $('file-options').hidden = !file
  $('attached').hidden = !file
  $('ai-mode').hidden = !!file
  $('context-label').hidden = !!file
  $('ai-context').disabled = busy || !!pending
  $('ideas').hidden = !!file
  for (const id of ['attach', 'detach', 'destination', 'delivery'])
    $(id).disabled = busy
  $('attach').disabled = $('attachment').disabled =
    busy || !!pending || !config?.key
  const original = $('delivery').options[1]
  original.disabled = !file || !direct(config?.provider, file)
  if (original.disabled) $('delivery').value = 'text'
  $('prompt').placeholder = file
    ? t('Convierte este archivo a Typst…')
    : t('Pregunta o pide un cambio…')
  $('ai-progress').hidden = !busy
  $('send').hidden = busy
  $('byok').textContent = config
    ? t('IA · ') +
      config.model +
      (config.verified ? '' : ' · ' + t('Sin verificar'))
    : t('IA desactivada')
  $('prompt').disabled = $('send').disabled = !config || busy || !!pending
  $('clear-chat').disabled = busy || !!pending
  $('ideas').disabled = busy || !!pending
  $('controls').disabled = busy
  $('ai-mode').disabled = busy || !!pending
  $('dictate').disabled = $('prompt').disabled
  if (pending || busy) stopVoice()
  $('review').hidden = !pending
  $('ask').hidden = !!pending
  $('accept').disabled = $('reject').disabled = busy
  $('target').textContent = config
    ? t('Modelo · ') + config.model + t(' en ') + new URL(endpoint(config)).host
    : t('Usa el engranaje para conectar tu proveedor de IA.')
  $('scope').textContent =
    file && config
      ? t('Se envían el adjunto y su conversación, sin los demás documentos.')
      : config && $('ai-context').value === 'project'
        ? t(
            'Se envían todos los archivos de texto (incluidos SVG), metadatos de imágenes y conversación.',
          )
        : config
          ? t(
              'Se envían el archivo activo, metadatos de imágenes del proyecto y conversación.',
            )
          : t('Sin clave, los archivos permanecen en este dispositivo.')
  if (config)
    $('scope').textContent +=
      ' ' +
      t('Incluye los fallos de propuestas de IA del proyecto.') +
      ' ' +
      t('Reintentos automáticos') +
      ' · ' +
      retryLimit(config.maxRetries)
}
