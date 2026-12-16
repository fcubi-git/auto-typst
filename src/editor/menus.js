export function menus(ui) {
  const bar = document.getElementById('menus')
  const groups = [...bar.children]
  function close(except) {
    for (const group of groups) if (group !== except) group.open = false
    if (!groups[0].open) document.getElementById('new-project').open = false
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
  document.addEventListener('keydown', (event) => {
    const open = groups.find((group) => group.open)
    if (!open) return
    if (event.key === 'Escape') {
      close()
      open.firstElementChild.focus()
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
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) close()
  })
}
