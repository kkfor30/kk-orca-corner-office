// What time, season and holiday it is, from the local clock alone. Pure data.
export const TIMES = ['auto', 'day', 'dusk', 'night']
export const SHAPES = ['auto', 'landscape', 'square', 'portrait']
export const SEASONS = ['auto', 'spring', 'summer', 'autumn', 'winter']
export const FESTIVALS = ['auto', 'newyear', 'christmas', 'cny', 'halloween', 'off']
export const defaults = { time: 'auto', season: 'auto', festival: 'auto', shape: 'auto' }
const options = { time: TIMES, season: SEASONS, festival: FESTIVALS, shape: SHAPES }

/** Keep valid choices only. Anything else falls back to automatic. */
export function tidy(prefs) {
  return Object.fromEntries(
    Object.entries(options).map(([k, list]) => [k, list.includes(prefs?.[k]) ? prefs[k] : 'auto']),
  )
}
// An older panel may have persisted a manual season. Keep explicit inputs to
// moment() for capture fixtures, but don't revive that choice on startup.
export const savedScene = prefs => ({ ...tidy(prefs), season:'auto' })
export function valid(patch) {
  const entries = patch && typeof patch === 'object' ? Object.entries(patch) : []
  return (
    entries.length > 0 && entries.every(([k, v]) => Object.hasOwn(options, k) && options[k].includes(v))
  )
}

// Light holds for a while in each part of the day and drifts in between.
const day = [
  [0, 'night'],
  [5.5, 'night'],
  [7, 'morning'],
  [10.5, 'morning'],
  [13, 'afternoon'],
  [15.5, 'afternoon'],
  [17.2, 'dusk'],
  [18.6, 'dusk'],
  [19.8, 'night'],
  [24, 'night'],
]
export function daylight(date) {
  const hour = date.getHours() + date.getMinutes() / 60
  const i = day.findIndex(([h]) => hour < h)
  const [[h0, from], [h1, to]] = [day[i - 1], day[i]]
  const k = from === to ? 0 : (hour - h0) / (h1 - h0)
  return { from, to, k, phase: k < 0.5 ? from : to }
}
export function seasonOf(date) {
  return ['winter', 'spring', 'summer', 'autumn'][Math.floor(((date.getMonth() + 1) % 12) / 3)]
}

// The 28th of the last lunar month to the 15th of the first, as MMDD.
const lunar = {
  2025: [127, 212],
  2026: [215, 303],
  2027: [204, 220],
  2028: [124, 209],
  2029: [211, 227],
  2030: [131, 217],
  2031: [121, 206],
  2032: [209, 225],
  2033: [128, 214],
  2034: [216, 305],
  2035: [205, 222],
}
// Count back from the fifteenth in the same timetable as the decorations.
// The final month of the previous lunar year can have 29 or 30 days.
export function springDay(date) {
  const end = lunar[date.getFullYear()]?.[1]
  if (!end) return false
  const first = new Date(date.getFullYear(), Math.floor(end / 100) - 1, end % 100 - 14)
  return first.getMonth() === date.getMonth() && first.getDate() === date.getDate()
}
export function festivalOf(date) {
  const md = (date.getMonth() + 1) * 100 + date.getDate()
  if (md >= 1220 && md <= 1226) return 'christmas'
  if ((md === 1231 && date.getHours() >= 18) || md <= 102) return 'newyear'
  if (md >= 1028 && md <= 1101) return 'halloween'
  const [from, to] = lunar[date.getFullYear()] ?? []
  return md >= from && md <= to ? 'cny' : ''
}

/** Manual choices win over the clock, each on its own. */
export function moment(prefs, date = new Date()) {
  const { time, season, festival } = tidy(prefs)
  const event = festival === 'auto' ? festivalOf(date) : festival === 'off' ? '' : festival
  const preferred = { christmas: 'winter', newyear: 'winter', cny: 'spring', halloween: 'autumn' }[event]
  const fixed = { day: 'afternoon', dusk: 'dusk', night: 'night' }[time]
  return {
    ...(fixed ? { from: fixed, to: fixed, k: 0, phase: fixed } : daylight(date)),
    season: season === 'auto' ? (preferred ?? seasonOf(date)) : season,
    festival: event,
    // The year being welcomed.
    year: date.getFullYear() + (date.getMonth() === 11 ? 1 : 0),
  }
}
