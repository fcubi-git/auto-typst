import { directories, join, parentOf } from '../fs/relocate.js'
import { t } from '../i18n.js'

export function setupMove(project, ui, log, changed) {
  const $ = (id) => document.getElementById(id)
  const tree = $('tree'),
    dialog = $('move-dialog'),
    name = $('move-name'),
    dest = $('move-dest')
  const root = tree.querySelector('h2')
  root.dataset.folder = ''
  root.title = t(
    'F2 o clic derecho para renombrar. Arrastra un archivo para moverlo.',
  )
  let drag, highlight, timer, start
  const pathNode = (target) => target.closest('[data-path],[data-folder]')
  const allowed = (path) =>
    path &&
    path !== 'main.typ' &&
    path !== log.path &&
    !document.body.classList.contains('reviewing')
  ui.move = (node, moving) => {
    show(node)
    if (moving) dest.focus()
  }
  ui.duplicate = async (path) => {
    try {
      const dot = path.lastIndexOf('.')
      const ext = dot > path.lastIndexOf('/') ? path.slice(dot) : ''
      let i = 2,
        to
      do {
        to = path.slice(0, path.length - ext.length) + '-' + i++ + ext
      } while (project.files.has(to) || directories(project.files).has(to))
      await project.create(to, project.files.get(path).slice())
      ui.tree()
      if (to.endsWith('.typ')) ui.open(to)
      changed()
    } catch (error) {
      alert(error.message)
    }
  }
  function show(node, destination) {
    const folder = node.hasAttribute('data-folder')
    const from = node.dataset.path ?? node.dataset.folder
    if (!allowed(from) || dialog.open) return
    const parent = parentOf(from)
    $('move-source').textContent = from
    $('move-error').textContent = ''
    name.value = from.split('/').pop()
    dest.replaceChildren(
      ...[...directories(project.files)]
        .filter((p) => !folder || (p !== from && !p.startsWith(from + '/')))
        .sort()
        .map((p) => new Option(p || '/ · ' + t('Carpeta raíz'), p)),
    )
    dest.value = destination ?? parent
    dest.parentElement.hidden = false
    $('move-title').textContent = t('Renombrar o mover')
    dialog.showModal()
    name.focus()
    name.setSelectionRange(
      0,
      !folder && name.value.lastIndexOf('.') > 0
        ? name.value.lastIndexOf('.')
        : name.value.length,
    )
    $('move-form').onsubmit = async (e) => {
      e.preventDefault()
      if (dialog.inert) return
      try {
        const base = name.value.trim()
        if (!base || base.includes('/'))
          throw Error(t('Ruta inválida o duplicada'))
        const to = join(dest.value, base)
        if (from === to) {
          dialog.close()
          return
        }
        dialog.inert = true
        dialog.oncancel = (e) => e.preventDefault()
        const previous = $('entrypoint').value
        const plan = await project.relocate(from, to, folder)
        ui.relocate(plan)
        $('entrypoint').value = plan.moved.get(previous) ?? previous
        changed()
        dialog.close()
      } catch (error) {
        $('move-error').textContent = error.message
      } finally {
        dialog.inert = false
        dialog.oncancel = null
      }
    }
  }
  tree.addEventListener('keydown', (e) => {
    if (e.key === 'Delete') {
      const node = pathNode(e.target)
      const path = node?.dataset.path ?? node?.dataset.folder
      if (allowed(path)) {
        e.preventDefault()
        ui.remove(path, node.matches('summary'))
      }
      return
    }
    if (e.key !== 'F2') return
    const node = pathNode(e.target)
    if (node) {
      e.preventDefault()
      show(node)
    }
  })
  tree.oncontextmenu = (e) => {
    const node = pathNode(e.target)
    if (!node || e.target.closest('.file-action')) return
    e.preventDefault()
    clearTimeout(timer)
    node.closest('summary,.row')?.querySelector('.file-action')?.click()
  }
  tree.addEventListener('pointerdown', (e) => {
    clearTimeout(timer)
    const node = pathNode(e.target)
    if (e.pointerType === 'mouse' || !node || e.target.closest('.file-action'))
      return
    start = [e.clientX, e.clientY]
    timer = setTimeout(() => show(node), 600)
  })
  tree.addEventListener('pointermove', (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9)
      clearTimeout(timer)
  })
  for (const event of ['pointerup', 'pointercancel', 'pointerleave'])
    tree.addEventListener(event, () => clearTimeout(timer))
  function clear() {
    highlight?.classList.remove('drop-target')
    highlight = null
  }
  tree.ondragstart = (e) => {
    const node = e.target.closest('[data-path]')
    if (!node || !allowed(node.dataset.path)) {
      e.preventDefault()
      return
    }
    drag = node
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-auto-typst-path', node.dataset.path)
  }
  tree.ondragover = (e) => {
    if (!drag) return
    clear()
    const target =
      e.target.closest('[data-folder]') ??
      e.target.closest('details')?.querySelector('summary') ??
      root
    if (target.dataset.folder === parentOf(drag.dataset.path)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    highlight = target
    target.classList.add('drop-target')
  }
  tree.ondragleave = (e) => {
    if (!tree.contains(e.relatedTarget)) clear()
  }
  tree.ondrop = (e) => {
    if (!drag) return
    e.preventDefault()
    if (highlight) show(drag, highlight.dataset.folder)
    drag = null
    clear()
  }
  tree.ondragend = () => {
    drag = null
    clear()
  }
}
