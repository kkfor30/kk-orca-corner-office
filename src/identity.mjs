// Who wears which figure. Three sources, strongest first: what somebody picked in the
// wardrobe, what the settings name, and an allotment that stays the same from then on.
import { pets, partners } from './tokens/catalog.mjs'
import { styleOf } from './tokens/preferences.mjs'
import { decks, house, named } from './house.mjs'
import { engineKey, enginePets, hash, selectedSkin, figureWarnings } from './registry.mjs'

export const helperFigure = id => pets.has(id) || partners.has(id)
let skills = {}, keyOf = new Map(), pool = []
/** bot id → [figure, storey]. The host keeps a copy, so a restart changes nobody. */
export const memory = new Map()
// A connecting or offline roster needs figures for display only. Start each
// such pass from the last complete allocation, never from another preview.
let displayed = memory
const restored = new Set()
export function learn(manifest, kept = {}) {
  house.figureNotes = figureWarnings(house.members, manifest)
  skills = manifest.skills
  keyOf = new Map(Object.entries(skills).map(([key, s]) => [s.lead, key]))
  // Figures come in tiers, pack by pack: the first pack is used up before the second.
  const tier = new Map((manifest.packs ?? []).map((p, i) => [p.id, i]))
  pool = manifest.models.filter((m) => m.auto && m.collection !== 'buddy' && keyOf.has(m.id)).map((m) => ({ id: m.id, tier: tier.get(m.pack) ?? 0 }))
  displayed = memory
  memory.clear()
  restored.clear()
  restoreCast(kept)
}
// The catalogue can finish before the first successful host read.
export function restoreCast(kept) {
  if (!kept || memory.size) return
  for (const [id, v] of Object.entries(kept)) if (Array.isArray(v)) memory.set(id, [String(v[0] ?? ''), v[1] === 2 ? 2 : 1])
  for (const id of memory.keys()) restored.add(id)
}
/** The part of a skin or a setting that names a whole figure with a skill of its own. */
const lead = (id) => (keyOf.has(id) ? id : '')

/** Give every new bot a figure and a storey nobody else has. True when something changed. */
export function allot(people, temporary = false) {
  displayed = temporary ? new Map(memory) : memory
  const bots = people.filter((p) => p.kind === 'bot').sort((a, b) => (a.id < b.id ? -1 : 1))
  const taken = new Map(), load = [0, 0]
  const use = (id) => id && taken.set(id, (taken.get(id) ?? 0) + 1)
  let changed = false
  // A partial roster may have issued a temporary figure. Only a confirmed
  // legacy owner can reclaim it, and an explicit scoped choice always wins.
  for (const p of bots) {
    if (p.legacy && p.sourceId !== p.id && restored.has(p.sourceId) && !restored.has(p.id)) {
      displayed.set(p.id, memory.get(p.sourceId))
      if (!temporary) {
        restored.delete(p.sourceId)
        restored.add(p.id)
        changed = true
      }
    }
  }
  const open = [], most = Math.max(1, Math.ceil(bots.length / Math.max(1, pool.length)))
  for (const p of bots) use(lead(named(p)))
  // A figure from the settings is not shared. One picked by hand may be, so a change of
  // outfit across the room leaves the others as they were.
  // A returning computer keeps its saved figure ahead of a newer allocation.
  const priority = bots.toSorted((a, b) => Number(restored.has(b.id)) - Number(restored.has(a.id)))
  for (const p of priority) {
    const [figure] = displayed.get(p.id) ?? []
    if (lead(named(p))) continue
    if (pool.some((f) => f.id === figure) && (taken.get(figure) ?? 0) < most) use(figure)
    else open.push(p)
  }
  for (const p of bots) if (!lead(named(p)) && !house.fixedRoles) use(lead(p.skin))
  const chosen = new Map()
  for (const p of open) {
    if (!pool.length) break
    const least = Math.min(...pool.map((f) => taken.get(f.id) ?? 0))
    const free = pool.filter((f) => (taken.get(f.id) ?? 0) === least), first = Math.min(...free.map((f) => f.tier))
    const best = free.filter((f) => f.tier === first).map((f) => [hash(p.id + '\n' + f.id), f.id]).sort((a, b) => b[0] - a[0])[0][1]
    chosen.set(p.id, best)
    use(best)
  }
  // Storeys fill evenly, and a bot that has one keeps it.
  const storey = (p) => house.mixedSeats?.get(p.id) || house.computers.find((c) => c.name === p.computer)?.floor || 0
  for (const p of bots) if (storey(p) || displayed.has(p.id)) load[(storey(p) || displayed.get(p.id)[1]) - 1]++
  for (const p of bots) {
    const old = displayed.get(p.id)
    let floor = storey(p) || old?.[1]
    if (!floor) load[(floor = load[1] < load[0] ? 2 : 1) - 1]++
    const figure = chosen.get(p.id) ?? old?.[0] ?? ''
    if (!figure && storey(p)) continue
    if (!temporary && old && helperFigure(old[0]) && old[0] !== figure && !p.skin && !named(p)) {
      house.figureNotes.push({
        zh: `旧分配的助手形象「${old[0]}」已换成主角。可在换装的「子 Worker 形象」中选择该助手。`,
        en: `The old automatic helper ${old[0]} was replaced by a main figure. Choose it in the Worker tab.`,
      })
    }
    if (!old || old[0] !== figure || old[1] !== floor) {
      displayed.set(p.id, [figure, floor])
      changed = true
    }
  }
  return !temporary && changed
}
/** The deck somebody works on. Helpers sit with whoever sent them. */
export function deckOf(p) {
  const own = house.computers.find((c) => c.name === p.computer)?.floor
  const floor = own || house.mixedSeats?.get(p.kind === "agent" ? p.owner : p.id) || displayed.get(p.kind === 'agent' ? p.owner : p.id)?.[1] || (hash(p.id) % 2) + 1
  return decks[floor - 1].id
}

/** The key into `manifest.skills`, 'pod' for a helper, '' for somebody without a skill. */
export function identity(p) {
  if (p.kind === 'agent') return 'pod'
  if (p.kind !== 'bot') return ''
  const said = keyOf.get(named(p))
  if (house.fixedRoles) return said ?? ''
  return keyOf.get(p.skin) ?? (p.skin ? keyOf.get(p.pair) : undefined) ?? said ?? keyOf.get(displayed.get(p.id)?.[0]) ?? ''
}
// Ownership is the Orca parent id. A display name or an engine name is never enough.
export function familyOf(p, people, models) {
  const resident = p.kind === 'agent' ? people.find((b) => b.kind === 'bot' && b.id === p.owner) : p
  const skill = resident && skills[identity(resident)]
  return (skill && models.find((m) => m.id === skill.lead)) ?? null
}
export function outfit(p, people, models, tokens) {
  if (p.kind === 'agent' && p.owner) {
    const style = styleOf(tokens, p.owner)
    if (helperFigure(style) && selectedSkin(models, style)) return style
  }
  if (p.skin && selectedSkin(models, p.skin)) return p.skin
  if(p.kind==='agent'){
    const explicit = selectedSkin(models, p.look)
    if (explicit) return explicit.id
    const key = engineKey(p.agent)
    if (enginePets.has(key)) {
      const pet = models.find(m => m.agent === key) ?? selectedSkin(models, enginePets.get(key))
      if (pet) return pet.id
    }
    const owner=people.find(other=>other.kind==='bot'&&other.id===p.owner)
    const custom=selectedSkin(models,owner?.skin)
    if(custom?.personal && models.some(m=>m.id===custom.partner&&m.junior))return custom.partner
  }
  if (p.kind === 'bot') {
    const look = selectedSkin(models, named(p))
    // As with an old manual pick, keep wearing a configured helper even if
    // it has no lead skill. Never put it in the automatic or main picker pool.
    if (helperFigure(look?.id) || (!house.fixedRoles && look?.pack === 'roles')) return look.id
  }
  const parent = familyOf(p, people, models)
  if (parent) return p.kind === 'agent' ? skills[parent.role].helper : parent.id
  return named(p) || p.look || ''
}
