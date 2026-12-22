import { t } from '../i18n.js'
import { icon } from './icons.js'
const $ = (s) => document.querySelector(s)
export function navigation(project, editor, tabs, open, state, previewFile) {
  const key = 'auto-typst.nav.' + project.id
  let data = {}
  try {
    data = JSON.parse(localStorage.getItem(key)) || {}
  } catch {}
  state.primary = project.files.has(data.primary) ? data.primary : 'main.typ'
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch {}
  }
  const strip = $('#tabs')
  let drag, timer
  function remember() {
    if (nav.staging) return
    data.tabs = Array.from(strip.children, (b) => b.title)
    data.active = strip.querySelector('.active')?.title
    save()
  }
  function outline() {
    const list = $('#headings')
    const fragment = document.createDocumentFragment()
    let fence = 0
    editor
      .getModel()
      ?.getLinesContent()
      .forEach((line, i) => {
        const ticks = line.match(/^\s*(`{3,})/)?.[1].length
        if (ticks) {
          if (!fence) fence = ticks
          else if (ticks >= fence) fence = 0
          return
        }
        const match = !fence && line.match(/^\s*(=+)\s+(.+)/)
        if (!match) return
        const b = document.createElement('button')
        b.textContent = match[2]
        b.title = i + 1 + ' · ' + match[2]
        b.style.paddingInlineStart = 8 + 12 * (match[1].length - 1) + 'px'
        b.onclick = () => {
          if ($('#workspace').hidden) $('[data-panel=workspace]').click()
          editor.setPosition({ lineNumber: i + 1, column: 1 })
          editor.revealLineInCenter(i + 1)
          editor.focus()
        }
        fragment.append(b)
      })
    list.replaceChildren(
      fragment.childNodes.length ? fragment : t('Sin títulos'),
    )
  }
  editor.onDidChangeModelContent(() => {
    clearTimeout(timer)
    timer = setTimeout(outline, 250)
  })
  function close(path) {
    if (nav.staging || tabs.size < 2) return
    const tab = tabs.get(path)
    if (tab.classList.contains('active'))
      open((tab.nextElementSibling || tab.previousElementSibling).title)
    tab.remove()
    tabs.delete(path)
    remember()
  }
  const menu = $('#tab-actions')
  const nav = {
    staging: false,
    remember,
    forget(paths) {
      if (paths.includes(state.primary)) nav.primary = 'main.typ'
    },
    relocate(moved) {
      if (moved.has(state.primary)) nav.primary = moved.get(state.primary)
    },
    get primary() {
      return state.primary
    },
    set primary(path) {
      state.primary = data.primary = path
      save()
    },
    collapsed: new Set(data.closed),
    folder(folder, path) {
      folder.open = !nav.collapsed.has(path)
      folder.ontoggle = () => {
        if (!folder.isConnected || nav.staging) return
        if (folder.open) nav.collapsed.delete(path)
        else nav.collapsed.add(path)
        data.closed = [...nav.collapsed]
        save()
      }
    },
    restore(models) {
      nav.staging = true
      const active = data.active
      for (const path of data.tabs || []) if (models.has(path)) open(path)
      nav.staging = false
      open(models.has(active) ? active : nav.primary)
    },
    show(path) {
      $('#breadcrumbs').textContent = '/  ' + path.split('/').join('  /  ')
      outline()
      remember()
    },
    tab(tab, path) {
      const x = document.createElement('span')
      x.title = t('Cerrar')
      x.append(icon('X'))
      x.onclick = (e) => {
        e.stopPropagation()
        close(path)
      }
      tab.append(x)
      tab.onauxclick = (e) => {
        if (e.button === 1) close(path)
      }
      tab.onkeydown = (e) => {
        if (e.key === 'Delete') close(path)
      }
      tab.oncontextmenu = (e) => {
        e.preventDefault()
        if (nav.staging) return
        menu.replaceChildren()
        for (const [label, run] of [
          ['Abrir en vista previa', () => previewFile(path)],
          ['Cerrar', () => close(path)],
          [
            'Cerrar las demás pestañas',
            () => {
              open(path)
              for (const p of tabs.keys()) if (p !== path) close(p)
            },
          ],
        ]) {
          const b = document.createElement('button')
          if (tabs.size < 2 && label !== 'Abrir en vista previa') continue
          b.textContent = t(label)
          b.onclick = () => {
            menu.hidePopover()
            run()
          }
          menu.append(b)
        }
        menu.showPopover()
        menu.style.left =
          Math.min(e.clientX, innerWidth - menu.offsetWidth) + 'px'
        menu.style.top = e.clientY + 'px'
      }
      tab.draggable = true
      tab.ondragstart = (e) => {
        if (nav.staging) return e.preventDefault()
        drag = tab
        e.dataTransfer.setData('application/x-autotypst-tab', path)
      }
      tab.ondragend = () => (drag = null)
      tab.ondragover = (e) => {
        if (drag) e.preventDefault()
      }
      tab.ondrop = (e) => {
        if (!drag || drag === tab) return
        e.preventDefault()
        if (
          drag.compareDocumentPosition(tab) & Node.DOCUMENT_POSITION_FOLLOWING
        )
          tab.after(drag)
        else tab.before(drag)
        remember()
      }
    },
  }
  return nav
}
