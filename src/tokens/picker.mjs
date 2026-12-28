import { catalog, defaultStyle } from './catalog.mjs'
import { styleOf } from './preferences.mjs'

export function tokenPicker({ tr, button, el, get, save }) {
  const root = el('section', '', 'token-picker dial')
  const head = el('div', '', 'dial-head')
  const owners = el('select')
  owners.setAttribute('aria-label', tr('设置对象', 'Apply to'))
  head.append(el('span', tr('助手小人', 'Helper figures')), owners)
  const grid = el('div', '', 'token-options')
  const note = el('small')
  note.setAttribute('role', 'status')
  const alt = button('', () => pick(owners.value ? '' : 'each'), 'token-mode')
  const nameOf = (id) => {
    const { name, en } = catalog.get(id)
    return tr(name, en)
  }
  for (const id of catalog.keys()) {
    const tile = button('', () => pick(id))
    tile.dataset.style = id
    const img = el('img')
    img.src = new URL('./' + id + '.webp', import.meta.url).href
    img.width = img.height = 34
    img.alt = ''
    tile.append(img, el('span', nameOf(id)))
    grid.append(tile)
  }
  root.append(head, grid, alt, note)
  let key = ''
  function sync() {
    const snapshot = get()
    const bots = snapshot.people.filter((p) => p.kind === 'bot')
    const next = JSON.stringify(bots.map((p) => [p.id, p.name]))
    if (next !== key) {
      key = next
      const before = owners.value
      owners.replaceChildren(
        new Option(tr('全局默认', 'Global default'), ''),
        ...bots.map((p) => new Option(p.name, p.id)),
      )
      if (bots.some((b) => b.id === before)) owners.value = before
    }
    const prefs = snapshot.tokens,
      owner = owners.value
    const mode = owner ? prefs?.byBot?.[owner] : (prefs?.all ?? defaultStyle)
    for (const tile of grid.children)
      tile.setAttribute('aria-pressed', String(mode === tile.dataset.style))
    alt.textContent = owner ? tr('跟随全局', 'Use global default') : tr('每人一款', 'One per Bot')
    alt.setAttribute('aria-pressed', String(owner ? !mode : mode === 'each'))
    note.textContent = owner
      ? tr('当前使用', 'Current') + ' · ' + nameOf(styleOf(prefs, owner))
      : tr('单独设置的 Bot 保留自己的款式', 'Individual choices take priority')
  }
  async function pick(style) {
    if (root.inert) return
    root.inert = true
    try {
      await save({ owner: owners.value, style })
      sync()
    } catch {
      note.textContent = tr('保存失败，请再试一次', 'Could not save. Try again.')
    } finally {
      root.inert = false
    }
  }
  owners.onchange = sync
  root.sync = sync
  sync()
  return root
}

export function installStandPicker(config) {
  const { el, button, tr } = config
  const tabs = document.querySelector('#plinth .catalogs')
  const open = button(tr('助手小人', 'Helper figures'), () => {
    const dialog = el('dialog', '', 'token-dialog')
    const close = button(tr('完成', 'Done'), () => dialog.close())
    dialog.setAttribute('aria-label', open.textContent)
    dialog.append(tokenPicker(config), close)
    dialog.onkeydown = (e) => e.stopPropagation()
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  })
  tabs.append(open)
}
