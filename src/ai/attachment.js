import { t } from '../i18n.js'

export function destination(choice, instruction) {
  if (choice !== 'auto') return choice
  const text = instruction.normalize('NFD').replace(/\p{M}/gu, '')
  if (
    /\b(?:(?:nuevo|nou|new) (?:archivo|documento|fitxer|document|file)|(?:archivo|documento|fitxer|document) (?:nuevo|nou|aparte))\b/i.test(
      text,
    )
  )
    return 'new'
  return /\b(?:cursor|punto actual|punt actual|current (?:point|position)|insert\w*|insereix\w*|pega\w*|paste|aqui|aci|here)\b/iu.test(
    text,
  )
    ? 'cursor'
    : 'new'
}

export function direct(provider, file) {
  return (
    provider !== 'deepseek' &&
    (provider !== 'claude' ||
      file.type === 'application/pdf' ||
      file.type.startsWith('image/'))
  )
}
export function attachBody(body, provider, { data, mime, name }) {
  if (provider === 'gemini') {
    body.contents[0].parts.unshift({ inlineData: { mimeType: mime, data } })
    return
  }
  const image = mime.startsWith('image/')
  const url = 'data:' + mime + ';base64,' + data
  const part =
    provider === 'claude'
      ? {
          type: image ? 'image' : 'document',
          source: { type: 'base64', media_type: mime, data },
        }
      : image
        ? { type: 'image_url', image_url: { url } }
        : { type: 'file', file: { filename: name, file_data: url } }
  const message = body.messages.at(-1)
  if (Array.isArray(message.content)) message.content.unshift(part)
  else message.content = [part, { type: 'text', text: message.content }]
}
async function pdfText(bytes) {
  const pdf = await import('pdfjs-dist')
  pdf.GlobalWorkerOptions.workerSrc = (
    await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ).default
  const task = pdf.getDocument({
    data: bytes,
    isEvalSupported: false,
    useSystemFonts: true,
  })
  try {
    const doc = await task.promise
    const pages = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(
        items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join(''),
      )
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally {
    await task.destroy()
  }
}
async function extract(bytes) {
  const signature = String.fromCharCode(...bytes.slice(0, 5))
  if (signature === '%PDF-') return pdfText(bytes)
  if (signature.startsWith('PK\x03\x04')) {
    const { default: Zip } = await import('jszip')
    const zip = await Zip.loadAsync(bytes)
    const xml = zip.file('word/document.xml') || zip.file('content.xml')
    if (xml) {
      const source = await xml.async('string')
      const doc = new DOMParser().parseFromString(source, 'application/xml')
      if (doc.querySelector('parsererror')) throw Error()
      return [
        ...doc.getElementsByTagNameNS('*', 'p'),
        ...doc.getElementsByTagNameNS('*', 'h'),
      ]
        .sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1))
        .map((p) => p.textContent)
        .join('\n')
    }
    if (!zip.file('xl/workbook.xml') && !zip.file('xl/workbook.bin'))
      throw Error()
  } else if (!signature.startsWith('\xd0\xcf\x11\xe0')) {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    if (text.includes('\0')) throw Error()
    return text
  }
  const xlsx = await import('@e965/xlsx')
  const book = xlsx.read(bytes, { type: 'array', dense: true })
  return book.SheetNames.map(
    (name) => name + '\n' + xlsx.utils.sheet_to_csv(book.Sheets[name]),
  ).join('\n\n')
}
export async function prepare(file, native) {
  if (file.size > 20 * 1024 * 1024)
    throw Error(t('El adjunto supera los 20 MB.'))
  const name = file.name
  if (native) {
    const reader = new FileReader()
    const result = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
    return {
      name,
      mime: file.type || 'application/octet-stream',
      data: result.split(',')[1],
    }
  }
  let text
  try {
    text = await extract(new Uint8Array(await file.arrayBuffer()))
  } catch {}
  if (!text?.trim())
    throw Error(
      t(
        'No se pudo extraer texto. Prueba el envío original con un modelo compatible.',
      ),
    )
  if (text.length > 200000)
    throw Error(
      t('El texto supera los 200 000 caracteres. Divide el documento.'),
    )
  return { name, text }
}
