import * as T from '../assets/vendor/three.mjs'
import { cylinder, group, mesh, lit } from './geometry.mjs'
import { lathe } from './bay-fest-profile.mjs'
import { curl } from './bay-fest-sweep.mjs'
import { gem, bar, shape } from './bay-harbor-hill.mjs'
import { ease } from './bay-eve.mjs'
const tau = Math.PI * 2,
  cuts = 10,
  gold = '#ffbb39',
  cream = '#fff0a2'
export function compass(p, x, y, z, r, c, points = 5, inner = 0.493) {
  const path = []
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points,
      d = i % 2 ? inner * r : r
    path.push([Math.sin(a) * d, Math.cos(a) * d])
  }
  return shape(p, x, y, z, path, c, 0.11 * r)
}
function disk(p, y, r, h, color, end = r, n = 12) {
  return cylinder(p, 0, y, 0, r, h, lit(color), end, n)
}
function tree(fx, g) {
  disk(g, 1.23, 0.72, 2.46, '#872f26', 0.87, 8)
  // The upper rows are smaller and tucked into the branches below. Keep the
  // bright snowy hems attached to the lobes so no white cones show through.
  const fir = '#0a705d'
  for (let i = 0; i < 4; i++) {
    const r = 3.64 - i * 0.637,
      k = group(g, 0, 1.215 + i * 1.917, 0)
    k.rotation.y = i * 0.615
    mesh(
      k,
      lathe(
        20,
        [
          [0.19, 0, '#0f3038'],
          [0.05, r, '#063041'],
          [0.239, 0.997 * r, '#206657'],
          [0.384, 0.966 * r, i % 2 ? '#0ba07c' : fir],
          [1.088, 0.752 * r, '#09765b'],
          [1.097, 0.773 * r, '#8ecddf'],
          [1.31, 0.708 * r, '#f6fffa'],
          [3.25, 0, '#e9fcff'],
        ],
        (v, c, x, z, j, row) => {
          if (row === 7 || row === 0) return
          const peak = j % 2
          const inset = peak ? 0.846 : 1
          v[0] *= inset
          v[2] *= inset
          v[1] += (peak ? 0.216 : -0.145) + 0.133 * Math.sin(j * 2.51 + i)
          c.multiplyScalar((peak ? 0.66 : 1) * (0.83 + 0.16 * z - 0.15 * x))
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10,
        d = 0.89 * r
      const x = d * Math.sin(a),
        z = d * Math.cos(a)
      const y = 0.53 + 0.138 * Math.cos(a * 3 + i)
      const c = ['#ff3655', '#ffca43', '#fff7cc', '#ffb923', '#df233b'][(j + i * 2) % 5]
      const ornament = group(k, x, y, z)
      ornament.rotation.y = a
      mesh(
        ornament,
        lathe(7, [
          [-0.202, 0, '#a13a2e'],
          [-0.105, 0.19, c],
          [0.112, 0.2, c],
          [0.21, 0.055, '#fff7b8'],
          [0.308, 0.049, '#c09257'],
        ]),
        lit('#fff'),
        0,
        0,
        0,
      )
      if (j % 2 === i % 2) fx.pool(k, x, y, z, 1.43, 1.43, c, 0.48)
    }
  }
  const star = group(g, 0, 10.34, 0.18)
  fx.extra.attach(star)
  star.scale.setScalar(g.scale.y * 0.9)
  star.rotation.x = -0.49
  // A folded five-point star. Its front and reverse peaks sit off the rim.
  const verts = [],
    tints = []
  const tip = (i) => {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.709 : 1.484
    return [r * Math.sin(a), r * Math.cos(a), 0]
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const a = tip(i),
        b = tip(i + 1)
      verts.push(0, 0, side * 0.495, ...(side === 1 ? b : a), ...(side === 1 ? a : b))
      const warm = new T.Color(i % 2 ? '#ffb929' : '#ffe66d')
      tints.push(1, 0.93, 0.51, warm.r, warm.g, warm.b, warm.r, warm.g, warm.b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((verts.length / 3) * 2), 2))
  geo.computeVertexNormals()
  mesh(star, geo, lit('#fff'), 0, 0, 0)
  fx.pool(star, 0, 0, 0.293, 5.12, 5.12, '#ffc924', 0.33)
}
function pagoda(fx, g) {
  const red = '#c11922',
    copper = '#7e1826',
    jade = '#143343'
  disk(g, 1.33, 1.63, 2.66, copper, 2.24, 8)
  for (let i = 0; i < 3; i++) {
    const y = 1.01 + i * 2.79,
      r = 2.654 - 0.306 * i
    const k = group(g, 0, y, 0)
    k.rotation.y = 0.3927
    disk(k, 0.055, r, 0.241, gold, r * 0.878, 8)
    const drum = group(k)
    fx.move(drum, (t) => {
      drum.rotation.y = t * (0.121 + i * 0.016)
    })
    // Warm translucent paper between lacquered ribs. The ink fish rotate
    // with the drum; the curved roof and lanterns stay on the column.
    mesh(
      drum,
      lathe(16, [
        [0.4, 0.818 * r, '#c42c17'],
        [0.75, 0.823 * r, '#ff781d'],
        [1.54, 0.824 * r, i === 2 ? '#fff48c' : '#ffdc58'],
        [2.25, 0.817 * r, '#ff8e22'],
        [2.64, 0.814 * r, '#ab1926'],
      ]),
      lit('#fff'),
      0,
      0,
      0,
    )
    disk(k, 0.419, r * 0.891, 0.246, red, r * 0.926, 8)
    disk(k, 0.581, r * 0.88, 0.102, cream, r * 0.884, 8)
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8,
        h = group(k)
      h.rotation.y = a
      bar(h, 0, 1.497, r * 0.906, 0.194, 2.232, 0.18, red)
      bar(h, 0, 1.504, r * 0.935, 0.058, 2.167, 0.113, cream)
      if (i === 0) {
        mesh(
          h,
          lathe(8, [
            [1.979, 0.077, gold],
            [2.02, 0.16, gold],
            [2.14, 0.279, red],
            [2.362, 0.304, '#ff6229'],
            [2.559, 0.269, red],
            [2.662, 0.13, gold],
            [2.906, 0.038, gold],
          ]),
          lit('#fff'),
          0,
          0,
          r * 1.196,
        )
        bar(h, 0, 1.819, r * 1.198, 0.128, 0.531, 0.125, gold)
      }
      const pane = group(drum)
      pane.rotation.y = a + tau / 16
      const z = r * 0.839
      // A paper-cut koi hugs the drum rather than tangentially crossing
      // a post as it turns. Only its outward-facing surface is visible.
      const fish = shape(
        pane,
        0,
        1.46,
        0,
        [
          [-0.682, 0.198],
          [-0.398, 0.118],
          [-0.251, 0.232],
          [-0.087, 0.272],
          [0.087, 0.43],
          [0.161, 0.285],
          [0.41, 0.223],
          [0.587, 0.096],
          [0.636, -0.022],
          [0.551, -0.119],
          [0.328, -0.215],
          [0.081, -0.233],
          [-0.066, -0.331],
          [-0.083, -0.19],
          [-0.29, -0.087],
          [-0.39, -0.021],
          [-0.687, -0.24],
          [-0.555, -0.006],
        ],
        copper,
        0.017,
      )
      const pos = fish.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j)
        pos.setZ(j, pos.getZ(j) + Math.sqrt(z * z - x * x))
      }
      const eye = gem(
        pane,
        0.395,
        1.52,
        Math.sqrt(z * z - 0.395 ** 2) + 0.021,
        0.062,
        0.062,
        0.032,
        cream,
        true,
      )
      eye.rotation.y = 0.395 / z
    }
    disk(k, 2.48, r * 0.965, 0.259, red, r * 0.917, 8)
    // Eight high corners roll back into each tiled valley.
    mesh(
      k,
      lathe(
        32,
        [
          [2.46, 0.93 * r, red],
          [2.53, 1.18 * r, copper],
          [2.6, 1.21 * r, gold],
          [2.7, 1.21 * r, cream],
          [2.743, 1.2 * r, jade],
          [2.91, 0.843 * r, '#23616b'],
          [3.24, 0.66 * r, jade],
          [3.28, 0, red],
        ],
        (v, c, x, z, index, level) => {
          const peak = index % 4 === 0
          const lift = peak ? 0.42 : index % 2 ? 0.086 : 0
          v[1] += lift * [0, 1, 1, 1, 1, 0.46, 0.14, 0][level]
          if (level > 0 && level < 6 && !peak) {
            v[0] *= index % 2 ? 0.947 : 0.925
            v[2] *= index % 2 ? 0.947 : 0.925
          }
          if (peak && level >= 4 && level <= 6) c.set('#f0ac40')
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    fx.pool(k, 0, 1.46, r * 0.907, 10, 6, '#ff4219', 0.542)
  }
  disk(g, 10.13, 0.26, 1.11, '#152735', 1.373, 8)
  mesh(
    g,
    lathe(12, [
      [10.45, 0.264, gold],
      [10.57, 0.445, '#df7822'],
      [10.81, 0.446, cream],
      [11.047, 0.21, gold],
      [11.21, 0.294, cream],
      [11.354, 0.194, gold],
      [11.525, 0, cream],
    ]),
    lit('#fff'),
    0,
    0,
    0,
  )
  fx.pool(g, 0, 10.923, 0, 4.68, 4.68, '#ffb124', 0.863)
}
// Project each glowing cut onto the pumpkin's own facets. Working in the
// lantern's XY plane keeps the outlines continuous even in a side view.
// Only the front cap of the stencil participates, and only at build time.
function carve(p, skin, outline, tint, inset) {
  const stencil = shape(p, 0, 0, 0, outline, tint)
  const vertices = stencil.geometry.attributes.position
  const pts = skin.attributes.position.array,
    faces = skin.index.array
  const result = []
  for (let i = 0; i < vertices.count; i += 3) {
    if (vertices.getZ(i) <= 0 || vertices.getZ(i + 1) <= 0 || vertices.getZ(i + 2) <= 0) continue
    const corners = [i, i + 1, i + 2].map((j) => [vertices.getX(j), vertices.getY(j)])
    const xs = corners.map((v) => v[0]),
      ys = corners.map((v) => v[1])
    const left = Math.min(...xs),
      right = Math.max(...xs),
      bottom = Math.min(...ys),
      top = Math.max(...ys)
    for (let k = 0; k < faces.length; k += 3) {
      const a = 3 * faces[k],
        b = 3 * faces[k + 1],
        c = 3 * faces[k + 2]
      if (
        pts[a + 2] < 0 ||
        pts[b + 2] < 0 ||
        pts[c + 2] < 0 ||
        left > Math.max(pts[a], pts[b], pts[c]) ||
        right < Math.min(pts[a], pts[b], pts[c]) ||
        bottom > Math.max(pts[a + 1], pts[b + 1], pts[c + 1]) ||
        top < Math.min(pts[a + 1], pts[b + 1], pts[c + 1])
      )
        continue
      let patch = [a, b, c].map((j) => new T.Vector3().fromArray(pts, j))
      for (let j = 0; j < 3 && patch.length; j++) {
        const [x, y] = corners[j],
          [u, v] = corners[(j + 1) % 3]
        const dist = (q) => (u - x) * (q.y - y) - (v - y) * (q.x - x)
        const clipped = []
        for (const [l, q] of patch.entries()) {
          const end = patch[(l + 1) % patch.length],
            d = dist(q),
            e = dist(end)
          if (d >= 0) clipped.push(q)
          if (d < 0 !== e < 0) clipped.push(q.clone().lerp(end, d / (d - e)))
        }
        patch = clipped
      }
      for (let j = 2; j < patch.length; j++)
        for (const q of [patch[0], patch[j - 1], patch[j]]) result.push(q.x, q.y, q.z)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(result, 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((result.length / 3) * 2), 2))
  geo.computeVertexNormals()
  stencil.geometry.dispose()
  stencil.geometry = geo
  stencil.position.z = inset
}
function pumpkin(fx, g) {
  // Both belts on each floor are part of the shaft, without hidden end caps.
  const tower = [[0.28, 1.86, '#201735']]
  for (let i = 0; i < 3; i++) {
    const y = 1.32 + i * 2.225,
      r = 1.812 - 0.131 * i
    tower.push(
      [y - 0.2, r, '#281845'],
      [y - 0.14, r + 0.31, '#472751'],
      [y + 0.09, r + 0.28, '#875285'],
      [y + 0.105, r + 0.216, '#16a490'],
      [y + 0.195, r + 0.207, '#64f5cb'],
      [y + 0.235, r - 0.068, '#462954'],
    )
    for (let j = 0; j < 5; j++) {
      const gate = group(g)
      gate.rotation.y = (tau * j) / 5
      const arch = [
        [-0.31, -0.514],
        [-0.31, 0.18],
        [-0.21, 0.386],
        [0, 0.592],
        [0.21, 0.386],
        [0.31, 0.18],
        [0.31, -0.514],
      ]
      shape(gate, 0, y + 1.13, r - 0.18, arch, '#100e2a', 0.1)
      shape(gate, 0, y + 1.13, r - 0.07, arch, i % 2 ? '#ffb644' : '#82ffd3', 0.049).scale.set(0.68, 0.786, 1)
      bar(gate, 0, y + 1.06, r - 0.008, 0.037, 0.68, 0.042, '#482744')
    }
  }
  tower.push(
    [6.98, 1.42, '#292046'],
    [7.52, 2.871, '#743657'],
    [7.75, 2.93, '#cb653e'],
    [7.89, 2.886, '#ffae52'],
    [7.94, 0, '#552140'],
  )
  mesh(
    g,
    lathe(20, tower, (v, c, x, z) => c.multiplyScalar(0.78 + 0.162 * z - 0.2 * x)),
    lit('#fff'),
    0,
    0,
    0,
  )
  // A squatter squash leaves the clock face clear in the wide overview.
  // Drop its centre with its height so the fruit still rests on the gallery.
  const p = group(g, 0, fx.small ? 10.12 : 9.748, 0)
  if (!fx.small) p.scale.y = 0.843
  p.rotation.x = -0.506
  p.rotation.z = -0.124
  const skin = lathe(
    40,
    [
      [-2.06, 0, '#812229'],
      [-2.34, 1.52, '#b53211'],
      [-2.13, 2.45, '#c33c12'],
      [-1.41, 3.12, '#f04d0b'],
      [-0.49, 3.402, '#fd6612'],
      [0.48, 3.401, '#ff770b'],
      [1.426, 3.212, '#ff8a0d'],
      [2.136, 2.51, '#ffa22c'],
      [2.46, 1.759, '#ffb732'],
      [2.39, 0.898, '#ec6414'],
      [2.132, 0, '#821e10'],
    ],
    (v, c, x, z, i) => {
      const rib = Math.cos((tau * i) / 4),
        size = 1 + 0.044 * rib
      v[0] *= size
      v[2] *= size
      c.multiplyScalar((0.95 + 0.08 * z - 0.14 * x) * (0.824 + 0.182 * rib))
    },
  )
  mesh(p, skin, lit('#fff'), 0, 0, 0)
  curl(
    p,
    [
      [0, 2.169, 0, 0.467],
      [-0.11, 3.134, 0, 0.33],
      [0.644, 3.688, 0, 0.18],
    ],
    lit('#409252'),
    1,
    10,
  )
  for (const d of [-1, 1]) {
    const leaf = group(p, -0.078, 2.739, 0.076)
    leaf.rotation.y = d > 0 ? -0.53 : 3.38
    leaf.rotation.z = d > 0 ? 0.046 : 0.217
    leaf.scale.setScalar(d > 0 ? 0.79 : 1)
    shape(
      leaf,
      0,
      0,
      0,
      [
        [0, 0],
        [0.457, 0.339],
        [0.77, 0.292],
        [1.117, 0.134],
        [1.426, -0.26],
        [1.79, -0.43],
        [1.118, -0.53],
        [0.456, -0.368],
      ],
      d > 0 ? '#58953f' : '#96ce45',
      0.15,
    )
    bar(leaf, 0.677, -0.114, 0.176, 1.31, 0.056, 0.047, '#d3ec6b').rotation.z = -0.216
  }
  for (const d of [-1, 1]) {
    const cx = d * 1.105
    const eye = (k) => [
      [cx - 0.719 * d * k, 0.77 - 0.545 * k],
      [cx + 0.701 * d * k, 0.77 - 0.412 * k],
      [cx + 0.148 * d * k, 0.77 + 0.7 * k],
    ]
    carve(p, skin, eye(1), '#8a1b16', 0.018)
    carve(p, skin, eye(0.8), '#fff685', 0.046)
    fx.pool(p, cx, 0.74, 3.26, 3.07, 3.09, '#ffaf26', 0.46)
  }
  const mouth = [
    [-2.45, 0.011],
    [-1.531, -0.429],
    [-0.926, -0.451],
    [-0.906, -0.83],
    [-0.315, -0.855],
    [-0.312, -0.528],
    [0.69, -0.513],
    [1.143, -0.419],
    [1.158, -0.744],
    [1.612, -0.574],
    [1.604, -0.311],
    [2.362, 0.112],
    [1.771, -0.891],
    [0.618, -1.511],
    [0.577, -1.16],
    [-0.031, -1.174],
    [-0.092, -1.606],
    [-1.148, -1.371],
    [-1.919, -0.826],
  ]
  carve(
    p,
    skin,
    mouth.map(([x, y]) => [x, y - 0.158]),
    '#761528',
    0.019,
  )
  carve(
    p,
    skin,
    mouth.map(([x, y]) => [x * 0.936, y * 0.886 - 0.238]),
    '#fff299',
    0.046,
  )
  fx.pool(p, 0, -1, 3.481, 5.462, 3.78, '#ffb416', 0.69)
  fx.pool(p, 0, 0.537, 0, 13.5, 12.5, '#d56726', 0.451)
}
// A brilliant cut. Staggered belts form alternating triangular facets.
// The pavilion reflects indigo and the crown catches ice blue and candlelight.
export function crystal(p, radius) {
  const sides = cuts,
    vertices = [],
    colors = []
  const rings = [-1, -0.86, -0.54, -0.15, 0.235, 0.491, 0.733, 0.911, 1].map((y, j) => {
    const r = Math.sqrt(1 - y * y)
    return Array.from({ length: sides }, (_, i) => {
      const a = ((i + (j % 2) * 0.5) * tau) / sides
      return [radius * r * Math.sin(a), radius * y, radius * r * Math.cos(a)]
    })
  })
  const palette = [
    ['#132971', '#284cbd', '#1956a3', '#2156ac'],
    ['#092569', '#153a9c', '#4ba8db', '#183583'],
    ['#103170', '#399fd8', '#082968', '#3869b2'],
    ['#124795', '#91ecff', '#275fa4', '#ecffff'],
    ['#4384bb', '#f5ffff', '#0d3979', '#2e88bc'],
    ['#488def', '#f7ffff', '#154274', '#286fcb'],
    ['#23acd9', '#bff5ff', '#f4fffe', '#1764a1'],
    ['#367edf', '#ecffff', '#87f5ff', '#6fbaff'],
  ]
  const pearl = new T.Color('#ffb325').multiplyScalar(1.54),
    shade = new T.Color()
  function facet(a, b, c, j, key) {
    const color = palette[j][key % 4]
    for (const v of [a, b, c]) {
      vertices.push(...v)
      // Gold inclusions follow the cuts around the equator. Interleave
      // their highlights with blue faces so the outline stays cold.
      shade.set(color)
      if (v[1] === rings[5][0][1]) {
        const longest = Math.max(Math.abs(v[0]), Math.abs(v[2])) / (radius * 0.871)
        const glint = Math.min(1, 1.56 * longest ** 10)
        shade.lerp(pearl, glint * (key % 3 === 0 ? 0.46 : 0.97))
      }
      colors.push(shade.r, shade.g, shade.b)
    }
  }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < sides; i++) {
      const a = rings[j],
        b = rings[j + 1],
        next = (i + 1) % sides
      const k = j % 2 ? next : i
      if (j > 0) facet(a[i], a[next], b[k], j, 5 * i + 3 * j)
      if (j < rings.length - 2) facet(b[next], b[i], a[j % 2 ? i : next], j, 3 * i + 2 * j + 2)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
  geo.computeVertexNormals()
  return mesh(p, geo, lit('#ffffff'), 0, 0, 0)
}

// The band follows the same taper as the column. A strip and its dark
// recess have only 24 triangles per month, even in a close-up.
function ribbon(parent, i, on, fx, month) {
  const geo = new T.PlaneGeometry(1, 1, 6, 1)
  const position = geo.attributes.position
  const end = new T.Vector3()
  for (let j = 0; j <= 6; j++) {
    const t = (i + 0.058 + (0.884 * j) / 6) / 12
    const angle = -1.06 + tau * 2.24 * t,
      y = 0.976 + t * 5.611
    const r = 1.75 - 0.7 * t + (on ? 0.029 : 0)
    const x = Math.sin(angle) * r,
      z = Math.cos(angle) * r
    const width = on ? 0.129 : 0.09
    position.setXYZ(j, x, y + width, z)
    position.setXYZ(j + 7, x, y - width, z)
    if (j === 6) end.set(x, y, z)
    if (on && i < month && j % 3 === 1) fx.pool(parent, x, y, z, 1.69, 1.69, '#ffba3a', 0.299)
  }
  geo.computeVertexNormals()
  mesh(parent, geo, lit(on ? '#ffdd83' : '#32507b'), 0, 0, 0)
  if (on) gem(parent, end.x, end.y, end.z, 0.14, 0.14, 0.14, '#ffffdf', true)
}

function crystalTower(fx, g) {
  const { lighthouse: beacon } = fx.anchors
  const top = 10.34,
    start = beacon.position.y,
    scale = g.scale.y
  const brass = '#e8b772',
    porcelain = '#f3fbff',
    blue = '#122855'
  // Turn the stone, enamel, and inlaid brass in one pass, omitting hidden caps.
  const mill = (profile, n = 18) => mesh(g, lathe(n, profile), lit('#fff'), 0, 0, 0)
  mill([
    [-0.99, 2.59, '#112445'],
    [-0.18, 2.41, '#305675'],
    [0.025, 2.32, '#809dbb'],
    [0.07, 2.31, porcelain],
    [0.21, 2.24, porcelain],
    [0.237, 2.09, brass],
    [0.55, 1.9, blue],
    [0.61, 1.81, blue],
    [0.66, 1.8, brass],
    [0.73, 1.8, brass],
    [0.73, 1.64, brass],
  ])
  for (let j = 0; j < 12; j++) {
    const tick = group(g)
    tick.rotation.y = (tau * j) / 12
    bar(tick, 0, -0.21, 2.405, j % 3 ? 0.066 : 0.16, j % 3 ? 0.24 : 0.43, 0.052, brass).rotation.x = -0.27
  }
  const shaft = disk(g, 3.816, 0.91, 6.24, blue, 1.69, 24)
  const shell = shaft.geometry.clone(),
    normal = shell.attributes.normal
  shaft.geometry = shell
  const c = new T.Color(),
    gloss = new T.Color('#4383ad')
  const tint = new T.BufferAttribute(new Float32Array(normal.count * 3), 3)
  for (let i = 0; i < normal.count; i++) {
    const q = Math.max(0, -normal.getX(i) * 0.63 + normal.getZ(i) * 0.77)
    c.set('#0c1c40').lerp(gloss, 0.34 * q * q + 0.41 * q ** 26)
    tint.setXYZ(i, c.r, c.g, c.b)
  }
  shell.setAttribute('color', tint)
  // An observation gallery in snow-white, with a very fine champagne handrail.
  mill([
    [6.77, 0.954, brass],
    [6.92, 0.954, brass],
    [7.28, 1.74, '#c5e3f1'],
    [7.34, 1.845, porcelain],
    [7.47, 1.845, porcelain],
    [7.5, 1.733, blue],
    [7.56, 1.733, blue],
    [7.56, 0.885, blue],
    [8.1, 0.737, blue],
    [8.14, 0.745, brass],
    [8.196, 0.745, brass],
    [8.196, 0, brass],
  ])
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    cylinder(g, 1.662 * Math.sin(a), 7.86, 1.662 * Math.cos(a), 0.043, 0.74, lit(porcelain), 0.052, 4)
  }
  mill(
    [
      [8.14, 1.7, porcelain],
      [8.225, 1.72, porcelain],
      [8.293, 1.7, brass],
      [8.293, 1.6, brass],
      [8.14, 1.6, porcelain],
    ],
    24,
  )
  // Only the lamp and the existing physical beam anchor ride the mast.
  // The search/notification state remains owned by the ordinary beacon.
  const carriage = group(g, 0, top, 0)
  disk(carriage, -2.301, 0.312, 2.19, '#d8eef8', 0.312, 16)
  disk(carriage, -1.726, 0.876, 0.343, blue, 0.424, 16)
  disk(carriage, -1.567, 0.915, 0.087, brass, 0.915, 16)
  const orb = group(carriage)
  orb.name = 'bay.crystal'
  crystal(orb, 1.823)
  const flare = group(carriage, 0, 0.924, 1.785)
  flare.rotation.x = -0.48
  compass(flare, 0, 0, 0.14, 1.472, '#fff8cd', 8, 0.336)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8,
      r = 2.33 + (i % 2 ? 0.22 : 0.49)
    const spark = group(flare, r * Math.sin(a), r * Math.cos(a), 0)
    spark.rotation.z = -a
    bar(spark, 0, 0, 0, 0.069, i % 2 ? 0.661 : 1.264, 0.068, '#ffefb9')
  }
  const glints = [
    [-1.001, 1.31, 1.076, 0.413],
    [1.336, 0.555, 1.234, 0.267],
  ]
  let at,
    month = new Date().getMonth() + 1,
    flash
  // Register children before the carriage: each has its own pivot in the
  // shared motion draw. The tower does not create a frame loop or a timer.
  fx.move(orb, (t) => {
    const cue = fx.room.newyear?.cue
    at = cue?.start && !cue.still ? cue.at : Infinity
    const lead = cue?.lead ?? 6
    const rise = ease((at + lead) / lead) * (1 - ease((at - 1.74) / 2.65))
    flash = Math.exp(-Math.abs(at - 0.16) * 6.25)
    carriage.position.y = top + 1.46 * rise
    beacon.position.y = start + 1.46 * scale * rise
    orb.rotation.y = t * 0.186 + rise * 1.4
    orb.scale.setScalar(1 + 0.122 * flash)
    month = new Date().getMonth() + 1
  })
  fx.move(flare, () => flare.scale.setScalar(1.34 * Math.sqrt(flash)))
  glints.forEach(([x, y, z, r], i) => {
    const point = group(carriage, x, y, z)
    point.rotation.x = -0.51
    compass(point, 0, 0, 0.075, r, '#fffef0', 4, 0.221)
    // Each highlight rides one face through the light, then fades out
    // before the adjacent face takes over. No independent blink timer.
    const latitude = Math.hypot(x, z),
      angle = Math.atan2(x, z)
    fx.move(point, () => {
      const face = (orb.rotation.y * cuts) / tau + i * 0.5
      const shift = face - Math.round(face)
      const yaw = angle + (shift * tau) / cuts
      point.position.set(latitude * Math.sin(yaw), y, latitude * Math.cos(yaw))
      point.scale.setScalar(1.34 * Math.cos(shift * Math.PI) ** 2)
    })
  })
  // The orb updates its ancestors' matrices before the shared draw.
  fx.move(carriage, null)
  // Twelve disjoint arcs, ascending from January. Each seam remains a
  // small patch of enamel. At zero the last spark climbs to the lantern.
  for (let i = 0; i < 12; i++) {
    const segment = group(g)
    segment.name = 'bay.month'
    ribbon(g, i, false, fx, month)
    ribbon(segment, i, true, fx, month)
    fx.move(segment, () => {
      // On the last beat the enamel briefly shows through, then lights
      // run up in sequence and stay lit through the first fireworks.
      const litNow = at >= -0.72 && at < 1.6 ? i <= (at + 0.72) * 18.7 : i < month
      segment.scale.setScalar(litNow ? 1 : 0)
    })
  }
  const spark = group(g)
  gem(spark, 0, 0, 0, 0.267, 0.323, 0.267, '#fffde0')
  compass(spark, 0, 0, 0.16, 0.55, '#ffe17f', 4, 0.27)
  fx.move(spark, () => {
    const u = (at + 0.72) / 0.88
    if (u < 0 || u > 1) {
      spark.scale.setScalar(0)
      return
    }
    const t = Math.min(1, u * 1.37),
      a = -1.06 + tau * 2.24 * t
    const f = ease((u - 0.73) / 0.27),
      r = (1.81 - 0.7 * t) * (1 - f)
    spark.scale.setScalar(1)
    spark.position.set(Math.sin(a) * r, 0.976 + t * 5.611 + 5.2 * f, Math.cos(a) * r)
  })
  fx.pool(g, 0, top, 0, 7.2, 7.2, '#75b9ff', 0.312)
}
export function landmark(fx, fest) {
  const beacon = fx.anchors.lighthouse
  const { x, y, z } = beacon.position
  const base = beacon.userData.baseTop
  const g = group(fx.world, x, base, z)
  const scale = (y - base) / 10.34
  // Local height, projecting rim radius and shaft diameter at each gallery.
  const [gallery, rim, width] = {
    christmas: [6.806, 1.874, 2.45],
    newyear: [7.11, 1.845, 2.15],
    cny: [6.59, 2.042, 3.34],
    halloween: [7.46, 2.93, 2.85],
  }[fest]
  // Keep the actual light height and framing bounds. The plaque follows the
  // gallery's smaller radius, including when a user rotates the view.
  const horizontal =
    scale * (fest === 'cny' ? 0.77 : fest === 'christmas' ? 0.795 : fest === 'halloween' ? 0.76 : 1)
  beacon.userData.plaque = { y: base + gallery * scale, rim: rim * horizontal, width: width * horizontal }
  g.scale.set(horizontal, scale, horizontal)
  g.rotation.y = fx.view.yaw
  if (fest === 'newyear') {
    crystalTower(fx, g)
    fx.reflect(g, 0, 2.558, 5.95, 8.61, '#89cbff', 0.55)
    return
  }
  const color = { christmas: '#84f9ff', cny: '#ff6025', halloween: '#45f9ad' }[fest]
  mesh(
    g,
    lathe(16, [
      [-1.02, 3.61, '#192645'],
      [-0.24, 3.48, '#314367'],
      [-0.14, 3.46, color],
      [-0.035, 3.43, color],
      [0.096, 3.31, '#8794ba'],
      [0.14, 3.25, '#263854'],
      [0.32, 3.2, '#293457'],
      [0.39, 3.04, '#4b5781'],
      [0.39, 0, '#28304e'],
    ]),
    lit('#fff'),
    0,
    0,
    0,
  )
  ;({ christmas: tree, cny: pagoda, halloween: pumpkin })[fest](fx, g)
  fx.reflect(g, 0, 3.1, 7.3, 10.971, fest === 'cny' ? '#8b91cd' : color, fest === 'cny' ? 0.22 : 0.851)
}
