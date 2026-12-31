// One answer per resident, independent of desks, cameras, routes or frame rate.
import { tr } from './language.mjs'
export const minute = 60_000
export const stops = ['cafeSeat', 'fishingSpot', 'kayakRail', 'seawall', 'gangway']
// Desk signs, house visits and the roster all read this same live label.
const shows = new Map([
  ['newyear', ['看跨年烟花', 'Watching fireworks']],
  ['christmas', ['看极光雪橇', 'Watching the sleigh']],
  ['halloween', ['看幽灵帆船', 'Watching the ghost ship']],
  ['cny', ['看舞龙游海', 'Watching the dragon']],
])
let porch
export function setPorchFestival(festival) {
  porch = shows.get(festival)
}
export const places = {
  get cafeSeat() { return tr('喝咖啡', 'Coffee break') },
  get fishingSpot() { return tr('钓鱼中', 'Fishing') },
  get kayakRail() { return tr('玩皮划艇', 'Kayaking') },
  get seawall() { return tr('看海', 'Watching the sea') },
  get gangway() { return tr('散步', 'Taking a walk') },
  get tv() { return tr('在家', 'Home') },
  get sleep() { return tr('睡觉中', 'Sleeping') },
  get porch() { return porch ? tr(...porch) : tr('在门口看演出', 'Watching the show') },
  get paused() { return tr('暂停中', 'Paused') },
}

function confirmedDuty(p) {
  if (p.offline || p.lost) return 'absent'
  if (p.paused) return 'paused'
  if (p.asks > 0) return 'review'
  if (p.busy) return 'working'
  if (p.waitingHelpers > 0) return 'helpers'
  if (p.waiting || p.failed) return 'hold'
  return 'idle'
}
export function duty(p) {
  if (p.unknown) return 'absent'
  const state = confirmedDuty(p)
  return state === 'idle' && p.askUnknown ? 'hold' : state
}
export function elapsed(p, now) {
  const at = p.idleSince
  return duty(p) === 'idle' && Number.isSafeInteger(at) && at > 0 && at <= now ? now - at : null
}

export function idleText(p, now = Date.now()) {
  const age = elapsed(p, now)
  if (age === null) return ''
  const m = Math.floor(age / minute)
  if (tr(false,true)) {
    const span = m < 1 ? '<1 min' : m < 60 ? m+' min' : Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')
    return p.observed ? (m ? 'Observed idle for '+span : '') : 'Idle for '+span
  }
  const time =
    m < 1
      ? '不足 1 分钟'
      : m < 60
        ? m + ' 分钟'
        : Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + (m % 60) + ' 分钟' : '')
  return p.observed ? (m ? '已观察空闲 ' + time : '') : '空闲 ' + time
}

// Remote feeds don't contain start times. Count only unbroken, observed idle
// samples. Never put this estimate in storage or send it back to the server.
export function observations() {
  let last = 0,
    starts = new Map()
  return (people, now) => {
    if (now < last || now - last > 15000) starts.clear()
    last = now
    const next = new Map()
    const rows = people.map((p) => {
      if (p.kind !== 'bot' || duty(p) !== 'idle') return p
      const idleSince = starts.get(p.id) ?? now
      next.set(p.id, idleSince)
      return { ...p, idleSince, observed: true }
    })
    starts = next
    return rows
  }
}

export function whereabouts(people, { now, night = false, previous = new Map(), stayUntil = 0 }) {
  const result = new Map(),
    open = new Set(stops),
    visitors = []
  for (const p of people) {
    if (p.kind !== 'bot') continue
    const age = elapsed(p, now)
    let why = confirmedDuty(p),
      where = why === 'paused' ? 'paused' : 'office'
    const last = previous.get(p.id)
    // Keep the destination, never infer idle time or eligibility from a missed poll.
    if (why === 'idle' && (p.unknown || p.askUnknown)) {
      if (now >= stayUntil && last && last.where !== 'office' && last.where !== 'paused') {
        open.delete(last.where)
        result.set(p.id, { ...last, why: 'uncertain', age: null })
        continue
      }
      why = duty(p)
    }
    if (age != null && now >= stayUntil) {
      // Observation-only feeds restart their idle clock after a gap.
      const resting = last?.resting || (p.observed && last?.why === 'uncertain')
      if ((night && age >= 30 * minute) || age >= 4 * 60 * minute) where = 'sleep'
      else if (resting && (age < 60 * minute || (p.observed && last.where === 'sleep'))) {
        open.delete(last.where)
        result.set(p.id, { where: last.where, why, age, resting: true })
        continue
      } else if (age >= 60 * minute) where = 'tv'
      else if (age >= 10 * minute) visitors.push(p.id)
    }
    result.set(p.id, { where, why, age })
  }
  // Each of these five places has one physical seat. Retain occupied seats
  // before assigning arrivals, even if the feed was reordered or filtered.
  for (const id of visitors) {
    const seat = previous.get(id)?.where
    if (open.delete(seat)) result.get(id).where = seat
  }
  for (const id of visitors) {
    const row = result.get(id)
    if (row.where !== 'office') continue
    const seat = open.values().next().value
    if (seat) {
      row.where = seat
      open.delete(seat)
    } else row.why = 'full'
  }
  return result
}
