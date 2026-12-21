import { locale, t } from '../i18n.js'
import { projectInfo } from '../github/projects.js'

const $ = (selector) => document.querySelector(selector)
function element(tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
export function setupLibrary(project, reload) {
  const dialog = $('#library')
  const container = $('#project-list')
  const error = $('#library .error')
  const date = new Intl.DateTimeFormat(
    locale === 'va' ? 'ca-ES-valencia' : locale,
    { dateStyle: 'medium', timeStyle: 'short' },
  )
  function current() {
    $('#current-project').title = $('#current-project').textContent =
      project.title
    document.title = project.title + ' · Auto Typst'
  }
  current()
  const run = (fn) => async () => {
    error.textContent = ''
    try {
      await fn()
    } catch (e) {
      error.textContent = e.message
    }
  }
  const filter = $('#filter-projects')
  filter.oninput = () => {
    const needle = filter.value.trim().toLowerCase()
    for (const row of container.children)
      row.hidden = !row.firstChild.textContent.toLowerCase().includes(needle)
  }
  async function refresh() {
    container.replaceChildren()
    await project.flush()
    const rows = []
    for (const { id, title } of await project.list()) {
      const { status, modified, target } = await projectInfo(project, id)
      const row = document.createElement('article')
      const details = document.createElement('div')
      const label = element(
        'span',
        t(
          {
            local: 'Solo local',
            saved: 'Guardado en GitHub',
            pending: 'Cambios pendientes',
          }[status],
        ),
      )
      label.className = status
      const meta = element('small', date.format(modified) + ' · ')
      meta.append(label)
      details.append(element('strong', title), meta)
      if (target)
        details.append(
          element(
            'small',
            [target.repo, target.branch, target.folder].join(' / '),
          ),
        )
      const rename = element('button', t('Renombrar'))
      rename.onclick = run(async () => {
        let input = details.querySelector('input')
        if (!input) {
          input = document.createElement('input')
          input.value = title
          input.maxLength = 120
          input.setAttribute('aria-label', t('Nombre del proyecto'))
          input.onkeydown = (e) => {
            if (e.key === 'Enter') rename.click()
          }
          details.firstChild.replaceWith(input)
          rename.textContent = t('Guardar')
          input.select()
          return
        }
        const value = input.value.trim()
        await project.rename(id, value)
        if (id === project.id) {
          project.title = value
          current()
        }
        await refresh()
      })
      const open = element('button', t(id === project.id ? 'Actual' : 'Abrir'))
      open.disabled = id === project.id
      open.className = 'primary'
      open.onclick = run(async () => {
        await project.replace(null, null, id)
        reload()
      })
      row.append(details, rename, open)
      rows.push({ row, modified })
    }
    container.replaceChildren(
      ...rows.sort((a, b) => b.modified - a.modified).map((r) => r.row),
    )
  }
  $('#projects').onclick = run(async () => {
    filter.value = ''
    dialog.showModal()
    filter.focus()
    await refresh()
    filter.oninput()
  })
}
