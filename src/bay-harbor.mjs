import { coronet, regatta } from './bay-midnight.mjs'
import * as T from '../assets/vendor/three.mjs'
// Harbour landmarks, charted in the actual overview projection.
import { lathe } from './bay-fest-profile.mjs'
import { group, cylinder, lit, rod, mesh } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'
import { landmark, compass } from './bay-harbor-tower.mjs'
import { bar, gem, shape } from './bay-harbor-hill.mjs'
const tau = Math.PI * 2,
  gold = '#f8b531',
  pale = '#ffed99',
  dark = '#181c3a'
function disk(g, y, r, h, c, b = r, n = 8) {
  return cylinder(g, 0, y, 0, r, h, lit(c), b, n)
}
function ice(fx, u, v, r, tilt = 0) {
  const p = fx.float(u, v, r)
  p.rotation.y += tilt
  // Chipped edge, blue submerged ledge and a thin snow overhang. The
  // variation is fixed in chart coordinates, so a reload keeps the same floe.
  mesh(
    p,
    lathe(
      8,
      [
        [-0.014, 0.463, '#205486'],
        [0.034, 0.519, '#488ec2'],
        [0.079, 0.505, '#75d7ea'],
        [0.086, 0.513, '#d9fcff'],
        [0.132, 0.465, '#eefaff'],
        [0.133, 0, '#c5eaff'],
      ],
      (v, c, x, z, i, j) => {
        const size = 1 + 0.079 * Math.cos(i * 2.5 + u * 46)
        v[0] *= size
        v[2] *= 0.641 * size
        if (j === 4) v[1] += 0.012 * Math.sin(i * 1.5 + v[0])
      },
    ),
    lit('#fff'),
    0,
    0,
    0,
  )
  fx.reflect(p, 0, 0.264, 1.42, 0.71, '#70cdf1', 0.43)
  return p
}
function wrap(p, x, y, z, k, c, ribbon) {
  const a = group(p, x, y, z)
  a.scale.setScalar(k)
  bar(a, 0, 0.41, 0, 1, 0.82, 0.92, c)
  bar(a, 0, 0.757, 0, 1.068, 0.206, 0.99, c)
  bar(a, 0, 0.436, 0, 0.151, 0.889, 1.009, ribbon)
  bar(a, 0, 0.412, 0, 1.091, 0.102, 1, ribbon)
  bar(a, 0, 0.801, 0, 1.119, 0.164, 0.148, ribbon)
  for (const d of [-1, 1]) {
    const loop = group(a, 0, 0.896, 0)
    loop.rotation.y = d === 1 ? 0 : Math.PI
    shape(
      loop,
      0,
      0,
      -0.047,
      [
        [0, 0],
        [0.157, 0.17],
        [0.34, 0.206],
        [0.394, 0.117],
        [0.331, 0.016],
        [0.111, 0.001],
        [0.301, 0.063],
        [0.31, 0.14],
        [0.183, 0.114],
        [0.057, 0],
      ],
      ribbon,
      0.105,
    )
    bar(a, 0.119 * d, 0.903, 0.175, 0.093, 0.03, 0.34, ribbon).rotation.y = 0.465 * d
  }
}
function cold(fx) {
  const { small, w } = fx
  const edge = small
    ? [
        [0.044, 0.616, 0.09],
        [0.138, 0.769, 0.06],
        [0.015, 0.787, 0.093],
        [0.958, 0.714, 0.12],
        [0.951, 0.79, 0.045],
      ]
    : [
        [0.006, 0.634, 0.104],
        [0.093, 0.679, 0.122],
        [0.024, 0.761, 0.154],
        [0.193, 0.729, 0.061],
        [0.056, 0.837, 0.091],
        [0.939, 0.539, 0.074],
        [1.009, 0.661, 0.184],
        [0.873, 0.37, 0.142],
      ]
  for (const [i, [x, y, r]] of edge.entries()) ice(fx, x, y, w * r, 0.44 * Math.cos(i * 1.816))
  const raft = fx.float(
    small ? (fx.plan.narrow ? 0.548 : 0.45) : 0.488,
    small ? 0.951 : 0.963,
    w * (small ? 0.018 : 0.015),
  )
  fx.rock(raft)
  raft.rotation.y += 0.362
  for (let i = -2; i <= 2; i++) {
    const log = cylinder(
      raft,
      0,
      0.14,
      0.513 * i,
      0.291,
      4.481 - 0.18 * (i % 2),
      lit(i % 2 ? '#9e4536' : '#c26f43'),
      0.281,
      7,
    )
    log.rotation.z = Math.PI / 2
  }
  for (const d of [-1, 1]) bar(raft, d * 1.81, 0.275, 0, 0.215, 0.416, 2.702, '#ffba48')
  wrap(raft, -0.638, 0.47, -0.174, 1.567, '#cf2841', '#ffca45')
  wrap(raft, 0.848, 0.47, 0.41, 1.267, '#f16b25', '#fff4bd')
  wrap(raft, 0.926, 0.47, -0.645, 1.125, '#16926e', '#fae979')
  rod(raft, [-1.834, 0.51, -0.917], [-1.834, 2.655, -0.917], 0.078, lit(dark))
  compass(raft, -1.834, 2.66, -0.919, 0.477, pale)
  fx.pool(raft, -1.83, 2.66, -0.9, 2.84, 2.84, '#ffbb36', 0.739)
  fx.reflect(raft, -0.1, 1.325, 4.75, 4.961, '#fd7249', 0.836)
}
function seal(fx, fest) {
  const { small, w } = fx
  const gala = fest === 'newyear'
  let k = w * 0.114
  let u = 0.867
  let v = 0.79
  // Chart the raft in the strip of water between the keeper's hut and the reef.
  if (small) {
    u = fx.plan.narrow ? 0.734 : gala ? 0.794 : 0.761
    v = fx.plan.narrow ? 0.914 : 0.932
  } else if (w / fx.h > 1.7) {
    const extraWide = w / fx.h > 1.96
    k = w * (extraWide ? 0.045 : 0.063)
    u = extraWide ? (gala ? 0.748 : 0.731) : 0.789
    v = extraWide ? (gala ? 0.901 : 0.876) : 0.91
  }
  if ((fest === 'christmas' || fest === 'halloween') && !small) {
    // Keep both platforms clear of the clock island and the keeper's jetty.
    if (w / fx.h > 1.96) u = 0.75
    else if (w / fx.h <= 1.7) {
      u = fest === 'halloween' ? 0.924 : 0.902
      k = w * 0.096
      v = 0.805
    }
  }
  let raft
  if (fest === 'christmas') raft = ice(fx, u, v, k, -0.217)
  else {
    raft = fx.float(u, v, k)
    if (fest === 'halloween') {
      disk(raft, 0.018, 0.487, 0.061, '#114758', 0.519, 9).scale.z = 0.644
      disk(raft, 0.076, 0.371, 0.119, '#283047', 0.483, 9).scale.z = 0.69
    } else {
      disk(raft, 0.046, 0.473, 0.087, gala ? gold : '#da2820', 0.424, 12).scale.z = 0.654
      disk(raft, 0.101, 0.463, 0.051, gala ? '#2d4265' : '#983333', 0.463, 12).scale.z = 0.658
      if (gala) {
        disk(raft, 0.128, 0.407, 0.008, '#41839b', 0.413, 16).scale.z = 0.643
        for (const x of [-0.23, -0.075, 0.075, 0.23]) {
          bar(raft, x, 0.081, 0.298 - x * x, 0.021, 0.073, 0.016, pale).rotation.z = 0.34
        }
      }
    }
  }
  const { body, face, prop } = fx.room.station.fore.mountSeal(raft, fx.move, small)
  const ghost = fest === 'halloween'
  if (ghost) {
    // The drape has a single scalloped hem and a cool reflected edge.
    mesh(
      body,
      lathe(
        18,
        [
          [-0.105, 0.237, '#74cec2'],
          [-0.085, 0.241, '#b1fbe9'],
          [0.03, 0.219, '#e7fff3'],
          [0.134, 0.138, '#bde5ed'],
          [0.139, 0, '#f6fffa'],
        ],
        (v, c, x, z, i, j) => {
          v[0] = v[0] * 1.284 - 0.064
          if (j < 2) v[1] += (i % 2 ? 0.052 : 0) + 0.019 * x
          c.multiplyScalar(0.83 + 0.1 * z - 0.113 * x)
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    gem(prop, 0, 0, 0, 0.09, 0.109, 0.086, '#f5fffb')
    gem(prop, 0.025, 0.08, 0, 0.047, 0.066, 0.045, '#9afad2').rotation.z = -0.49
    fx.pool(face, 0, 0, 0, 1.36, 1.36, '#67feba', 0.206)
  } else if (fest === 'newyear') {
    coronet(prop)
  } else {
    const c = fest === 'christmas' ? '#ef2542' : '#f33c1c'
    gem(body, -0.108, 0.07, 0.009, 0.101, 0.172, 0.188, c).rotation.z = -0.34
    // The Christmas scarf's striped end comes loose. Keep the collar in place.
    const scarf = fest === 'christmas' ? prop : group(body, -0.031, 0.049, 0.201)
    shape(
      scarf,
      0,
      0,
      -0.013,
      [
        [-0.145, 0.078],
        [-0.114, 0.085],
        [-0.024, 0.036],
        [0.039, 0.015],
        [0.139, 0.018],
        [0.157, -0.062],
        [0.071, -0.074],
        [-0.001, -0.059],
        [-0.14, 0.017],
      ],
      c,
      0.038,
    )
    for (const x of [0.065, 0.092]) bar(scarf, x, -0.027, 0.028, 0.012, 0.078, 0.011, pale).rotation.z = 0.065
    for (let i = 0; i < 4; i++)
      bar(scarf, 0.154, -0.051 + i * 0.019, 0.009, 0.052, 0.011, 0.018, i % 2 ? gold : c).rotation.z =
        i * 0.073 - 0.15
    if (fest === 'cny') {
      disk(prop, -0.024, 0.137, 0.042, dark)
      disk(prop, 0.02, 0.039, 0.069, c, 0.131)
      gem(prop, 0, 0.062, 0, 0.036, 0.036, 0.036, gold)
    }
  }
  fx.reflect(
    raft,
    0,
    0.25,
    1,
    0.681,
    ghost ? '#68e6b6' : fest === 'christmas' ? '#93deff' : fest === 'cny' ? '#9096cc' : '#ffb352',
    fest === 'cny' ? 0.26 : 0.643,
  )
}
function celebration(fx) {
  const { small } = fx
  regatta(fx)
  const p = fx.anchors.fishingSpot.position
  const pier = group(fx.extra, p.x - (small ? 1.122 : 1.45), p.y + 0.024, p.z + 0.253)
  pier.scale.setScalar(small ? 0.517 : 0.736)
  disk(pier, 0.242, 2.733, 0.472, '#c18828')
  disk(pier, 0.537, 2.729, 0.104, pale)
  for (let i = 0; i < 4; i++)
    for (let j = i; j < 4; j++) {
      const glass = group(pier, (j - 1.5 - 0.5 * i) * 1.204, 0.609 + i * 1.08, 0)
      mesh(
        glass,
        lathe(7, [
          [0, 0.285, '#fbd060'],
          [0.061, 0.26, pale],
          [0.094, 0.065, '#fcd374'],
          [0.543, 0.065, pale],
          [0.65, 0.32, '#e09632'],
          [0.953, 0.62, '#ffc43d'],
          [1.037, 0.63, pale],
          [1.037, 0, '#fffbd0'],
        ]),
        lit('#fff'),
        0,
        0,
        0,
      )
      fx.pool(glass, 0, 1.03, 0.16, 1.68, 1.34, '#ffad32', 0.365)
    }
}
function lanterns(fx) {
  const { small, w } = fx
  const row = small
    ? [
        [0.05, 0.544, 0.069],
        [0.06, 0.731, 0.084],
        [0.178, 0.824, 0.069],
        [0.934, 0.751, 0.085],
        [0.28, 0.916, 0.053],
        [0.652, 0.937, 0.069],
      ]
    : [
        [0.086, 0.49, 0.069],
        [0.052, 0.546, 0.039],
        [0.169, 0.763, 0.067],
        [0.077, 0.686, 0.047],
        [0.267, 0.679, 0.034],

        [0.928, 0.631, 0.073],
        [0.681, 0.947, 0.033],

        [0.73, 0.95, 0.036],
        [0.476, 0.973, 0.043],
      ]
  for (const [i, [u, v, r]] of row.entries()) {
    const p = fx.float(u, v, (r * w) / 2.36)
    fx.rock(p)
    // Folded paper cups, alternating tips. One raised candle, no point light.
    const flower = group(p)
    flower.rotation.y = i * 0.86
    const rose = i % 3 === 2 ? '#d1395e' : '#ea3324'
    mesh(
      flower,
      lathe(
        16,
        [
          [0.033, 0.35, '#502243'],
          [0.18, 0.796, rose],
          [0.431, 1.09, '#ff8781'],
          [0.24, 0.485, '#ff6630'],
          [0.545, 0.7, '#ffdb83'],
          [0.268, 0.25, '#ffc930'],
          [0.268, 0, '#ffab28'],
        ],
        (v, c, x, z, k, j) => {
          if (j !== 2 && j !== 4) return
          if (k % 2 === (j === 2 ? 0 : 1)) {
            v[1] += 0.346
            v[0] *= 1.105
            v[2] *= 1.105
            c.set(j === 2 ? '#ffaaa4' : '#fff4b1')
          } else {
            v[0] *= 0.705
            v[2] *= 0.705
            v[1] -= 0.113
          }
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    mesh(
      flower,
      lathe(
        6,
        [
          [0.27, 0.21, '#ab3922'],
          [0.455, 0.205, '#fabc52'],
          [0.485, 0.116, '#fff2ba'],
          [0.691, 0.182, '#fffabc'],
          [1.137, 0, '#fff4bd'],
        ],
        (v, c, x, z, k, j) => {
          if (j === 4) v[0] += 0.124
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    fx.pool(p, 0, 0.706, 0.233, 4.36, 4.36, '#ff6727', 0.866)
    fx.reflect(p, 0, 0.36, 2.78, 3.588, '#fc5323', 0.812)
  }
  for (const [u, v, k] of small
    ? [[0.109, 0.649, 0.148]]
    : [
        [0.075, 0.364, 0.098],
        [0.924, 0.508, 0.084],
      ]) {
    const s = fx.float(u, v, (k * w) / 4.78)
    fx.rock(s)
    s.rotation.y += u < 0.5 ? -0.33 : 0.56
    mesh(
      s,
      lathe(
        16,
        [
          [0, 1.43, '#391427'],
          [0.092, 1.647, '#64182b'],
          [0.416, 2.164, '#b52528'],
          [0.45, 2.223, '#feae30'],
          [0.518, 2.226, '#ffd056'],
          [0.525, 2.209, '#662136'],
          [0.671, 2.315, '#86222a'],
          [0.73, 2.329, gold],
          [0.73, 0, '#9c472e'],
        ],
        (v, c, x, z) => {
          v[1] += 0.324 * Math.pow(x, 4)
          v[2] *= 0.348
        },
      ),
      lit('#fff'),
      0,
      0,
      0,
    )
    bar(s, -0.284, 2.291, 0, 0.096, 3.871, 0.111, '#522534')
    for (let i = 0; i < 4; i++) {
      const r = 1.943 - 0.278 * i
      shape(
        s,
        -0.276,
        0.828 + 0.764 * i,
        0,
        [
          [0, 0],
          [r, 0.021],
          [r - 0.23, 0.709],
          [0, 0.724],
        ],
        i % 2 ? '#df201b' : '#ff3b24',
      )
      bar(s, -0.276 + r * 0.5, 0.802 + 0.764 * i, 0.056, r + 0.11, 0.074, 0.077, gold)
    }
    shape(
      s,
      -0.385,
      0.834,
      0.087,
      [
        [0, 0],
        [-1.578, 0.134],
        [-0.027, 2.697],
      ],
      '#f9321c',
    )
    for (let j = -1; j <= 1; j++) {
      gem(s, 1.72 * j, 0.914, 0.326, 0.217, 0.269, 0.212, '#ffaa45', true)
    }
    fx.reflect(s, 0, 0.447, 4.379, 2.559, '#827ba6', 0.32)
  }
}
// Two broken foam rings kiss the water plane, with a few thicker crests
// where the current divides. Both the foam and the hull follow the same tide.
function waterline(p, x, z, rx, rz, near) {
  for (let i = 0; i < 2; i++) {
    const loop = group(p, x, 0.036 + 0.004 * i, z)
    loop.scale.set(rx * (1 + i * 0.36), 1, rz * (1 + i * 0.32))
    for (let j = 0; j < 3; j++) {
      // Foam runs flat on the surface and thins out at either end.
      const arc = new T.PlaneGeometry(1, 1, 12, 1)
      for (let k = 0; k <= 12; k++) {
        const t = k / 12,
          a = (j * tau) / 3 + i * 0.74 + (1.88 - i * 0.54) * t
        const c = Math.cos(a),
          s = Math.sin(a),
          r = 1 + 0.053 * Math.sin(a * 4 + i * 2)
        const edge = r + (i ? 0.049 : 0.076) * Math.sin(Math.PI * t)
        arc.attributes.position.setXYZ(k, s * r, 0, c * r)
        arc.attributes.position.setXYZ(k + 13, s * edge, 0, c * edge)
      }
      arc.computeVertexNormals()
      mesh(loop, arc, lit(i ? '#6bafb1' : '#a6e2d4'), 0, 0, 0)
    }
  }
  for (let i = 0; i < (near ? 13 : 8); i++) {
    const a = i * 2.416,
      d = 1.019 + 0.23 * Math.cos(i * 1.2)
    gem(
      p,
      x + rx * d * Math.sin(a),
      0.054,
      z + rz * d * Math.cos(a),
      0.049 + 0.09 * Math.sin(i) ** 2,
      0.036,
      0.062,
      i % 2 ? '#defff2' : '#a2e7da',
      true,
    )
  }
}
function shipwreck(fx) {
  const { small, w } = fx
  const g = fx.float(
    small ? (fx.plan.narrow ? 0.05 : 0.125) : 0.069,
    small ? 0.805 : 0.766,
    w * (small ? 0.024 : 0.021),
  )
  // A stranded stern, with the broken bow sunk past its rail.
  const wreck = group(g, 0, -0.636, 0)
  wreck.rotation.z = -0.605
  wreck.rotation.y = -0.18
  wreck.rotation.x = 0.106
  shape(
    wreck,
    0,
    0,
    -0.755,
    [
      [-2.337, 1.342],
      [-1.449, 1.24],
      [-1.327, 0.821],
      [0.712, 0.68],
      [0.65, 0.329],
      [1.124, 0.47],
      [1.33, 0.012],
      [2.28, 0.168],
      [1.822, -0.587],
      [-1.367, -0.571],
    ],
    '#483146',
    1.412,
  )
  bar(wreck, -0.423, 0.881, 0, 3.632, 0.139, 1.581, '#a95d37').rotation.z = -0.115
  for (let i = 0; i < 2; i++) {
    const x = -1.661 + i * 0.629
    gem(wreck, x, 0.442, 0.725, 0.204, 0.204, 0.071, '#915332')
    gem(wreck, x, 0.442, 0.787, 0.14, 0.14, 0.039, '#78ffd1')
    fx.pool(wreck, x, 0.442, 0.821, 0.85, 0.83, '#35e5ca', 0.752)
  }
  bar(wreck, -0.698, 2.936, 0, 0.134, 4.293, 0.154, '#3a2241')
  for (const a of [-1, 1]) {
    rod(wreck, [-0.698, 4.707, 0], [-0.484 + a * 1.491, 0.829 - 0.117 * a, 0.441], 0.035, lit('#db9b64'))
    rod(wreck, [-0.573 + a * 1.364, 4.43, 0.173], [-0.573 + a * 1.364, 4.184, 0.173], 0.059, lit('#ffd176'))
    bar(wreck, -0.537, 0.064, a * 0.725, 2.594, 0.082, 0.055, '#b47044').rotation.z = -0.12
  }
  gem(wreck, -0.68, 5.119, 0, 0.112, 0.112, 0.112, '#f4c579')
  bar(wreck, -0.573, 4.381, 0, 3.356, 0.138, 0.19, '#bd774b')
  const sail = shape(
    wreck,
    -0.59,
    4.316,
    0.117,
    [
      [-1.401, 0],
      [1.442, 0],
      [1.138, -0.679],
      [1.252, -1.471],
      [0.84, -1.24],
      [0.831, -1.901],
      [0.49, -1.716],
      [0.437, -1.129],
      [0.296, -1.559],
      [0.245, -2.223],
      [-0.237, -1.889],
      [-0.59, -2.104],
      [-0.73, -1.613],
      [-0.895, -1.953],
      [-1.49, -1.743],
      [-1.235, -1.28],
      [-0.898, -1.232],
      [-1.241, -0.986],
    ],
    '#814979',
  )
  const canvas = sail.geometry.attributes.position
  for (let j = 0; j < canvas.count; j++) {
    const x = canvas.getX(j),
      y = canvas.getY(j)
    canvas.setZ(j, canvas.getZ(j) - 0.28 * Math.min(1, Math.abs(x) / 1.4) * Math.sin(-1.39 * y))
  }
  sail.geometry.computeVertexNormals()
  for (let i = 0; i < 4; i++)
    bar(
      wreck,
      0.112 + i * 0.071,
      4.038 - i * 0.103,
      0.113 - i * 0.042,
      0.147,
      0.037,
      0.028,
      '#ffb35a',
    ).rotation.z = 0.61
  shape(
    wreck,
    -0.71,
    5.058,
    0,
    [
      [0, 0],
      [-1.24, 0.071],
      [-0.799, -0.266],
      [-1.326, -0.54],
      [0, -0.475],
    ],
    '#f66f2e',
  )
  gem(wreck, -0.585, 3.524, 0.21, 0.493, 0.454, 0.104, '#d0ffe4')
  bar(wreck, -0.578, 3.111, 0.269, 0.562, 0.338, 0.083, '#d0ffe4')
  for (const d of [-1, 1]) gem(wreck, -0.574 + d * 0.184, 3.514, 0.307, 0.114, 0.151, 0.072, dark)
  waterline(g, -0.873, -0.074, 1.632, 0.979, small)
  fx.reflect(g, 0, 0.178, 4.375, 4.357, '#43d8bf', 0.74)
  const p = fx.float(
    small ? (fx.plan.narrow ? 0.544 : 0.453) : 0.487,
    small ? 0.962 : 0.966,
    w * (small ? 0.018 : 0.015),
  )
  const float = group(p, 0.762, 1.19, 0)
  float.rotation.z = 0.28
  disk(float, 0.196, 0.844, 0.375, '#fb6b24', 0.853)
  disk(float, 0.428, 0.749, 0.129, '#ffeb9d')
  disk(float, 0.982, 0.12, 0.983, gold, 0.231, 6)
  disk(float, 1.537, 0.244, 0.488, '#ffbd4b')
  disk(float, 1.893, 0.065, 0.314, dark, 0.37)
  fx.pool(float, 0, 1.546, 0, 2.45, 2.45, '#ff7916', 0.769)
  const path = [
    [-1.776, -1.18, 0.269, 0.689],
    [-1.834, 0.028, 0.25, 0.592],
    [-1.643, 1.466, 0.135, 0.484],
    [-0.611, 2.478, -0.272, 0.364],
    [0.975, 2.151, -0.725, 0.31],
    [1.89, 1.014, -0.24, 0.287],
    [0.666, 1.057, 0.85, 0.212],
    [-0.086, 1.347, 0.88, 0.133],
    [-0.416, 1.683, 0.775, 0.006],
  ]
  curl(p, path, lit('#ad57c3'), 1, 9)
  waterline(p, -1.834, 0.25, 0.801, 0.819, small)
  for (let i = 0; i < 6; i++)
    gem(p, -1.606 + 0.066 * i, 0.136 + i * 0.326, 0.707 - i * 0.05, 0.157, 0.145, 0.067, '#ffaeaa')
  curl(
    p,
    [
      [1.391, -0.176, 0, 0.284],
      [2.148, 0.052, 0, 0.245],
      [2.48, 0.69, 0.07, 0.11],
      [2.173, 0.887, 0.154, 0.009],
    ],
    lit('#bb59c8'),
  )
  fx.reflect(p, 0, 0.41, 4.44, 4.025, '#e875fc', 0.707)
}
export function harbor(fx, fest) {
  landmark(fx, fest)
  ;({ christmas: cold, cny: lanterns, newyear: celebration, halloween: shipwreck })[fest](fx)
  seal(fx, fest)
  // Bake soft light from the upper left into the existing vertex colours.
  // Models stay legible even where the simulated sunset has no fill light.
  for (const g of [fx.water, fx.world, fx.extra]) {
    g.updateWorldMatrix(true, true)
    g.traverse((o) => {
      if (!o.isMesh || !o.material.userData.flat || o.geometry.attributes.color) return
      const geo = (o.geometry = o.geometry.clone())
      const n = geo.attributes.normal,
        albedo = o.material.color
      const a = new T.BufferAttribute(new Float32Array(n.count * 3), 3)
      const normal = new T.Vector3()
      for (let j = 0; j < n.count; j++) {
        normal.fromBufferAttribute(n, j).transformDirection(o.matrixWorld)
        const f = Math.max(0, -0.42 * normal.x + 0.794 * normal.y + 0.404 * normal.z)
        const k = 0.42 + 0.71 * f
        const rim = 0.096 * Math.max(0, -0.67 * normal.x + 0.599 * normal.y + 0.438 * normal.z) ** 10
        a.setXYZ(j, k * albedo.r + rim, k * albedo.g + rim * 0.85, (k + 0.055) * albedo.b + rim * 0.7)
      }
      geo.setAttribute('color', a)
    })
  }
}
