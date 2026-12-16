import { menus } from './menus.js'
export function layout(onPreview, ui) {
  menus(ui)
  const grid = document.querySelector('main')
  // A hidden track must not move its neighbours into a zero-width column.
  Array.from(grid.children).forEach((el, i) => {
    el.style.gridColumn = String(i + 1)
    el.style.gridRow = '1'
  })
  const panels = [...grid.querySelectorAll('section')]
  const weights = [17, 44, 46, 30]
  const narrow = matchMedia('(max-width:750px)')
  const buttons = [...document.querySelectorAll('[data-panel]')]
  function update() {
    const tracks = []
    panels.forEach((panel, i) => {
      buttons[i].setAttribute('aria-pressed', !panel.hidden)
      tracks.push(panel.hidden ? '0px' : weights[i] + 'fr')
      if (i < 3)
        tracks.push(
          !panel.hidden && panels.slice(i + 1).some((p) => !p.hidden)
            ? '5px'
            : '0px',
        )
    })
    const active = panels
      .filter((p) => !p.hidden)
      .map((p) => p.id)
      .join(' ')
    for (const view of views)
      view.setAttribute('aria-pressed', view.dataset.view === active)
    grid.style.gridTemplateColumns = tracks.join(' ')
  }
  const views = [...document.querySelectorAll('[data-view]')]
  function show(ids) {
    const wasHidden = panels[2].hidden
    panels.forEach((panel) => (panel.hidden = !ids.includes(panel.id)))
    update()
    if (wasHidden !== panels[2].hidden) onPreview()
  }
  for (const view of views)
    view.onclick = () => show(view.dataset.view.split(' '))
  const exit = document.getElementById('exit-focus')
  let previous
  document.getElementById('focus-mode').onclick = () => {
    previous = panels.filter((panel) => !panel.hidden).map((panel) => panel.id)
    document.body.classList.add('concentrate')
    exit.hidden = false
    show(['workspace'])
    ui.editor.focus()
  }
  exit.onclick = () => {
    document.body.classList.remove('concentrate')
    exit.hidden = true
    show(previous)
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !exit.hidden &&
        e.key === 'Escape' &&
        !document.querySelector('dialog[open], .find-widget.visible')
      )
        exit.click()
    },
    true,
  )
  buttons.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        if (!panels[i].hidden && panels.filter((p) => !p.hidden).length === 1)
          return
        const wasHidden = panels[2].hidden
        if (narrow.matches) panels.forEach((p, k) => (p.hidden = k !== i))
        else panels[i].hidden = !panels[i].hidden
        update()
        if (wasHidden !== panels[2].hidden) onPreview()
      }),
  )
  grid.querySelectorAll('.split').forEach((bar, i) => {
    bar.onpointerdown = (event) => {
      const j = panels.findIndex((p, k) => k > i && !p.hidden)
      const width = panels[i].offsetWidth
      const total = width + panels[j].offsetWidth
      const sum = weights[i] + weights[j]
      bar.setPointerCapture(event.pointerId)
      bar.onpointermove = (move) => {
        weights[i] =
          sum *
          Math.min(
            0.85,
            Math.max(0.15, (width + move.clientX - event.clientX) / total),
          )
        weights[j] = sum - weights[i]
        update()
      }
      bar.onlostpointercapture = () => (bar.onpointermove = null)
    }
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (exit.hidden && e.ctrlKey && e.key === '\\') {
        e.preventDefault()
        e.stopPropagation()
        buttons[2].click()
      }
    },
    true,
  )
  function adapt() {
    for (const view of views)
      view.hidden = narrow.matches && view.dataset.view.includes(' ')
    if (!exit.hidden) {
      previous = narrow.matches ? ['workspace'] : ['tree', 'workspace', 'right']
      return
    }
    panels[0].hidden = panels[2].hidden = narrow.matches
    panels[1].hidden = false
    panels[3].hidden = true
    update()
  }
  narrow.onchange = () => {
    adapt()
    onPreview()
  }
  adapt()
}
