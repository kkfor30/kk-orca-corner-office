import * as T from '../assets/vendor/three.mjs'
import { group, mesh, rod, lit, bake } from './geometry.mjs'
import { skiff } from './bay-skiff.mjs'
import { figurehead, tail, curl } from './bay-dragon.mjs'
import { ease } from './bay-eve.mjs'

const V = T.Vector3,
  gold = lit('#ffbd37')
const mix = (a, b, t) => a + (b - a) * t
// Travel by length along the shipping lane, rather than by time per knot.
// Going around the corners does not bunch the skiffs or pull the silk apart.
function route(fx, size) {
  const w = fx.w / size,
    h = fx.h / size / Math.sin(fx.view.pitch)
  const points = [
    [-.48, .41],
    [-.21, .63],
    [-.067, .808],
    [.005, .914],
    [.132, .929],
    [.258, .897],
    [.39, .914],
    [.55, .898],
    [.697, .914],
    [.856, .928],
    [1.07, .87],
    [1.22, .61],
    [1.33, .23],
    [1.44, -.07],
  ].map(([x, y]) => new V(x * w, 0, y * h))
  const line = [],
    lengths = []
  const tmp = new V()
  let total = 0
  const marks = []
  for (let i = 0; i < points.length - 1; i++) {
    marks.push(total)
    const a = points[Math.max(0, i - 1)],
      b = points[i],
      c = points[i + 1],
      d = points[Math.min(i + 2, points.length - 1)]
    for (let j = 0; j < 40; j++) {
      const t = j / 40,
        m = t * t,
        k = m * t
      const v = b
        .clone()
        .multiplyScalar(1 - 2.5 * m + 1.5 * k)
        .addScaledVector(a, -0.5 * t + m - 0.5 * k)
        .addScaledVector(c, 0.5 * t + 2 * m - 1.5 * k)
        .addScaledVector(d, 0.5 * k - 0.5 * m)
      if (line.length) total += v.distanceTo(line.at(-1))
      line.push(v)
      lengths.push(total)
    }
  }
  // Slow down in front of the pier and hold the turn through the third strike.
  function distance(t) {
    const a = marks[2],
      b = marks[6],
      c = marks[8]
    if (t < 2.2) return mix(marks[1], a, t / 2.2)
    if (t < 11.4) {
      const f = (t - 2.2) / 9.2
      return mix(a, b, f * (1.03 + 0.66 * f - 0.69 * f * f))
    }
    if (t < 21.4) {
      const f = (t - 11.4) / 10
      return mix(b, c, f * (1.23 + 0.41 * f - 0.64 * f * f))
    }
    const f = (t - 21.4) / 8.6
    return mix(c, total, f * (0.048 + 0.952 * f))
  }
  function sample(s, p) {
    let lo = 0,
      hi = line.length - 1
    while (hi > lo + 1) {
      const i = (hi + lo) >> 1
      if (lengths[i] < s) lo = i
      else hi = i
    }
    return p.copy(line[lo]).lerp(line[hi], (s - lengths[lo]) / (lengths[hi] - lengths[lo]))
  }
  function place(s, t, d, out, size) {
    const along = s - d * size
    sample(along, out)
    const angle = Math.atan2(sample(along + 0.29, tmp).z - out.z, tmp.x - out.x)
    out.multiplyScalar(1 / size)
    const phase = 1.6 * t - d * 0.56
    const swing =
      (1 - Math.exp(-d * 0.3)) * Math.sin(0.97 * t - d * 0.37) * 1.58 + 0.36 * Math.sin(t * 1.79 - d * 0.69)
    out.x -= swing * Math.sin(angle)
    out.z += swing * Math.cos(angle)
    out.y =
      2.21 +
      (0.86 * Math.sin(phase) + 0.29 * Math.sin(phase * 1.73)) * (1 - Math.exp(-d * 0.22)) +
      0.17 * Math.sin(t * 1.72)
    return angle
  }
  return { distance, place }
}

function trim(parent) {
  const rib = group(parent)
  mesh(rib, new T.TorusGeometry(1.018, 0.057, 5, 16), lit('#fff2ab'), 0, 0, 0).rotation.y = Math.PI / 2
  curl(
    rib,
    [
      [0.53, 0.79, 0, 0.27],
      [0.21, 1.26, 0, 0.24],
      [-0.64, 1.66, 0, 0.001],
    ],
    gold,
    0.54,
  )
  curl(
    rib,
    [
      [0.12, 0.56, 0.77, 0.047],
      [0.5, 0.03, 1.07, 0.093],
      [1, 0.25, 0.93, 0.037],
    ],
    gold,
    0.69,
  )
  bake(rib, false)
  return rib
}

// A continuous sleeve with a cross section at every eighth of a bamboo hoop.
// Vertices and UVs are allocated once. Only positions change as it swims.
function sleeve(parent, count) {
  const sides = 16,
    steps = count * 8,
    geo = new T.PlaneGeometry(1, 1, sides, steps)
  const pos = geo.attributes.position
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const angles = Array.from({ length: sides + 1 }, (_, i) => (-Math.PI * 2 * i) / sides)
  const radius = []
  const pattern = trim(parent)
  const sample = pattern.children.find((child) => child.isMesh)
  pattern.removeFromParent()
  const rings = new T.InstancedMesh(sample.geometry, sample.material, count + 1)
  rings.frustumCulled = false
  parent.add(rings)
  for (let i = 0; i <= steps; i++) {
    let r = 0.54 + 0.337 * Math.min(1, (1 - i / steps) * 4)

    const rim = Math.sin((Math.PI * i) / 8) ** 2
    radius.push(r + 0.049 * rim)
    angles.forEach((a, j) => {
      const y = Math.sin(a),
        z = Math.cos(a)
      const light = Math.max(0, 0.89 * y + 0.39 * z)
      const glow = Math.max(0, 0.42 * y + 0.88 * z) ** 4
      const stripe = ease((-y - 0.37) * 3.21)
      colors.setXYZ(
        i * (sides + 1) + j,
        0.37 + 0.43 * rim + 0.28 * light + glow * 0.45 + 0.5 * stripe,
        0.012 + 0.041 * light + 0.153 * rim * glow + 0.39 * stripe,
        0.01 + 0.005 * rim + 0.017 * stripe,
      )
    })
  }
  geo.setAttribute('color', colors)
  const cloth = mesh(parent, geo, new T.MeshBasicMaterial({ vertexColors: true }), 0, 0, 0)
  cloth.frustumCulled = false
  const d = new V(),
    normal = new V(),
    up = new V(),
    axis = new V(0, 1, 0)
  const cos = angles.map(Math.cos),
    sin = angles.map(Math.sin)
  return {
    steps,
    fit(path) {
      for (let i = 0; i <= steps; i++) {
        const p = path[i]
        d.subVectors(path[Math.max(i - 1, 0)], path[Math.min(i + 1, steps)]).normalize()
        normal.crossVectors(d, axis).normalize()
        up.crossVectors(normal, d)
        const r = radius[i]
        for (let j = 0; j <= sides; j++) {
          const a = r * cos[j],
            b = r * sin[j]
          pos.setXYZ(
            i * (sides + 1) + j,
            p.x + normal.x * a + up.x * b,
            p.y + up.y * b,
            p.z + normal.z * a + up.z * b,
          )
        }
        if (i % 8 === 0) {
          pattern.scale.setScalar(r)
          pattern.position.copy(p)
          pattern.rotation.set(0, -Math.atan2(d.z, d.x), Math.asin(d.y), 'YXZ')
          pattern.updateMatrix()
          rings.setMatrixAt(i / 8, pattern.matrix)
        }
      }
      pos.needsUpdate = true
      rings.instanceMatrix.needsUpdate = true
    },
  }
}
export function procession(fx) {
  const { small, w, h } = fx,
    size = Math.min(w * .023, h * .02)
  const fleet = fx.float(0, 0, size),
    lead = group(fleet)
  const lane = route(fx, size),
    n = small ? 4 : 6
  const length = (w * .365) / size
  skiff(lead, true)
  const { head, wand } = figurehead(lead, fx)
  head.removeFromParent()
  wand.removeFromParent()
  bake(lead, false)
  bake(head, false)
  bake(wand, false)
  lead.add(head, wand)
  fx.reflect(lead, 0, 0.35, 9, 5.7, '#ff4a11', 0.92)
  fx.reflect(lead, 4, 0.42, 2.4, 4, '#ffab21', 0.84)
  const body = sleeve(fleet, n * 4)
  const path = Array.from({ length: body.steps + 1 }, () => new V())
  const fin = group(fleet)
  tail(fin)
  bake(fin, false)
  const boats = []
  for (let j = 0; j < n; j++) {
    const hull = group(fleet)
    skiff(hull, false)
    for (const sign of [-1, 1]) fx.lantern(hull, sign * 1.57, 1.47, 0.25, 0.263)
    bake(hull, false)
    const pole = group(hull, 0, 0.75, 0)
    for (const sign of [-1, 1]) rod(pole, [sign * 0.69, 0, 0], [sign * 0.62, 1, 0], 0.061, gold)
    bake(pole, false)
    fx.reflect(hull, 0, 0.49, 4, 4, '#ff8028', 0.83)
    fx.pool(hull, 0, 1.27, 0.86, 5, 3, '#ff7118', 0.22)
    boats.push({ hull, pole })
  }
  const dir = new V()
  return (t) => {
    const s = lane.distance(t)
    // The distant parade comes into the foreground around the left breakwater.
    const perspective = 0.61 + 0.39 * ease((t - 6.34) / 5.53)
    fleet.scale.setScalar((size / fx.scale) * perspective)
    const angle = lane.place(s, t, 0, lead.position, perspective)
    lead.position.y = 0.058 * Math.sin(t * 3.4)
    lead.rotation.set(0.039 * Math.sin(t * 2), -angle, -0.021 * Math.cos(t * 2.3), 'YXZ')
    // The lantern goes first. The neck follows the same arc a beat later.
    const bow = (u) => 0.91 * Math.sin(1.63 * u + 0.94) + 0.51 * Math.sin(2.91 * u)
    const turn = (u) =>
      0.24 * Math.sin(1.37 * u) + 0.17 * ease((u - 18.6) / 1.66) * (1 - ease((u - 21.9) / 1.55))
    wand.rotation.set(0, -turn(t), bow(t) * 0.39, 'YXZ')
    head.rotation.set(0.069 * Math.sin(2.23 * t), -0.39 - turn(t - 0.39), 0.32 + bow(t - 0.31) * 0.138, 'YXZ')
    head.position.y = 4.85 + bow(t - 0.31) * 0.322
    head.position.z = turn(t - 0.39) * 0.51
    const start = 2.83
    for (let i = 0; i <= body.steps; i++) {
      const v = i / body.steps,
        d = start + (length - start) * v
      const p = path[i]
      lane.place(s, t, d, p, perspective)
      if (d < 6.1) {
        dir.set(-d, 1.91, 0).applyQuaternion(lead.quaternion).add(lead.position)
        p.lerp(dir, 1 - ease((d - start) / 3.27))
      }
    }
    body.fit(path)
    const last = path.at(-1)
    dir.subVectors(path.at(-3), last)
    fin.position.copy(last)
    fin.position.y -= 2.5
    fin.rotation.set(0.1 * Math.sin(2.4 * t), -Math.atan2(dir.z, dir.x), 0.13 * Math.cos(t * 1.6), 'YXZ')
    for (const [j, { hull, pole }] of boats.entries()) {
      const i = body.steps - (j * 4 + 1) * 8,
        p = path[i]
      dir.subVectors(path[i - 2], path[i + 2])
      hull.position.set(p.x, 0, p.z)
      hull.rotation.y = -Math.atan2(dir.z, dir.x)
      const k = Math.min(1, (length - start) / n / 4.9)
      hull.scale.set(k, 1, k)
      pole.scale.y = Math.max(0.34, p.y - 0.74)
    }
  }
}
