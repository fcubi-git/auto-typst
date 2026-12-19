export function menus(ui) {
  const bar = document.getElementById('menus')
  const groups = [...bar.children]
  function close(except) {
    for (const group of groups) if (group !== except) group.open = false
    if (!groups[0].open)
      for (const child of groups[0].querySelectorAll('details'))
        child.open = false
  }
  document.addEventListener('click', (event) => {
    const target = event.target
    const button = target.closest('#menus button')
    close(button ? null : target.closest('#menus > details'))
    if (!button) return
    const { command, find } = button.dataset
    if (command) document.getElementById(command).click()
    if (find) {
      if (document.getElementById('workspace').hidden) ui.open(ui.active)
      ui.editor.focus()
      ui.editor.trigger('menu', find)
    }
  })
  window.addEventListener(
    'keydown',
    (event) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.isComposing
      )
        return
      const key = event.key.toLowerCase()
      const command =
        key === 'o' && !event.shiftKey
          ? 'projects'
          : key === 's'
            ? event.shiftKey
              ? 'save-as'
              : 'github-menu'
            : null
      if (!command) return
      event.preventDefault()
      event.stopPropagation()
      if (
        !document.body.classList.contains('reviewing') &&
        !event.repeat &&
        !document.querySelector('dialog[open]')
      )
        document.getElementById(command).click()
    },
    true,
  )
  let alt = false,
    previous
  function leave() {
    close()
    if (previous?.isConnected) previous.focus()
    else ui.editor.focus()
    previous = null
  }
  function toggle() {
    if (bar.inert || !bar.offsetWidth || document.querySelector('dialog[open]'))
      return
    if (bar.contains(document.activeElement)) return leave()
    previous = document.activeElement
    close()
    groups[0].open = true
    groups[0].firstElementChild.focus()
  }
  window.addEventListener('blur', () => {
    alt = false
  })
  window.addEventListener(
    'pointerdown',
    () => {
      alt = false
    },
    true,
  )
  window.addEventListener(
    'keydown',
    (event) => {
      alt =
        event.key === 'Alt' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey
      if (document.querySelector('dialog[open]') || !bar.offsetWidth) return
      if (alt) event.preventDefault()
      if (
        event.key === 'F10' &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault()
        event.stopPropagation()
        if (!event.repeat) toggle()
      }
    },
    true,
  )
  window.addEventListener(
    'keyup',
    (event) => {
      if (alt && event.key === 'Alt') {
        event.preventDefault()
        toggle()
      }
      alt = false
    },
    true,
  )
  document.addEventListener('keydown', (event) => {
    const open = groups.find((group) => group.open)
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      leave()
    }
    if (!bar.contains(event.target) || !event.key.startsWith('Arrow')) return
    event.preventDefault()
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const step = event.key === 'ArrowRight' ? 1 : -1
      const next =
        groups[(groups.indexOf(open) + step + groups.length) % groups.length]
      close()
      next.open = true
      next.firstElementChild.focus()
    } else {
      const items = [
        ...open.querySelectorAll('summary, button:enabled'),
      ].filter((el) => el.offsetWidth)
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[
        (items.indexOf(event.target) + items.length + step) % items.length
      ].focus()
    }
  })
  bar.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) {
      close()
      previous = null
    }
  })
}
