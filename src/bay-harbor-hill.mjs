import { lathe } from './bay-fest-profile.mjs'
import { midnightPine } from './bay-midnight.mjs'
// Small shapes share the town's baked meshes. Keep the real doors, plaques and paths.
import * as T from '../assets/vendor/three.mjs'
import { mesh, box, cylinder, group, lit, rod } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'
// A whole spray of blossom shares a folded silhouette and baked underside.
let blossom
function spray() {
  return (blossom ??= lathe(
    8,
    [
      [-0.86, 0, '#862754'],
      [-0.28, 0.81, '#b44360'],
      [0.29, 1, '#f59aa0'],
      [0.807, 0.687, '#ffdbbc'],
      [1, 0, '#ffeada'],
    ],
    (v, c, x, z, i, ring) => {
      if (ring === 0 || ring === 4) return
      const shoulder = Math.sin(i * 2.45 + ring * 0.36)
      v[0] *= 1 + 0.108 * shoulder
      v[1] += 0.113 * shoulder
      v[2] *= 1 - 0.103 * shoulder
      c.multiplyScalar(0.76 + 0.177 * z - 0.108 * x)
    },
  ))
}
const stone = new T.IcosahedronGeometry(1)
const orb = new T.SphereGeometry(1, 8, 5)
export function gem(p, x, y, z, a, b, d, c, rough = false) {
  const m = mesh(p, rough ? stone : orb, lit(c), x, y, z)
  m.scale.set(a, b, d)
  return m
}
export const bar = (g, x, y, z, w, h, d, c) => box(g, x, y, z, w, h, d, lit(c), 0)
export function shape(g, x, y, z, poly, c, depth = 0.04) {
  const path = new T.Shape()
  for (const [i, [a, b]] of poly.entries()) path[i ? 'lineTo' : 'moveTo'](a, b)
  path.closePath()
  return mesh(g, new T.ExtrudeGeometry(path, { depth, bevelEnabled: false }), lit(c), x, y, z)
}
const roof = {
  christmas: ['#95493c', '#783735', '#b3573d'],
  cny: ['#674050', '#984751', '#544157'],
  halloween: ['#452353', '#4b376b', '#1a5862'],
  newyear: ['#152342', '#163660', '#173265'],
}
// Preserve the material, the front door and the member's crest. The same
// swatch covers all roof geometries and follows the requested season.
const finish = {
  christmas: ['#cb905e', '#244e6f', '#ffdfaa', '#fff7e8'],
  cny: ['#e6b582', '#49304c', '#ffbc72', '#ffece1'],
  newyear: ['#89a0b4', '#142442', '#ffe5a3', '#a3c5e1'],
  halloween: ['#6d7388', '#162932', '#ffad60', '#c4c3dc'],
}
export function holidayStyle(festival) {
  if (!finish[festival]) return
  const [wall, glass, light, snow] = finish[festival]
  return ({ form, street }, colors) => ({
    roof: roof[festival][(street + form.length) % 3],
    wall: new T.Color(colors.wall).lerp(new T.Color(wall), 0.57).getHex(),
    glass,
    light,
    snow: colors.snow ? snow : null,
  })
}
// Hang from the far end of the eave. The portrait socket is on the left.
export function eaveLamp(g, w, h, f) {
  const x = w * 0.53,
    z = f + 0.115
  bar(g, x - 0.073, h - 0.024, z, 0.27, 0.06, 0.066, '#804535')
  gem(g, x, h - 0.208, z, 0.135, 0.164, 0.124, '#fe4322', true)
  bar(g, x, h - 0.345, z, 0.113, 0.049, 0.119, '#ffbe4c')
  bar(g, x, h - 0.419, z, 0.041, 0.122, 0.034, '#d54524')
}
export function terrain({ fest, snow, evening }) {
  if (fest === 'halloween' && !snow) return lit(evening ? '#272543' : '#524663')
  if (fest === 'cny' && !snow) return lit(evening ? '#53415c' : '#889985')
  if (fest === 'newyear') return lit(snow ? (evening ? '#416391' : '#accae4') : '#234068')
  if (fest === 'christmas' && snow) return lit(evening ? '#83bcd5' : '#d4f6fc')
}
export function blades(spar, fest) {
  if (fest === 'christmas') {
    bar(spar, 0.18, 1.3, 0.03, 0.47, 1.72, 0.12, '#ffffdb')
    for (let j = 0; j < 4; j++)
      bar(spar, 0.18, 0.7 + j * 0.409, 0.104, 0.493, 0.204, 0.03, '#df2e43').rotation.z = 0.31
    return true
  }
  if (fest === 'halloween') {
    shape(
      spar,
      0,
      0,
      0.033,
      [
        [0.01, 0.47],
        [0.51, 0.47],
        [0.47, 0.78],
        [0.13, 0.86],
        [0.43, 0.99],
        [0.19, 1.27],
        [0.47, 1.17],
        [0.41, 1.62],
        [0.23, 1.76],
        [0.45, 1.83],
        [0.32, 2.27],
        [0.01, 2.1],
      ],
      '#ea9153',
    )
    return true
  }
}
function shoot(g, a, b, t, c) {
  const p = new T.Vector3(...a),
    v = new T.Vector3(...b)
  const m = cylinder(
    g,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    t * 0.39,
    p.distanceTo(v) + 0.09,
    lit(c),
    t,
    5,
  )
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(p).normalize())
}
// A single mesh for a complete fir, shared by the trees on each ridge.
const firs = new Map()
function fir(snow, wide) {
  const key = 2 * Number(!!snow) + Number(wide)
  if (!firs.has(key)) {
    const profile = []
    for (let j = 0; j < 3; j++) {
      const y = 0.359 + 0.576 * j,
        r = 0.76 - j * 0.137
      profile.push(
        [y, r, '#094942'],
        [y + 0.231, r * 0.817, '#128677'],
        [y + 0.242, 0.838 * r, snow ? '#c2e5ed' : '#19947a'],
        [y + (j === 2 ? 1.15 : 0.75), j === 2 ? 0 : r * 0.26, snow ? '#f4faff' : '#359d87'],
      )
    }
    firs.set(
      key,
      lathe(wide ? 10 : 6, profile, (v, c, x, z, i, row) => {
        if (row === 11) return
        v[1] += 0.058 * Math.cos(i * 3.132) + 0.032 * Math.cos(i + row * 0.25)
        c.multiplyScalar(0.824 + 0.137 * z - 0.132 * x)
      }),
    )
  }
  return firs.get(key)
}
export function orchard(p, x, y, z, k, kit) {
  const g = group(p, x, y, z)
  const { fest, snow } = kit
  const wide = Math.abs(x) > kit.R + 0.55 || z > 3
  const s = k * (wide ? 1.19 : 0.87)
  g.scale.set(s * (wide ? 0.85 : 0.779), s, s)
  g.rotation.y = 0.44 * Math.cos(x * 5 + z)
  if (fest === 'cny' && wide && kit.season === 'spring') {
    gem(g, 0, 0.056, 0.1, 1.058, 0.132, 0.856, '#fff5f0', true)
    gem(g, 0.676, 0.072, 0.282, 0.585, 0.099, 0.444, '#fce4ea', true)
  }
  if (fest === 'halloween') {
    // One continuous tapered spine for each fork. Keep the far silhouettes
    // but spend eight sides only on the foreground trunk.
    const bark = (path, n = 5) => {
      mesh(
        g,
        lathe(
          n,
          path.map(([x, y, r], i) => [y, r, i === path.length - 1 ? '#996778' : '#33213e']),
          (v, c, x, z, i, j) => {
            v[0] += path[j][0]
            v[2] += path[j][3] || 0
            c.multiplyScalar(0.75 - 0.38 * x + 0.17 * z)
          },
        ),
        lit('#fff'),
        0,
        0,
        0,
      )
    }
    bark(
      [
        [0.078, 0, 0.242],
        [-0.159, 1.02, 0.146],
        [-0.081, 1.463, 0.124],
        [0.242, 2.05, 0.082],
        [0.178, 2.36, 0.037],
        [0.389, 2.578, 0],
      ],
      wide ? 8 : 5,
    )
    for (const d of [-1, 1]) {
      const y = 1.025 + 0.198 * d
      bark([
        [-0.112, y, 0.113],
        [0.52 * d, y + 0.283, 0.088],
        [0.753 * d, y + 0.602, 0.052],
        [0.654 * d, y + 0.9, 0.036],
        [0.83 * d, y + 1.152, 0],
      ])
      bark(
        [
          [0.72 * d, y + 0.582, 0.049],
          [1.031 * d, y + 0.724, 0.035],
          [1.086 * d, y + 0.974, 0],
        ],
        4,
      )
    }
    bark(
      [
        [0.174, 1.907, 0.078],
        [-0.201, 2.061, 0.056, 0.028],
        [-0.38, 2.45, 0, 0.084],
      ],
      4,
    )
    gem(g, 0, 0.157, 0.07, 0.519, 0.26, 0.4, '#603452', true)
    for (const d of [-1, 1]) gem(g, d * 0.12, 0.238, 0.388, 0.061, 0.072, 0.052, '#ffb335', true)
    return
  }
  if (fest === 'cny') {
    const wood = '#68233b'
    shoot(g, [0.07, 0, 0], [-0.185, 1.38, 0], 0.19, wood)
    shoot(g, [-0.16, 1.17, 0], [0.31, 2.49, 0.03], 0.122, wood)
    for (const d of [-1, 1]) {
      shoot(g, [0, 0.83, 0], [d * 0.47, 1.23, 0.09], 0.1, wood)
      shoot(g, [d * 0.47, 1.23, 0.09], [d * 0.52, d < 0 ? 1.48 : 1.72, 0.07], 0.069, wood)
    }
    for (const [i, [a, b, r]] of [
      [-0.566, 1.515, 0.67],
      [0.47, 1.78, 0.727],
      [0.046, 2.208, 0.65],
      [-0.391, 1.944, 0.476],
      [0.711, 2.061, 0.394],
    ].entries()) {
      const bloom = mesh(g, spray(), lit(i % 2 ? '#ffe3ed' : '#fff'), a, b, i === 3 ? 0.398 : 0.043 * i)
      bloom.scale.set(r, r * 0.846, r)
      bloom.rotation.set(0.17 * i, i * 2.27, 0.136 * Math.sin(i))
    }
    if (snow) gem(g, 0, 2.66, 0.03, 0.54, 0.15, 0.43, '#ffeae9', true)
    return
  }
  cylinder(g, 0, 0.42, 0, 0.081, 0.82, '#553334', 0.146, 5)
  if (fest === 'newyear') {
    midnightPine(g, wide)
  } else {
    mesh(g, fir(snow, wide), lit('#fff'), 0, 0, 0)
  }
}
// Thread the last crest behind the houses, then follow the switchbacks
// on the outer side of the east stairs down to the junction of both roads.
export function festivalRoad(g, kit, hill) {
  const { street, middle, east, level, rows } = kit.hills
  const tier = rows - 1,
    s = kit.n ? 0.74 : 1,
    path = []
  const count = kit.n ? 11 : 18
  const homes = kit.homes.filter((home, i) => home.form && kit.hills.sites[i].tier === tier)
  g.updateWorldMatrix(true, false)
  const roofs = homes.map(({ ridge }) => g.worldToLocal(new T.Vector3(...ridge)))
  // Behind the high street the dragon dips between peaks. At the east
  // stairs follow the road down, clear of portraits and street signs.
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const x = middle + (east - middle) * (1.5 * t - 0.62)
    const rise = Math.max(1.97, ...roofs.map((r) => r.y - level(tier) - 0.24 * Math.abs(x - r.x)))
    const y = level(tier) + rise + 0.78 * Math.sin(15.1 * t - 0.69) - 0.46 * Math.cos(t * 6.7)
    const z = street(tier, x) - 3.48 - 1.56 * Math.sin(12.1 * t + 0.22) - 0.8 * Math.cos(7.1 * t)
    path.push([x, y, z, s * (0.51 - 0.46 * (1 - t) ** 7)])
    if (i % 4 === 2 && kit.season === 'spring')
      gem(hill, x, level(0) + 0.026, street(0, x) + 2.26, 1.51, 0.068, 0.484, '#ffede9', true)
  }
  const landing = (j) => street(j, east - (j % 2 ? 0.56 : 0.84)) + 1.99
  path.push([east + 0.21, level(tier) + 1.52, landing(tier) - 3.21, 0.56 * s])
  for (let j = tier; j >= 1; j--) {
    const y = level(j),
      z = landing(j),
      run = landing(j - 1) - z
    path.push(
      [east + 0.23 * s, y + 1.03 * s, z - 0.64, 0.54 * s],
      [east + 1.69 * s, y + 1.43 * s, z + run * 0.16, 0.54 * s],
      [east + 2.56 * s, y + 1.51 * s, z + run * 0.52, 0.56 * s],
      [east + 2.38 * s, level(j - 1) + 2.03 * s, z + run * 0.92, 0.54 * s],
    )
  }
  path.push([east + 1.14 * s, level(0) + 1.73 * s, landing(0) + 0.57, 0.58 * s])
  for (let i = 1; i < path.length - 1; i++) {
    const [x, y, z, rad] = path[i]
    cylinder(g, x, y + rad * 0.88, z, 0.022, 0.473 * s, lit('#ffd950'), 0.146 * s, 4).rotation.z = 0.486
    if (i % 2 === 0) {
      const seam = cylinder(g, x, y, z, rad * 1.064, 0.115, lit('#ffc345'), rad * 1.064, 9)
      const next = new T.Vector3(...path[i + 1])
      const tangent = next.sub(new T.Vector3(...path[i - 1])).normalize()
      seam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tangent)
    }
    if (i % 3 === 1 && i <= count && y > level(tier) + 0.5)
      bar(g, x, level(tier) + 0.39, z, 0.064, 2 * (y - level(tier) - 0.39), 0.064, '#873530')
    if (i % 2 && i > count) kit.glow(g, x, y, z + rad, 1.82 * s)
  }
  curl(g, path, lit('#ff3712'), 1, 7, true)
  curl(
    g,
    path.map(([x, y, z, r]) => [x, y - r * 0.62, z + 0.117, r * 0.52]),
    lit('#ffbc36'),
    1,
    5,
  )
  const [x, y, z] = path.at(-1)
  const h = group(g, x, y, z)
  h.scale.setScalar(s * 1.27)
  h.rotation.y = -2.48
  h.rotation.x = -0.22
  gem(h, 0, 0.23, 0, 1.01, 0.846, 0.892, '#eb310c')
  gem(h, 0.723, -0.01, 0, 0.744, 0.413, 0.78, '#ffa722')
  gem(h, 0.91, 0.196, 0, 0.561, 0.313, 0.713, '#fe4f11')
  for (const d of [-1, 1]) {
    gem(h, 0.169, 0.442, d * 0.732, 0.372, 0.347, 0.188, '#fff6bf')
    gem(h, 0.261, 0.452, d * 0.853, 0.154, 0.216, 0.103, '#28182b')
    gem(h, 1.146, 0.28, d * 0.313, 0.119, 0.09, 0.133, '#632633')
    curl(
      h,
      [
        [-0.269, 0.61, 0.5 * d, 0.16],
        [-0.63, 1.063, 0.56 * d, 0.104],
        [-1.217, 1.34, 0.69 * d, 0.017],
      ],
      lit('#ffc734'),
    )
    curl(
      h,
      [
        [0.731, -0.066, 0.518 * d, 0.052],
        [1.289, -0.382, 1.13 * d, 0.046],
        [1.841, 0.04, 1.099 * d, 0.021],
      ],
      lit('#fff191'),
    )
  }
  for (let i = 0; i < 3; i++) {
    const spike = gem(
      h,
      -0.983,
      0.537 - 0.396 * i,
      -0.52,
      0.806,
      0.212,
      0.332,
      i % 2 ? '#ff9313' : '#f93011',
      true,
    )
    spike.rotation.z = -0.584 + 0.266 * i
  }
  gem(h, 2.209, 0.513, 0, 0.301, 0.301, 0.301, '#fff090')
  kit.glow(h, 2.209, 0.513, 0.169, 3.54)
}
