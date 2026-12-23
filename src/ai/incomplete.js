import { t } from '../i18n.js'
export class IncompleteResponse extends Error {
  constructor(
    message = t('La respuesta llegó incompleta. Vuelve a enviar el mensaje.'),
    options,
  ) {
    super(message, options)
  }
}
