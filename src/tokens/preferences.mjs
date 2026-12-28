import { catalog, defaultStyle } from './catalog.mjs'
import { hash } from './roster.mjs'

const ids = [...catalog.keys()]
export function styleOf(prefs, owner) {
  const selected = prefs?.byBot?.[owner]
  if (catalog.has(selected)) return selected
  if (prefs?.all === 'each') return ids[hash(owner) % ids.length]
  return catalog.has(prefs?.all) ? prefs.all : defaultStyle
}
export function change(prefs, { owner, style }, people) {
  if (!owner && (catalog.has(style) || style === 'each')) return { ...prefs, all: style }
  if (
    owner &&
    people?.some((p) => p.kind === 'bot' && p.id === owner) &&
    (style === '' || catalog.has(style))
  ) {
    const byBot = { ...prefs?.byBot, [owner]: style }
    if (!style) delete byBot[owner]
    return { ...prefs, byBot }
  }
  throw Error('Invalid token selection')
}
