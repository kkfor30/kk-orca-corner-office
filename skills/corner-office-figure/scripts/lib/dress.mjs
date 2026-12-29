// Way A: take an office animal, repaint its parts, add a pattern and something to wear. No Blender needed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { filesFor, id as checkId } from './files.mjs'
import { enlist, findOffice, skill } from './home.mjs'
import { baseOf, pairedHelper, roster } from './cast.mjs'
import { merge, readFigure, writeFigure } from './glb.mjs'
import { stage } from './stage.mjs'

// ---- colour. Everything below is linear unless it says hex.
const toLin = (c) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), toS = (c) => (c < 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
const hexLin = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) throw Error(`"${h}" is not a color like #3fa7a0`); return [0, 2, 4].map((i) => toLin(parseInt(m[1].slice(i, i + 2), 16) / 255)) }
const linHex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, toS(v))) * 255).toString(16).padStart(2, '0')).join('')
function lab(c) { const [r, g, b] = c, l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s] }
/** Colour distance that forgives light and shade. */
const apart = (a, b) => Math.hypot((a[0] - b[0]) * 0.45, a[1] - b[1], a[2] - b[2])

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const at = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]
const plain = (name) => name.replace(/(?<=[a-z])[LR]$|^[LR](?=\d)/, '')          // EarL and EarR are one part

/** Split a figure into the parts a person would name: same colour, same joint, left and right together. */
export function partsOf(fig) {
  const faces = fig.index.length / 3, up = Int32Array.from({ length: fig.count + faces }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, join_ = (a, b) => { a = find(a); b = find(b); if (a !== b) up[a] = b }
  const labs = Array.from({ length: fig.count }, (_, i) => lab(at(fig.color, i)))
  // triangles that share a vertex are one sheet; sheets that touch are one part when their colours agree
  for (let f = 0; f < faces; f++) for (let k = 0; k < 3; k++) join_(fig.count + f, fig.index[f * 3 + k])
  const place = new Map()
  for (let i = 0; i < fig.count; i++) { const key = [0, 1, 2].map((k) => Math.round(fig.position[i * 3 + k] * 1500)).join(); const seen = place.get(key); if (!seen) place.set(key, [i]); else { for (const j of seen) if (apart(labs[i], labs[j]) < 0.02 && fig.lids[i * 3 + 2] > 0.5 === fig.lids[j * 3 + 2] > 0.5) join_(i, j); seen.push(i) } }
  const sheets = new Map()
  for (let f = 0; f < faces; f++) {
    const id = find(fig.count + f), [a, b, c] = [0, 1, 2].map((k) => fig.index[f * 3 + k]), pa = at(fig.position, a), area = Math.hypot(...cross(sub(at(fig.position, b), pa), sub(at(fig.position, c), pa))) / 2
    let s = sheets.get(id); if (!s) sheets.set(id, (s = { faces: [], area: 0, color: [0, 0, 0], at: [0, 0, 0], metal: fig.finish[a * 3 + 1] > 0.3, bones: {}, lid: fig.lids[a * 3 + 2] > 0.5 }))
    s.faces.push(f); s.area += area; for (let k = 0; k < 3; k++) { s.color[k] += (area * (fig.color[a * 3 + k] + fig.color[b * 3 + k] + fig.color[c * 3 + k])) / 3; s.at[k] += area * pa[k] }
    let best = 0; for (let k = 1; k < 4; k++) if (fig.weights[a * 4 + k] > fig.weights[a * 4 + best]) best = k
    const bone = fig.bones[fig.joints[a * 4 + best]].name; s.bones[bone] = (s.bones[bone] ?? 0) + area
  }
  let parts = []
  for (const s of [...sheets.values()].sort((a, b) => b.area - a.area)) {
    s.area ||= 1e-9; s.color = s.color.map((v) => v / s.area); s.at = s.at.map((v) => v / s.area); s.lab = lab(s.color); s.bone = s.lid ? 'eyes' : plain(Object.entries(s.bones).sort((a, b) => b[1] - a[1])[0][0])
    const twin = (q) => Math.abs(q[0] + s.at[0]) < 0.07 && Math.hypot(q[1] - s.at[1], q[2] - s.at[2]) < 0.09, near = (q) => Math.hypot(...sub(q, s.at)) < 0.15
    const same = parts.find((p) => p.bone === s.bone && p.metal === s.metal && (s.lid || (apart(p.lab, s.lab) < 0.045 && p.seats.some((q) => twin(q) || near(q))))); if (!same) { parts.push({ ...s, seats: [s.at] }); continue }
    same.seats.push(s.at)
    const t = same.area + s.area; for (const k of ['color', 'at']) same[k] = same[k].map((v, i) => (v * same.area + s[k][i] * s.area) / t); same.area = t; for (const f of s.faces) same.faces.push(f); same.lab = lab(same.color)
  }
  const all = parts.reduce((n, p) => n + p.area, 0); parts = parts.sort((a, b) => b.area - a.area)
  return parts.map((p, i) => ({ n: i + 1, bone: p.bone, hex: linHex(p.color), color: p.color, share: p.area / all, at: p.at, metal: p.metal, faces: p.faces }))
}

/** Letters for colours that run over several parts, numbers for single parts. */
export function paletteOf(parts) {
  const groups = []
  for (const p of parts) { if (p.bone === 'eyes') continue; const l = lab(p.color), g = groups.find((q) => q.metal === p.metal && apart(q.lab, l) < 0.055); if (g) { g.parts.push(p); g.share += p.share } else groups.push({ lab: l, metal: p.metal, hex: p.hex, share: p.share, parts: [p] }) }
  return groups.sort((a, b) => b.share - a.share).slice(0, 26).map((g, i) => ({ key: String.fromCharCode(65 + i), hex: g.hex, share: g.share, parts: g.parts }))
}

// ---- a figure that can grow
const FIELDS = { position: 3, normal: 3, color: 3, finish: 3, lids: 3, joints: 4, weights: 4 }
const open_ = (fig) => ({ ...fig, ...Object.fromEntries(Object.keys(FIELDS).map((k) => [k, Array.from(fig[k])])), index: Array.from(fig.index) })
const close_ = (fig) => ({ bones: fig.bones, count: fig.count, ...Object.fromEntries(Object.keys(FIELDS).map((k) => [k, (k === 'joints' ? Uint16Array : Float32Array).from(fig[k])])), index: Uint32Array.from(fig.index) })
const between = (fig, a, b, t) => {
  for (const [k, n] of Object.entries(FIELDS)) for (let i = 0; i < n; i++) fig[k].push(k === 'joints' || k === 'weights' ? fig[k][(t < 0.5 ? a : b) * n + i] : fig[k][a * n + i] * (1 - t) + fig[k][b * n + i] * t)
  return fig.count++
}
/** Split every listed edge at its given place. owner[f] follows each triangle. */
function splitEdges(fig, owner, marks) {
  const made = new Map(), index = [], own = [], key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a)
  const point = (a, b) => { const k = key(a, b), t = marks.get(k); if (t === undefined) return -1; let p = made.get(k); if (p === undefined) made.set(k, (p = a < b ? between(fig, a, b, t) : between(fig, b, a, t))); return p }
  for (let f = 0; f < fig.index.length / 3; f++) {
    const v = fig.index.slice(f * 3, f * 3 + 3), m = [point(v[0], v[1]), point(v[1], v[2]), point(v[2], v[0])], n = m.filter((x) => x >= 0).length, put = (...t) => { index.push(...t); own.push(owner[f]) }
    if (!n) { put(...v); continue }
    if (n === 3) { put(v[0], m[0], m[2]); put(m[0], v[1], m[1]); put(m[2], m[1], v[2]); put(m[0], m[1], m[2]); continue }
    if (n === 1) { const r = m.findIndex((x) => x >= 0), a = v[r], b = v[(r + 1) % 3], c = v[(r + 2) % 3]; put(a, m[r], c); put(m[r], b, c); continue }
    const r = (m.findIndex((x) => x < 0) + 1) % 3, a = v[r], b = v[(r + 1) % 3], c = v[(r + 2) % 3], x = m[r], y = m[(r + 1) % 3]; put(x, b, y); put(a, x, y); put(a, y, c)
  }
  fig.index = index; return own
}
/** Colour the inside of field(p, n) < 0 on the chosen parts, with a clean edge. */
function stencil(fig, owner, chosen, field, paint, fine = 0.036) {
  const F = (i) => field(at(fig.position, i), at(fig.normal, i)), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a)
  for (let pass = 0; pass < 4; pass++) {
    const d = new Map(), D = (i) => { let v = d.get(i); if (v === undefined) d.set(i, (v = F(i))); return v }, marks = new Map()
    for (let f = 0; f < owner.length; f++) if (chosen.has(owner[f])) for (let k = 0; k < 3; k++) { const a = fig.index[f * 3 + k], b = fig.index[f * 3 + ((k + 1) % 3)], l = Math.hypot(...sub(at(fig.position, a), at(fig.position, b))); if (l > fine && Math.min(Math.abs(D(a)), Math.abs(D(b))) < l * 0.75) marks.set(key(a, b), 0.5) }
    if (!marks.size) break; owner = splitEdges(fig, owner, marks)
  }
  const marks = new Map()
  for (let f = 0; f < owner.length; f++) if (chosen.has(owner[f])) for (let k = 0; k < 3; k++) {
    let a = fig.index[f * 3 + k], b = fig.index[f * 3 + ((k + 1) % 3)]; if (a > b) [a, b] = [b, a]; if (marks.has(key(a, b))) continue
    const fa = F(a), fb = F(b); if (fa < 0 === fb < 0) continue
    const pa = at(fig.position, a), pb = at(fig.position, b), na = at(fig.normal, a), nb = at(fig.normal, b), mid = (t) => field(pa.map((v, i) => v + (pb[i] - v) * t), na.map((v, i) => v + (nb[i] - v) * t)); let lo = 0, hi = 1
    for (let i = 0; i < 9; i++) { const t = (lo + hi) / 2; if (mid(t) < 0 === fa < 0) lo = t; else hi = t } marks.set(key(a, b), Math.min(0.97, Math.max(0.03, (lo + hi) / 2)))
  }
  const cut = new Set(); const before = fig.count; owner = splitEdges(fig, owner, marks); for (let i = before; i < fig.count; i++) cut.add(i)
  const twin = new Map(), clone = (i) => { let j = twin.get(i); if (j === undefined) { twin.set(i, (j = between(fig, i, i, 0))); paint(j) } return j }
  for (let f = 0; f < owner.length; f++) if (chosen.has(owner[f])) { const v = [0, 1, 2].map((k) => fig.index[f * 3 + k]), free = v.filter((i) => !cut.has(i)), inside = free.length ? free.every((i) => F(i) < 0) : field([0, 1, 2].map((k) => v.reduce((s, i) => s + fig.position[i * 3 + k] / 3, 0)), at(fig.normal, v[0])) < 0; if (inside) for (let k = 0; k < 3; k++) fig.index[f * 3 + k] = clone(v[k]) }
  return owner
}

// ---- what a look can ask for
const seeded = (n) => () => ((n = (n * 16807 + 11) % 2147483647) % 100000) / 100000
const PATTERNS = {
  spots(o, { places }) { const r = o.size ?? 0.055, rnd = seeded(7 + (o.seed ?? 0)), pick = []; for (let i = 0; i < 4000 && pick.length < (o.count ?? 16); i++) { const p = places(rnd); if (pick.every((q) => Math.hypot(...sub(q.p, p)) > r * 2.7)) pick.push({ p, r: r * (0.65 + rnd() * 0.6) }) } return (p) => Math.min(...pick.map((q) => Math.hypot(...sub(p, q.p)) - q.r)) },
  stripes(o, { lo, hi }) { const n = o.count ?? 5, h = (hi[1] - lo[1]) / n, thick = o.size ?? 0.42, front = o.front ?? -0.02; return (p) => { const wide = (thick / 2) * Math.min(1, Math.max(-0.2, (front + 0.12 - p[2]) / 0.2)); return (Math.abs((((p[1] - lo[1]) / h + 0.18 * Math.cos(p[0] * 9) + 1) % 1) - 0.5) - wide) * h } },
  rings(o, { lo, hi }) { const n = o.count ?? 4, h = (hi[1] - lo[1]) / n, thick = o.size ?? 0.45; return (p) => (Math.abs(((((p[1] - lo[1]) / h) % 1) + 1) % 1 - 0.5) - thick / 2) * h },
  socks(o, { lo, hi }) { const y = lo[1] + (hi[1] - lo[1]) * (o.size ?? 0.4); return (p) => p[1] - y },
  cap(o, { lo, hi }) { const y = hi[1] - (hi[1] - lo[1]) * (o.size ?? 0.3); return (p) => y + 0.035 * Math.cos(p[0] * 14) - p[1] },
  mask(o, { eyes }) { const s = o.size ?? 2; return (p) => (p[2] < Math.min(eyes[0][2], eyes[1][2]) - 0.16 ? 1 : Math.min(...eyes.map((e, i) => Math.hypot((p[0] - e[0] - (i ? -1 : 1) * 0.012) / 1.06, (p[1] - e[1] + 0.01) * 0.95) - eyes.r * s))) },
  patch(o, { eyes }) { const e = eyes[o.side === 'right' ? 1 : 0], s = o.size ?? 2.1; return (p) => (p[2] < e[2] - 0.2 ? 1 : Math.hypot(p[0] - e[0] * 1.08, (p[1] - e[1] - 0.02) * 0.85) - eyes.r * s) },
}

export async function restyle(source, look, note = () => {}, office = findOffice()) {
  const { fileInside } = await filesFor(office)
  const fig = open_(source), parts = partsOf(source), palette = paletteOf(parts); let owner = new Array(source.index.length / 3); parts.forEach((p) => p.faces.forEach((f) => (owner[f] = p.n)))
  const pick = (keys) => { const out = new Set(); for (const k of [keys].flat().map(String)) { if (k === 'all') parts.forEach((p) => p.bone !== 'eyes' && out.add(p.n)); else if (/^[A-Z]$/.test(k) && palette.some((g) => g.key === k)) palette.find((g) => g.key === k).parts.forEach((p) => out.add(p.n)); else if (/^\d+$/.test(k) && parts[k - 1]) out.add(+k); else if (parts.some((p) => p.bone === k)) parts.forEach((p) => p.bone === k && out.add(p.n)); else throw Error(`There is no part "${k}". Letters ${palette.map((g) => g.key).join('')}, numbers 1 to ${parts.length}, or joints ${[...new Set(parts.map((p) => p.bone))].join(', ')}`) } return out }
  const wearing = look.wear ?? [], store = JSON.parse(readFileSync(fileInside(skill, 'wardrobe/wardrobe.json'), 'utf8')); for (const w of wearing) if (!Object.hasOwn(store, checkId(w.item))) throw Error(`There is no "${w.item}" to wear. There is ${Object.keys(store).join(', ')}`)
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], recolor = (i, from, to) => { const k = Math.min(1.7, Math.max(0.25, lum(at(fig.color, i)) / Math.max(0.004, lum(from)))), room = Math.max(...to) * k; for (let c = 0; c < 3; c++) { const v = to[c] * k; fig.color[i * 3 + c] = room > 1 ? v / room : v } }

  // paint: keep every soft shadow, change the pigment under it. Letters first, so a number can overrule its letter
  const paint = Object.entries(look.paint ?? {}).sort(([a], [b]) => /^\d/.test(a) - /^\d/.test(b)), goal = new Map()
  for (const [key, hex] of paint) { if (key === 'eyes') continue; for (const n of pick(key)) goal.set(n, hexLin(hex)) }
  const mine = new Map(); owner.forEach((n, f) => { for (let k = 0; k < 3; k++) mine.set(fig.index[f * 3 + k], n) })
  for (const [i, n] of mine) if (goal.has(n)) recolor(i, parts[n - 1].color, goal.get(n))
  if (look.paint?.eyes) { const to = hexLin(look.paint.eyes), top = lum(to); for (const [i, n] of mine) if (parts[n - 1].bone === 'eyes') { const c = at(fig.color, i), l = lum(c); if (l > 0.02 && l < 0.55) for (let k = 0; k < 3; k++) fig.color[i * 3 + k] = Math.min(1, to[k] * (l / Math.max(0.06, top)) * 1.25) } }
  const now = (n) => goal.get(n) ?? parts[n - 1].color

  // eyes, for masks and glasses
  const spots = [[], []]; for (const [i, n] of mine) if (parts[n - 1].bone === 'eyes') { const p = at(fig.position, i); spots[p[0] > 0 ? 0 : 1].push(p) }
  const box = (list) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of list) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]) } return { lo, hi } }
  const eyes = spots.map((l) => { const { lo, hi } = box(l); return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2]] }); eyes.r = spots[0].length ? (box(spots[0]).hi[1] - box(spots[0]).lo[1]) / 2 : 0.07
  for (const o of look.pattern ?? []) {
    if (!Object.hasOwn(PATTERNS, o.kind)) throw Error(`There is no pattern "${o.kind}". Choose pattern.kind from ${Object.keys(PATTERNS).join(', ')}.`); if (['mask', 'patch'].includes(o.kind) && !spots.every(side => side.length)) throw Error('This figure has no two blinking eyes to put a mask around. Remove this pattern.')
    const chosen = pick(o.on ?? palette[0]?.key ?? 'all'), to = hexLin(o.color), seen = new Set(); owner.forEach((n, f) => chosen.has(n) && [0, 1, 2].forEach((k) => seen.add(fig.index[f * 3 + k]))); const points = [...seen].map((i) => at(fig.position, i)), some = []; let sum = 0
    if (!points.length) throw Error('pattern.on selects no geometry. Choose a part shown by figure.mjs parts.')
    owner.forEach((n, f) => { if (!chosen.has(n)) return; const [a, b, c] = [0, 1, 2].map((k) => at(fig.position, fig.index[f * 3 + k])); some.push([(sum += Math.hypot(...cross(sub(b, a), sub(c, a)))), a, b, c]) })
    const places = (rnd) => { const t = rnd() * sum; let l = 0, h = some.length - 1; while (l < h) { const m = (l + h) >> 1; if (some[m][0] < t) l = m + 1; else h = m } const [, a, b, c] = some[l]; return a.map((v, k) => (v + b[k] + c[k]) / 3) }
    const from = new Map(); owner.forEach((n, f) => chosen.has(n) && [0, 1, 2].forEach((k) => from.set(fig.index[f * 3 + k], n))); const base = [...chosen].reduce((s, n) => { const c = now(n), w = parts[n - 1].area ?? parts[n - 1].share; return { c: s.c.map((v, k) => v + c[k] * w), w: s.w + w } }, { c: [0, 0, 0], w: 0 }), mean = base.c.map((v) => v / base.w)
    owner = stencil(fig, owner, chosen, PATTERNS[o.kind](o, { places, ...box(points), eyes }), (i) => recolor(i, mean, to))
  }

  // take off: whatever is named, and the old hat when a new one arrives
  const off = look.hide ? pick(look.hide) : new Set(), extent = (p) => box(p.faces.flatMap((f) => [0, 1, 2].map((k) => at(source.position, source.index[f * 3 + k]))))
  if (wearing.some((w) => store[w.item].anchor === 'neck')) { const y = neckOf(source, parts); for (const p of parts) if (p.bone === 'Hull') { const { lo, hi } = extent(p); if (hi[1] - lo[1] < 0.42 && hi[0] - lo[0] > 0.3 && lo[1] < y + 0.08 && hi[1] > y - 0.03) for (const q of parts) if (q.bone === 'Hull' && (q === p || (q.share < 0.08 && apart(lab(q.color), lab(p.color)) < 0.06 && Math.abs(q.at[1] - y) < 0.3))) off.add(q.n) } } if (wearing.some((w) => store[w.item].anchor === 'crown')) for (const p of parts) if (['Hat', 'Spinner', 'Crown'].includes(p.bone)) off.add(p.n)
  if (off.size) { const keep = []; owner = owner.filter((n, f) => { if (off.has(n)) return false; keep.push(fig.index[f * 3], fig.index[f * 3 + 1], fig.index[f * 3 + 2]); return true }); fig.index = keep }
  if (!fig.index.length) throw Error('hide removed every triangle. Remove hide or leave at least one part.')

  // proportions: every joint can grow or shrink around its own pivot, and carries what hangs on it
  const grow = look.shape ?? {}, known = new Set(fig.bones.map((b) => plain(b.name))); for (const k of Object.keys(grow)) if (!known.has(k) || k === 'Hull') throw Error(`Cannot shape "${k}". This figure has ${[...known].filter((b) => b !== 'Hull').join(', ')}`)
  if (Object.keys(grow).length) {
    const T = []; for (const [i, b] of fig.bones.entries()) { const g = grow[plain(b.name)] ?? 1, s = (Array.isArray(g) ? g : [g, g, g]).map((v) => Math.min(2, Math.max(0.4, v))), p = T[b.parent] ?? { s: [1, 1, 1], t: [0, 0, 0] }; const home = b.at.map((v, k) => v * p.s[k] + p.t[k]), all = s.map((v, k) => v * p.s[k]); T[i] = { s: all, t: home.map((v, k) => v - b.at[k] * all[k]), home } }
    for (let i = 0; i < fig.count; i++) for (let k = 0; k < 3; k++) { let v = 0, n = 0, s = 0, y = 0; for (let j = 0; j < 4; j++) { const w = fig.weights[i * 4 + j]; if (!w) continue; const m = T[fig.joints[i * 4 + j]]; v += w * (fig.position[i * 3 + k] * m.s[k] + m.t[k]); n += w; s += w * m.s[k]; if (k < 2) y += w * (fig.lids[i * 3 + k] * m.s[k + 1] + m.t[k + 1]) } fig.position[i * 3 + k] = v / n; fig.normal[i * 3 + k] /= s / n; if (k < 2 && fig.lids[i * 3 + 2] > 0.5) fig.lids[i * 3 + k] = y / n }
    // The two lines above read lids by axis: slot 0 is a height, slot 1 a depth
    for (let i = 0; i < fig.count; i++) { const l = Math.hypot(...at(fig.normal, i)) || 1; for (let k = 0; k < 3; k++) fig.normal[i * 3 + k] /= l }
    fig.bones = fig.bones.map((b, i) => ({ ...b, at: T[i].home }))
  }

  const pieces = [close_(fig)]
  for (const w of wearing) { pieces.push(await fit(fig, owner, parts, store[w.item], w, spots[0].length > 0, fileInside(skill, 'wardrobe/' + w.item + (existsSync(join(skill,'wardrobe',w.item+'.gltf')) ? '.gltf' : '.glb')))); note(`wears a ${w.item}`) }
  const out = merge(pieces); out.bones = fig.bones
  // soles on the floor, and drop what nothing uses
  const used = new Int32Array(out.count).fill(-1); let n = 0; for (const i of out.index) if (used[i] < 0) used[i] = n++; let low = 9; for (let i = 0; i < out.count; i++) if (used[i] >= 0) low = Math.min(low, out.position[i * 3 + 1])
  const slim = { bones: out.bones.map((b) => ({ ...b, at: [b.at[0], b.at[1] - low, b.at[2]] })), count: n, index: out.index.map((i) => used[i]) }; for (const [k, size] of Object.entries(FIELDS)) { slim[k] = new out[k].constructor(n * size); for (let i = 0; i < out.count; i++) if (used[i] >= 0) for (let c = 0; c < size; c++) slim[k][used[i] * size + c] = out[k][i * size + c] }
  for (let i = 0; i < n; i++) { slim.position[i * 3 + 1] -= low; if (slim.lids[i * 3 + 2] > 0.5) slim.lids[i * 3] -= low }
  const top = palette.reduce((a, g) => { const c = goal.get(g.parts[0].n) ?? g.parts[0].color, l = lab(c), score = g.share * (0.05 + Math.hypot(l[1], l[2])); return score > a.score ? { score, c } : a }, { score: -1 })
  return { fig: slim, color: linHex(top.c ?? at(slim.color, 0)) }
}

const trunkOf = (fig, owner, parts) => { const pts = new Map(); owner.forEach((n, f) => { if (parts[n - 1].bone === 'Hull') { if (!pts.has(n)) pts.set(n, []); for (let k = 0; k < 3; k++) pts.get(n).push(at(fig.position, fig.index[f * 3 + k])) } }); const tall = [...pts.values()].filter((l) => { let lo = 9, hi = -9; for (const p of l) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]) } return hi - lo > 0.42 }); return (tall.length ? tall : [...pts.values()]).flat() }
/** The height where the outline is slimmest between the eyes and the belly. */
function narrow(head, trunk) {
  const low = Math.min(...head.map((p) => p[1])), high = Math.max(...head.map((p) => p[1])); let best = 9, at_ = low; const all = [...head, ...trunk]
  for (let y = Math.max(0.25, low - 0.12); y < low + (high - low) * 0.4; y += 0.015) { let x = 0; for (const p of all) if (Math.abs(p[1] - y) < 0.03) x = Math.max(x, Math.abs(p[0])); if (x > 0.05 && x < best - 0.002) { best = x; at_ = y } } return at_ - 0.01
}
const neckOf = (fig, parts) => { const owner = []; parts.forEach((p) => p.faces.forEach((f) => (owner[f] = p.n))); const big = parts.filter((p) => ['Face', 'Head'].includes(p.bone)).slice(0, 2).map((p) => p.n), head = []; owner.forEach((n, f) => { if (big.includes(n)) for (let k = 0; k < 3; k++) head.push(at(fig.position, fig.index[f * 3 + k])) }); return head.length ? narrow(head, trunkOf(fig, owner, parts)) : 0.6 }

/** Put a wardrobe piece on: measure the head, the neck or the eyes, then scale it to match. */
async function fit(fig, owner, parts, info, w, sees, file) {
  const item = await readFigure(file), bone = (name) => fig.bones.findIndex((b) => b.name === name), face = bone('Face') < 0 ? bone('Head') : bone('Face'), hull = bone('Hull') < 0 ? bone('Hips') : bone('Hull'), size = w.size ?? 1, shift = w.shift ?? [0, 0, 0]
  const on = (n, name) => parts[n - 1].bone === name, gather = (test) => { const set = new Set(); owner.forEach((n, f) => { if (test(n)) for (let k = 0; k < 3; k++) set.add(fig.index[f * 3 + k]) }); return [...set].map((i) => at(fig.position, i)) }
  const one = face < 0, hullName = fig.bones[hull]?.name, big = parts.filter((p) => p.bone === (one ? hullName : fig.bones[face].name)).slice(0, 2).map((p) => p.n), head = gather((n) => big.includes(n))
  const slab = (pts, y, t = 0.035) => { let x = 0, lo = 9, hi = -9; for (const p of pts) if (Math.abs(p[1] - y) < t) { x = Math.max(x, Math.abs(p[0])); if (Math.abs(p[0]) < 0.14) { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[2]) } } return { x, d: Math.max(0.02, (hi - lo) / 2), z: hi > lo ? (hi + lo) / 2 : 0 } }
  if (hull < 0 || head.length === 0) throw Error(`wear.${w.item}: no usable head or body joint. Remove this item or choose another base.`)
  let c, k, M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], home = one ? hull : face
  if (info.anchor === 'crown') {
    const top = Math.max(...head.filter((p) => Math.abs(p[0]) < 0.2).map((p) => p[1])), low = Math.min(...head.map((p) => p[1])), rows = Array.from({ length: 50 }, (_, i) => { const y = top - 0.01 - ((top - low) * i) / 50; return { y, ...slab(head, y) } }), wide = Math.max(...rows.map((r) => r.x)), r = rows.find((q) => q.x >= wide * info.grip) ?? rows[8]
    c = [0, r.y, r.z]; k = [r.x, (r.x + r.d) / 2, r.d].map((v) => v * 1.03); if (w.item === 'phones') { const s = ((top - r.y + 0.05) / k[1] + 0.35) / 1.45; for (let i = 0; i < item.count; i++) if (item.position[i * 3 + 1] > -0.35) item.position[i * 3 + 1] = (item.position[i * 3 + 1] + 0.35) * s - 0.35 }
  } else if (info.anchor === 'neck') {
    const trunk = trunkOf(fig, owner, parts), pts = one || !trunk.length ? head : trunk, y = one ? (Math.max(...head.map((p) => p[1])) + Math.min(...head.map((p) => p[1]))) / 2 : narrow(head, pts), r = slab(pts, y, 0.05); c = [0, y, r.z]; const x = Math.max(r.x, 0.16) + 0.025, d = Math.max(r.d, 0.15) + 0.025; k = [x, (x + d) / 2, d]; home = hull
  } else if (info.anchor === 'eyes') {
    if (!sees) throw Error('This figure has no eyes to put glasses on'); const pts = gather((n) => parts[n - 1].bone === 'eyes'), mid = (s) => { const l = pts.filter((p) => p[0] * s > 0), a = [0, 1, 2].map((i) => l.map((p) => p[i])); return [(Math.min(...a[0]) + Math.max(...a[0])) / 2, (Math.min(...a[1]) + Math.max(...a[1])) / 2, Math.max(...a[2])] }, a = mid(1), b = mid(-1); c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.004]; k = Array(3).fill((a[0] - b[0]) / 2)
  } else {
    const body = w.on === 'body', [x, y] = w.at ?? (body ? [0.12, 0.52] : [0.22, 1.12]); let best = -9, i0 = -1
    owner.forEach((n, f) => { if (!(body ? on(n, hullName) : big.includes(n))) return; const v = [0, 1, 2].map((q) => fig.index[f * 3 + q]), [a, b, e] = v.map((i) => at(fig.position, i)), t = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]); if (Math.abs(t) < 1e-9) return; const u = ((x - a[0]) * (e[1] - a[1]) - (y - a[1]) * (e[0] - a[0])) / t, q = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / t; if (u < 0 || q < 0 || u + q > 1) return; const z = a[2] + u * (b[2] - a[2]) + q * (e[2] - a[2]); if (z > best) { best = z; i0 = v[0] } })
    if (i0 < 0) throw Error(`${w.item}: nothing at (${x}, ${y}) to pin it on. x runs to the figure's left, y is the height`)
    const nn = at(fig.normal, i0); nn[2] += 0.25; const l = Math.hypot(...nn), z = nn.map((v) => v / l), r0 = cross([0, 1, 0], z), rl = Math.hypot(...r0) || 1, r = r0.map((v) => v / rl); M = [r, cross(z, r), z]; c = [x, y, best]; k = Array(3).fill(0.1); if (body) home = hull
  }
  k = k.map((v) => v * size); c = c.map((v, i) => v + shift[i]); const main = hexLin(w.color ?? info.main), accent = hexLin(w.accent ?? info.accent), grey = hexLin('#b0b0b0')[0]
  const place = (p, o) => [0, 1, 2].map((i) => M[0][i] * p[0] + M[1][i] * p[1] + M[2][i] * p[2] + (o ? c[i] : 0)), n = item.count, out = { count: n, position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), finish: item.finish, lids: new Float32Array(n * 3), joints: new Uint16Array(n * 4), weights: new Float32Array(n * 4), index: item.index }
  for (let i = 0; i < n; i++) {
    out.position.set(place(at(item.position, i).map((v, q) => v * k[q]), true), i * 3); const q = place(at(item.normal, i).map((v, j) => v / k[j])), l = Math.hypot(...q) || 1; out.normal.set(q.map((v) => v / l), i * 3)
    const s = Math.round(item.slot[i]), old = at(item.color, i), dye = s === 1 ? main : s === 2 ? accent : null; out.color.set(dye ? dye.map((v, q) => Math.min(1, (v * old[q]) / grey)) : old, i * 3); out.joints[i * 4] = home; out.weights[i * 4] = 1
  }
  return out
}

// ---- commands
export async function showParts(office, id, out, port) {
  const base = baseOf(await roster(office), id), fig = await readFigure(base.file), parts = partsOf(fig), palette = paletteOf(parts)
  const middle = (f) => [0, 1, 2].map((k) => (fig.position[fig.index[f * 3] * 3 + k] + fig.position[fig.index[f * 3 + 1] * 3 + k] + fig.position[fig.index[f * 3 + 2] * 3 + k]) / 3)
  const shown = parts.filter((p) => p.share > 0.002), letter = (p) => palette.find((g) => g.parts.includes(p))?.key ?? ''
  console.log(`${id}  ${base.body.name.en} / ${base.body.name.zh}\ncolors`); for (const g of palette.filter((q) => q.share > 0.002)) console.log(`  ${g.key}  ${g.hex}  ${(g.share * 100).toFixed(0).padStart(2)}%  parts ${g.parts.filter((p) => shown.includes(p)).map((p) => `${p.n} ${p.bone}`).join(', ')}`)
  console.log(`joints to shape: ${[...new Set(fig.bones.map((b) => plain(b.name)))].filter((b) => b !== 'Hull').join(', ')}`)
  const { output } = await filesFor(office)
  const models = new Map([[`casts/${base.name}/${base.body.file}`, [base.dir, base.body.file]]])
  const file = output(out, id + '.png')
  await stage(office, models, async (call) => { writeFileSync(file, await call('parts', { ...base.body, file: `casts/${base.name}/${base.body.file}`, junior: base.kind === 'helper' }, shown.map((p) => ({ name: `${p.n} ${p.bone}  ${letter(p)}`, middles: p.faces.map(middle) })))); console.log(`look at  ${file}`) }, port)
}
export async function dress(office, dir, file, flag) {
  let look
  try { look = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) }
  catch (error) { throw Error(`${basename(file)}: ${error.message}`) }
  validateLook(look, basename(file))
  if (look.helper !== undefined) validateLook(look.helper, 'helper')
  if (look.helper !== undefined && look.helperId !== undefined) throw Error('Use either helper to repaint a helper or helperId to borrow one unchanged.')
  const rows = await roster(office, dir)
  const from = baseOf(rows, look.base, 'lead')
  const original = from.figure
  const sourceId = look.helper?.base ?? look.helperId ?? original.helper?.id ?? original.helperId
  const helperBase = sourceId === (original.helper?.id ?? original.helperId) && original.skill
    ? pairedHelper(rows, from.dir, from.pack, original)
    : baseOf(rows, sourceId, 'helper', look.helper ? 'helper.base' : 'helperId')
  const make = async (spec, base) => {
    if (rows.some(row => row.body.id === spec.id && row.dir !== dir) || spec.id === base.body.id) {
      throw Error(`id "${spec.id}" is taken. Give the repaint its own ID, e.g. my-${base.body.id}.`)
    }
    const { fig, color } = await restyle(await readFigure(base.file), spec, t => console.log(`${spec.id} ${t}`), office)
    return { base, fig, body: { ...base.body, id: spec.id, name: spec.name ?? spec.id, color: spec.color ?? color, height: spec.height ?? base.body.height, ...(spec.gait && { gait: spec.gait }) } }
  }
  const lead = await make(look, from)
  const helper = look.helper ? await make(look.helper, helperBase) : null
  const skillNow = { ...(original.skill ?? helperBase.figure.skill), ...look.skill }
  const credit = [from, helper && helperBase].filter(Boolean).map(base => `${base.body.name.en ?? base.body.name} (${base.pack.author}, ${base.pack.license})`).join(' and ')
  const { models } = await enlist(office, dir, {
    lead: lead.body,
    ...(helper ? { helper: helper.body } : { helperId: helperBase.body.id, needs: helperBase.name }),
    skill: skillNow, desk: look.desk ?? original.desk, seat: look.seat ?? original.seat, ...(look.stage && { stage: look.stage })
  }, { ...flag, origin: 'derived', credit: `Repainted from ${credit}.` })
  for (const [i, m] of [lead, helper].filter(Boolean).entries()) { const r = await writeFigure(models[i], m.fig, m.body.id); console.log(`${m.body.id}.gltf  ${r.triangles} triangles, ${Math.round(r.bytes / 1000)} KB`) }
  return look.id
}

function validateLook(value, at) {
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  if (!object(value)) throw Error(`${at} must be a JSON object with an id.`)
  try { checkId(value.id) } catch { throw Error(`${at}.id must be lowercase with single hyphens, e.g. "my-fox".`) }
  for (const field of ['paint', 'shape', 'skill', 'stage']) {
    if (value[field] !== undefined && !object(value[field])) throw Error(`${at}.${field} must be a JSON object.`)
  }
  for (const field of ['pattern', 'wear']) {
    if (value[field] !== undefined && (!Array.isArray(value[field]) || !value[field].every(object))) {
      throw Error(`${at}.${field} must be an array of JSON objects, or remove the field.`)
    }
  }
  for (const [joint, scale] of Object.entries(value.shape ?? {})) {
    if (Number.isFinite(scale) || Array.isArray(scale) && scale.length === 3 && scale.every(Number.isFinite)) continue
    throw Error(`${at}.shape.${joint} must be a number or three finite numbers [x, y, z].`)
  }
  for (const [part, color] of Object.entries(value.paint ?? {})) {
    if (typeof color !== 'string' || !/^#?[0-9a-f]{6}$/i.test(color)) {
      throw Error(`${at}.paint.${part} must be a hex color such as "#3fa7a0".`)
    }
  }
}
