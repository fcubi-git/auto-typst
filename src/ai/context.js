// Treat project files as data. Never load SVG resources or forward raw EXIF.
const images = /\.(png|jpe?g|webp|gif|bmp|avif|tiff?|ico|heic|svg)$/i
const utf8 = new TextDecoder('utf-8', { fatal: true })
const encoder = new TextEncoder()

function textOf(value) {
  try {
    const text = typeof value === 'string' ? value : utf8.decode(value)
    if (!/[\x00-\x08\x0e-\x1f]/.test(text))
      return text.replace(
        /data:image\/[^\s,]+;base64,[A-Za-z0-9+/=]+/gi,
        '[imagen omitida]',
      )
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
  }
}

function svgSize(text, info) {
  const tag = text?.match(/<svg\b[^>]*>/i)?.[0] || ''
  for (const key of ['width', 'height', 'viewBox']) {
    const value = tag.match(
      new RegExp('\\s' + key + '\\s*=\\s*["\']([^"\']+)["\']'),
    )?.[1]
    if (!value) continue
    if (key === 'viewBox') {
      const box = value
        .trim()
        .split(/[ ,\s]+/)
        .map(Number)
      if (box.length === 4 && box.every(Number.isFinite)) info.viewBox = box
    } else if (/^\d+(?:\.\d+)?(?:px|mm|cm|in|pt|%)?$/.test(value))
      info[key] = value
  }
}

function density(bytes, info) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (
    bytes.length >= 18 &&
    view.getUint16(0) === 0xffd8 &&
    view.getUint32(6) === 0x4a464946 &&
    [1, 2].includes(bytes[13])
  ) {
    const scale = bytes[13] === 1 ? 1 : 2.54
    info.dpi = [14, 16].map((i) => Math.round(view.getUint16(i) * scale))
  }
  if (bytes.length < 24 || view.getUint32(0) !== 0x89504e47) return
  info.widthPx = view.getUint32(16)
  info.heightPx = view.getUint32(20)
  for (let i = 8; i + 21 <= bytes.length; i += view.getUint32(i) + 12) {
    const chunk = view.getUint32(i + 4)
    if (chunk === 0x49444154) break
    if (chunk === 0x70485973 && bytes[i + 16] === 1) {
      info.dpi = [8, 12].map((n) => Math.round(view.getUint32(i + n) * 0.0254))
      break
    }
  }
}

const cache = new WeakMap()
async function metadata(value, format) {
  const bytes = typeof value === 'string' ? encoder.encode(value) : value
  if (cache.get(bytes)?.format === format) return cache.get(bytes)
  const info = { format, bytes: bytes.length }
  if (format === 'svg') svgSize(textOf(value), info)
  else {
    density(bytes, info)
    if (!info.widthPx && globalThis.createImageBitmap) {
      try {
        const bitmap = await createImageBitmap(new Blob([bytes]))
        info.widthPx = bitmap.width
        info.heightPx = bitmap.height
        bitmap.close()
      } catch {
        // A corrupt or unsupported image must not prevent a chat request.
        info.dimensions = null
      }
    }
  }
  cache.set(bytes, info)
  return info
}

export async function enrichContext(context, files, active, project) {
  const inventory = Object.create(null)
  const references = Object.create(null)
  const imports = new Set()
  for (const [path, value] of files) {
    const format = images.exec(path)?.[1].toLowerCase()
    if (format) inventory[path] = await metadata(value, format)
    if ((!project && path !== active) || (format && format !== 'svg')) continue
    if (
      /\.(pdf|docx?|xlsx?|pptx?|odt|zip|wasm|ttf|woff2?|otf|bin)$/i.test(path)
    )
      continue
    const text = textOf(value)
    if (text === undefined) continue
    if (
      project &&
      /^errores-typst(-\d+)?\.md$/.test(path) &&
      text.startsWith('<!-- Auto Typst · historial v1')
    ) {
      // Generated histories are sent only as filtered compilationHistory.
      continue
    }
    if (path.endsWith('.typ')) {
      for (const match of text.matchAll(
        /\b(?:import|include)\s+"(@preview\/[\w-]+:[\d.]+)"/g,
      ))
        imports.add(match[1])
    }
    if (project && path !== active && !Object.hasOwn(context.files ?? {}, path))
      references[path] = text
  }
  if (Object.keys(inventory).length) context.images = inventory
  if (Object.keys(references).length) context.references = references
  if (imports.size) context.imports = [...imports]
  return context
}
