import { storageKey } from './storage-key.mjs'
import {house as setup, called} from './house.mjs'
// A form belongs to a resident. A street belongs to a computer. Neither is an outfit.
export const forms = ['observatory', 'workshop', 'studio', 'post', 'books', 'greenhouse', 'boathouse', 'bakery']
const ledgerKey = storageKey('tide.harbor.forms.1')
let defaults = {},
  badges = {},
  load,
  session = {}

export function registerHouses(loader) {
  load = loader
}
export async function loadHouses() {
  if (load) ({ defaults, badges } = await load())
}
export function badgeOf(person) {
  return person?.house?.useBadge === false ? null : badges[person?.model?.id]
}
function hash(id) {
  let n = 0
  for (const c of id) n = (Math.imul(n, 31) + c.codePointAt(0)) >>> 0
  return n
}
const valid = (k) => forms.includes(k) && k
export function assignHouses(residents, ledger) {
  const occupied = residents.filter(Boolean)
  const order = setup.computers.map(c=>c.name)
  const hosts = [...new Set(occupied.map(p => p.computer ?? p.host))].sort((a,b)=>order.indexOf(a)-order.indexOf(b)||a.localeCompare(b))
  const lots = residents.map((person) => {
    if (!person) return
    const { id, model, house } = person, host=person.computer ?? person.host
    const street = hosts.indexOf(host)
    const form = valid(house?.form) || valid(ledger[id]) || valid(defaults[person.roleKey])
    const streetName = house?.streetName || called(host)
    return { person, street, form, skin: model?.file || model?.id, streetName }
  })
  // Reserve returning residents and explicit choices before assigning newcomers.
  const all = lots.filter(Boolean)
  for (const street of hosts.keys()) {
    const local = all.filter((l) => l.street === street)
    const fresh = local.filter((l) => !l.form).sort((a, b) => a.person.id.localeCompare(b.person.id))
    const options = new Map(
      fresh.map((lot) => {
        const start = hash(lot.person.id) % forms.length
        const taken = new Set(
          all.filter((l) => l.street !== street && l.skin && l.skin === lot.skin).map((l) => l.form),
        )
        const ordered = forms.slice(start).concat(forms.slice(0, start))
        const allowed = ordered.filter((f) => !taken.has(f))
        return [lot, allowed.length ? allowed : ordered]
      }),
    )
    // Match one complete set of eight at a time. Move only this batch's newcomers
    // if the last free roof would duplicate an outfit on the neighbouring street.
    while (fresh.length) {
      const usage = forms.map((f) => local.filter((l) => l.form === f).length)
      const open = new Set(forms.filter((f, i) => usage[i] === Math.min(...usage)))
      const owners = new Map()
      function place(lot, seen) {
        const choices = options.get(lot).filter((f) => open.has(f) && !seen.has(f))
        choices.sort((a, b) => Number(owners.has(a)) - Number(owners.has(b)))
        for (const f of choices) {
          if (seen.has(f)) continue
          seen.add(f)
          if (!owners.has(f) || place(owners.get(f), seen)) {
            owners.set(f, lot)
            return true
          }
        }
        return false
      }
      for (const lot of fresh) if (place(lot, new Set()) && owners.size === open.size) break
      for (const [form, lot] of owners) lot.form = form
      // All unused forms can be forbidden by returning residents. Honour the saved
      // choices and prioritise distinct silhouettes for a matching pair of outfits.
      if (!owners.size) {
        const choices = options.get(fresh[0])
        fresh[0].form = choices.sort((a, b) => usage[forms.indexOf(a)] - usage[forms.indexOf(b)])[0]
      }
      for (let i = fresh.length - 1; i >= 0; i--) if (fresh[i].form) fresh.splice(i, 1)
    }
  }
  for (const { person, form } of all) ledger[person.id] = form
  return lots
}
export function lotsFor(residents) {
  if (!residents.length || residents.some(p => p?.preview)) return assignHouses(residents, {})
  try {
    session = JSON.parse(localStorage.getItem(ledgerKey)) || session
  } catch {}
  const lots = assignHouses(residents, session)
  try {
    localStorage.setItem(ledgerKey, JSON.stringify(session))
  } catch {}
  return lots
}

// The old address indexes stay intact for picking and commutes. Only their positions change.
export function streetLayout(lots, narrow, count) {
  const size = Math.max(count, 15)
  const rows = narrow ? [5, 5, 5] : [7, 8]
  for (let left = size - 15; left > 0; left -= narrow ? 5 : 8) rows.push(Math.min(left, narrow ? 5 : 8))
  const occupied = [],
    gardens = []
  for (let i = 0; i < size; i++) (lots[i] ? occupied : gardens).push(i)
  occupied.sort((a, b) => lots[a].street - lots[b].street || a - b)
  const firstStreet = occupied.filter((i) => lots[i].street === 0).length
  const two = occupied.some((i) => lots[i].street === 1)
  if (narrow && size === 15 && two) {
    // Six houses fit the width when the alleys narrow. With two six-person
    // teams the middle terrace becomes a public garden between the streets.
    const last = occupied.length - firstStreet
    if (firstStreet <= 6 && last <= 6) {
      rows[0] = Math.max(5, firstStreet)
      rows[2] = Math.max(5, last)
      rows[1] = 15 - rows[0] - rows[2]
    } else if (firstStreet === 6) rows.splice(0, 3, 6, 5, 4)
  }
  if (!narrow && two && size === 15) {
    rows[0] = Math.min(9, Math.max(6, firstStreet, Math.min(7, 15 - occupied.length + firstStreet)))
    rows[1] = 15 - rows[0]
  }
  return rows.map((width, r) => {
    let n = Math.ceil(occupied.length / (rows.length - r))
    if (two) n = r === 0 ? Math.min(firstStreet, width) : Math.ceil(occupied.length / (rows.length - r))
    if (narrow && two && r === 1 && occupied.length <= rows[2]) n = 0
    const slots = occupied.splice(0, Math.min(width, Math.max(n, width - gardens.length)))
    const result = Array(width)
    if (slots.length)
      slots.forEach((i, k) => {
        result[Math.floor(((k + 0.5) * width) / slots.length)] = i
      })
    for (let k = 0; k < width; k++) if (result[k] === undefined) result[k] = gardens.shift()
    return result
  })
}
