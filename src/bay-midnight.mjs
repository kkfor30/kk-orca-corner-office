// Midnight regatta. The finish is baked into the town / cabin / floats' existing
// vertex-colour batches. No per-frame lighting, extra materials or image maps.
import * as T from '../assets/vendor/three.mjs'
import { group, mesh, lit, box } from './geometry.mjs'

import { lathe } from './bay-fest-profile.mjs'
const tau = 2 * Math.PI
const gold = '#ffbe4a',
  pearl = '#fff5ce',
  ink = '#143361'
const white = new T.Color('#fffced')

const silk = ['#f6a926', '#337ede', '#ffdc79', '#fcf2cb', '#13a6a3', '#2354a6']
const skins = []
function skin(color, small) {
  return lathe(
    small ? 9 : 12,
    [
      [-1.23, 0, color],
      [-0.86, 0.62, color],
      [-0.36, 0.93, color],
      [0.21, 1, color],
      [0.74, 0.84, color],
      [1.04, 0.48, color],
      [1.14, 0, color],
    ],
    ([x, y, z], c) => {
      const key = Math.max(0, -0.44 * x + 0.64 * y + 0.6 * z)
      const edge = Math.max(0, 0.98 * x - 0.32 * y)
      const glint = Math.exp(-7 * ((x + 0.49) ** 2 + (y - 0.76) ** 2 + (z - 0.62) ** 2))
      c.multiplyScalar(0.27 + 0.77 * key + 0.41 * edge ** 4).lerp(white, 0.55 * glint)
    },
  )
}
const finish = lit('#ffffff')
let flare, tie
export function balloon(p, r, tint) {
  flare ??= new T.CylinderGeometry(1, 0, 0.01, 7, 1, true).rotateX(Math.PI / 2)
  tie ??= new T.CylinderGeometry(0, 0.135, 0.185, 5, 1, true)
  const g = group(p)
  g.scale.setScalar(r)
  const small = r < 0.5
  const id = small ? tint + silk.length : tint
  skins[id] ??= skin(silk[tint], small)
  mesh(g, skins[id], finish, 0, 0, 0)
  const gleam = mesh(g, flare, lit(pearl), -0.425, 0.688, 0.806)
  gleam.scale.set(0.113, 0.23, 1)
  gleam.rotation.set(-0.45, -0.44, -0.55)
  const knot = mesh(g, tie, lit(gold), 0, -1.25, 0)
  knot.rotation.z = -0.23
}

function spruce(n) {
  // Three separate skirts, with the lip of the lower boughs in shadow.
  const bands = []
  for (let j = 0; j < 3; j++) {
    const y = 0.38 + 0.545 * j,
      r = 0.68 - 0.13 * j
    bands.push(
      [y - 0.11, 0, '#142742'],
      [y, r, '#163254'],
      [y + 0.16, r * 0.86, '#437791'],
      [y + 1.02, 0, j === 2 ? '#d8edf8' : '#70a6ba'],
    )
  }
  return lathe(n, bands, (v, c, x, z, i, j) => {
    if (v[0] || v[2]) v[1] += (i % 2 ? 0.065 : -0.056) + 0.04 * x
    c.multiplyScalar(0.46 + 0.48 * Math.max(0, 0.79 * z - 0.61 * x))
  })
}
const boughs = []
let jewel
function facet(g, x, y, z, a, b, d, color) {
  jewel ??= new T.SphereGeometry(1, 4, 2)
  mesh(g, jewel, lit(color), x, y, z).scale.set(a, b, d)
}
export function midnightPine(g, near) {
  boughs[Number(near)] ??= spruce(near ? 7 : 5)
  mesh(g, boughs[Number(near)], finish, 0, 0, 0)
  if (near) facet(g, 0, 2.52, 0, 0.096, 0.19, 0.096, gold)
}

export function dial(parent, plan, y) {
  // Brass inlay in the walkway, flush with the floor and clear of the table legs.
  const compact = plan.narrow || plan.square
  const x = compact ? plan.festive.x + (plan.square ? 0.57 : 0) : (plan.table.x + plan.lounges[0].x) / 2
  const z = compact
    ? plan.festive.z - (plan.square ? 0.92 : 0)
    : Math.min(plan.depth / 2 - 2.02, plan.edge + 8.1)
  const g = group(parent, x, y + 0.021, z)
  g.scale.setScalar(compact ? 1.24 : 1.87)
  const ring = (a, b, h, c) => {
    mesh(
      g,
      lathe(36, [
        [0, b, c],
        [0, a, c],
      ]),
      finish,
      0,
      h,
      0,
    )
  }
  ring(0, 1, 0, '#1c3960')
  ring(0.944, 1, 0.003, '#edb457')
  ring(0.65, 0.67, 0.004, '#8da7ae')
  for (let i = 0; i < 12; i++) {
    const theta = (i * tau) / 12,
      major = i % 3 === 0
    const tick = mesh(
      g,
      new T.PlaneGeometry(major ? 0.085 : 0.046, major ? 0.23 : 0.125),
      lit(major ? pearl : gold),
      0.811 * Math.sin(theta),
      0.007,
      0.811 * Math.cos(theta),
    )
    tick.rotation.order = 'YXZ'
    tick.rotation.set(-Math.PI / 2, theta, 0)
  }
  for (const [a, l, c] of [
    [0.49, 0.79, pearl],
    [0.043, 0.53, gold],
  ]) {
    const hand = group(g)
    hand.rotation.y = a
    facet(hand, 0, 0.021, -l * 0.39, 0.064, 0.014, l * 0.61, c)
  }
  ring(0, 0.101, 0.04, gold)
  for (const d of [-1, 1]) {
    facet(g, 1.27 * d, 0.015, 0, 0.21, 0.009, 0.061, pearl)
    facet(g, 1.27 * d, 0.015, 0, 0.046, 0.012, 0.26, gold)
  }
}

export function coronet(prop) {
  const g = group(prop)
  g.rotation.z = 0.084
  const band = lathe(
    20,
    [
      [-0.043, 0.119, '#ab4815'],
      [-0.029, 0.145, pearl],
      [-0.01, 0.143, '#bf5d17'],
      [0.018, 0.147, gold],
      [0.066, 0.153, '#ffe5a1'],
      [0.058, 0.126, '#b45013'],
      [0.012, 0.12, '#983134'],
      [0.01, 0, '#6e2031'],
    ],
    (v, c, x, z, i, j) => {
      if (j === 4 || j === 5) v[1] += i % 4 === 0 ? 0.075 : i % 2 ? 0.005 : -0.02
      c.multiplyScalar(0.7 + 0.48 * Math.max(0, 0.75 * z - 0.65 * x))
    },
  )
  mesh(g, band, finish, 0, 0, 0)
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    facet(g, 0.153 * Math.sin(a), 0.142, 0.153 * Math.cos(a), 0.019, 0.025, 0.019, pearl)
  }
  facet(g, 0, 0.042, 0.154, 0.042, 0.059, 0.014, pearl)
  facet(g, 0, 0.042, 0.166, 0.031, 0.042, 0.016, '#ce2544')
}

// Preserve the rocking pivot at the waterline. The hull flares and sweeps
// up at the prow, while the aft deck is cut short and squared off.
let hull
function makeHull() {
  return lathe(
    12,
    [
      [0.018, 1.57, ink],
      [0.35, 1.91, '#226786'],
      [0.47, 2.01, '#de8235'],
      [0.57, 2.04, pearl],
      [0.57, 1.81, '#944f28'],
      [0.56, 0, '#522f32'],
    ],
    (v, c, x, z) => {
      v[1] += 0.33 * Math.max(0, x) ** 4 + 0.09 * x * x
      v[0] = Math.max(-1.79, v[0])
      v[2] *= 0.36 * (1 - 0.35 * x)
      c.multiplyScalar(0.68 + 0.31 * z * z)
    },
  )
}
function pennant(g, x, y, length, height, tint) {
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.quadraticCurveTo(-0.48 * length, -height * 0.34, -length, -height * 0.18)
  shape.lineTo(-0.64 * length, height * 0.23)
  shape.lineTo(-length, height * 0.87)
  shape.quadraticCurveTo(-0.49 * length, height * 0.65, 0, height)
  const geo = new T.ExtrudeGeometry(shape, { curveSegments: 3, bevelEnabled: false, depth: 0.032 })
  const flag = mesh(g, geo, lit(tint), x, y, 0)
  flag.rotation.x = -0.25
}
function sail(g, side, h, cloth) {
  const geo = new T.PlaneGeometry(1, 1, 4, 4)
  const coords = geo.attributes.position
  const colors = []
  for (let i = 0; i < coords.count; i++) {
    const t = coords.getY(i) + 0.5,
      s = 0.5 + side * coords.getX(i)
    const billow = Math.sin(s * Math.PI) * (1 - t)
    const x = side * (0.08 + s * (1 - t * 0.94) * 1.36 + 0.22 * s * Math.sin(t * Math.PI))
    coords.setXYZ(i, x - 0.19, 0.83 + t * h + 0.2 * s - 0.07 * billow, 0.32 * billow - 0.14 * s)
    const shade = new T.Color(cloth).multiplyScalar(0.58 + 0.38 * s + 0.38 * billow)
    colors.push(shade.r, shade.g, shade.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const front = geo.index.array
  geo.setIndex([...front, ...front.slice().reverse()])
  mesh(g, geo, finish, 0, 0, 0)
}
function launch(fx, u, v, w, yaw, kind) {
  const g = fx.float(u, v, (w * fx.w) / 4.1)
  fx.rock(g)
  g.rotation.y += yaw
  hull ??= makeHull()
  mesh(g, hull, finish, 0, 0, 0)
  const trim = (x, y, z, a, b, d, c) => box(g, x, y, z, a, b, d, lit(c), 0)
  const sailboat = kind === 'flagship' || kind === 'clipper'
  if (sailboat) {
    trim(-0.2, 1.78, 0, 0.059, 2.52, 0.059, pearl)
    sail(g, -1, 1.97, kind === 'flagship' ? gold : '#68c8c7')
    sail(g, 1, 1.5, pearl)
    pennant(g, -0.19, 2.76, 0.73, 0.26, '#ed5c38')
    facet(g, -0.2, 3.12, 0, 0.097, 0.27, 0.095, pearl)
    facet(g, -0.2, 3.12, 0, 0.25, 0.081, 0.082, pearl)
    if (kind === 'flagship') {
      facet(g, -0.79, 1.54, 0.26, 0.126, 0.376, 0.054, pearl)
      facet(g, -0.79, 1.54, 0.26, 0.325, 0.123, 0.052, pearl)
      for (let j = -1; j <= 1; j++) facet(g, j * 0.47, 0.255, 0.69 - j * 0.043, 0.07, 0.084, 0.04, gold)
    }
  } else {
    const tug = kind === 'tug',
      x = tug ? 0.35 : -0.36
    trim(x, 0.91, 0, tug ? 1.15 : 1.96, 0.69, 0.94, tug ? '#bb4531' : '#457b99')
    trim(x, 1.3, 0, tug ? 1.43 : 2.3, 0.14, 1.17, pearl)
    for (let j = 0; j < (tug ? 2 : 4); j++)
      trim(x + (j - (tug ? 0.5 : 1.5)) * 0.46, 0.97, 0.486, 0.335, 0.35, 0.045, '#ffe49e')
    if (tug) trim(-0.86, 1.04, 0, 0.35, 0.98, 0.36, ink)
    trim(x - 0.21, 1.66, 0, 0.06, 0.77, 0.06, gold)
    pennant(g, x - 0.21, 1.82, 0.67, 0.27, tug ? gold : '#f44e46')
  }
  fx.pool(g, -0.2, sailboat ? 3.12 : 0.96, 0.32, 1.87, 1.64, '#ffe08c', 0.48)
  fx.reflect(g, 0, 0.45, 3, kind === 'flagship' ? 2.23 : 2.97, '#efb659', 0.55)
}
export function regatta(fx) {
  if (fx.small) {
    launch(fx, 0.076, 0.67, 0.078, 0.46, 'clipper')
    launch(fx, 0.099, 0.803, 0.065, -0.27, 'tug')
    launch(fx, fx.plan.narrow ? 0.548 : 0.451, fx.plan.narrow ? 0.96 : 0.968, 0.087, -0.13, 'flagship')
    launch(fx, 0.971, 0.69, 0.056, 0.42, 'ferry')
  } else {
    launch(fx, 0.105, 0.32, 0.054, 0.55, 'clipper')
    launch(fx, 0.062, 0.503, 0.064, -0.22, 'tug')
    launch(fx, 0.071, 0.726, 0.055, 0.66, 'ferry')
    if (fx.w / fx.h > 1.7) launch(fx, 0.494, 0.979, 0.052, -0.19, 'flagship')
    else launch(fx, 0.494, 0.97, 0.088, -0.19, 'flagship')
    launch(fx, 0.952, 0.583, 0.061, 0.37, 'clipper')
    launch(fx, 0.91, 0.372, 0.051, -0.53, 'ferry')
  }
}
