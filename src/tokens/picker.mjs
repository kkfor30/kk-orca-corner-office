import { slots } from '../registry.mjs'
import { fixedStyles, pets, partners, tokenURL, tokenLabels } from './catalog.mjs'
import { automaticStyle, incompleteRoster, savedStyle, styleOf } from './preferences.mjs'

export function tokenPicker({ tr, button, el, get, save, fixedOwner }, selection) {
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
    pick(automaticStyle(get().tokens, fixedOwner || owners.value)), 'token-mode token-auto')
  const nameOf = (id) => {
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
    if (pet) tile.append(el('b', pet.engine, 'engine-label'))
    const section = pet ? animals : partners.has(id) ? pals : grid
    section.append(tile)
  }
  if (fixedOwner) root.classList.add('personal-tokens')
  else root.append(head)
  const heading = key => el('h3', tr(...tokenLabels[key]))
  const reset = button(tr('恢复跟随全局', 'Use global default'), () => pick(''), 'token-mode')
  const status = el('div', '', 'token-status')
  // Relabelling the open menu must not change who the next click dresses.
  let previous = selection?.previous
  root.selection = () => ({ owner: owners.value, previous })
  const undo = button(tr('撤销', 'Undo'), () => previous && pick(previous.style, true), 'token-mode undo')
  status.append(note, reset, undo)
  root.append(status, auto, heading('pets'), animals, heading('partners'), pals, heading('tokens'), alt, grid)
  let key = ''
  // A hidden legacy override may return when the other computer connects.
  const pendingDefault = (snapshot, owner) => owner && incompleteRoster(snapshot) &&
    !Object.hasOwn(snapshot.tokens?.byBot ?? {},owner)
  function sync() {
    const snapshot = get()
    const bots = snapshot.people.filter((p) => p.kind === 'bot')
    const next = JSON.stringify(bots.map((p) => [p.id, p.name]))
    if (next !== key) {
      const before = key ? owners.value : selection?.owner
      key = next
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
    reset.hidden = !owner || !mode && !pendingDefault(snapshot,owner)
    alt.hidden = !!owner
    auto.setAttribute('aria-pressed', String((mode || savedStyle(prefs)) === 'auto'))
    for (const tile of root.querySelectorAll('[data-style]'))
      tile.setAttribute('aria-pressed', String(mode === tile.dataset.style))
    alt.textContent = tr('按 Bot 分配', 'One per Bot')
    alt.setAttribute('aria-pressed', String(mode === 'each'))
    note.hidden = !owner
    if (owner) {
      const effective = styleOf(prefs, owner)
      note.textContent = mode ? tr('专属','Override') : tr('跟随全局','Global default') +
        (effective === 'auto' ? '' : ' · ' + nameOf(effective))
    }
  }
  async function pick(style, reverting = false) {
    if (root.inert) return
    const owner = fixedOwner || owners.value
    const snapshot = get()
    const before = savedStyle(snapshot.tokens, owner)
    if (reverting && previous?.owner !== owner) return
    if (!reverting && before === style && (style || !pendingDefault(snapshot,owner))) return
    root.inert = true
    try {
      const undo = reverting && previous.undo
      const ticket = await save({ owner, style, ...(undo && {undo}) })
      previous = reverting ? null : { owner, style: before, result: style, undo:ticket }
      sync()
    } catch {
      note.hidden = false
      note.textContent = tr('保存失败，请重试', 'Save failed. Try again.')
    } finally {
      root.inert = false
    }
  }
  owners.onchange = sync
  root.sync = sync
  sync()
  return root
}
