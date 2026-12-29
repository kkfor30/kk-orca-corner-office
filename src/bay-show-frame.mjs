import { TOP } from './plan.mjs'
import { officeAngle } from './panel-shape.mjs'

// Keep the occupied decks on screen. The dragon needs water in front of
// the steps, the sleigh and fireworks need air above the ORCA sign.
// Town decorations continue to use the separate, wider chart in bay-fest.
export function showFrame(plan, scale, w, h, festival, minPitch = 0) {
  const { yaw, pitch: normal } = officeAngle(plan)
  const portrait = w / h < .76, spring = festival === 'cny', ghost = festival === 'halloween'
  // Wide windows bring the floating café closer to the parade. Lower
  // the angle and lift the quay so every skiff clears the pontoon.
  const wide = spring ? Math.max(0, Math.min(1, (w / h - 1.24) / .48)) : 0
  const pitch = Math.max(minPitch, .36, normal - (portrait ? .087 : spring ? .036 + .104 * wide : .14))
  const sn = Math.sin(pitch), cs = Math.cos(pitch), c = Math.cos(yaw), s = Math.sin(yaw)
  const half = (plan.width * c + plan.depth * Math.abs(s)) / 2
  const extent = (TOP + .48) * cs + (plan.depth * c + plan.width * Math.abs(s)) * sn
  const zoom = .8, px = scale * zoom
  const margin = Math.max(.015, .5 - half * px / w - .022)
  const u = spring || ghost ? .5 + Math.min(margin, .15) : .497
  const base = spring ? Math.max(.724 - .069 * wide, extent * px / h + (portrait ? .081 : .057))
    : ghost ? .849 : .933
  const a = (.5 - u) * w / px
  const b = (base - .5) * h / (px * sn) - (plan.depth * c + plan.width * Math.abs(s)) / 2
  return { yaw, pitch, zoom, x: a * c - b * s, z: -a * s - b * c }
}
