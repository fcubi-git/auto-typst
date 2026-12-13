export function layout(onPreview) {
  const grid = document.querySelector('main')
  const panels = [...grid.querySelectorAll('section')]
  const weights = [18, 44, 42, 28]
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
  }
  buttons.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        if (!panels[i].hidden && panels.filter((p) => !p.hidden).length === 1)
          return
        panels[i].hidden = !panels[i].hidden
        update()
        if (i === 2) onPreview()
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
      if (e.ctrlKey && e.key === '\\') {
        e.preventDefault()
        e.stopPropagation()
        buttons[2].click()
      }
    },
    true,
  )
  if (innerWidth < 750) panels[0].hidden = panels[2].hidden = true
  update()
}
