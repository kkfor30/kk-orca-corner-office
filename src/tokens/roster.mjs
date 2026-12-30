import { engineKey, enginePets } from '../registry.mjs'
import { fixedStyles, defaultStyle } from './catalog.mjs'

export const sockets = 6
const priority = { ask: 0, failed: 1, busy: 2, done: 2 }
const colors = ['#8cdfed', '#ea91bf', '#bbaff7', '#8bf2cb', '#f4e992', '#89b8ff', '#ffa1a9', '#c4e99b']

export function hash(id) {
  let n = 0
  for (const c of id) n = (Math.imul(n, 31) + c.codePointAt(0)) >>> 0
  return n
}
function byTime(a, b) {
  return a.sent - b.sent || a.id.localeCompare(b.id)
}
function urgent(a, b) {
  return priority[a.tone] - priority[b.tone] || byTime(a, b)
}

export function seats(rows) {
  if (rows.length <= sockets) return { visible: rows, more: 0 }
  const groups = new Map()
  for (const row of [...rows].sort(urgent)) {
    if (!groups.has(row.owner)) groups.set(row.owner, { ...row, count: 0 })
    const group = groups.get(row.owner)
    // Keep the owner's original place in time, but don't signal a return
    // while another one of their helpers is still working.
    const mixed = group.style !== row.style
    if (group.tone === 'done' && row.tone === 'busy') Object.assign(group, row)
    if (mixed) group.style = defaultStyle
    group.count++
  }
  const visible = [...groups.values()].slice(0, groups.size > sockets ? sockets - 1 : sockets)
  return { visible, more: rows.length - visible.reduce((n, r) => n + r.count, 0) }
}

// Use the feed before onSite limits the number of animated people. State changes
// (including a question and its answer) must not reset the dispatch order.
export function ledger() {
  const sent = new Map()
  let active = [],
    owners = new Map()
  return {
    update(people, floor) {
      owners = new Map(
        floor.filter((p) => p.kind === 'bot' && !p.offline && !p.unknown).map((p) => [p.id, p]),
      )
      const shown = new Map(floor.map((p) => [p.id, p]))
      const ids = new Set()
      const now = Date.now()
      active = []
      for (const p of people) {
        if (
          p.kind !== 'agent' ||
          !p.owner ||
          p.offline ||
          p.unknown ||
          p.paused ||
          (p.finished && !p.failed) ||
          !(p.asks || p.failed || p.busy)
        )
          continue
        const bot = owners.get(p.owner)
        if (!bot || bot.host !== p.host) continue
        ids.add(p.id)
        const stamp = typeof p.dispatchedAt === 'string' ? Date.parse(p.dispatchedAt) : p.dispatchedAt
        const first = stamp || sent.get(p.id) || Number(p.stateStartedAt) || now
        sent.set(p.id, first)
        const face = shown.get(p.id)
        active.push({
          id: p.id,
          owner: p.owner,
          sent: first,
          name: face?.display || p.name,
          agent: p.agent,
          model: face?.model,
          tone: p.asks ? 'ask' : p.failed ? 'failed' : 'busy',
          activity: p.activity,
        })
      }
      for (const id of sent.keys()) if (!ids.has(id)) sent.delete(id)
    },
    rows(sure, landed, desks, seated = desks) {
      const badges = new Map(),
        taken = new Set()
      const bots = sure.filter((p) => owners.has(p.id)).sort((a, b) => a.id.localeCompare(b.id))
      for (const bot of bots) {
        const short = Array.from(bot.name.replace(/\s*负责人|\s+/g, '') || bot.name)
        let badge = short.slice(0, 2).join('')
        for (let i = 2; taken.has(badge); i++) badge = short[0] + i
        taken.add(badge)
        badges.set(bot.id, {
          badge,
          color: colors[hash(bot.id) % colors.length],
          desk: desks.get(bot.id) ?? -1,
          ownerName: bot.name,
          style: bot.tokenStyle,
        })
      }
      // A seated dispatch is still outstanding, even though it needs no standee.
      const outstanding = new Set(active.map((r) => r.id))
      const rows = active.filter((r) => badges.has(r.owner) && !seated.has(r.id))
      for (const s of landed)
        if (badges.has(s.owner) && !outstanding.has(s.id))
          rows.push({ ...s, tone: s.failed ? 'failed' : 'done', sent: s.sent || s.at })
      rows.sort(rows.length > sockets ? urgent : byTime)
      return rows.map(row => {
        const badge = badges.get(row.owner)
        const style = fixedStyles.has(badge.style) ? badge.style : enginePets.get(engineKey(row.agent)) ?? defaultStyle
        return { ...row, ...badge, style }
      })
    },
    sent: (id) => sent.get(id),
  }
}
