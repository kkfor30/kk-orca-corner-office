import { catalog, selectable } from './catalog.mjs'
import { hash } from './roster.mjs'
import { memberKey } from '../presence.mjs'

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
export function incompleteRoster(data) {
  return !!(data.pendingSources || data.partial || data.unavailable || data.lost?.length || data.unknownHosts?.length)
}
export function styleOf(prefs, owner) {
  const id = savedStyle(prefs, owner) || savedStyle(prefs)
  return id === 'each' ? ids[hash(owner) % ids.length] : id
}
export function change(prefs, { owner, style }, people) {
  if (!owner && (selectable(style) || style === 'each')) return { ...prefs, all: style }
  const p = owner && member(people,owner)
  if (p?.kind === 'bot' && (style === '' || selectable(style))) {
    const key = memberKey(p)
    if (Object.hasOwn(prefs?.byBot ?? {}, key)) owner = key
    const byBot = { ...prefs?.byBot, [owner]: style }
    if (!style && (owner === p.id || !byBot[p.id])) delete byBot[owner]
    return { ...prefs, byBot }
  }
  throw Error('Invalid token selection')
}

// A legacy bare key has no computer. Only use it after a complete,
// unambiguous reading, and never lend it to a different computer later.
export function memberPreferences() {
  const legacy = new Map()
  function observe(data) {
    if (incompleteRoster(data)) return
    const owners = new Map()
    for (const p of data.people) {
      if (!legacy.has(p.id)) owners.set(p.id, owners.has(p.id) ? null : memberKey(p))
    }
    for (const [id,key] of owners) legacy.set(id,key)
  }
  function look(p, settings) {
    const key = memberKey(p), known = legacy.get(p.id) === key
    const id = Object.hasOwn(settings.skins,key) ? key : known ? p.id : null
    return { skin:id && settings.skins[id] || '', pair:id ? settings.pairs?.[id] : undefined, legacy:known }
  }
  function tokens(prefs, people, fixedSingle = false) {
    if (!prefs?.byBot) return prefs
    const byBot = { ...prefs.byBot }
    for (const p of people) {
      const key = memberKey(p)
      if (fixedSingle && Object.hasOwn(byBot,key)) byBot[p.id] = byBot[key]
      else if (legacy.get(p.id) === key && byBot[p.id] && !Object.hasOwn(byBot,key)) byBot[key] = byBot[p.id]
    }
    return { ...prefs, byBot }
  }
  // The frame may only know a temporary look. Keep the actual previous
  // override here, including the difference between inheritance and a reset.
  // Publish one undo per member and kind only after the storage write succeeds.
  const history = new Map()
  function edit(settings, kind, input, people) {
    const skin = kind === 'skin'
    const target = skin ? input.id : input.owner
    if (!skin && !target) {
      if (input.undo !== undefined) throw Error('Missing owner')
      return { patch:{tokens:change(settings.tokens,input,people)} }
    }
    const key = memberKey(member(people,target))
    const slot = kind + key
    const values = skin ? settings.skins : settings.tokens?.byBot ?? {}
    const patch = skin ? {skins:{...values},pairs:{...settings.pairs}} : {}
    if (input.undo !== undefined) {
      const prior = history.get(slot)
      if (!prior || prior.ticket !== input.undo) throw Error('Selection changed')
      const restore = (map, value) => {
        if (value === undefined) delete map[prior.id]
        else map[prior.id] = value
      }
      if (!skin) patch.tokens = {...settings.tokens,byBot:{...values}}
      restore(skin ? patch.skins : patch.tokens.byBot, prior.value)
      if (skin) restore(patch.pairs, prior.pair)
      return { patch, commit() { history.delete(slot) } }
    }
    const id = Object.hasOwn(values,key) ? key : target
    const ticket = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const prior = {ticket,id,skin,value:values[id],pair:patch.pairs?.[id]}
    if (skin) dress(patch,input,people)
    else patch.tokens = change(settings.tokens,input,people)
    return { patch, commit() { history.set(slot,prior); return ticket } }
  }
  // Standalone previews can share browser storage but not an undo history.
  function sync(settings, next) {
    for (const [slot,{skin,id}] of history) {
      const changed = skin ? settings.skins[id] !== next.skins[id] || settings.pairs[id] !== next.pairs[id]
        : settings.tokens?.byBot?.[id] !== next.tokens?.byBot?.[id]
      if (changed) history.delete(slot)
    }
    Object.assign(settings,next)
  }
  return { observe, look, tokens, edit, sync }
}

function member(people, id) {
  const matches = people?.filter(p => p.id === id || memberKey(p) === id)
  if (matches?.length !== 1) throw Error('Unknown member')
  return matches[0]
}

// An empty scoped override masks a previous bare choice on reset. Leave
// the unowned preference untouched, including for other installations.
export function dress(settings, { id, skin, pair }, people) {
  const p = member(people,id)
  const key = memberKey(p)
  if (Object.hasOwn(settings.skins,key)) id = key
  if (skin || id !== p.id && settings.skins[p.id]) settings.skins[id] = skin
  else delete settings.skins[id]
  if (skin && pair) settings.pairs[id] = pair
  else delete settings.pairs[id]
}
