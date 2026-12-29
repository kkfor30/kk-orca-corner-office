// The harbour's own constellation. Each path is sampled once by arc length.
// The eye patch, swept dorsal fin, flukes and white belly are separate fuses.
import * as T from '../assets/vendor/three.mjs'
import { ease } from './bay-eve.mjs'

const points = []
function fuse(color, count, x, y, ...curves) {
  const line = new T.Shape()
  line.moveTo(x, y)
  for (const c of curves) line.bezierCurveTo(...c)
  for (const p of line.getSpacedPoints(count)) points.push([(p.x - 250) / 500, (p.y - 115) / 245, color])
}
const gold = [1, 0.76, 0.28],
  mint = [0.21, 1, 0.91],
  white = [0.93, 0.99, 1],
  ice = [0.39, 0.72, 1]
fuse(
  mint,
  281,
  100,
  180,
  [123, 123, 165, 87, 217, 62],
  [220, 42, 210, 23, 183, 5],
  [231, 7, 264, 26, 274, 42],
  [352, 14, 441, 16, 477, 53],
  [498, 73, 478, 91, 451, 102],
  [406, 121, 377, 122, 355, 128],
  [345, 149, 319, 192, 275, 195],
  [254, 196, 271, 169, 288, 142],
  [220, 141, 171, 141, 114, 188],
  [111, 214, 96, 234, 50, 237],
  [60, 216, 67, 201, 81, 191],
  [43, 189, 16, 170, 7, 137],
  [50, 136, 80, 152, 100, 180],
)
fuse(
  white,
  90,
  478,
  78,
  [441, 80, 416, 91, 392, 100],
  [370, 108, 351, 107, 325, 112],
  [297, 117, 278, 131, 256, 139],
)
fuse(ice, 51, 257, 137, [224, 135, 189, 124, 169, 130], [149, 137, 134, 150, 119, 164])
fuse(white, 42, 370, 70, [385, 45, 427, 44, 428, 52], [430, 64, 395, 76, 370, 70])
fuse(white, 26, 379, 67, [391, 57, 413, 53, 425, 53])
fuse(ice, 39, 221, 83, [256, 53, 283, 53, 308, 62], [267, 63, 258, 73, 265, 83])
fuse(gold, 15, 442, 70, [445, 64, 451, 66, 449, 70], [448, 73, 444, 74, 442, 70])

const hash = (n) => Math.abs(Math.sin(n * 74.33 + 2.9) * 9365.3) % 1
export function constellation(line, x, y, z, w, h, t, base, water) {
  const weight = Math.min(1.7, Math.max(0.83, w / 385))
  for (let i = 0; i < points.length; i++) {
    const [u, v, color] = points[i],
      seed = hash(i),
      wind = hash(i + 239)
    const flight = ease((t - 0.45 * wind - 0.5 * (u + 0.5)) / 1.7)
    if (!flight) continue
    const age = Math.max(0, t - 4.65 - seed * 0.82)
    const drift = ease(age * 0.92),
      fade = 1 - ease((age - 1.65 - wind * 1.5) / 1.2)
    if (!fade) continue
    const endX = x + u * w,
      endY = y + v * h
    const px =
      endX +
      (1 - flight) * (w * (Math.round(u * 3) / 3 - u) + w * 0.05 * (seed - 0.5)) +
      age * (wind - 0.43) * w * 0.044
    const py = endY + (1 - flight) * (base - endY) + age * age * (0.054 + 0.09 * seed) * h
    const intensity = fade * (0.7 + 0.28 * Math.sin(seed * 6 + t * 2)) * flight
    const width = weight * (0.52 + 0.67 * wind)
    const tint = age > 0 ? gold : color
    const tail = Math.min(h * 0.19, h * 0.31 * (1 - flight)) + h * 0.14 * drift * (0.3 + wind)
    if (tail > 0) line(px, py, px, py + (age > 0 ? -tail : tail), width * 0.68, tint, intensity * 0.8, 0, z)
    line(px, py, px, py, width * 3.5, tint, intensity * 0.16, intensity * 0.16, z)
    line(px, py, px, py, width, tint, intensity * 1.43, intensity * 1.43, z)
    if (i % 14 === 0)
      line(px - width * 3, py, px + width * 3, py, 0.52, white, intensity * 0.85, intensity * 0.85, z)
  }
  // A few grains from the two ends of the silhouette clear the headlands.
  // Reproject the landing sites while the camera returns to the desks.
  if (t < 5.65) return
  for (let i = 0; i < 282; i += 11) {
    const [u, v] = points[i]
    if (Math.abs(u) < 0.164) continue
    const seed = hash(i + 57),
      wind = hash(i + 123)
    const age = t - 5.65 - wind * 0.86,
      span = 3.34 + seed * 1.58
    if (age <= 0 || age > span + 0.88) continue
    const [tx, ty, d] = water(Math.sign(u), seed)
    const k = Math.min(1, age / span)
    const dx = tx - x - u * w,
      dy = ty - y - v * h
    const ax = x + u * w + dx * (1 - (1 - k) ** 2) + Math.sin(k * Math.PI * 2) * wind * w * 0.027
    const ay = y + v * h + dy * k ** 1.54
    const glow = ease(age / 0.51) * (1 - ease((age - span) / 0.88)) * (0.63 + 0.37 * wind)
    if (k < 1) {
      const depth = z + (d - z) * k
      const r = weight * (0.79 + seed * 0.54)
      line(ax, ay, ax, ay - r * (5 + 10 * k), r * 0.64, gold, glow * 0.9, 0, depth)
      line(ax, ay, ax, ay, r * 3.6, gold, glow * 0.36, glow * 0.36, depth)
      line(ax, ay, ax, ay, r, white, glow * 1.23, glow * 1.23, depth)
    }
    const strength = glow * ease((k - 0.48) * 2.1)
    const reach = weight * (1.45 + Math.max(0, age - span) * 6.4)
    for (let j = 0; j < 4; j++) {
      const cy = ty + 2.05 * j * weight,
        cx = tx + Math.sin(j * 7.9 + age * 3.6) * 2 * weight
      const gain = strength * (0.65 - 0.145 * j)
      line(cx - reach, cy, cx + reach, cy, 0.92 * weight, gold, gain, gain * 0.61, d)
    }
  }
}
