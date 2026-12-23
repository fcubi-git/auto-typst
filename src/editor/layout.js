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
    grid.style.gridTemplateColumns = tracks.join(' ')
    grid.dispatchEvent(new Event('panels'))
  }
  const key = 'auto-typst.layout.v41'
  const visible = () => panels.filter((p) => !p.hidden).map((p) => p.id)
  function save() {
    if (!narrow.matches)
      localStorage.setItem(key, JSON.stringify({ ids: visible(), weights }))
  }
  function show(ids) {
    const wasHidden = panels[2].hidden
    panels.forEach((panel) => (panel.hidden = !ids.includes(panel.id)))
    update()
    if (wasHidden !== panels[2].hidden) onPreview()
  }
  let previous, beforeClick, maximized
  grid.addEventListener('maximize', ({ detail: id }) => {
    if (narrow.matches) return
    if (visible().length === 1) {
      show(previous?.length > 1 ? previous : panels.map((p) => p.id))
      previous = null
    } else {
      previous = visible()
      maximized = id
      show([id])
    }
    save()
  })
  buttons.forEach((btn, i) => {
    btn.onclick = (event) => {
      if (event.detail === 2 && !narrow.matches) {
        if (previous && maximized === panels[i].id) {
          show(previous)
          previous = null
        } else {
          previous = beforeClick
          maximized = panels[i].id
          show([maximized])
        }
      } else {
        beforeClick = visible()
        const id = panels[i].id
        if (narrow.matches) show([id])
        else if (panels[i].hidden) show([...beforeClick, id])
        else if (beforeClick.length > 1)
          show(beforeClick.filter((x) => x !== id))
      }
      save()
    }
  })
  window.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      previous &&
      visible().length === 1 &&
      visible()[0] === maximized &&
      !document.querySelector('dialog[open],:popover-open,.find-widget.visible')
    ) {
      show(previous)
      previous = null
      save()
    }
  })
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
      bar.onlostpointercapture = () => {
        bar.onpointermove = null
        save()
      }
    }
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey && e.key === '\\') {
        e.preventDefault()
        e.stopPropagation()
        buttons[2].click()
      }
    },
    true,
  )
  function adapt() {
    if (narrow.matches) return show(['workspace'])
    let stored
    try {
      stored = JSON.parse(localStorage.getItem(key))
    } catch {}
    if (stored?.weights?.length === 4 && stored.weights.every((n) => n > 0))
      weights.splice(0, 4, ...stored.weights)
    show(
      panels.some((p) => stored?.ids?.includes(p.id))
        ? stored.ids
        : ['tree', 'workspace', 'right'],
    )
  }
  narrow.onchange = () => {
    adapt()
    onPreview()
  }
  adapt()
}
