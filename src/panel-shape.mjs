import { storageKey } from './storage-key.mjs'
import { floorPlan, TOP } from './plan.mjs'

export const shapeOf = plan => plan.square ? 'square' : plan.narrow ? 'portrait' : 'landscape'

function roomAngle(plan) {
  if (plan.square) return { yaw: 0.047, pitch: 0.544 }
  if (plan.harbor) return plan.narrow ? { yaw: 0.025, pitch: 0.654 } : { yaw: 0.1, pitch: 0.557 }
  return plan.narrow ? { yaw: 0.08, pitch: 0.76 } : { yaw: 0.2, pitch: 0.6 }
}

export function angle(plan) {
  if (!plan.studio || plan.focused) return roomAngle(plan)
  if (plan.square) return { yaw: .044, pitch: .399 }
  return plan.narrow ? { yaw:.025,pitch:.586 } : { yaw:.068,pitch:.5 }
}

export const axes = ({ yaw, pitch }) => ({
  right: [Math.cos(yaw), 0, -Math.sin(yaw)],
  up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
})
export const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z

// The foreshore chart stays fixed in the world. Use its wider projection to
// place the boats and islands even when the user is looking at the desks.
export function framePlan(plan, w, h, v = angle(plan), manualWide = false) {
  const { right, up } = axes(v)
  const W = plan.width / 2, D = plan.depth / 2
  const X = W + plan.plot.side * 0.84, front = plan.plot.front * 0.86
  let l = Infinity, r = -Infinity, b = Infinity, top = -Infinity
  for (const [x, y, z] of [
    [-W, TOP + (plan.harbor ? 1.6 : 0), -D], [W, TOP, -D], [-W, TOP, plan.edge],
    [-X, -0.9, D + front], [X, -0.9, D + front], [X, 0, -D], [-X, 0, -D],
  ]) {
    const a = dot(right, x, y, z), c = dot(up, x, y, z)
    l = Math.min(l, a)
    r = Math.max(r, a)
    b = Math.min(b, c)
    top = Math.max(top, c)
  }
  const toolbar = w < 700 ? 42 : 0
  const margin = plan.harbor && !plan.focused ? (plan.square ? 0.96 : plan.narrow ? 0.9 : 0.93) : 1
  // In a deliberately wide view the two ends can be reached by dragging.
  const across = Math.max(manualWide ? 24 : 0, (w - 24) / (r - l))
  let scale = Math.max(1, margin * Math.min(across, (h - 64 - toolbar) / (top - b)))
  const offset = plan.square ? 10 : plan.harbor && plan.narrow && w / h > 0.5 ? 14 : 26
  let a = (l + r) / 2
  const roomScale = scale
  let center = (b + top) / 2 + (offset + toolbar / 2) / scale
  if (plan.studio && !plan.focused) {
    const { roof, apron, inset } = bayBounds(plan, w, v)
    // Include the highest raised lot behind the rear wall. Reserve a full crest
    // even if that house is empty, so a change of residents never moves the view.
    // The foreshore uses this same projection when it lays out the boats.
    const extra = Math.ceil(Math.max(0, (plan.homeCount ?? 0) - 15) / (plan.narrow ? 5 : 8))
    const ridge = -D*up[2]+(plan.narrow ? 21.4 : plan.square ? 16.61 : 17.55) + extra * (plan.narrow ? 4.15 : 4.65)
    const rise = Math.max(roof, ridge) - apron
    let frontY = h * (plan.square ? .852 : .886)
    if (plan.square && w / h >= .8 && w / h <= 1.3) {
      // Let the outer rocks crop first. Protect the lamp gallery and the foot
      // of the tower, and keep the ridge near the toolbar even when width binds.
      const tower = dot(right, W + 2.05, 0, plan.edge - 2.75) + 1.3
      a += .55
      scale = (w / 2 - 8) / (tower - a)
      frontY = Math.max(.802 * h, Math.min(frontY, inset + scale * rise))
    }
    scale = Math.min(scale, Math.max(1, (frontY - inset) / rise))
    center = apron + (frontY - h / 2) / scale
  }
  const g = center / Math.sin(v.pitch)
  return {
    scale, roomScale,
    x: a * Math.cos(v.yaw) - g * Math.sin(v.yaw),
    z: -a * Math.sin(v.yaw) - g * Math.cos(v.yaw),
  }
}

// Project the roof corners, the raised central skylight and the middle of the front deck.
export function bayBounds(plan, w, v) {
  const { up } = axes(v)
  const end = plan.width / 2 * Math.abs(up[0]), back = -plan.depth / 2 * up[2]
  return {
    roof: back + Math.max(end + (TOP + 0.85) * up[1], (TOP + 2.35) * up[1]),
    apron: -back, inset: w < 700 ? 98 : 64,
  }
}

// Gesture limits are in screen axes. A world-Z clamp alone stops working as
// soon as the front of the house turns away from the viewer.
export function limitBay(plan, w, h, v, scale) {
  const { apron, inset } = bayBounds(plan, w, v)
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw), pitch = Math.sin(v.pitch)
  const W = plan.width / 2, D = plan.depth / 2
  const across = W * c + D * Math.abs(s)
  const reach = Math.max(across * 0.32, across - w * 0.38 / scale)
  const a = Math.max(-reach, Math.min(reach, c * v.x - s * v.z))
  // The centre ray meets either the front or the side wall. This stays valid
  // even when the nearest corner is outside a zoomed-in window.
  const z = (D + a * s) / c
  const x = s ? (W - Math.sign(s) * a * c) / Math.abs(s) : Infinity
  const near = Math.min(x, z) * pitch
  // Match the desk view's roof line. Including the much taller skylight
  // in this clamp shifts the whole room on the first wheel notch.
  const roof = officeRoof(plan, v)
  const roofLine = roof + (inset - h / 2) / scale
  const deckLine = -near + 0.2 * h / scale
  // In a deliberate close-up allow a visit to the lower floor, but never
  // lose it above the screen. At overview scale protect the entire roof.
  const bottom = apron - W * Math.abs(s) * pitch + (h / 2 - 8) / scale
  const bound = Math.max(deckLine, v.zoom <= 1 ? roofLine : Math.min(roofLine, bottom))
  const depth = Math.max(-(roof + h * 0.18 / scale) / pitch, Math.min(s * v.x + c * v.z, -bound / pitch))
  v.x = a * c + depth * s
  v.z = -a * s + depth * c
}

// The old single choice has no record of which window wrote it. Seed only
// the matching window family. An explicit 'auto' overrides that seed too.
const shapes = ['portrait', 'square', 'landscape']
export function windowShape(w, h) {
  return w < h * .77 ? 'portrait' : w > h * 1.3 ? 'landscape' : 'square'
}
export function layouts() {
  const settings = new Map()
  const key = shape => storageKey('tide.bay.layout.1.' + shape)
  for (const shape of shapes) {
    try {
      const value = localStorage.getItem(key(shape))
      if (value === 'auto' || shapes.includes(value)) settings.set(shape, value)
    } catch {}
  }
  function save(shape, value) {
    settings.set(shape, value)
    try { localStorage.setItem(key(shape), value) } catch {}
  }
  return {
    saved: () => Object.fromEntries(settings),
    sync(saved) {
      for (const shape of shapes) {
        const value = saved?.[shape]
        if ((value === 'auto' || shapes.includes(value)) && settings.get(shape) !== value) save(shape, value)
      }
    },
    migrate(legacy) {
      if (shapes.includes(legacy) && !settings.has(legacy)) save(legacy, legacy)
    },
    at: (w, h) => settings.get(windowShape(w, h)) ?? 'auto',
    pick(w, h, value) {
      if (value === 'auto' || shapes.includes(value)) save(windowShape(w, h), value)
    },
  }
}

// Look slightly from the left to keep the clock dial at the right edge.
// This is independent of the angle used when building the outer coastline.
export function officeAngle(plan) {
  const v = angle(plan)
  if (plan.studio && !plan.focused) v.yaw = plan.narrow ? -.074 : plan.square ? -.047 : -.035
  return v
}

function officeRoof(plan, v) {
  const { up } = axes(v)
  return -plan.depth / 2 * up[2] + (TOP + .47) * up[1] + plan.width / 2 * Math.abs(up[0])
}

export function officeFrame(plan, w, h, v = officeAngle(plan), manualWide = false, beacon) {
  if (!plan.studio || plan.focused) return framePlan(plan, w, h, v, manualWide)
  const { right, up } = axes(v)
  const W = plan.width / 2, D = plan.depth / 2
  const half = W * right[0] + D * Math.abs(right[2])
  const edge = W * Math.abs(up[0])
  const top = officeRoof(plan, v)
  const base = D * up[2] - edge - .22
  const pad = w < 700 ? 102 : 67
  const bottom = plan.welcome ? Math.min(h * .24, w < 380 ? 145 : 119) : Math.min(h*.24, w<650?148:w<1090?119:99)
  const width = plan.square ? .8 : w / h < .77 ? .95 : .85
  // The lantern is the house-check entrance. Use the shared outer anchor
  // across holiday changes. Reserve the lamp gallery, not the whole ornament.
  const lamp = beacon ? dot(right, beacon.x, beacon.y, beacon.z) + (plan.narrow ? .89 : 1.12) : half
  const requested = w * width / (2 * half)
  const across = Math.min(requested, Math.max(.72 * w / (2 * half), (w - 8) / (lamp + half)))
  const scale = Math.max(1, Math.min(across, (h - pad - bottom) / (top - base)))
  // Keep a strip of the quay when height permits. New houses never move this framing.
  const center = (top + base) / 2 + (pad - bottom) / (2 * scale)
  const roomLeft = w / (2 * scale) - half - 4 / scale
  const bias = Math.min(plan.narrow ? .27 : plan.square ? 1.05 : .46, roomLeft)
  const a = Math.max(bias, lamp - (w / 2 - 4) / scale)
  const g = center / Math.sin(v.pitch)
  return { scale, roomScale: scale, x: a * right[0] + g * right[2], z: a * right[2] - g * right[0] }
}

export function choosePlan(count, harbor, zones, focused, w, h, choice, previous) {
  const make = shape => floorPlan(count, shape === 'portrait', harbor, zones, focused, shape === 'square')
  if (choice !== 'auto') return make(choice)
  const plans = ['portrait', 'landscape']
  if (harbor && zones) plans.push('square')
  let best, score = -Infinity
  for (const shape of plans) {
    const candidate = make(shape)
    const v = officeAngle(candidate)
    const px = officeFrame(candidate, w, h, v).roomScale
    // Project the two inhabited decks and the back wall. Pixel area rewards
    // a layout that fills both dimensions instead of one with empty sides.
    const area = candidate.width * (candidate.depth * Math.sin(v.pitch) + TOP * Math.cos(v.pitch))
    const value = px * px * area
    if (value > score || (value === score && shape === previous)) { best = candidate; score = value }
  }
  return best
}
