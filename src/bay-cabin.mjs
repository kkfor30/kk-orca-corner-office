import { lathe } from './bay-fest-profile.mjs'
import { balloon, dial } from './bay-midnight.mjs'
import * as T from '../assets/vendor/three.mjs'
import { group, box, mesh, cylinder, lit, bake } from './geometry.mjs'
import { DESK, floorY, RISE, TOP } from './plan.mjs'
import { shape } from './bay-harbor-hill.mjs'
import { crystal } from './bay-harbor-tower.mjs'
import { move, railway, balloonFall, animateCabin } from './bay-cabin-motion.mjs'

const snow = '#fff3d6',
  gold = '#ffc251',
  navy = '#17284b',
  fir = '#147065',
  berry = '#b72638',
  brass = '#c18a44',
  coal = '#192032',
  milk = lit('#ffefc1'),
  mint = lit('#96ffd2'),
  amber = lit('#ffbf43'),
  red = lit('#fc5032')
export const cabins = {
  christmas: {
    floor: ['#bd9c81', '#cfaa8c', '#d3b495', '#b9977f'],
    top: '#714139',
    sofa: ['#972e39', '#dd5142'],
    plain: '#abded9',
    rug: ['#174e61', '#9de4e4', '#287085'],
    shade: '#ac3438',
    bulb: '#fff0cb',
    glowTint: '#ffce89',
    counter: '#a35234',
    cabinet: '#9a263b',
  },
  newyear: {
    floor: ['#b68b6e', '#b9987e', '#af927b', '#a48368'],
    top: '#243d59',
    sofa: ['#233757', '#326382'],
    plain: '#344c6b',
    rug: ['#14264d', '#ffcc67', '#173261'],
    shade: brass,
    bulb: '#ffe496',
    glowTint: '#ffd693',
    counter: brass,
    cabinet: '#17284e',
  },
  cny: {
    floor: ['#d2a272', '#daaf81', '#c99169', '#d8a573'],
    top: '#84422e',
    sofa: ['#1b5b56', '#33877a'],
    plain: '#f5cf99',
    rug: ['#533343', '#eca661', '#863f39'],
    shade: '#bd4534',
    bulb: '#ffbe69',
    glowTint: '#ffb377',
    counter: '#a56638',
    cabinet: '#823d2b',
  },
  halloween: {
    floor: ['#73646c', '#67535c', '#826b6b', '#81656e'],
    top: '#21464b',
    sofa: ['#392840', '#804673'],
    plain: '#455167',
    rug: ['#331d45', '#dd7535', '#492653'],
    shade: '#367666',
    bulb: '#93ffbf',
    glowTint: '#98ebc8',
    counter: '#543448',
    cabinet: '#17454c',
  },
}
const orb = new T.SphereGeometry(1, 8, 5)
const facet = new T.IcosahedronGeometry(1)
function bead(p, x, y, z, w, h, d, c, rough = false) {
  const o = mesh(p, rough ? facet : orb, c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
const block = (p, x, y, z, w, h, d, c) => box(p, x, y, z, w, h, d, c, 0)
const disk = (p, x, y, z, r, h, c, b = r, n = 9) => cylinder(p, x, y, z, r, h, c, b, n)
function stick(p, a, b, t, c) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b)
  const o = block(p, (v.x + end.x) / 2, (v.y + end.y) / 2, (v.z + end.z) / 2, t, v.distanceTo(end), t, c)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(v).normalize())
  return o
}
const circle = (p, x, y, z, r, height, c) => disk(p, x, y, z, r, height, c, r, 12).rotateX(Math.PI / 2)
function sparkle(p, x, y, z, size, c) {
  const stars = Array.from({ length: 8 }, (_, i) => {
    const r = size * (i % 2 ? 0.26 : 1)
    return [r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]
  })
  shape(p, x, y, z, stars, c, 0.016)
}
function steam(p, x, y, z, k, dinner = false) {
  for (let i = 0; i < 3; i++) {
    const a = group(p, x + i * k * 0.16 - k * 0.16, y, z)
    const size = k * (i === 1 ? 1 : 0.72)
    move(a, (o, { time, reserved }) => {
      const q = time * 2.76 + i * 2.094
      o.position.y = y + 0.051 * k * (1 + Math.sin(q))
      o.rotation.z = 0.214 * Math.sin(0.827 * q)
      o.scale.setScalar(dinner && reserved ? 0 : size * (0.863 + 0.242 * Math.cos(q)))
    })
    for (let j = 0; j < 4; j++) {
      const f = (t) => [Math.sin(t * 1.77 + i) * 0.041, t * 0.106, 0]
      stick(a, f(j), f(j + 1), 0.037 - j * 0.005, milk)
    }
  }
}
function gift(p, x, y, z, k, color) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  block(g, 0, 0.38, 0, 1, 0.76, 0.84, color)
  block(g, 0, 0.81, 0, 1.07, 0.18, 0.91, color)
  block(g, 0, 0.46, 0, 0.148, 0.934, 0.942, milk)
  block(g, 0, 0.46, 0, 1.084, 0.928, 0.13, amber)
  for (const d of [-1, 1]) bead(g, 0.144 * d, 1, 0, 0.194, 0.105, 0.09, milk, true).rotation.z = d * 0.42
}

function train(p, plan) {
  const a = -plan.width / 2 + 0.32,
    b = plan.stairs.x - 1.56
  const rail = group(p, 0, RISE + floorY + 0.994, plan.edge - 0.07)
  block(rail, (a + b) / 2, 0, 0, b - a, 0.075, 0.4, fir)
  for (const d of [-1, 1]) block(rail, (a + b) / 2, 0.059, 0.14 * d, b - a, 0.042, 0.045, brass)
  const wheelProfile = lathe(10, [
    [-0.056, 0.188, coal],
    [0.037, 0.197, coal],
    [0.061, 0.127, gold],
    [0.089, 0.061, berry],
    [0.089, 0, berry],
  ])
  const g = group(rail),
    cars = []
  const k = Math.min(plan.narrow ? 0.913 : 1, (b - a - 0.5) / 7.55)
  g.scale.setScalar(k)
  for (let i = 0; i < 4; i++) {
    const car = group(g, -1.99 * i, 0, 0)
    if (i) cars.push(car)
    const w = i ? 1.39 : 2.12
    block(car, 0, 0.286, 0, w, 0.19, 0.656, berry)
    block(car, 0, 0.372, 0, w + 0.04, 0.064, 0.69, amber)
    if (i) {
      box(car, 0, 0.515, 0, w, 0.249, 0.61, i % 2 ? fir : berry, 0.052)
      gift(car, -0.293, 0.62, 0, 0.575, [0, '#64c9cf', '#ef503b', '#ffad39'][i])
      gift(car, 0.313, 0.62, 0, 0.43, i % 2 ? '#e63646' : '#4bbcac')
      block(car, 0.89, 0.22, 0, 0.5, 0.085, 0.15, brass)
    }
    for (const side of [-1, 1])
      for (const x of i ? [-0.43, 0.43] : [-0.656, 0.08, 0.736]) {
        // The flange, tyre and central button form one wheel with no
        // overlapping sidewalls. Only the outer face carries brass.
        const wheel = mesh(car, wheelProfile, lit('#fff'), x, 0.192, side * 0.343)
        wheel.rotation.x = (side * Math.PI) / 2
      }
  }
  box(g, -0.542, 0.832, 0, 0.87, 0.92, 0.704, '#f13d31', 0.044)
  // Curved eaves and a narrow cream waist along the cab.
  const canopy = group(g, -0.542, 1.274, 0)
  canopy.rotation.y = Math.PI / 2
  shape(
    canopy,
    0,
    0,
    -0.55,
    [
      [-0.49, 0],
      [-0.49, 0.074],
      [-0.32, 0.156],
      [0, 0.19],
      [0.32, 0.156],
      [0.49, 0.074],
      [0.49, 0],
    ],
    '#c61931',
    1.1,
  )
  block(g, -0.542, 1.262, 0, 1.099, 0.042, 0.96, amber)
  block(g, -0.542, 0.723, 0, 0.898, 0.061, 0.733, amber)
  for (const d of [-1, 1]) block(g, 0.023, 0.211, d * 0.451, 1.389, 0.052, 0.044, '#dcc6a6')

  for (const side of [-1, 1])
    for (const x of [-0.742, -0.36]) {
      block(g, x, 0.988, side * 0.358, 0.293, 0.409, 0.028, brass)
      block(g, x, 0.988, side * 0.379, 0.229, 0.338, 0.021, '#203654')
      block(g, x - 0.046, 1.015, side * 0.39, 0.05, 0.24, 0.012, '#8edbec').rotation.z = -0.27
    }
  disk(g, 0.455, 0.713, 0, 0.346, 1.088, fir, 0.346, 10).rotation.z = Math.PI / 2
  for (const x of [0.16, 0.78, 1]) disk(g, x, 0.713, 0, 0.354, 0.074, amber).rotation.z = Math.PI / 2
  disk(g, 0.679, 1.12, 0, 0.17, 0.445, coal, 0.125)
  disk(g, 0.679, 1.367, 0, 0.214, 0.105, berry)
  disk(g, 0.1, 1.056, 0, 0.132, 0.164, brass)
  bead(g, 1.097, 0.735, 0, 0.129, 0.155, 0.155, milk)
  for (let i = 0; i < 3; i++)
    bead(
      g,
      0.658 - 0.234 * i,
      1.61 + i * 0.138,
      0,
      0.091 + i * 0.048,
      0.101 + i * 0.036,
      0.123,
      i === 2 ? '#aacddb' : milk,
      true,
    )
  const parcel = group(rail)
  gift(parcel, 0, 0, 0, 1, berry)
  const path = railway(rail, g, cars, a, b, k, plan, parcel)
  const point = (v) => {
    const [x, z] = path(v)
    return [x, 0.042 - 0.095 * z, z]
  }
  for (let i = 0; i < 10; i++) {
    const v = b - 1.12 + i * 0.228
    stick(rail, point(v), point(v + 0.228), 0.124, fir)
  }
}

function treats(p, plan, fest) {
  const g = group(p, plan.kitchen.x, floorY + 1.16, plan.kitchen.z + 0.08)
  block(g, 0, -0.093, 0.451, 4.6, 0.055, 0.072, fest === 'halloween' ? mint : amber)
  if (fest === 'halloween') return potion(g, plan.narrow)
  if (fest === 'newyear') {
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 4 - row; i++) {
        const x = (i - (3 - row) * 0.5) * 0.493,
          y = 0.345 * row
        disk(g, x, y + 0.029, 0, 0.138, 0.04, brass)
        disk(g, x, y + 0.117, 0, 0.027, 0.161, milk)
        disk(g, x, y + 0.226, 0, 0.221, 0.164, amber, 0.046)
        disk(g, x, y + 0.327, 0, 0.235, 0.036, milk)
      }
    for (const side of [-1, 1]) {
      disk(g, side * 1.531, 0.363, 0, 0.164, 0.706, navy)
      disk(g, side * 1.531, 0.801, 0, 0.075, 0.225, brass, 0.166)
      disk(g, side * 1.531, 0.37, 0, 0.17, 0.263, gold)
      sparkle(g, side * 1.531, 1.209, 0, 0.204, '#ffe17e')
    }
  } else if (fest === 'christmas') {
    for (const side of [-1, 1]) {
      const x = 1.64 * side
      disk(g, x, 0.412, 0, 0.251, 0.8, '#7d3c24', 0.298)
      disk(g, x, 0.83, 0, 0.116, 0.14, brass, 0.304)
      disk(g, x, 0.426, 0, 0.297, 0.25, berry)
      block(g, x, 0.426, 0.298, 0.077, 0.24, 0.01, milk)
      for (let i = 0; i < 3; i++)
        block(g, x, 0.431 + i * 0.061, 0.303, 0.31, 0.029, 0.01, milk).rotation.z = -0.34
    }
    for (let i = -1; i <= 1; i++) {
      const x = 0.77 * i
      disk(g, x, 0.283, 0, 0.295, 0.485, i ? fir : '#d33f3e', 0.24)
      disk(g, x, 0.553, 0, 0.301, 0.061, milk)
      disk(g, x, 0.585, 0, 0.253, 0.023, '#5a2920')
      for (let j = 0; j < 3; j++)
        bead(g, x + (j - 1) * 0.106, 0.597, 0.051 * j, 0.085, 0.073, 0.076, milk, true)
      stick(g, [x - 0.11, 0.499, 0], [x - 0.238, 0.926, 0], 0.063, berry)
      circle(g, x + 0.274, 0.291, 0, 0.144, 0.08, milk)
      circle(g, x + 0.283, 0.294, 0.034, 0.094, 0.038, berry)
      steam(g, x, 0.693, 0, i ? 0.65 : 1.42)
    }
    for (let j = -2; j <= 2; j++) sparkle(g, 0.814 * j, -0.549, 0.424, 0.169, '#ffecae')
  } else {
    bead(g, 0, 0.423, 0, 0.5, 0.424, 0.426, fir)
    disk(g, 0, 0.737, 0, 0.24, 0.187, amber, 0.39)
    disk(g, 0, 0.902, 0, 0.1, 0.12, fir)
    stick(g, [-0.406, 0.36, 0], [-0.729, 0.701, 0], 0.153, fir)
    for (let i = 0; i < 4; i++)
      stick(
        g,
        [0.39 + 0.32 * Math.sin((i * Math.PI) / 4), 0.436 + 0.314 * Math.cos((i * Math.PI) / 4), 0],
        [
          0.39 + 0.32 * Math.sin(((1 + i) * Math.PI) / 4),
          0.436 + 0.314 * Math.cos(((1 + i) * Math.PI) / 4),
          0,
        ],
        0.073,
        brass,
      )
    steam(g, -0.754, 0.727, 0, 0.66)
    for (const d of [-1, 1]) {
      disk(g, d * 1.01, 0.183, 0.093, 0.196, 0.284, snow, 0.121)
      disk(g, d * 1.01, 0.326, 0.093, 0.15, 0.023, brass)
      disk(g, d * 1.681, 0.105, 0, 0.433, 0.18, '#c17231', 0.381)
      for (let i = 0; i < 5; i++)
        bead(
          g,
          d * 1.681 + 0.219 * Math.cos(1.256 * i),
          0.266,
          0.217 * Math.sin(1.256 * i),
          0.147,
          0.122,
          0.148,
          milk,
        )
    }
  }
}
function hearth(p, plan) {
  const { x, z } = plan.lounges[0]
  const g = group(p, x + (plan.narrow ? 3.3 : -3.342), floorY, z - 0.712)
  block(g, 0, 0.664, 0, 1.99, 1.284, 0.614, '#8b372e')
  block(g, 0, 0.087, 0.074, 2.209, 0.155, 0.787, '#dd9958')
  block(g, 0, 1.4, 0, 2.243, 0.181, 0.754, snow)
  block(g, 0, 1.263, 0.331, 2.126, 0.136, 0.112, brass)
  block(g, 0, 0.583, 0.333, 1.446, 0.872, 0.088, coal)
  for (const d of [-1, 1]) {
    block(g, 0.712 * d, 1.658, 0, 0.205, 0.337, 0.194, '#bd3035')
    bead(g, 0.712 * d, 1.906, 0, 0.073, 0.132, 0.071, amber)
  }
  for (let i = -2; i <= 2; i++) {
    const y = 0.411 - Math.abs(i) * 0.089
    const flame = group(g, i * 0.215, 0.23, 0.421)
    move(flame, (o, { time }) => {
      o.rotation.z = 0.17 * Math.sin(6.4 * time + i)
      o.scale.y = 0.98 + 0.151 * Math.cos(5.27 * time + i * 1.6) + 0.077 * Math.sin(8.4 * time + i)
    })
    bead(flame, 0, 0.044 + y * 0.59, 0, 0.221, y, 0.133, red, true).rotation.z = i * 0.173
    bead(flame, 0, 0.037 + y * 0.386, 0.077, 0.158, y * 0.815, 0.103, amber, true)
  }
  for (let i = -1; i <= 1; i++)
    block(g, i * 0.28, 0.205, 0.498, 0.47, 0.119, 0.214, '#533330').rotation.z = i * 0.227
}
function snowflake(p, x, y, z, s) {
  for (let i = 0; i < 6; i++) {
    const f = group(p, x, y, z)
    f.rotation.z = (i * Math.PI) / 3
    f.scale.setScalar(s)
    block(f, 0, 0.45, 0, 0.067, 0.901, 0.047, milk)
    for (const d of [-1, 1]) stick(f, [0, 0.454, 0], [0.248 * d, 0.672, 0], 0.061, milk)
  }
}

function countdown(p, plan, window, rail, mid) {
  const w = plan.width
  const roof = group(p, 0, TOP + 0.521, -plan.depth / 2 + 1.054)
  const end = w / 2 - 0.84
  // Two irregular bouquets on each side leave a view through to the houses.
  // Preserve a separate rigid pivot for each balloon in the countdown.
  for (const side of [-1, 1]) {
    const palette = side === 1 ? [3, 1, 5, 0, 3, 4, 0, 2, 1, 0] : [0, 2, 4, 3, 1, 5, 2, 0, 3, 1]
    const unit = Math.min(1.01, (end - 2.65) / 10.5)
    const cord = (t) => [side * (2.65 + t * (end - 2.65)), -0.2 - 0.57 * Math.sin(t * Math.PI), 0.12]
    for (let i = 0; i < 12; i++) stick(roof, cord(i / 12), cord((i + 1) / 12), 0.036, amber)
    for (let i = 0; i < 2; i++) {
      const anchor = i ? 0.82 : 0.138
      const [x, y, z] = cord(anchor)
      const lift = side === (i ? -1 : 1) ? 0.28 : 0
      const cluster = [
        [-1.54, 0.91, 0.53],
        [-0.7, 1.41, 0.68],
        [0.22, 0.77, 0.55],
        [1.09, 1.23, 0.69],
        [0.36, 1.92, 0.58],
      ]
      for (const [j, [offset, altitude, scale]] of cluster.entries()) {
        const id = i * 5 + j
        const r = unit * scale * (1 + 0.12 * Math.sin(id * 19.3 + side))
        const bulb = group(
          roof,
          x + side * offset * unit,
          y + unit * (altitude + 0.22 * Math.cos(id * 1.5 + side) + lift),
          z + (j % 2 ? -0.29 : 0.22),
        )
        balloonFall(bulb, id + (side === 1 ? 10 : 0), r, plan)
        balloon(bulb, r, palette[id])
        if (j < 4)
          stick(roof, [x, y, z], [bulb.position.x, bulb.position.y - r, bulb.position.z], 0.022, milk)
      }
    }
    for (const t of [0.37, 0.5, 0.63]) {
      const [x, y, z] = cord(t)
      sparkle(roof, x, y - 0.11, z, unit * (t === 0.5 ? 0.248 : 0.124), '#ffe18b')
    }
  }
  dial(p, plan, floorY)
  const k = group(window, mid + (plan.square || plan.narrow ? 0 : 1.68), -1.36, 0.104)
  k.scale.setScalar(0.793)
  circle(k, 0, 0, 0, 0.777, 0.08, amber)
  circle(k, 0, 0, 0.06, 0.684, 0.068, navy)
  for (let i = 0; i < 12; i++) {
    const j = group(k)
    j.rotation.z = (i * Math.PI) / 6
    block(j, 0, 0.56, 0.101, 0.064, i % 3 ? 0.099 : 0.205, 0.052, milk)
  }
  for (const [angle, r] of [
    [-0.49, 0.481],
    [-0.043, 0.331],
  ])
    stick(k, [0, 0, 0.168], [r * Math.sin(angle), r * Math.cos(angle), 0.174], 0.057, amber)
  for (const d of [-1, 1]) sparkle(k, (plan.narrow ? 1.115 : 1.94) * d, -0.054, 0.02, 0.289, '#ffd26d')
  const a = -w / 2 + 0.567,
    b = plan.stairs.x - 1.639
  for (let i = 0; i < 5; i++) {
    const x = a + (i * (b - a)) / 5,
      s = (b - a) / 5
    for (let j = 0; j < 8; j++) {
      const pos = (t) => [x + t * s, -0.063 - 0.489 * Math.sin(t * Math.PI), 0.038]
      stick(rail, pos(j / 8), pos((j + 1) / 8), 0.034, amber)
    }
    sparkle(rail, x + 0.5 * s, -0.485, 0.055, 0.237, '#ffe1a0')
  }
  const lamp = group(p, plan.table.x, floorY + DESK + 0.082, plan.table.z)
  move(lamp, (node, { time, reserved }) => {
    node.scale.setScalar(reserved ? 0 : 1)
    node.rotation.y = time * 0.186
  })
  disk(lamp, 0, 0.046, 0, 0.394, 0.092, '#173362', 0.437, 16)
  disk(lamp, 0, 0.097, 0, 0.379, 0.032, '#f8dd9c', 0.408, 16)
  disk(lamp, 0, 0.141, 0, 0.242, 0.078, '#f3fbff', 0.349, 16)
  crystal(lamp, 0.352).position.y = 0.476
}

export function candelabra(p, x, top, z) {
  const g = group(p, x, top, z + 0.61)
  block(g, 0, -0.305, 0, 0.046, 0.614, 0.046, coal)
  for (const d of [-1, 1]) {
    stick(g, [0, -0.472, 0], [d * 0.335, -0.715, 0], 0.058, brass)
    disk(g, d * 0.336, -0.685, 0, 0.137, 0.103, coal, 0.087)
    disk(g, d * 0.336, -0.532, 0, 0.075, 0.209, '#9ac2a7')
    bead(g, d * 0.336, -0.344, 0, 0.104, 0.161, 0.113, mint, true).rotation.z = 0.312 * d
  }
}
function potion(g, narrow) {
  const k = group(g, narrow ? 0.18 : 0, 0.004, 0.221)
  for (let i = -1; i <= 1; i++) {
    const leg = group(k, 0.47 * i, 0.14, 0)
    block(leg, 0, 0, 0, 0.149, 0.283, 0.149, brass).rotation.z = i * 0.29
    bead(k, i * 0.315, 0.141, 0.255, 0.174, 0.23, 0.139, mint, true)
  }
  // One turned kettle with burnished rim. Preserve the pot's footprint
  // and the potion level used by the bubbles above it.
  mesh(
    k,
    lathe(
      16,
      [
        [0.168, 0, '#291637'],
        [0.172, 0.481, '#31243b'],
        [0.31, 0.758, '#492048'],
        [0.556, 0.824, '#641b68'],
        [0.767, 0.755, '#452659'],
        [0.908, 0.619, '#26233b'],
        [0.954, 0.81, '#a05d22'],
        [1.003, 0.847, '#ec9854'],
        [1.067, 0.817, '#ffd466'],
        [1.101, 0.724, '#301843'],
        [1.147, 0.678, '#4fdeb1'],
        [1.152, 0, '#dafda4'],
      ],
      (v, c, x, z, i, j) => {
        if (j < 10)
          c.multiplyScalar(
            0.75 + 0.189 * z - 0.21 * x + 0.31 * Math.pow(Math.max(0, -0.612 * x + 0.79 * z), 24),
          )
      },
    ),
    lit('#fff'),
    0,
    0,
    0,
  )
  block(k, 0, 0.638, 0.784, 0.232, 0.232, 0.045, mint).rotation.z = 0.785
  for (const d of [-1, 1]) {
    block(k, 0.831 * d, 0.814, 0, 0.327, 0.131, 0.182, brass)
    for (let i = 0; i < 2; i++) {
      const x = (1.39 + i * 0.403) * d,
        h = i ? 0.3 : 0.483
      disk(g, x, h / 2, 0, 0.136, h, i ? '#dc6223' : '#17a778', 0.162, 7)
      disk(g, x, h + 0.091, 0, 0.069, 0.191, brass)
      block(g, x, h / 2, 0.161, 0.143, 0.171, 0.017, milk)
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = Math.sin(i * 2.33) * 0.54,
      y = 1.184 + (i % 4) * 0.173,
      r = 0.064 + (i % 3) * 0.039
    const bubble = bead(k, x, y, 0.327 * Math.cos(2 * i), r, r, r, i % 2 ? lit('#63e28b') : mint, true)
    move(bubble, (o, { time }) => {
      const f = (time * (0.42 + i * 0.008) + i * 0.347) % 1
      o.position.y = 1.132 + f * 0.817
      o.position.x = x + 0.083 * Math.sin(f * 5 + i)
      o.scale.setScalar(Math.sin(Math.PI * f) ** 0.69)
    })
  }
  const ghost = group(k, narrow ? 1.391 : 1.637, 2.139, 2.864)
  ghost.rotation.z = -0.217
  ghost.scale.setScalar(1.223)
  move(ghost, (o, { time }) => {
    const f = Math.min(1, ((time + 2.71) % 16) / 10)
    const q = f * Math.PI * 2,
      arc = Math.sin(f * Math.PI)
    o.position.set(
      (narrow ? 1.48 : 1.69) * Math.sin(q),
      1.247 + arc * (1.157 + 0.164 * Math.cos(3 * q)),
      0.48 + 3.19 * arc,
    )
    o.rotation.z = -0.186 * Math.sin(q)
    o.scale.setScalar(1.19 * Math.min(1, arc * 2.34))
  })
  bead(ghost, 0, 0.12, 0, 0.517, 0.594, 0.407, lit('#d4fff1'))
  disk(ghost, 0, -0.154, 0, 0.486, 0.421, lit('#d4fff1'), 0.56, 12).scale.z = 0.788
  for (let i = -1; i <= 1; i++) bead(ghost, i * 0.353, -0.344, 0, 0.204, 0.175, 0.289, lit('#d4fff1'))
  for (const d of [-1, 1]) {
    bead(ghost, d * 0.161, 0.151, 0.383, 0.067, 0.119, 0.037, navy)
    bead(ghost, d * 0.297, 0.018, 0.346, 0.073, 0.034, 0.031, lit('#ff968b'), true)
    bead(ghost, d * 0.576, -0.039, 0, 0.222, 0.105, 0.153, lit('#d4fff1')).rotation.z = d * 0.592
  }
  bead(ghost, 0, -0.045, 0.403, 0.067, 0.081, 0.031, navy)
  disk(ghost, 0, 0.627, 0, 0.342, 0.079, '#572076')
  disk(ghost, 0, 0.812, 0, 0.024, 0.391, '#673e88', 0.239).rotation.z = -0.295
  disk(ghost, 0, 0.705, 0, 0.191, 0.063, amber, 0.229)
}
function nightWatch(p, plan, window, rail, mid) {
  const webColor = lit('#99c9c3')
  for (const side of [-1, 1]) {
    const web = group(window, side * (plan.width / 2 - 0.405), 0.104, 0.092)
    const pos = (u, r) => [-side * r * Math.cos((Math.PI * u) / 2), -r * Math.sin((Math.PI * u) / 2), 0]
    const length = plan.narrow ? 0.992 : 1.636
    for (let i = 0; i <= 5; i++) {
      stick(web, [0, 0, 0], pos(i / 5, length), 0.021, webColor)
      if (i > 0)
        for (const m of [0.37, 0.65, 0.96]) {
          const r = m * length
          const angle = (i - 0.5) / 5
          stick(web, pos((i - 1) / 5, r), pos(angle, 0.88 * r), 0.019, webColor)
          stick(web, pos(i / 5, r), pos(angle, 0.88 * r), 0.019, webColor)
        }
    }
  }
  const flag = group(window, mid, -0.538, 0.154)
  circle(flag, 0, 0, 0, 0.726, 0.083, '#e8762d')
  circle(flag, 0, 0, 0.043, 0.629, 0.056, amber)
  shape(
    flag,
    0,
    0,
    0.114,
    [
      [-1, 0.31],
      [-0.679, 0.367],
      [-0.338, 0.306],
      [-0.183, 0.039],
      [-0.133, 0.274],
      [0, 0.166],
      [0.122, 0.267],
      [0.157, 0.017],
      [0.313, 0.206],
      [0.768, 0.337],
      [1, 0.211],
      [0.659, 0.016],
      [0.549, -0.214],
      [0.261, -0.129],
      [0.053, -0.398],
      [-0.211, -0.142],
      [-0.537, -0.226],
      [-0.67, 0.001],
    ],
    '#291938',
  )
  for (const d of [-1, 1]) block(flag, d * 0.074, 0.064, 0.166, 0.061, 0.059, 0.025, mint)
  const a = -plan.width / 2 + 0.442,
    b = plan.stairs.x - 1.412
  const n = plan.narrow ? 5 : 7
  for (let i = 0; i < n; i++) {
    const x = a + (i * (b - a)) / n,
      s = (b - a) / n
    for (let j = 0; j < 4; j++) {
      const pos = (t) => [x + t * s, -0.12 - 0.327 * Math.sin(t * Math.PI), 0.069]
      stick(rail, pos(j / 4), pos((j + 1) / 4), 0.055, brass)
    }
    const pennant = group(rail, x + s * 0.5, -0.212, 0.091)
    shape(
      pennant,
      0,
      0,
      0,
      [
        [-0.48, 0.091],
        [0.493, 0.091],
        [0.411, -0.504],
        [0.063, -0.297],
        [-0.145, -0.509],
        [-0.174, -0.282],
        [-0.394, -0.536],
      ],
      i % 2 ? '#412a5a' : '#124049',
    )
    for (const d of [-1, 1])
      block(pennant, d * 0.112, -0.142, 0.063, 0.061, 0.139, 0.044, i % 2 ? amber : mint).rotation.z =
        d * -0.339
  }
}

function carp(g, x, y, z, k, flip, c) {
  const f = group(g, x, y, z)
  f.scale.set(k * flip, k, k)
  const fin = [
    [-0.399, 0],
    [-0.86, 0.337],
    [-0.742, 0],
    [-0.909, -0.289],
  ]
  shape(f, 0, 0, 0, fin, c)
  shape(
    f,
    0,
    0,
    0,
    [
      [-0.304, 0.238],
      [-0.3, 0.453],
      [0.104, 0.368],
      [0.168, 0.158],
    ],
    '#ffb137',
  )
  bead(f, 0, 0, 0, 0.558, 0.346, 0.207, lit(c))
  circle(f, 0.296, 0.07, 0.178, 0.103, 0.042, milk)
  circle(f, 0.314, 0.068, 0.21, 0.061, 0.037, coal)
  for (let j = -1; j <= 1; j++)
    block(f, -0.126 + 0.136 * j, 0, 0.198, 0.027, 0.495, 0.031, amber).rotation.z = 0.127
  bead(f, 0.055, -0.185, 0.214, 0.204, 0.097, 0.042, amber, true).rotation.z = 0.55
  block(f, -0.092, -0.478, 0, 0.071, 0.31, 0.049, amber)
}
function lanternParade(p, plan, window, rail, mid) {
  const w = plan.width
  const over = group(p, 0, TOP + 0.288, -plan.depth / 2 + 0.79)
  for (const d of [-1, 1]) {
    const n = plan.narrow ? 3 : 4
    for (let i = 0; i < n; i++) {
      const x = d * (2.91 + ((w / 2 - 4.534) * i) / (n - 1))
      const h = 0.28 + (i % 2 ? 0.093 : 0.016)
      block(over, x, -h * 0.5, 0, 0.033, h, 0.029, brass)
      carp(over, x, -h - 0.133, 0.173, plan.narrow ? 0.772 : 0.967, -d, i % 3 === 1 ? '#ffac37' : '#ef3318')
    }
  }
  const a = 0.367 - w / 2,
    b = plan.stairs.x - 1.385
  const band = group(rail, (a + b) / 2, -0.35, 0)
  block(band, 0, 0, 0, b - a, 0.591, 0.066, '#12443f')
  for (const d of [-1, 1]) block(band, 0, 0.261 * d, 0.049, b - a, 0.044, 0.038, amber)
  for (let i = -3; i <= 3; i++) {
    const x = ((b - a) * i) / 7.32
    const plaque = group(band, x, 0, 0.044)
    for (const d of [-1, 1]) {
      block(plaque, 0.362 * d, 0, 0.035, 0.444, 0.043, 0.042, brass)
      block(plaque, 0.586 * d, 0.071, 0.035, 0.046, 0.176, 0.042, brass)
    }
    block(plaque, 0, 0, 0.038, 0.391, 0.391, 0.052, red).rotation.z = Math.PI / 4
    block(plaque, 0, 0, 0.084, 0.197, 0.197, 0.035, amber).rotation.z = Math.PI / 4
  }
  const panel = group(window, mid, -1.198, 0.055)
  panel.scale.setScalar(plan.narrow ? 0.627 : 0.886)
  const paper = '#ff5541'
  shape(
    panel,
    -0.768,
    0,
    0,
    [
      [-1, -0.226],
      [-0.816, 0.056],
      [-0.326, 0.215],
      [-0.19, 0.684],
      [0.139, 0.264],
      [0.552, 0.157],
      [0.943, 0.311],
      [1.108, 0.6],
      [1.214, 0.231],
      [1.465, 0.065],
      [1.239, 0.042],
      [0.916, 0.113],
      [0.139, -0.274],
      [-0.285, -0.23],
      [-0.046, -0.591],
      [-0.511, -0.323],
      [-0.819, -0.371],
    ],
    paper,
  )
  shape(
    panel,
    -0.768,
    0,
    0.061,
    [
      [-0.825, -0.165],
      [-0.51, -0.023],
      [-0.288, -0.113],
      [-0.538, -0.183],
    ],
    '#ffe3a5',
  )
  carp(panel, 1.329, 0.101, 0, 1.029, -1, paper)
  for (let i = 0; i < 3; i++) block(panel, 0, -0.878 - 0.099 * i, 0, 3.44 - 0.442 * i, 0.038, 0.026, red)
  for (const d of [-1, 1]) {
    const x = 2.236 * d
    block(panel, x, 0, 0, 0.05, 1.691, 0.036, red)
    for (let i = 0; i < 2; i++)
      block(panel, x, (i - 0.5) * 1.243, 0, 0.304, 0.304, 0.063, red).rotation.z = 0.785
  }
  // The normal chart table remains intact under the round serving tray.
  const table = group(p, plan.table.x, floorY + 0.131, plan.table.z)
  move(table, (o, { reserved }) => o.scale.setScalar(reserved ? 0 : 1))
  disk(table, 0, DESK - 0.055, 0, 1.19, 0.102, '#952621', 1.119, 24)
  disk(table, 0, DESK + 0.013, 0, 1.219, 0.071, amber, 1.219, 24)
  disk(table, 0, DESK + 0.073, 0, 1.17, 0.067, '#9b3021', 1.167, 24)
  disk(table, 0, DESK + 0.124, 0, 1.036, 0.057, '#d77336', 1.031, 24)
  const pot = group(table, 0, DESK + 0.167, 0)
  for (let i = 0; i < 8; i++) {
    const x = 0.856 * Math.cos((i * Math.PI) / 4),
      z = 0.856 * Math.sin((i * Math.PI) / 4)
    disk(pot, x, 0.057, z, 0.209, 0.1, milk, 0.14)
    for (let j = 0; j < 3; j++)
      bead(
        pot,
        x + 0.081 * Math.cos(j * 2.1),
        0.13,
        z + 0.084 * Math.sin(j * 2.1),
        0.094,
        0.072,
        0.086,
        [red, '#6e9a35', amber, milk][i % 4],
        true,
      )
  }
  disk(pot, 0, 0.087, 0, 0.482, 0.183, coal, 0.38)
  disk(pot, 0, 0.163, 0, 0.412, 0.113, red)
  disk(pot, 0, 0.373, 0, 0.535, 0.31, '#b84713', 0.389, 16)
  for (const d of [-1, 1]) block(pot, d * 0.539, 0.413, 0, 0.191, 0.103, 0.241, brass)
  disk(pot, 0, 0.548, 0, 0.581, 0.076, amber, 0.548, 16)
  disk(pot, 0, 0.589, 0, 0.523, 0.03, red, 0.523, 16)
  disk(pot, 0, 0.761, 0, 0.142, 0.476, brass, 0.29)
  disk(pot, 0, 1.01, 0, 0.181, 0.067, milk)
  for (let i = 0; i < 9; i++)
    bead(
      pot,
      0.379 * Math.cos(i * 0.699),
      0.614,
      0.382 * Math.sin(i * 0.699),
      0.079,
      0.072,
      0.077,
      i % 2 ? milk : amber,
      true,
    )
  steam(pot, 0, 1.106, 0, 1.296, true)
}

function deskSet(still, plan, fest) {
  const items = group(still)
  let last
  return (colors) => {
    const key = colors.join()
    if (key === last) return false
    last = key
    for (const item of items.children) item.geometry?.dispose()
    items.clear()
    for (const [i, desk] of plan.desks.entries()) {
      const tint = colors[i] || '#f0af47'
      const a = group(items, desk.x, desk.y + floorY + DESK + 0.025, desk.z)
      a.rotation.y = desk.yaw
      const g = group(a, -0.779, 0, 0.632)
      if (fest === 'christmas') gift(g, 0, 0, 0, 0.324, tint)
      if (fest === 'cny') {
        block(g, 0, 0.175, 0, 0.262, 0.341, 0.091, '#c22d1d')
        block(g, 0, 0.233, 0.054, 0.267, 0.103, 0.04, lit(tint))
        block(g, 0, 0.159, 0.069, 0.097, 0.099, 0.039, amber).rotation.z = 0.785
      }
      if (fest === 'newyear') {
        disk(g, 0, 0.19, 0, 0.02, 0.381, lit(tint), 0.171, 7)
        disk(g, 0, 0.105, 0, 0.139, 0.059, amber, 0.165, 7)
        bead(g, 0, 0.405, 0, 0.066, 0.068, 0.066, milk, true)
      }
      if (fest === 'halloween') {
        bead(g, 0, 0.17, 0, 0.203, 0.168, 0.202, lit('#ff8727'))
        disk(g, 0, 0.372, 0, 0.048, 0.114, lit(tint), 0.097, 6)
        for (let j = -1; j <= 1; j += 2) block(g, 0.168 * j, 0.169, 0, 0.046, 0.047, 0.169, amber)
      }
    }
    if (fest === 'christmas') {
      const occupied = colors.filter(Boolean),
        start = -plan.width / 2 + 0.61,
        end = plan.stairs.x - 1.87
      occupied.forEach((color, i) => {
        const x = start + ((end - start) * (i + 0.388)) / occupied.length
        const stocking = group(items, x, RISE + floorY + 0.94, plan.edge + 0.19)
        stocking.rotation.z = 0.124 * Math.sin(i * 1.8)
        const c = lit(new T.Color(color).multiplyScalar(0.68).getHex())
        block(stocking, 0, -0.107, 0, 0.379, 0.151, 0.144, milk)
        block(stocking, 0, -0.321, 0, 0.259, 0.334, 0.129, c)
        block(stocking, 0.104, -0.523, 0, 0.43, 0.214, 0.132, c)
        block(stocking, 0.297, -0.513, 0, 0.098, 0.187, 0.143, milk)
      })
    }
    bake(items, false)
    items.children.filter((o) => !o.isMesh).forEach((o) => o.removeFromParent())
    return true
  }
}
export function cabin(still, plan, theme, signX) {
  const fest = theme.festival
  const g = group(still)
  const lamps = []
  const lamp = (x, y, z, reach, power, color) => lamps.push({ x, y, z, reach, power, color })
  const window = group(g, 0, TOP - 0.467, -plan.depth / 2 + 0.671)
  const right = plan.width / 2 - 1
  const mid = (right + signX + (plan.narrow ? 3.131 : 3.784)) / 2
  const rail = group(g, 0, RISE + floorY + 0.958, plan.edge + 0.042)
  treats(g, plan, fest)
  lamp(plan.kitchen.x, 2.01, plan.kitchen.z + 0.418, 3.381, 2.885, theme.bulb)
  for (const { x, z, floor } of plan.pod) {
    if (floor) continue
    const r = group(g, x, floorY + 0.014, z)
    for (const [i, c] of theme.rug.entries()) {
      block(r, 0, 0.004 * i, 0, 5.37 - i * 0.147, 0.01, 3.91 - i * 0.147, c).castShadow = false
    }
  }
  if (fest === 'christmas') {
    train(g, plan)
    hearth(g, plan)
    const { x, z } = plan.lounges[0]
    lamp(x + (plan.narrow ? 3.3 : -3.342), 1, z, 3.9, 4.9, '#ff9b41')
    for (const d of [-1, 0, 1])
      snowflake(window, mid + d * (right - mid), -0.489 - Math.abs(d) * 0.333, 0, d ? 0.492 : 0.793)
  }
  if (fest === 'newyear') {
    countdown(g, plan, window, rail, mid)
    for (const d of [-1, 1])
      lamp(d * plan.width * 0.276, TOP + 1.139, -plan.depth / 2 + 3.001, 5.712, 2.68, '#ffe6bb')
  }
  if (fest === 'halloween') nightWatch(g, plan, window, rail, mid)
  if (fest === 'cny') {
    lanternParade(g, plan, window, rail, mid)
    lamp(plan.table.x, 1.747, plan.table.z, 3.755, 3.922, '#ff9c48')
  }
  return Object.assign(animateCabin(g, plan, fest), { lamps, personalize: deskSet(still, plan, fest) })
}
