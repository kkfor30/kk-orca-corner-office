import { catalog, selectable } from './catalog.mjs'
import { hash } from './roster.mjs'

const ids = [...catalog.keys()]
// Only values accepted by change() may be written back by Undo. Old or
// missing overrides inherit, while an unknown global value means automatic.
export function savedStyle(prefs, owner) {
  if (owner) {
    const id = prefs?.byBot?.[owner]
    return selectable(id) ? id : ''
  }
  const id = prefs?.all
  return id === 'each' || selectable(id) ? id : 'auto'
}
export function automaticStyle(prefs, owner) {
  return owner && savedStyle(prefs) === 'auto' ? '' : 'auto'
}
export function styleOf(prefs, owner) {
  const id = savedStyle(prefs, owner) || savedStyle(prefs)
  return id === 'each' ? ids[hash(owner) % ids.length] : id
}
export function change(prefs, { owner, style }, people) {
  if (!owner && (selectable(style) || style === 'each')) return { ...prefs, all: style }
  if (
    owner &&
    people?.some((p) => p.kind === 'bot' && p.id === owner) &&
    (style === '' || selectable(style))
  ) {
    const byBot = { ...prefs?.byBot, [owner]: style }
    if (!style) delete byBot[owner]
    return { ...prefs, byBot }
  }
  throw Error('Invalid token selection')
}
