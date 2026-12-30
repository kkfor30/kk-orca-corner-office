import { slots, slotNotes } from '../registry.mjs'
import { fixedStyles, pets, partners, catalog, tokenURL, tokenLabels, autoNote } from './catalog.mjs'
import { automaticStyle, savedStyle, styleOf } from './preferences.mjs'

export function tokenPicker({ tr, button, el, get, save, fixedOwner }) {
  const root = el('section', '', 'token-picker dial')
  const head = el('div', '', 'dial-head')
  const owners = el('select')
  owners.setAttribute('aria-label', tr('设置对象', 'Apply to'))
  head.append(el('span', tr(...slots[1])), owners)
  const animals = el('div', '', 'token-options'), pals = el('div', '', 'token-options'), grid = el('div', '', 'token-options')
  const note = el('small')
  note.setAttribute('role', 'status')
  const alt = button('', () => pick('each'), 'token-mode')
  const auto = button(tr('自动按引擎', 'Auto by engine'), () =>
    pick(automaticStyle(get().tokens, fixedOwner || owners.value)), 'token-mode')
  const nameOf = (id) => {
    if (id === 'auto') return tr('自动按引擎', 'Auto by engine')
    const { name, en } = fixedStyles.get(id)
    return tr(name, en)
  }
  for (const id of fixedStyles.keys()) {
    const tile = button('', () => pick(id))
    tile.dataset.style = id
    const img = el('img')
    img.src = tokenURL(id)
    img.width = img.height = 34
    img.alt = ''
    tile.append(img, el('span', nameOf(id)))
    const pet = pets.get(id)
    if (pet) {
      tile.append(el('b', pet.engine, 'engine-label'))
      tile.title = nameOf(id) + ' · ' + pet.engine
    }
    const section = pet ? animals : partners.has(id) ? pals : grid
    section.append(tile)
  }
  if (fixedOwner) root.classList.add('personal-tokens')
  else root.append(head, el('small', tr(...slotNotes[1])))
  const heading = (key, count) => el('h3', tr(...tokenLabels[key]) + (count ? ' · ' + count : ''))
  const reset = button(tr('恢复跟随全局', 'Use global default'), () => pick(''), 'token-mode')
  const status = el('div', '', 'token-status')
  let previous
  const undo = button(tr('撤销', 'Undo'), () => pick(previous.style, true), 'token-mode undo')
  status.append(note, reset, undo)
  auto.append(el('span', tr(...autoNote)))
  root.append(status, heading('auto'), auto, heading('pets', pets.size), animals, heading('partners', partners.size), pals,
    heading('tokens', catalog.size), alt, grid)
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
        ...bots.map((p, i) => new Option(p.name + (bots.some(q => q !== p && q.name === p.name) ? ' · ' + (i+1) : ''), p.id)),
      )
      if (bots.some((b) => b.id === before)) owners.value = before
    }
    const prefs = snapshot.tokens,
      owner = fixedOwner || owners.value
    const mode = savedStyle(prefs, owner)
    if (previous?.owner !== owner || previous?.result !== mode) previous = null
    undo.hidden = !previous
    reset.hidden = !owner || !prefs?.byBot?.[owner]
    auto.firstChild.textContent = owner || mode !== 'auto' ? tr('恢复自动（按引擎）', 'Auto by engine') : nameOf('auto')
    alt.hidden = !!owner
    auto.setAttribute('aria-pressed', String((mode || savedStyle(prefs)) === 'auto'))
    for (const tile of root.querySelectorAll('[data-style]'))
      tile.setAttribute('aria-pressed', String(mode === tile.dataset.style))
    alt.textContent = tr('按 Bot 分配', 'One per Bot')
    alt.setAttribute('aria-pressed', String(mode === 'each'))
    const effective = styleOf(prefs, owner)
    note.textContent = owner
      ? (mode ? tr('本 Bot 专属：','Bot override: ') : tr('跟随全局：','Global default: ')) + nameOf(effective)
      : tr('单独设置的 Bot 保留自己的款式', 'Individual choices take priority')
  }
  async function pick(style, reverting = false) {
    if (root.inert) return
    root.inert = true
    const owner = fixedOwner || owners.value
    const before = savedStyle(get().tokens, owner)
    try {
      await save({ owner, style })
      previous = reverting || before === style ? null : { owner, style: before, result: style }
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
