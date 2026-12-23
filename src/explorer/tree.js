import { download } from '../fs/zip-io.js'
function isLog(path, bytes) {
  return (
    /^errores-typst(-\d+)?\.md$/.test(path) &&
    decode(bytes).startsWith('<!-- Auto Typst · historial v1')
  )
}
import { locale, t } from '../i18n.js'
import { decode } from '../fs/opfs-manager.js'
import { isImage } from '../editor/insert.js'
import { icon } from '../editor/icons.js'
const $ = (s) => document.querySelector(s)
export function explorer({
  project,
  nav,
  open,
  include,
  copyImage,
  actionsUI,
  state,
}) {
  const collator = new Intl.Collator(locale === 'va' ? 'ca' : locale, {
    numeric: true,
    sensitivity: 'base',
  })
  function folderNode(path, name) {
    const folder = document.createElement('details')
    const label = document.createElement('summary')
    const title = document.createElement('span')
    title.append(icon('Folder'), icon('FolderOpen'), name)
    label.dataset.folder = path
    label.append(title)
    folder.append(label)
    if (path) {
      nav.folder(folder, path)
      title.title = path + ' · F2'
    } else {
      label.id = 'root-folder'
      title.title = t('Carpeta raíz')
      folder.open = true
    }
    return folder
  }
  function tree(files = project.files) {
    state.chooseFolder('')
    const root = folderNode('', '/')
    const menu = $('#file-actions')
    menu.hidePopover()
    const dirs = new Map()
    const folders = [...project.files.folders].map((path) => [path + '/', null])
    for (const [path, bytes] of [...folders, ...files]) {
      let parent = root,
        key = ''
      const parts = path.split('/')
      const name = parts.pop()
      for (const part of parts) {
        key += part + '/'
        if (!dirs.has(key)) {
          const folder = folderNode(key.slice(0, -1), part)
          parent.append(folder)
          dirs.set(key, folder)
        }
        parent = dirs.get(key)
      }
      if (!name) continue
      const item = document.createElement('button')
      item.dataset.path = path
      item.draggable = path !== 'main.typ'
      if (item.draggable) item.setAttribute('aria-keyshortcuts', 'F2')
      item.classList.toggle('active', path === state.active)
      item.append(
        icon(
          path === nav.primary
            ? 'Star'
            : isImage(path)
              ? 'ImageIcon'
              : path.endsWith('.typ')
                ? 'FileText'
                : /\.(xlsx?|csv)$/i.test(path)
                  ? 'FileSpreadsheet'
                  : 'File',
        ),
        name,
      )
      item.title = path
      const row = document.createElement('div')
      row.className = 'row'
      row.append(item)
      parent.append(row)
      if (isImage(path)) {
        item.title = t('Vista previa de imagen') + ' · ' + path
        item.onclick = () => actionsUI.insertImage(path)
        continue
      }
      if (isLog(path, bytes)) {
        item.onclick = () => $('#show-errors').click()
        continue
      }
      if (!path.endsWith('.typ')) {
        item.onclick = () => item.focus()
        continue
      }
      let timer
      item.onclick = (event) => {
        clearTimeout(timer)
        if (event.detail === 1 && matchMedia('(max-width:750px)').matches) {
          timer = setTimeout(() => {
            if (item.isConnected) open(path)
          }, 300)
          return
        }
        open(path)
        if (event.detail === 2 && !nav.staging) actionsUI.previewFile(path)
      }
    }
    // Sort siblings independently, including implicit folders and empty ones.
    for (const parent of [root, ...dirs.values()]) {
      const [, ...children] = parent.children
      children.sort((a, b) => {
        const group =
          Number(a.matches('details')) - Number(b.matches('details'))
        return (
          group ||
          collator.compare(a.firstChild.textContent, b.firstChild.textContent)
        )
      })
      for (const child of children) parent.append(child)
    }
    $('#files').replaceChildren(root)
    for (const row of root.querySelectorAll('.row,summary')) {
      const folder = row.matches('summary')
      const item = folder ? row : row.firstElementChild
      const path = folder ? row.dataset.folder : item.dataset.path
      const more = document.createElement('button')
      more.className = 'file-action'
      more.textContent = '···'
      more.title = t('Opciones') + ' · ' + (path || '/')
      more.setAttribute('aria-haspopup', 'true')
      more.onclick = row.oncontextmenu = (event) => {
        if (nav.staging) return
        event.preventDefault()
        event.stopPropagation()
        menu.replaceChildren()

        function add(symbol, label, run) {
          const button = document.createElement('button')
          button.append(icon(symbol), label)
          button.onclick = () => {
            menu.hidePopover()
            run()
          }
          menu.append(button)
        }
        const history = !folder && isLog(path, files.get(path))
        if (path && path !== 'main.typ' && !history) {
          add('SquarePen', t('Renombrar') + '…', () => actionsUI.move(item))
          add('FolderUp', t('Mover…'), () => actionsUI.move(item, true))
        }
        if (folder) {
          add('FilePlus2', t('Nuevo archivo'), () =>
            actionsUI.create(false, path),
          )
          add('FolderPlus', t('Nueva carpeta'), () =>
            actionsUI.create(true, path),
          )
          add('Upload', t('Subir archivos…'), () => actionsUI.upload(path))
        } else {
          if (isImage(path))
            add('FileInput', t('Copiar código Typst'), () => copyImage(path))
          if (path.endsWith('.typ')) {
            if (path !== nav.primary) {
              add(
                'FileInput',
                t('Incluir ') + path + t(' en ') + nav.primary,
                () => include(path),
              )
              add('Star', t('Usar como principal'), () => {
                nav.primary = path
                actionsUI.tree()
                actionsUI.previewFile(path)
              })
            }
            add('Eye', t('Abrir en vista previa'), () =>
              actionsUI.previewFile(path),
            )
          }
          if (!history)
            add('FilePlus2', t('Duplicar'), () => actionsUI.duplicate(path))
          add('Download', t('Descargar'), () =>
            download(
              path.split('/').pop(),
              new Blob([project.files.get(path)]),
            ),
          )
        }
        if (path && path !== 'main.typ')
          add('Trash2', t('Eliminar'), () => actionsUI.remove(path, folder))
        const rect = more.getBoundingClientRect()
        const pointer =
          event.type === 'contextmenu' && (event.clientX || event.clientY)
        const x = pointer ? event.clientX : rect.left
        const y = pointer ? event.clientY : rect.bottom + 3
        menu.style.left = menu.style.top = '0px'
        menu.showPopover()
        menu.scrollTop = 0
        menu.style.left =
          Math.max(4, Math.min(innerWidth - menu.offsetWidth - 4, x)) + 'px'
        menu.style.top =
          Math.max(4, Math.min(innerHeight - menu.offsetHeight - 4, y)) + 'px'
      }
      row.append(more)
    }
  }
  return tree
}
