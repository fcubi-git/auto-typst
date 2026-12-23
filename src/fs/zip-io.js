import { validatePath } from './opfs-manager.js'

export async function unpack(file) {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(file)
  const files = new Map()
  for (const item of Object.values(zip.files)) {
    if (item.dir) {
      const folder = item.name.replace(/\/$/, '')
      if (folder) {
        validatePath(folder)
        ;(files.folders ??= new Set()).add(folder)
      }
      continue
    }
    validatePath(item.unsafeOriginalName ?? item.name)
    files.set(item.name, await item.async('uint8array'))
  }
  return files
}

export async function pack(files) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const folder of files.folders ?? []) zip.folder(folder)
  for (const [path, bytes] of files) zip.file(path, bytes)
  return zip.generateAsync({ type: 'blob' })
}

export function download(name, blob) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
