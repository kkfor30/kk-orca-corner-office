// Painted timber hulls, bamboo ribs and translucent silk. The dragon is built
// in metres like the other boats and can be inspected from either side.
import * as T from '../assets/vendor/three.mjs'
import { group, mesh, ball as bead, cylinder, lit } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'

const gold = lit('#ffbc47'),
  pearl = lit('#fff1ad'),
  wine = lit('#761d2b'),
  red = lit('#e1381b'),
  ink = lit('#25192c'),
  jade = lit('#139c90')

// Warm light inside the head, falloff towards the glued seams.
function ball(p, x, y, z, w, h, d, tint) {
  const m = bead(p, x, y, z, w, h, d, tint)
  if (w < 0.21) return m
  const g = (m.geometry = m.geometry.clone()),
    n = g.attributes.normal
  const a = new T.BufferAttribute(new Float32Array(n.count * 3), 3)
  for (let i = 0; i < n.count; i++) {
    const k = 0.24 + 0.59 * Math.max(0, n.getY(i)) + 0.35 * Math.abs(n.getZ(i)) + 0.14 * n.getX(i)
    const shine = 0.23 * Math.max(0, 0.32 * n.getX(i) + 0.72 * n.getY(i) + 0.626 * Math.abs(n.getZ(i))) ** 18
    a.setXYZ(i, tint.color.r * k + shine, tint.color.g * k + shine * 0.77, tint.color.b * k + shine * 0.38)
  }
  g.setAttribute('color', a)
  return m
}

// The leading boat looks towards the pearl. Two forked antlers, flared cheeks,
// two planes of the jaw and a pair of reed whiskers give a clear silhouette.
function figurehead(p, fx) {
  const head = group(p, 0.88, 4.86, 0)
  head.rotation.order = 'YXZ'
  head.rotation.set(0, -0.46, 0.25)
  head.scale.setScalar(1.46)
  const neck = [
    [-3.65, 2.13, 0, 0.55],
    [-2.8, 1.76, 0, 0.86],
    [-1.65, 1.91, 0, 1.01],
    [-1.1, 3.1, 0, 1.12],
    [-0.36, 4.49, 0, 1.48],
    [0.9, 4.98, 0, 1.6],
  ]
  curl(p, neck, red, 1, 16)
  curl(
    p,
    neck.map(([x, y, z, r]) => [x + 0.39, y - 0.59, z, r * 0.8]),
    gold,
    1,
    14,
  )
  for (let i = 0; i < 4; i++) {
    const x = -2.19 + 0.43 * i,
      y = 1.96 + i * 0.68
    curl(
      p,
      [
        [x + 0.6, y, 0, 0.36],
        [x - 0.29, y + 0.21, 0, 0.585],
        [x - 1.1, y + 0.56, 0, 0.24],
        [x - 1.42, y + 0.94, 0, 0.012],
      ],
      i % 2 ? gold : red,
      0.44,
    )
    for (const s of [-1, 1]) {
      const z = s * (0.89 + i * 0.095)
      curl(
        p,
        [
          [x - 0.18, y + 0.25, z * 0.78, 0.06],
          [x + 0.72, y - 0.12, z, 0.114],
          [x + 1.36, y + 0.19, z * 0.94, 0.015],
        ],
        i % 2 ? pearl : gold,
      )
    }
  }
  ball(head, 0, 0.12, 0, 1.47, 1.21, 1.15, wine)
  ball(head, 0.04, 0.28, 0, 1.4, 1.17, 1.12, red)
  // The lower jaw sits well below the raised snout. Ivory teeth break the edge.
  ball(head, 1.18, -0.77, 0, 1.27, 0.38, 0.71, gold).rotation.z = -0.13
  ball(head, 1.27, -0.63, 0, 1.21, 0.31, 0.65, wine).rotation.z = -0.13
  ball(head, 1.55, -0.47, 0, 0.71, 0.16, 0.46, lit('#ff5740')).rotation.z = -0.12
  ball(head, 1.39, 0.2, 0, 1.15, 0.46, 0.72, pearl)
  ball(head, 1.28, 0.35, 0, 1.16, 0.51, 0.73, lit('#fc812b'))
  ball(head, 2.13, 0.5, 0, 0.64, 0.53, 0.83, red)
  for (const s of [-1, 1]) {
    const side = group(head)
    side.scale.z = s
    // Antlers are separate from the softer, curling eyebrows.
    curl(
      side,
      [
        [-0.43, 0.92, 0.63, 0.239],
        [-0.74, 1.61, 0.78, 0.19],
        [-1.47, 2.1, 0.89, 0.154],
        [-1.98, 2.19, 1.1, 0.106],
        [-2.37, 2.59, 1.19, 0.012],
      ],
      gold,
    )
    curl(
      side,
      [
        [-1.25, 1.97, 0.85, 0.146],
        [-1.23, 2.49, 0.93, 0.105],
        [-1.39, 2.85, 1, 0.005],
      ],
      pearl,
    )
    curl(
      side,
      [
        [-0.72, 1.53, 0.77, 0.12],
        [-0.58, 2.05, 0.8, 0.088],
        [-0.68, 2.36, 0.83, 0.008],
      ],
      gold,
    )
    curl(
      side,
      [
        [-0.42, 0.42, 0.86, 0.33],
        [-1.27, 0.63, 1.04, 0.43],
        [-1.82, 1.33, 1.18, 0.012],
      ],
      gold,
      0.32,
    )
    curl(
      side,
      [
        [-0.44, 0.46, 1.03, 0.21],
        [-1.24, 0.67, 1.27, 0.24],
        [-1.69, 1.2, 1.27, 0.012],
      ],
      jade,
      0.23,
    )
    // Layered mane with jade at the roots.
    for (let i = 0; i < 4; i++) {
      const y = 0.63 - 0.53 * i,
        z = 1.08 - i * 0.042
      const x = -2.8 + Math.abs(1 - i) * 0.28
      curl(
        side,
        [
          [-0.31, y, z, 0.33],
          [-1.16, y - 0.06, z, 0.49],
          [-1.89, y + 0.27, z - 0.02, 0.24],
          [x, y + 1.17 - i * 0.24, 0.77, 0.012],
        ],
        i % 2 ? red : gold,
        0.46,
      )
      curl(
        side,
        [
          [-0.17, y + 0.09, z + 0.14, 0.096],
          [-1.21, y - 0.08, z + 0.23, 0.177],
          [-1.8, y + 0.2, z + 0.18, 0.067],
          [x + 0.2, y + 0.96 - i * 0.24, 0.92, 0.01],
        ],
        i % 2 ? gold : pearl,
        0.52,
      )
    }
    ball(side, 0.02, -0.26, 1.03, 0.63, 0.49, 0.28, jade)
    curl(
      side,
      [
        [0.39, -0.12, 1.23, 0.12],
        [-0.08, -0.51, 1.3, 0.13],
        [-0.55, -0.46, 1.29, 0.08],
        [-0.65, -0.16, 1.3, 0.055],
        [-0.51, -0.08, 1.3, 0.002],
      ],
      gold,
    )
    ball(side, 0.37, 0.59, 0.92, 0.669, 0.66, 0.41, ink)
    ball(side, 0.42, 0.59, 1.01, 0.571, 0.548, 0.43, lit('#fff9da'))
    ball(side, 0.54, 0.61, 1.27, 0.368, 0.397, 0.221, ink)
    ball(side, 0.65, 0.82, 1.425, 0.122, 0.132, 0.09, lit('#ffffff'))
    curl(
      side,
      [
        [0.99, 0.91, 0.95, 0.123],
        [0.59, 1.26, 1.13, 0.2],
        [-0.11, 1.35, 1.18, 0.256],
        [-0.79, 1.57, 1.1, 0.134],
        [-1.02, 1.91, 0.95, 0.01],
      ],
      gold,
    )
    curl(
      side,
      [
        [0.91, 1.08, 1.07, 0.029],
        [0.44, 1.4, 1.22, 0.087],
        [-0.42, 1.48, 1.29, 0.062],
        [-0.94, 1.84, 1.03, 0.002],
      ],
      pearl,
    )
    ball(side, 2.28, 0.8, 0.42, 0.29, 0.211, 0.22, wine)
    ball(side, 2.36, 0.9, 0.46, 0.142, 0.146, 0.17, ink)
    cylinder(side, 1.94, -0.259, 0.55, 0.154, 0.47, pearl, 0.012, 8)
    cylinder(side, 1.58, -0.252, 0.56, 0.103, 0.28, pearl, 0.012, 8)
    cylinder(side, 2, -0.55, 0.46, 0.018, 0.29, pearl, 0.117, 8)
    curl(
      side,
      [
        [2.1, 0.23, 0.72, 0.1],
        [2.59, 0.31, 1.06, 0.066],
        [3.14, 0.089, 1.31, 0.058],
        [3.53, 0.12, 1.42, 0.05],
        [3.91, 0.59, 1.36, 0.034],
        [3.75, 0.94, 1.25, 0.019],
        [3.48, 0.79, 1.19, 0.008],
      ],
      pearl,
    )
    curl(
      side,
      [
        [2.14, -0.96, 0.37, 0.124],
        [1.63, -1.35, 0.54, 0.12],
        [0.58, -1.53, 0.67, 0.085],
        [0.18, -1.89, 0.86, 0.009],
      ],
      gold,
    )
    // Baking removes the mirrored parent transform. Preserve outward winding.
    if (s < 0)
      side.traverse((o) => {
        if (!o.isMesh) return
        const g = (o.geometry = o.geometry.clone()),
          a = g.index.array
        for (let j = 0; j < a.length; j += 3) [a[j], a[j + 2]] = [a[j + 2], a[j]]
      })
  }
  for (const j of [0, 1, 2])
    curl(
      head,
      [
        [0.42 - j * 0.35, 1.02, 0, 0.25],
        [0.12 - j * 0.32, 1.55, 0, 0.28],
        [-0.41 - j * 0.4, 1.78, 0, 0.022],
      ],
      j === 1 ? gold : red,
      0.5,
    )
  ball(head, 0.97, 1.01, 0, 0.24, 0.24, 0.24, jade)
  ball(head, 1.06, 1.15, 0.07, 0.084, 0.084, 0.084, pearl)
  const wand = group(p, 3.44, 1, 0),
    reed = group(wand, -3.44, -1, 0)
  curl(
    reed,
    [
      [3.44, 1, 0, 0.079],
      [4.51, 1.49, 0, 0.074],
      [5.09, 2.39, 0, 0.043],
      [5.84, 3.42, 0, 0.053],
    ],
    gold,
  )
  ball(reed, 5.9, 3.63, 0, 0.56, 0.56, 0.56, lit('#ffe886'))
  ball(reed, 6, 3.84, 0.25, 0.31, 0.3, 0.27, lit('#fff7d3'))
  fx.pool(reed, 5.9, 3.91, 0.53, 4.5, 4.5, '#ffad39', 0.94)
  fx.pool(p, 0.3, 3.5, 1.55, 9, 6, '#ff5827', 0.19)
  fx.pool(head, -0.69, 1.07, 1.51, 3.53, 3.74, '#ffa436', 0.21)
  fx.pool(head, 0.69, -0.33, 1.53, 3.9, 2.3, '#ff6d27', 0.26)
  fx.lantern(p, 2.91, 1.52, 0.09, 0.44, 2)
  cylinder(p, 2.91, 1.01, 0.09, 0.39, 0.34, wine, 0.49, 10)
  return { head, wand }
}

function tail(g) {
  const p = group(g, 0, 0, 0)
  p.rotation.y = 0.93
  for (let i = 0; i < 5; i++) {
    const y = 4.39 - i * 0.74,
      tip = -3.54 + Math.abs(i - 2) * 0.41
    curl(
      p,
      [
        [0.17, 2.53, 0, 0.52],
        [-0.6, 2.47 + i * 0.13, 0, 0.5],
        [-1.82, y + 0.17, 0, 0.489],
        [tip, y + 0.1, 0, 0.31],
        [tip - 0.5, y + 1.11, 0, 0.012],
      ],
      i % 2 ? red : gold,
      0.85,
    )
    curl(
      p,
      [
        [0.17, 2.61, 0.38, 0.12],
        [-0.64, 2.46 + i * 0.14, 0.31, 0.31],
        [-1.82, y + 0.18, 0.32, 0.23],
        [tip, y + 0.12, 0.21, 0.115],
        [tip - 0.45, y + 1.11, 0.11, 0.012],
      ],
      i % 2 ? pearl : jade,
      0.67,
    )
  }
}

// A petal cup protects the votive light on the open water.
function lotus(p, fx, x, z, k) {
  const cup = group(p, x, 0.084, z)
  cup.scale.setScalar(k)
  for (let i = 0; i < 8; i++) {
    const leaf = group(cup)
    leaf.rotation.y = (i * Math.PI) / 4
    const m = mesh(leaf, new T.IcosahedronGeometry(1, 0), i % 2 ? red : lit('#ff7241'), 0.37, 0.21, 0)
    m.scale.set(0.42, 0.149, 0.22)
    m.rotation.z = 0.53
  }
  cylinder(cup, 0, 0.29, 0, 0.34, 0.23, lit('#ffca5b'), 0.28, 8)
  ball(cup, 0, 0.59, 0, 0.153, 0.32, 0.153, pearl)
  fx.pool(cup, 0, 0.66, 0.15, 2.54, 2.54, '#ff9829', 0.91)
  fx.reflection(p, x, z, 0.72 * k)
}
export { figurehead, lotus, tail, curl }
