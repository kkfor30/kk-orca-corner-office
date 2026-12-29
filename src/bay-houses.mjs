import * as T from '../assets/vendor/three.mjs'
import { group, mesh, box, cylinder, metal } from './geometry.mjs'
import { crest } from './bay-crests.mjs'
import { badgeOf } from './bay-addresses.mjs'

const dark = '#254358',
  gold = '#edb656',
  linen = '#fff1d1',
  timber = '#77493c'
const plank = (g, x, y, z, w, h, d, c) => box(g, x, y, z, w, h, d, c, 0)
const trim = (g, x, y, z, w, h, d, c, r = 0.025) => box(g, x, y, z, w, h, d, c, r)
function profile(g, points, x, y, z, depth, color) {
  const shape = new T.Shape()
  shape.moveTo(...points[0])
  for (const p of points.slice(1)) shape.lineTo(...p)
  shape.closePath()
  return mesh(g, new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), color, x, y, z)
}
// Mirror a 2D profile across X without negative scale (keeps CCW winding & outward normals).
function mirrorPoints(points, sign) {
  return sign > 0 ? points : points.map(([px, py]) => [-px, py]).reverse()
}
function disc(g, x, y, z, r, d, c, n = 16) {
  // The inlaid circles have only a visible front. Keep the original rim
  // position without modelling a second face and a hidden cylinder wall.
  if (d <= 0.054) {
    const ring = new Float32Array((n - 2) * 9)
    for (let i = 1, k = 0; i < n - 1; i++) {
      for (const j of [0, i, i + 1]) {
        const a = (j * 2 * Math.PI) / n
        ring[k++] = r * Math.cos(a)
        ring[k++] = r * Math.sin(a)
        k++
      }
    }
    const face = new T.BufferGeometry()
    face.setAttribute('position', new T.BufferAttribute(ring, 3))
    face.setAttribute('uv', new T.BufferAttribute(new Float32Array((n - 2) * 6), 2))
    face.computeVertexNormals()
    return mesh(g, face, c, x, y, z + 0.5 * d)
  }
  const cap = cylinder(g, x, y, z, r, d, c, r, n)
  cap.rotation.x = Math.PI / 2
  return cap
}
function oval(g, x, y, z, w, h, d, c, segW = 12, segH = 8) {
  const ball = mesh(g, new T.SphereGeometry(1, segW, segH), c, x, y, z)
  ball.scale.set(w, h, d)
  return ball
}
// Small scalloped conifer tier for courtyard lots, matching hillside pines.
function yardCone(g, x, y, z, rTop, rBot, h, color) {
  const n = 12,
    pos = [],
    uvs = [],
    cols = []
  const base = new T.Color(color),
    shade = base.clone().multiplyScalar(0.84),
    tip = base.clone().multiplyScalar(1.06)
  const pt = (i, r, yy, flare) => {
    const a = (i * 2 * Math.PI) / n
    const wave = 1 + flare * Math.cos(a * 6)
    return [Math.cos(a) * r * wave, yy, Math.sin(a) * r * wave]
  }
  const pushV = (p, c) => {
    pos.push(p[0], p[1], p[2])
    uvs.push(0, 0)
    cols.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const t0 = pt(i, rTop, h / 2, 0.04),
      t1 = pt(j, rTop, h / 2, 0.04)
    const b0 = pt(i, rBot, -h / 2, 0.13),
      b1 = pt(j, rBot, -h / 2, 0.13)
    pushV(t0, tip); pushV(b1, shade); pushV(b0, shade)
    pushV(t0, tip); pushV(t1, tip); pushV(b1, shade)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  return mesh(g, geo, color, x, y, z)
}
const palette = [
  ['wood', '#e7b276', '#a25a37', '#794639'],
  ['stone', '#adcad5', '#648398', '#44607a'],
  ['brick', '#dc9082', '#ab5a50', '#713e47'],
  ['stucco', '#d1d8b7', '#86a386', '#3e6c69'],
]
const roofs = {
  observatory: '#37778d',
  workshop: '#b05536',
  studio: '#34475e',
  post: '#bd534f',
  books: '#8d4253',
  greenhouse: '#4ba496',
  boathouse: '#2a6a80',
  bakery: '#bd6745',
}

// A festival can supply a replacement swatch without depending on a particular roof mesh.
export function homeFinish(lot, kit) {
  const { street, form, person } = lot
  const [material, wall, beam, base] = palette[street % palette.length]
  const colors = {
    material,
    wall,
    beam,
    base,
    roof: roofs[form],
    snow: kit.snow ? '#e5eff2' : null,
    glass: '#335761',
    light: '#ffffff',
    door: badgeOf(person)?.color || person?.model?.color || '#337c84',
  }
  return { ...colors, ...kit.homeStyle?.({ form, street, person }, colors) }
}

function facade(g, w, h, f, c) {
  // Painted wood joints, masonry and glazing sit flush. Key outer trim pieces get subtle chamfers.
  const panel = (x, y, z, width, height, paint) => mesh(g, new T.PlaneGeometry(width, height), paint, x, y, f + z)
  plank(g, 0, h / 2, 0, w, h, 2 * f, c.wall)
  trim(g, 0, 0.083, 0, w + 0.09, 0.166, 2 * f + 0.08, c.base, 0.022)
  for (const s of [-1, 1]) {
    plank(g, s * (w / 2 - 0.04), h * 0.5, f, 0.112, h, 0.09, c.beam)
    mesh(g, new T.PlaneGeometry(0.46, 0.52), c.glass, s * (w * 0.5 + 0.006), 0.65, 0).rotation.y = (s * Math.PI) / 2
    if (c.material === 'wood') plank(g, s * w * 0.5, 0.66, -f * 0.79, 0.09, 1.05, 0.12, c.beam)
    else for (let j = 0; j < 3; j++) panel(s * (w / 2 - 0.084), 0.3 + j * 0.335, 0.052, 0.21, 0.125, c.wall)
  }
  if (c.material === 'wood') for (const y of [0.32, 0.58, 0.84]) panel(0, y, 0.009, 0.96 * w, 0.028, c.beam)
  const door = -w * 0.25
  trim(g, door, 0.459, f + 0.019, 0.515, 0.918, 0.09, c.base, 0.02)
  trim(g, door, 0.051, f + 0.163, 0.62, 0.102, 0.29, c.base, 0.022)
  plank(g, door - 0.115, 0.411, f + 0.109, 0.068, 0.078, 0.065, metal(gold))
  const x = w * 0.205
  trim(g, x, 0.62, f + 0.022, 0.748, 0.614, 0.114, linen, 0.02)
  // Subtle recessed dark window surround for depth before the glass pane
  panel(x, 0.62, 0.082, 0.662, 0.506, dark)
  const pane = panel(x, 0.62, 0.086, 0.635, 0.48, c.glass)
  panel(x, 0.62, 0.13, 0.046, 0.486, c.base)
  panel(x, 0.68, 0.131, 0.636, 0.048, c.base)
  trim(g, x, 0.307, f + 0.08, 0.806, 0.086, 0.24, c.beam, 0.022)
  // Shadow soffit strip immediately beneath the projecting eaves cornice
  plank(g, 0, h - 0.125, f + 0.035, w + 0.06, 0.045, 0.08, dark)
  trim(g, 0, h - 0.054, 0, w + 0.183, 0.12, 2 * f + 0.23, c.base, 0.026)
  return [pane]
}

function observatory(g, c) {
  cylinder(g, 0, 0.08, 0, 1.024, 0.18, c.roof, 1.05, 24).scale.z = 0.85
  const dome = mesh(g, new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), c.roof, 0, 0.158, 0)
  dome.scale.set(0.967, 0.875, 0.812)
  cylinder(g, 0, 0.192, 0, 0.996, 0.082, c.snow ? c.snow : metal(gold), 0.996, 24).scale.z = 0.849
  // Subtle meridian dome shutter tracks framing the telescope slit
  for (const s of [-1, 1]) {
    const rail = mesh(
      g,
      new T.TorusGeometry(0.982, 0.024, 6, 18, Math.PI * 0.46),
      dark,
      0,
      0.16,
      s * 0.145,
    )
    rail.scale.set(1, 0.895, 0.83)
    rail.rotation.z = 0.08
  }
  const scope = group(g, 0.336, 0.62, 0.005)
  scope.rotation.z = -0.945
  cylinder(scope, 0, 0.429, 0, 0.196, 1.25, dark, 0.139, 16)
  cylinder(scope, 0, 0.583, 0, 0.194, 0.62, metal('#d89645'), 0.18, 16)
  cylinder(scope, 0, 0.895, 0, 0.214, 0.055, metal(gold), 0.214, 16)
  cylinder(scope, 0, 1.047, 0, 0.259, 0.217, c.snow || linen, 0.259, 16)
  cylinder(scope, 0, 1.158, 0, 0.268, 0.042, metal(gold), 0.268, 16)
  cylinder(scope, 0, 1.186, 0, 0.207, 0.075, metal('#1e3d56'), 0.207, 16)
  cylinder(g, 0, 1.034, 0, 0.16, 0.078, c.snow ? c.snow : metal(gold), 0.205, 16)
}
function workshop(g, c, f) {
  const saw = [
    [-1.06, 0],
    [-1.06, 0.23],
    [-0.354, 0.84],
    [-0.354, 0.24],
    [0.354, 0.84],
    [0.354, 0.24],
    [1.06, 0.84],
    [1.06, 0],
  ]
  profile(g, saw, 0, 0, -f - 0.023, 2 * f + 0.046, c.roof)
  // Fit each sawtooth cap & skylight glass cleanly inside its slope so snow never pierces the gables.
  const slopeAngle = Math.atan2(0.6, 0.706)
  for (const x of [-0.707, 0, 0.707]) {
    trim(
      g,
      x - 0.024,
      0.568,
      0,
      0.86,
      0.068,
      2 * f + 0.14,
      c.snow || '#583945',
      0.02,
    ).rotation.z = slopeAngle
    plank(g, x + 0.352, 0.525, 0, 0.044, 0.44, 1.24, '#95cac8')
    plank(g, x + 0.356, 0.525, 0, 0.02, 0.44, 0.04, dark)
  }
  const pinion = group(g, 0.692, 0.565, f + 0.114)
  const teeth = []
  for (let i = 0; i < 32; i++) {
    const r = i % 4 < 2 ? 0.428 : 0.333
    teeth.push([Math.cos((i * Math.PI) / 16) * r, Math.sin((i * Math.PI) / 16) * r])
  }
  profile(pinion, teeth, 0, 0, -0.08, 0.17, metal(gold))
  disc(pinion, 0, 0, 0.095, 0.195, 0.05, dark, 16)
  disc(pinion, 0, 0, 0.132, 0.088, 0.034, linen, 12)
}
function studio(g, c, f) {
  plank(g, 0, 0.346, -0.06, 1.981, 0.731, 1.342, c.roof)
  trim(g, 0, 0.72, -0.067, 2.12, 0.095, 1.48, c.snow || dark, 0.024)
  for (const x of [-0.421, 0.402]) {
    disc(g, x, 1.043, -0.176, 0.409, 0.323, dark, 20)
    disc(g, x, 1.043, 0.002, 0.342, 0.054, metal('#a4b6b7'), 20)
    disc(g, x, 1.043, 0.041, 0.109, 0.044, metal(gold), 12)
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + 0.425
      disc(g, x + 0.233 * Math.cos(a), 1.043 + 0.233 * Math.sin(a), 0.047, 0.074, 0.032, dark, 10)
    }
  }
  const lens = group(g, 0.731, 0.49, f - 0.071)
  lens.rotation.y = 0.68
  for (const [z, r, d, color] of [
    [0, 0.51, 0.373, dark],
    [0.19, 0.483, 0.089, metal('#b6c5ca')],
    [0.343, 0.422, 0.253, '#172738'],
    [0.468, 0.388, 0.036, metal('#89a1b0')],
    [0.486, 0.34, 0.043, metal('#3a5f8a')],
    [0.518, 0.261, 0.031, metal('#182947')],
  ])
    disc(lens, 0, 0, z, r, d, color, 20)
  disc(lens, 0.092, 0.114, 0.542, 0.083, 0.03, '#b6edee', 12)
  trim(g, -0.63, 0.459, f - 0.106, 0.361, 0.142, 0.064, metal(gold), 0.018)
}
function post(g, c, f) {
  trim(g, 0, 0.087, 0, 2.205, 0.194, 1.681, c.roof, 0.025)
  const coop = group(g, 0.598, 0, -0.21)
  plank(coop, 0, 0.54, 0, 0.65, 1.064, 0.745, linen)
  trim(coop, 0, 0.501, 0, 0.752, 0.093, 0.826, c.beam, 0.02)
  disc(coop, 0, 0.813, 0.378, 0.2, 0.026, c.beam, 16)
  disc(coop, 0, 0.813, 0.394, 0.168, 0.024, dark, 16)
  // Coop overhanging eave + hipped roof cap
  trim(coop, 0, 1.03, 0, 0.92, 0.07, 0.96, c.roof, 0.02)
  cylinder(coop, 0, 1.255, 0, 0.08, 0.46, c.roof, 0.7, 4).rotation.y = Math.PI / 4
  if (c.snow) cylinder(coop, 0, 1.405, 0, 0.06, 0.24, c.snow, 0.42, 4).rotation.y = Math.PI / 4
  // A sculpted pigeon facing out to sea, with folded wings, fanned tail and a copper beak.
  oval(coop, -0.022, 1.574, 0, 0.21, 0.125, 0.12, linen, 14, 10)
  oval(coop, 0.126, 1.705, 0, 0.102, 0.105, 0.098, linen, 12, 8)
  for (const s of [-1, 1]) {
    const wing = oval(coop, -0.04, 1.585, s * 0.098, 0.155, 0.08, 0.045, '#e8dbc2', 10, 8)
    wing.rotation.y = s * 0.18
  }
  const tail = trim(coop, -0.22, 1.635, 0, 0.2, 0.055, 0.16, '#ede0c7', 0.018)
  tail.rotation.z = -0.52
  const beak = cylinder(coop, 0.245, 1.69, 0, 0.008, 0.11, metal(gold), 0.036, 8)
  beak.rotation.z = -Math.PI / 2
  const mail = group(g, 0.952, 0, f + 0.267)
  plank(mail, 0, -0.824, 0, 0.092, 0.665, 0.09, dark)
  trim(mail, 0, -1.12, 0, 0.2, 0.08, 0.2, dark, 0.02)
  plank(mail, 0, -0.444, 0, 0.366, 0.371, 0.291, '#bc3f37')
  disc(mail, 0, -0.273, 0, 0.182, 0.298, '#db5140', 16)
  plank(mail, 0, -0.327, 0.161, 0.241, 0.06, 0.033, linen)
  trim(mail, 0, -0.282, 0.172, 0.275, 0.028, 0.055, '#9d2d28', 0.01)
}
function books(g, c, f) {
  // Two arched blocks of pages share the low spine of a book opened flat.
  // Mirror 2D points directly (no negative scale.x) so left-side normals face outward cleanly.
  const pagePts = [
    [0, 0.168],
    [0.269, 0.467],
    [0.627, 0.592],
    [1.139, 0.663],
    [1.071, 0.209],
    [0.615, 0.177],
    [0.269, 0.106],
    [0, 0.036],
  ]
  const coverPts = [
    [0, -0.025],
    [0.606, 0.075],
    [1.254, 0.126],
    [1.238, 0.253],
    [0.605, 0.229],
    [0, 0.096],
  ]
  for (const s of [-1, 1]) {
    profile(g, mirrorPoints(pagePts, s), 0, 0, -f - 0.139, 2 * f + 0.278, c.snow || linen)
    profile(g, mirrorPoints(coverPts, s), 0, 0, -f - 0.19, 2 * f + 0.38, c.roof)
    // Layered page-edge grooves along the front fore-edge
    for (const [k, dy] of [-0.08, 0, 0.08].entries()) {
      plank(
        g,
        0.64 * s,
        0.35 + dy,
        f + 0.145,
        0.82 - k * 0.03,
        0.02,
        0.024,
        k === 1 ? '#b97846' : '#c9b392',
      ).rotation.z = s * 0.214
    }
  }
  disc(g, 0, 0.103, 0, 0.158, 2 * f + 0.464, c.roof, 16)
  for (const s of [-1, 1]) disc(g, 0, 0.103, s * (f + 0.215), 0.168, 0.045, metal(gold), 16)
  profile(
    g,
    [
      [0.707, 0.491],
      [0.938, 0.535],
      [0.918, -0.184],
      [0.81, -0.09],
      [0.707, -0.225],
    ],
    0,
    0,
    f + 0.21,
    0.042,
    '#db6742',
  )
}
function greenhouse(g, c, f) {
  const segs = 18
  const arch = Array.from({ length: segs + 1 }, (_, i) => [
    1.024 * Math.cos((i * Math.PI) / segs),
    0.795 * Math.sin((i * Math.PI) / segs),
  ])
  // Outer bright glass vault + dark-foliage interior silhouette ribs behind front/back glazing
  profile(g, arch, 0, 0.045, -f, 2 * f, '#8ed5ca')
  const foliage = Array.from({ length: 13 }, (_, i) => [
    0.78 * Math.cos((i * Math.PI) / 12),
    (0.46 + 0.12 * Math.sin(i * 2.1)) * Math.sin((i * Math.PI) / 12),
  ])
  profile(g, foliage, 0, 0.06, f + 0.008, 0.018, '#3b7e72')
  // Barrel vault enamel hoops
  const rim = [...arch, ...arch.map(([x, y]) => [x * 0.911, y * 0.898]).reverse()]
  for (const z of [-f, -f * 0.33, f * 0.33, f]) profile(g, rim, 0, 0.046, z - 0.028, 0.056, c.roof)
  // Longitudinal purlins fitted flush onto the vault curve (trimmed neatly to gable ends)
  for (const i of [4, 9, 14]) {
    const a = (i * Math.PI) / segs
    const px = 1.005 * Math.cos(a),
      py = 0.785 * Math.sin(a) + 0.048
    plank(g, px, py, 0, 0.052, 0.052, 2 * f + 0.05, c.roof).rotation.z = a - Math.PI / 2
  }
  // Pitched clerestory ridge lantern replacing the flat floating slab
  plank(g, 0, 0.855, 0, 0.48, 0.13, 1.18, c.roof)
  plank(g, 0, 0.855, 0, 0.51, 0.068, 1.06, '#5ea99f')
  for (const s of [-1, 1]) {
    trim(g, s * 0.165, 0.96, 0, 0.36, 0.055, 1.28, c.snow || linen, 0.016).rotation.z = -s * 0.34
  }
  trim(g, 0, 1.015, 0, 0.09, 0.055, 1.3, c.snow || c.roof, 0.018)
  for (const s of [-1, 1]) {
    plank(g, 0.56 * s, 0.36, f + 0.032, 0.048, 0.66, 0.036, linen)
    plank(g, 0.24 * s, 0.42, f + 0.032, 0.036, 0.76, 0.032, linen)
  }
}
function boathouse(g, c, f) {
  // Smooth 13-section lofted upturned hull; keel meets both stems without faceted kinks.
  const count = 12
  const sections = Array.from({ length: count + 1 }, (_, i) => {
    const t = (i / count) * 2 - 1
    const u = Math.abs(t)
    const x = t * 1.48
    const beam = 0.025 + 0.876 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.7)), 0.72)
    const y = 0.27 * Math.pow(u, 2.55)
    const top = 0.315 + 0.595 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 0.72)
    return [x, beam, y, top]
  })
  for (const sign of [-1, 1]) {
    const points = sections.map(([x, beam, y, top]) => [
      [x, y, beam * sign],
      [x, y + 0.099, beam * sign],
      [x, y + (top - y) * 0.59, beam * 0.784 * sign],
      [x, top, 0.041 * sign],
      [x, top + 0.124, 0.047 * sign],
    ])
    for (let k = 0; k < 4; k++) {
      const vertices = []
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1][k],
          b = points[i][k],
          d = points[i - 1][k + 1],
          e = points[i][k + 1]
        vertices.push(...(sign > 0 ? [a, b, d, b, e, d] : [a, d, b, b, d, e]).flat())
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
      geo.computeVertexNormals()
      mesh(g, geo, [linen, c.roof, c.snow || c.roof, '#8e4b2e'][k], 0, 0, 0)
    }
  }
  for (let i = 1; i < sections.length; i++) {
    const [x, , , a] = sections[i - 1],
      [u, , , b] = sections[i]
    plank(
      g,
      (x + u) * 0.5,
      (a + b) * 0.5 + 0.09,
      0,
      Math.hypot(u - x, b - a) + 0.028,
      0.098,
      0.122,
      '#9d542e',
    ).rotation.z = Math.atan2(b - a, u - x)
  }
  trim(g, 0, 0.013, 0, 2.16, 0.116, 1.59, c.base, 0.025)
  // Shift portholes clear of the left-mounted house crest so all three stay unobstructed.
  for (const x of [-0.08, 0.4, 0.84]) {
    const u = Math.abs(x) / 1.48
    const z = 0.025 + 0.876 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.7)), 0.72) - 0.045
    disc(g, x, 0.312, z, 0.133, 0.086, metal(gold), 16)
    disc(g, x, 0.312, z + 0.05, 0.086, 0.043, metal('#1e3d52'), 16)
  }
}
function bakery(g, c, f) {
  profile(
    g,
    [
      [-1.114, 0.084],
      [-0.792, 0.472],
      [-0.467, 0.591],
      [0.62, 0.587],
      [1.117, 0.082],
    ],
    0,
    0,
    -f - 0.1,
    2 * f + 0.2,
    c.roof,
  )
  const oven = group(g, 0.606, 0, -0.161)
  cylinder(oven, 0, 0.653, 0, 0.302, 1.154, '#ad5241', 0.396, 16)
  cylinder(oven, 0, 1.189, 0, 0.414, 0.191, c.snow || linen, 0.414, 16)
  cylinder(oven, 0, 1.286, 0, 0.298, 0.028, '#593f3e', 0.298, 16)
  for (const [x, y, r] of [
    [-0.037, 1.425, 0.105],
    [-0.16, 1.603, 0.162],
    [-0.39, 1.787, 0.198],
  ])
    oval(oven, x, y, 0, r, r * 0.82, r, '#e6e6d8', 12, 8)
  const loaf = group(g, 0.629, 0.166, f + 0.168)
  loaf.rotation.z = 0.173
  // Smooth tapered artisan baguette with curved score slashes
  oval(loaf, 0, 0.039, 0, 0.56, 0.26, 0.18, '#ee9a3e', 16, 10)
  for (const x of [-0.23, 0, 0.23]) {
    const score = oval(loaf, x, 0.145, 0.145, 0.042, 0.125, 0.032, linen, 10, 6)
    score.rotation.z = -0.52
  }
  for (let i = 0; i < 7; i++)
    trim(
      g,
      (i - 3) * 0.291,
      0.006,
      f + 0.111,
      0.294,
      0.085,
      0.38,
      i % 2 ? linen : c.roof,
      0.018,
    ).rotation.x = 0.331
}
const builders = { observatory, workshop, studio, post, books, greenhouse, boathouse, bakery }
// Seats for the winter chimney, in roof-local coordinates. The projection
// used for flight clearance is separate from the spot where a parcel lands.
const flue = {
  observatory: [-0.57, 0.79, -0.29],
  workshop: [-0.29, 0.59, -0.31],
  studio: [-0.59, 0.82, -0.57],
  post: [-0.5, 0.26, -0.23],
  books: [-0.62, 0.65, -0.36],
  greenhouse: [-0.55, 0.79, -0.29],
  boathouse: [-0.44, 0.8, -0.14],
  bakery: [-0.37, 0.65, -0.32],
}
export function buildHome(g, lot, kit) {
  const w = lot.form === 'post' ? 1.79 : lot.form === 'studio' ? 2.02 : 1.938
  const h = lot.form === 'books' ? 1.299 : lot.form === 'greenhouse' ? 1.095 : 1.153
  const f = 0.726
  const finish = homeFinish(lot, kit)
  const windows = facade(g, w, h, f, finish)
  const roof = group(g, 0, h, 0)
  builders[lot.form](roof, finish, f)
  const chimney = roof.localToWorld(new T.Vector3(...flue[lot.form])).toArray()
  // Keep the two outfit-dependent details out of the baked hillside.
  const front = group(g)
  function decorate() {
    const paint = homeFinish(lot, kit).door
    mesh(front, new T.PlaneGeometry(0.393, 0.874), paint, -w * 0.25, 0.437, f + 0.071)
    return lot.person ? crest(front, lot, w, h, f, kit) : null
  }
  const badgeTip = decorate()
  kit.fronts.set(lot, { front, decorate })
  return { w, h, f, windows, badgeTip, chimney, lightTint: new T.Color(finish.light) }
}
export function courtyard(g, i, kit) {
  const bed = kit.snow ? '#e3eeee' : '#669771'
  if (i % 5 === 0) {
    // A small public well with a bucket and a stone rim.
    cylinder(g, 0, 0.244, 0, 0.68, 0.506, '#84979b', 0.742, 16)
    cylinder(g, 0, 0.525, 0, 0.742, 0.123, kit.snow ? '#ebf2ee' : '#c1b9a3', 0.733, 16)
    cylinder(g, 0, 0.59, 0, 0.537, 0.028, '#397884', 0.537, 16)
    for (const s of [-1, 1]) plank(g, 0.62 * s, 0.808, 0, 0.104, 1.31, 0.128, timber)
    trim(g, 0, 1.386, 0, 1.605, 0.138, 0.163, '#ac7652', 0.022)
    plank(g, 0.118, 1.157, 0, 0.042, 0.553, 0.043, timber)
    cylinder(g, 0.118, 0.876, 0, 0.184, 0.26, '#ce9357', 0.143, 12)
  } else if (i % 5 === 3) {
    const bench = group(g, 0.115, 0, 0.041)
    bench.rotation.y = 0.32
    for (const side of [-1, 1]) plank(bench, side * 0.566, 0.225, 0, 0.112, 0.462, 0.446, dark)
    trim(bench, 0, 0.456, 0, 1.69, 0.104, 0.505, '#bf7240', 0.02)
    trim(bench, 0, 0.721, -0.229, 1.69, 0.386, 0.106, '#be6040', 0.02)
    if (kit.snow) trim(bench, 0, 0.928, -0.229, 1.72, 0.065, 0.137, bed, 0.018)
    for (const x of [-0.833, -0.387, 0.067]) oval(g, x, 0.352, -0.505, 0.37, 0.407, 0.371, '#487f68', 10, 7)
  } else if (i % 3 === 1) {
    for (let k = -1; k <= 1; k++) {
      trim(g, k * 0.581, 0.105, 0, 0.499, 0.205, 1.239, '#91654b', 0.02)
      plank(g, k * 0.581, 0.236, 0, 0.454, 0.115, 1.19, bed)
      for (const z of [-0.366, 0, 0.366])
        oval(g, k * 0.581, 0.341, z, 0.187, 0.192, 0.189, kit.snow ? '#c0dacc' : k ? '#8fa84f' : '#eca049', 10, 7)
    }
  } else {
    for (const s of [-1, 1]) {
      const h = s > 0 ? 1.32 : 1.87
      const tx = s * 0.413
      cylinder(g, tx, 0.35, 0.11, 0.082, 0.692, timber, 0.095, 8)
      const greens = s < 0 ? ['#306661', '#3f7c73', '#549283'] : ['#4e826b', '#63977c', '#79ab8d']
      for (let j = 0; j < 3; j++) {
        const tierH = h * (0.44 - j * 0.05)
        const rBot = h * (0.37 - j * 0.085)
        const rTop = j === 2 ? 0.035 : rBot * 0.26
        const ty = h * (0.37 + j * 0.22)
        const cone = yardCone(g, tx, ty, 0.11, rTop, rBot, tierH, greens[j])
        cone.rotation.y = j * 0.52 + s * 0.4
        if (kit.snow) {
          const capH = tierH * 0.48
          const cap = yardCone(g, tx, ty + tierH * 0.25, 0.11, rTop + 0.014, rBot * 0.72 + 0.02, capH, '#e3eff1')
          cap.rotation.y = cone.rotation.y
        }
      }
    }
    for (let k = -2; k <= 2; k++) plank(g, k * 0.371, 0.239, 0.713, 0.195, 0.491, 0.071, '#cba57b')
    plank(g, 0, 0.271, 0.721, 1.941, 0.08, 0.094, linen)
  }
  return { w: 1.9, h: 1, f: 0.726, windows: [] }
}
