// The working fixtures of the bay studio: the command screen downstairs, the review
// screen, the hand-off counter by the lift, and the small markers over a desk that
// has helpers out. They only ever repeat what the roster already says.
import * as T from '../assets/vendor/three.mjs'
import { group, mesh, box, cylinder, metal } from './geometry.mjs'
import { floorY, RISE } from './plan.mjs'

import { display, sockets as SOCKETS } from './tokens/display.mjs'

const TEAK = '#c08a55',
  TEAK_DARK = '#7d5434',
  CREAM = '#f2eadb',
  SEA_DARK = '#143447',
  SEA = '#1f5567',
  SEA_LIGHT = '#2f7f8b',
  BRASS = '#d89b4a',
  CORAL = '#d5694f'
export { tones as TONES } from './tokens/models.mjs'
const FONT = '"PingFang SC","Microsoft YaHei",sans-serif'

/** A screen on two teak posts. The writing shares the exact plane of its frame. */
function panel(ground, signs, at, y, { h, plinth }) {
  const w = at.w,
    g = group(ground, at.x, y, at.z)
  if (plinth) {
    box(g, 0, 0.06, 0.05, w + 0.5, 0.12, 0.98, SEA_DARK, 0.04)
    box(g, 0, 0.125, 0.05, w + 0.42, 0.03, 0.9, TEAK, 0.01)
  }
  const middle = 0.72 + h / 2
  for (const s of [-1, 1]) {
    box(g, s * (w / 2 - 0.42), 0.5, -0.12, 0.13, 1, 0.16, TEAK_DARK, 0.03)
    box(g, s * (w / 2 - 0.42), 0.05, 0, 0.2, 0.09, 0.74, metal(BRASS), 0.03)
  }
  const head = group(g, 0, middle, 0)
  head.rotation.x = -0.07
  box(head, 0, 0, -0.05, w, h, 0.16, TEAK, 0.07)
  box(head, 0, 0, 0.012, w - 0.12, h - 0.12, 0.07, SEA_DARK, 0.03)
  const page = signs.add(
    at.x,
    y + middle + 0.056 * Math.sin(0.07),
    at.z + 0.056 * Math.cos(0.07),
    w - 0.26,
    h - 0.26,
    head.rotation.x,
    paint,
  )
  return {
    y: y + middle,
    show(content) {
      if (JSON.stringify(page.content) === JSON.stringify(content)) return
      page.content = content
      page.dirty = true
    },
  }
}

function paint(g, w, h, content) {
  g.fillStyle = '#0c3041'
  g.fillRect(-3, -3, w + 6, h + 6)
  if (!content) return
  const { title, count, tone, rows, more, calm, note } = content
  const noteColor=content.pending?'#accde1':'#ffce8c'
  g.textBaseline = 'middle'
  const en = document.documentElement.lang.startsWith('en')
  const text = (s, x, y, size, color, max, weight = 700) => {
    g.fillStyle = color
    g.font = weight + ' ' + size + 'px Arial,' + FONT
    g.fillText(s, x, y, max)
  }
  if (w < 84 || h < 28 || (count === 0 && !note && !rows.length)) {
    text(String(count), w * 0.045, h * 0.54, h * 0.91, tone, w * 0.31, 800)
    text(title, w * 0.385, h * (note ? 0.3 : count === 0 ? 0.5 : 0.41), Math.min(h * 0.42, w * 0.17), '#f6fffc', w * 0.58)
    if (note) text(note, w * 0.385, h * 0.76, h * 0.29, noteColor, w * 0.58)
    else
      for (let i = 0; i < Math.min(6, Number(count) || 0); i++) {
        g.fillStyle = tone
        g.fillRect(w * (0.395 + i * 0.09), h * 0.73, w * 0.066, h * 0.094)
      }
    return
  }
  const size = Math.min(w * 0.101, h * 0.316)
  text(title, w * 0.035, h * 0.22, size * 0.93, '#e1f6f4', w * 0.295)
  text(String(count), w * 0.045, h * 0.675, h * 0.655, tone, w * 0.28, 800)
  const room = w * 0.581
  const limit = h < 33 ? 2 : 3
  const total = rows.length + Number(more || 0)
  const available = limit - (note ? 1 : 0)
  const names = rows.slice(0, total > available ? Math.max(0, available - 1) : available)
  const list = [...names]
  if (total > names.length) {
    const n = total - names.length
    list.push({ hint: en ? n + ' more' : '还有 ' + n + ' 个' })
  }
  if (note) list.push({ hint: note, alert: true })
  if (!list.length) list.push({ hint: calm })
  const gap = h / Math.max(list.length, 2.45)
  const font = Math.min(w * 0.112, gap * 0.87)
  for (const [i, row] of list.entries()) {
    const y = h * 0.515 + (i - (list.length - 1) / 2) * gap
    const x = w * 0.39
    if (row.hint) {
      text(row.hint, x, y, size * 0.92, row.alert ? noteColor : '#bef0ed', room, 600)
      continue
    }
    g.fillStyle = tone
    g.fillRect(w * 0.35, y - font * 0.39, w * 0.016, font * 0.78)
    g.font = '700 ' + font + 'px Arial,' + FONT
    const extra = row.text || ''
    const quantity = extra.startsWith('×')
    const max = quantity ? room * 0.72 : room
    let name = row.name
    if (g.measureText(name).width > max * 1.12) {
      const letters = Array.from(name)
      while (letters.length > 1 && g.measureText(letters.join('') + '…').width > max) letters.pop()
      name = letters.join('') + '…'
    }
    const next = Math.min(g.measureText(name).width, max) + font * 0.35
    text(name, x, y, font, '#fff', max)
    if (extra && (quantity || room - next >= font * 2.4)) {
      const remaining = room - next
      let suffix = extra
      g.font = '600 ' + font * 0.86 + 'px Arial,' + FONT
      if (!quantity && g.measureText(suffix).width > remaining) {
        const letters = Array.from(suffix)
        while (letters.length > 1 && g.measureText(letters.join('') + '…').width > remaining) letters.pop()
        suffix = letters.join('') + '…'
      }
      text(suffix, x + next, y, font * 0.86, '#afe3dd', remaining, 600)
    }
  }
}

/** Build a smooth circular arc band extruded vertically in local XZ (y from bottom to bottom + height). */
function arcBand(parent, cx, cz, rIn, rOut, a0, a1, bottom, height, color, segs = 20, bevel = 0) {
  const shape = new T.Shape()
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs
    const px = Math.sin(a) * rOut,
      py = -Math.cos(a) * rOut
    if (i === 0) shape.moveTo(px, py)
    else shape.lineTo(px, py)
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segs
    shape.lineTo(Math.sin(a) * rIn, -Math.cos(a) * rIn)
  }
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 2 : 0,
    curveSegments: 1,
  })
  g.rotateX(-Math.PI / 2)
  return mesh(parent, g, color, cx, bottom + bevel, cz)
}

function lounge(ground, s, shadow) {
  const g = group(ground, s.x, floorY + s.y, s.z)
  g.rotation.y = s.yaw
  shadow(g, 0, 0.02, 0, 1.6, 1.6, 0.5)
  // Smooth swivel pedestal & upholstered circular cushion (exact seat height 0.34 & inner radius 0.50)
  cylinder(g, 0, 0.03, 0, 0.36, 0.06, SEA_DARK, 0.4, 18)
  cylinder(g, 0, 0.13, 0, 0.1, 0.18, metal(BRASS), 0.12, 12)
  cylinder(g, 0, 0.255, 0, 0.56, 0.15, CREAM, 0.5, 22)
  cylinder(g, 0, 0.34, 0.02, 0.495, 0.075, CORAL, 0.52, 22)
  // Continuous sculpted wrap-around C-shell backrest (replaces 7 gapped vertical slats)
  const backStart = Math.PI - 1.32,
    backEnd = Math.PI + 1.32
  arcBand(g, 0, 0, 0.54, 0.655, backStart, backEnd, 0.28, 0.61, CREAM, 18, 0.036)
  arcBand(g, 0, 0, 0.465, 0.565, backStart + 0.06, backEnd - 0.06, 0.31, 0.6, CORAL, 16, 0.042)
  // Tapered wrap arms softly descending toward the front opening
  for (const side of [-1, 1]) {
    const a0 = Math.PI + side * 1.18,
      a1 = Math.PI + side * 1.56
    arcBand(g, 0, 0, 0.54, 0.65, Math.min(a0, a1), Math.max(a0, a1), 0.28, 0.44, CREAM, 6, 0.03)
    arcBand(g, 0, 0, 0.47, 0.565, Math.min(a0, a1), Math.max(a0, a1), 0.31, 0.42, CORAL, 6, 0.032)
  }
}

export function studio(ground, world, plan, theme, own, { shadow, lightPool, signs }) {
  const { review, handoff, board, viewing } = plan.studio
  const up = floorY + RISE
  const command = panel(ground, signs, board, floorY, { h: plan.narrow ? 1.66 : 1.84 })
  const screening = panel(ground, signs, review, up, { h: plan.narrow ? 1.72 : 2.02, plinth: true })
  lightPool(board.x, floorY + 0.03, board.z + 0.9, 2.4, 0.16)
  lightPool(review.x, up + 0.03, review.z + 1.9, 3.4, 0.07)

  // One round of carpet makes a room out of a screen and two chairs.
  const rug = group(ground, review.x, up + 0.006, review.z + (plan.narrow ? 1.75 : 2.05)),
    [span, deep] = plan.narrow ? [2.7, 1.55] : [3.3, 1.95]
  for (const [i, color] of [SEA, '#d8b27c', SEA_LIGHT].entries()) {
    const r = deep - i * 0.09,
      y = i * 0.004
    box(rug, 0, y, 0, 2 * (span - deep), 0.016, 2 * r, color, 0).castShadow = false
    for (const s of [-1, 1]) cylinder(rug, s * (span - deep), y, 0, r, 0.016, color, r, 18).castShadow = false
  }
  for (const s of viewing) lounge(ground, s, shadow)

  // ---- The hand-off counter: continuous curved marine bar with exact 6 token sockets.
  const counter = group(ground, handoff.x, up, handoff.z)
  shadow(counter, 0, 0.014, 0, 4.4, 2.1, 0.5)
  const R = 3.72,
    cz = -R + 0.17,
    halfSpan = ((SOCKETS - 1) / 2 + 0.52) * 0.17
  // Continuous curved plinth, marine-teal body, brass waist rail, and beveled cream countertop
  arcBand(counter, 0, cz, R - 0.34, R + 0.3, -halfSpan, halfSpan, 0, 0.1, SEA_DARK, 22, 0.01)
  arcBand(counter, 0, cz, R - 0.36, R + 0.34, -halfSpan, halfSpan, 0.09, 0.84, SEA, 22, 0.02)
  arcBand(counter, 0, cz, R + 0.31, R + 0.365, -halfSpan + 0.02, halfSpan - 0.02, 0.19, 0.04, SEA_LIGHT, 22, 0)
  arcBand(counter, 0, cz, R + 0.32, R + 0.44, -halfSpan, halfSpan, 0.895, 0.036, metal(BRASS), 22, 0.008)
  arcBand(counter, 0, cz, R - 0.45, R + 0.47, -halfSpan - 0.015, halfSpan + 0.015, 0.92, 0.095, CREAM, 24, 0.026)

  const spots = []
  for (let i = 0; i < SOCKETS; i++) {
    const a = (i - (SOCKETS - 1) / 2) * 0.17,
      x = Math.sin(a) * R,
      z = (Math.cos(a) - 1) * R + 0.17
    const part = group(counter, x, 0, z)
    part.rotation.y = a
    // Subtle vertical teak-brass pilaster accent along the smooth curved front
    if (i < SOCKETS - 1) {
      const midA = a + 0.085
      const rib = box(counter, Math.sin(midA) * (R + 0.35), 0.51, Math.cos(midA) * (R + 0.35) + cz, 0.045, 0.78, 0.03, SEA_DARK, 0.008)
      rib.rotation.y = midA
    }
    cylinder(part, 0, 1.015, 0.05, 0.21, 0.03, metal(BRASS), 0.22, 16)
    cylinder(part, 0, 1.03, 0.05, 0.165, 0.02, SEA_DARK, 0.165, 16)
    spots.push([handoff.x + x + Math.sin(a) * 0.05, up + 1.04, handoff.z + z + Math.cos(a) * 0.05])
  }
  lightPool(handoff.x, up + 0.03, handoff.z, 2.4, 0.2)

  const tokens = display(world, own, plan.desks, spots)
  const total = document.createElement('span')
  total.className = 'counter-total'
  let signature = ''
  return {
    spots: [
      { x: board.x, y: command.y, z: board.z + 0.1, act: 'board', w: board.w, h: 1.8 },
      { x: review.x, y: screening.y, z: review.z + 0.1, act: 'review', w: review.w, h: 2 },
      { x: handoff.x, y: up + 1, z: handoff.z, act: 'handoff', caption: total, w: 4.1, h: 1.6 },
    ],
    markAt: tokens.markAt,
    /** Facts only: the caller leaves out anybody whose state is not certain. */
    show({ asks, busy, helpers }) {
      const rows = helpers.map(({ id, owner, sent, desk, tone, style, badge, color }) => ({
        id,
        owner,
        sent,
        desk,
        tone,
        style,
        badge,
        color,
      }))
      const next = JSON.stringify([asks, busy, rows])
      if (next === signature) return
      signature = next
      command.show(asks)
      screening.show(busy)
      tokens.show(rows)
      total.replaceChildren()
      if (rows.length) {
        const n = document.createElement('b')
        n.textContent = rows.length
        total.append(document.documentElement.lang.startsWith('en') ? 'Helpers' : '交接台', n)
        for (const tone of ['ask', 'failed']) {
          if (!rows.some((row) => row.tone === tone)) continue
          const alert = document.createElement('i')
          alert.dataset.tone = tone
          alert.textContent = tone === 'ask' ? '!' : '×'
          total.append(alert)
        }
      }
    },
    tick: tokens.tick,
  }
}
