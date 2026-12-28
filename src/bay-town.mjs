// A small fishing port. A metre here is a metre in the office. Heights start
// at mean sea level. Only the mill sails, steam and the mail launch need a clock.
import * as T from '../assets/vendor/three.mjs'
import { floorY } from './plan.mjs'
import { orchard, blades, terrain, holidayStyle, eaveLamp, festivalRoad } from './bay-harbor-hill.mjs'
import { hillside } from './bay-hillside.mjs'
import { voyage, mailRoute } from './bay-routes.mjs'
import { townPicker } from './bay-sight.mjs'
import { localSigns, streetPosts } from './bay-crests.mjs'
import { buildHome, courtyard } from './bay-houses.mjs'
import { lotsFor, streetLayout } from './bay-addresses.mjs'
export { prepareHomes } from './bay-bust.mjs'
import { addLight, group, mesh, box, cylinder, rod, ring, ball, bake, lit } from './geometry.mjs'

const W = -2.06,
  tau = Math.PI * 2
const brick = '#9d7066',
  blue = '#527081',
  mint = '#587f7b',
  cream = '#e2d8c4',
  ivory = '#eee6cf'
const timber = '#946f53',
  oak = '#ba9670',
  stone = '#819093',
  granite = '#526975',
  ink = '#314958'
const brass = '#ba9764',
  glass = '#345561'
const bar = (p, x, y, z, w, h, d, c) => box(p, x, y, z, w, h, d, c, 0)
function batch(g) {
  bake(g, false)
  for (const e of [...g.children]) if (!e.isMesh) g.remove(e)
  return g
}
// Anchors live outside the merged meshes. Waterborne ones inherit the tide.
function anchor(kit, name, node, x, y, z, parent = kit.world) {
  const v = parent.worldToLocal(node.localToWorld(new T.Vector3(x, y, z)))
  const hook = group(parent, v.x, v.y, v.z)
  hook.name = 'bay.' + name
  kit.anchors[name] = hook
  return hook
}
function disk(p, x, y, z, r, color) {
  return cylinder(p, x, y, z, r, 0.055, color, r, 16)
}
function sign(p, x, y, z, r, color) {
  const face = disk(p, x, y, z, r, color)
  face.rotation.x = Math.PI / 2
}
// Extrude the whole coast from one contour. The cliff, strand and turf share
// that contour, with a bevel wide enough to read even in the narrow panel.
function bank(p, x, y, z, points, h, color, bevel = 0.15) {
  const shape = new T.Shape()
  const [a, b] = points.at(-1),
    [c, d] = points[0]
  shape.moveTo((a + c) / 2, -(b + d) / 2)
  for (const [i, [u, v]] of points.entries()) {
    const [nextX, nextZ] = points[(i + 1) % points.length]
    shape.quadraticCurveTo(u, -v, (u + nextX) / 2, -(v + nextZ) / 2)
  }
  const g = new T.ExtrudeGeometry(shape, {
    depth: h,
    curveSegments: 4,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  })
  g.rotateX(-Math.PI / 2)
  mesh(p, g, color, x, y - h - bevel, z)
}
function knoll(p, x, y, z, w, d, h, c) {
  const m = cylinder(p, x, y - h / 2, z, w * 0.85, h, c, w, 12)
  m.scale.z = d / w
}
// Stratified coastal boulder replacing plain 12-sided cylinders along exposed shores.
function coastalRock(p, x, y, z, rx, ry, rz, color, seed = 1) {
  const g = new T.IcosahedronGeometry(1, 1)
  const pos = g.attributes.position
  const cols = new Float32Array(pos.count * 3)
  const base = new T.Color(color),
    wet = base.clone().multiplyScalar(0.68),
    top = base.clone().multiplyScalar(1.08),
    tmp = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i),
      vy = pos.getY(i),
      vz = pos.getZ(i)
    const ang = Math.atan2(vz, vx)
    const bump =
      1 +
      0.16 * Math.sin(ang * 3 + seed * 1.9) +
      0.09 * Math.cos(ang * 5 - seed * 2.5 + vy * 2.1)
    vx *= rx * bump
    vz *= rz * bump
    const ny = vy
    if (vy > 0.32) vy = 0.32 + (vy - 0.32) * 0.36
    vy *= ry
    pos.setXYZ(i, vx, vy, vz)
    const k = Math.max(0, Math.min(1, (ny + 0.7) / 1.4))
    tmp.copy(wet).lerp(top, k)
    cols[i * 3] = tmp.r
    cols[i * 3 + 1] = tmp.g
    cols[i * 3 + 2] = tmp.b
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3))
  g.computeVertexNormals()
  return mesh(p, g, color, x, y - ry * 0.35, z)
}
// Scalloped 12-sided conifer tier with vertex-color shading (cached per geometry shape).
function pineTier(g, y, rTop, rBot, h, color, yaw, flare = 0.14) {
  const n = 12,
    pos = [],
    uvs = [],
    cols = []
  const base = new T.Color(color),
    dark = base.clone().multiplyScalar(0.8),
    bright = base.clone().multiplyScalar(1.09),
    tmp = new T.Color()
  const pt = (i, r, yy, f) => {
    const a = (i * tau) / n
    const wave = Math.cos(a * 6)
    const rad = r * (1 + f * wave)
    return [Math.cos(a) * rad, yy - (f > 0.08 ? Math.max(0, wave) * 0.055 : 0), Math.sin(a) * rad, wave]
  }
  const pushV = (p, c) => {
    pos.push(p[0], p[1], p[2])
    uvs.push(0, 0)
    cols.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const t0 = pt(i, rTop, h / 2, flare * 0.35),
      t1 = pt(j, rTop, h / 2, flare * 0.35)
    const b0 = pt(i, rBot, -h / 2, flare),
      b1 = pt(j, rBot, -h / 2, flare)
    const cB0 = tmp.copy(dark).lerp(base, b0[3] > 0 ? 0.55 : 0.08).clone()
    const cB1 = tmp.copy(dark).lerp(base, b1[3] > 0 ? 0.55 : 0.08).clone()
    pushV(t0, bright); pushV(b1, cB1); pushV(b0, cB0)
    pushV(t0, bright); pushV(t1, bright); pushV(b1, cB1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  geo.computeVertexNormals()
  const m = mesh(g, geo, color, 0, y, 0)
  m.rotation.y = yaw
  return m
}
function pine(p, x, y, z, s, kit) {
  const { season } = kit
  if (kit.fest) return orchard(p,x,y,z,s,kit)
  const g = group(p, x, y, z)
  // Deterministic subtle variation in height, girth and rotation so hillside groves feel organic.
  const hHash = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  const r1 = hHash - Math.floor(hHash)
  const r2 = ((hHash * 3.17) % 1 + 1) % 1
  g.scale.set(s * (0.93 + r1 * 0.14), s * (0.92 + r2 * 0.18), s * (0.93 + r1 * 0.14))
  g.rotation.y = r1 * tau
  cylinder(g, 0, 0.38, 0, 0.095, 0.78, timber, 0.135, 8)
  const greens =
    season === 'autumn'
      ? ['#436353', '#567860', '#6d8d6c']
      : ['#345c55', '#49786b', '#629280']
  const tiers = [
    [0.78, 0.2, 0.62, 0.76],
    [1.24, 0.13, 0.48, 0.68],
    [1.64, 0.032, 0.33, 0.58],
  ]
  for (let i = 0; i < 3; i++) {
    const [cy, rt, rb, th] = tiers[i]
    const yaw = i * 0.52 + r2 * 0.6
    pineTier(g, cy, rt, rb, th, greens[i], yaw, 0.14)
    if (season === 'winter') {
      // Soft snow mantle draped cleanly over the upper slope of each tier (continuous collar, no spotty dots).
      const capH = th * 0.48
      const capY = cy + th * 0.25
      const capBot = rt + (rb - rt) * 0.62 + 0.036
      pineTier(g, capY, rt + 0.012, capBot, capH, '#e5f0f2', yaw, 0.13)
    }
  }
}
function roof(p, x, y, z, w, d, color, snow) {
  const rise = w * 0.35
  const end = new T.Shape()
  end.moveTo(-w / 2, 0)
  end.lineTo(w / 2, 0)
  end.lineTo(0, rise)
  end.closePath()
  mesh(p, new T.ExtrudeGeometry(end, { depth: d, bevelEnabled: false }), cream, x, y, z - d / 2)
  for (const s of [-1, 1]) {
    const panel = box(p, x + s * w * 0.257, y + rise * 0.49, z, w * 0.71, 0.14, d + 0.29, color, 0.05)
    panel.rotation.z = -s * 0.61
    if (snow)
      bar(p, panel.position.x, y + rise * 0.49 + 0.09, z, w * 0.675, 0.084, d + 0.25, '#e1ebeb').rotation.z =
        panel.rotation.z
  }
  box(p, x, y + rise + 0.04, z, 0.14, 0.14, d + 0.31, snow ? '#eff4f2' : color, 0.064)
}
function pane(p, x, y, z, w, h, color) {
  bar(p, x, y, z, w + 0.09, h + 0.09, 0.095, ivory)
  const tile = bar(p, x, y, z + 0.046, w, h, 0.04, color)
  bar(p, x, y, z + 0.101, 0.044, h, 0.032, ink)
  bar(p, x, y + 0.066, z + 0.101, w, 0.04, 0.032, ink)
  bar(p, x, y - h / 2 - 0.06, z + 0.02, w + 0.14, 0.093, 0.2, stone)
  return tile
}
function house(p, x, y, z, yaw, index, kit) {
  const g = group(p, x, y, z)
  g.rotation.y = yaw
  const scale = kit.hills.sites[index].scale ?? kit.hills.scale
  g.scale.setScalar(scale)
  const lot = kit.lots[index]
  const { w, h, f, windows, badgeTip, chimney, lightTint } = lot ? buildHome(g, lot, kit) : courtyard(g, index, kit)
  if (lot?.form && kit.fest === 'cny') eaveLamp(g, w, h, f)
  anchor(kit, 'eave.' + index, g, 0, h, f + 0.15)
  g.updateWorldMatrix(true, true)
  const bounds = new T.Box3(new T.Vector3(-w / 2, 0, -f), new T.Vector3(w / 2, h + 0.29 * w, f)).applyMatrix4(
    g.matrixWorld,
  )
  const porch = g.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(-w * 0.26, 0.77, f + 0.14))
  const door = porch.clone().scale(new T.Vector3(0.14, 0.21, 0.11))
  const threshold = g.localToWorld(new T.Vector3(-w * 0.25, 0.02, f + 0.46)).toArray()
  const window = g.localToWorld(new T.Vector3(w * 0.205, 0.62, f + 0.08)).toArray()
  kit.homes.push({
    structure:g,
    form: lot?.form,
    street: lot?.street,
    lightTint,
    scale,
    badgeTip,
    chimney,
    ridge:g.localToWorld(new T.Vector3(0,h+w*.35,0)).toArray(),
    bounds,
    door,
    threshold,
    window,
    yaw,
    lights: windows.map((m) => {
      const { width, height } = m.geometry.parameters
      return m.matrixWorld
        .clone()
        .multiply(new T.Matrix4().makeTranslation(0, 0, 0.024))
        .scale(new T.Vector3(width, height, 0.02))
    }),
  })
}
function mill(p, x, z, kit) {
  const g = group(p, x, 0.88, z)
  g.scale.setScalar(kit.n ? 0.82 : 1)
  cylinder(g, 0, 1.62, 0, 0.65, 3.24, cream, 1.19, 14)
  cylinder(g, 0, 0.26, 0, 1.16, 0.52, stone, 1.25, 14)
  cylinder(g, 0, 3.15, 0, 0.94, 0.18, blue, 0.95, 14)
  cylinder(g, 0, 3.77, 0, 0.09, 1.14, kit.snow ? ivory : blue, 1.02, 14)
  cylinder(g, 0, 4.47, 0, 0.08, 0.43, brass)
  box(g, 0, 0.55, 1.08, 0.47, 1, 0.12, timber, 0.05)
  pane(g, 0, 1.75, 0.88, 0.36, 0.51, kit.lamp)
  const sails = group(g, 0, 2.92, 1.13)
  for (let i = 0; i < 4; i++) {
    const spar = group(sails)
    spar.rotation.z = (i * Math.PI) / 2
    bar(spar, 0, 0.93, 0, 0.093, 1.93, 0.11, timber)
    if (blades(spar,kit.fest)) continue
    box(spar, 0.199, 1.27, 0.01, 0.32, 1.35, 0.065, ivory, 0.027)
    for (const v of [0.72, 1.87]) bar(spar, 0.18, v, 0.05, 0.37, 0.06, 0.06, oak)
  }
  sign(sails, 0, 0, 0.13, 0.203, brass)
  sails.updateWorldMatrix(true, true)
  kit.world.attach(sails)
  kit.sails = batch(sails)
  kit.sails.name = 'bay.windmill-sails'
}
function clockTower(p, x, z, kit) {
  const g = group(p, x, 1, z)
  kit.tower = g
  g.scale.setScalar(kit.n ? 0.78 : 0.93)
  g.updateWorldMatrix(true, false)
  kit.clock = new T.Box3(new T.Vector3(-1.05, 0, -1), new T.Vector3(1.05, 5.42, 1)).applyMatrix4(g.matrixWorld)
  // Plinth & main stucco shaft with warm stone quoins; belt courses sit cleanly below/above the dial (y=2.73).
  box(g, 0, 0.16, 0, 1.66, 0.34, 1.66, stone, 0.05)
  box(g, 0, 1.72, 0, 1.46, 3.16, 1.46, cream, 0.085)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let q = 0; q < 4; q++)
        box(g, sx * 0.72, 0.56 + q * 0.68, sz * 0.72, 0.13, 0.24, 0.13, '#cfc7b6', 0.02)
  // Lower belt course below clock dial + double projecting cornice under eaves (never crossing y=2.73!)
  box(g, 0, 1.92, 0, 1.64, 0.12, 1.64, stone, 0.035)
  box(g, 0, 3.24, 0, 1.66, 0.11, 1.66, '#718389', 0.03)
  box(g, 0, 3.38, 0, 1.84, 0.13, 1.84, stone, 0.035)
  // Two-tier flared pavilion spire roof in crisp slate-blue so it stands out cleanly against winter snow;
  // snow rests only on the spire cap: a second band reads as a loose white frame from above.
  const eavesTrim = cylinder(g, 0, 3.62, 0, 0.88, 0.34, '#324858', 1.38, 4)
  eavesTrim.rotation.y = Math.PI / 4
  const lowerRoof = cylinder(g, 0, 3.74, 0, 0.82, 0.44, '#3f5769', 1.34, 4)
  lowerRoof.rotation.y = Math.PI / 4
  const upperRoof = cylinder(g, 0, 4.35, 0, 0.13, 0.86, '#4b6578', 0.83, 4)
  upperRoof.rotation.y = Math.PI / 4
  if (kit.snow) {
    const peakSnow = cylinder(g, 0, 4.6, 0, 0.145, 0.38, '#e6f0f2', 0.48, 4)
    peakSnow.rotation.y = Math.PI / 4
  }
  cylinder(g, 0, 4.78, 0, 0.16, 0.09, '#d8aa5b', 0.2, 12)
  anchor(kit, 'clock', g, 0, 5.25, 0)
  cylinder(g, 0, 5.04, 0, 0.038, 0.54, '#d8aa5b', 0.05, 10)
  ball(g, 0, 5.26, 0, 0.125, 0.125, 0.125, '#e2b768')
  // Layered dial at exact y=2.73, z=0.78..0.845 (preserves bay-newyear.mjs live countdown hand alignment)
  const bezel = ring(g, 0, 2.73, 0.76, 0.57, 0.072, ink, tau)
  bezel.scale.z = 1.15
  const brassRim = ring(g, 0, 2.73, 0.798, 0.505, 0.026, '#ddb262', tau)
  brassRim.scale.z = 0.9
  const dialFace = cylinder(g, 0, 2.73, 0.78, 0.495, 0.045, kit.evening ? lit('#ead1a1') : ivory, 0.495, 24)
  dialFace.rotation.x = Math.PI / 2
  // 12 crisp geometric hour ticks (cardinals bolder, staying clear behind z=0.845 hands)
  for (let h = 0; h < 12; h++) {
    const a = (h * tau) / 12,
      cardinal = h % 3 === 0,
      len = cardinal ? 0.11 : 0.068,
      r = 0.43 - len / 2
    const tick = bar(g, Math.sin(a) * r, 2.73 + Math.cos(a) * r, 0.808, cardinal ? 0.036 : 0.022, len, 0.016, ink)
    tick.rotation.z = -a
  }
  if (!kit.newyear) {
    rod(g, [0, 2.73, 0.834], [0.24, 2.89, 0.834], 0.038, ink)
    rod(g, [0, 2.73, 0.842], [-0.11, 3.01, 0.842], 0.03, ink)
  }
  ball(g, 0, 2.73, 0.844, 0.048, 0.048, 0.03, '#e2b768')
  // Twin lower arched-lintel windows
  for (const s of [-1, 1]) {
    pane(g, s * 0.3, 1.12, 0.73, 0.26, 0.72, kit.lamp)
    box(g, s * 0.3, 1.56, 0.76, 0.38, 0.09, 0.14, stone, 0.02)
  }
}

// Broken amber dashes of different widths sit just above the moving cove.
// One shared, feathered texture also softens light around the bulbs.
function lighting(kit, own) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [stop, alpha] of [
    [0, 1],
    [0.27, 0.55],
    [0.62, 0.18],
    [1, 0],
  ])
    gradient.addColorStop(stop, 'rgba(255,200,125,' + alpha + ')')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: kit.evening ? 0.69 : 0.09,
    depthWrite: false,
    ...addLight,
    toneMapped: false,
  })
  own.push(mat)
  kit.halo = mat
  const plane = new T.PlaneGeometry(1, 1)
  kit.glow = (p, x, y, z, size) => {
    if (!kit.evening) return
    const m = mesh(p, plane, mat, x, y, z)
    m.rotation.x = -0.55
    m.scale.setScalar(size)
  }
  kit.reflection = (x, z, k = 1) => {
    if (!kit.evening) return
    for (let i = 0; i < 10; i++) {
      const m = mesh(kit.surface, plane, mat, x + 0.12 * Math.sin(i * 9), 0.058, z + i * 0.31 * k)
      m.rotation.x = -Math.PI / 2
      m.scale.set((0.85 + 0.36 * Math.cos(i * 2.45)) * (1 - i * 0.058) * k, 0.29 * k, 1)
    }
    const m = mesh(kit.surface, plane, mat, x, 0.055, z + 1.14 * k)
    m.rotation.x = -Math.PI / 2
    m.scale.set(1.14 * k, 4.24 * k, 1)
  }
}
function lantern(p, x, y, z, kit) {
  cylinder(p, x, y + 0.75, z, 0.05, 1.5, ink, 0.076, 7)
  cylinder(p, x, y + 0.16, z, 0.122, 0.32, granite, 0.14, 8)
  cylinder(p, x, y + 1.61, z, 0.16, 0.37, kit.lamp, 0.124, 8)
  cylinder(p, x, y + 1.9, z, 0.04, 0.21, ink, 0.23, 8)
  kit.glow(p, x, y + 1.61, z + 0.13, 1.85)
}
// The seawall follows each bend of the street, with staggered courses and
// a shallow cap. These faces all go into the same baked town mesh.
function wall(p, y, west, east, z, tier, turf, snow) {
  const edge = []
  const depth = (x) => z(x) + 2.59 + 0.11 * Math.cos(x * 1.32 + tier)
  const count = Math.ceil((east - west) / 1.42)
  const span = (east - west) / count
  const at = (i) => west + i * span
  for (let i = 0; i <= count; i++) edge.push([at(i), depth(at(i))])
  // Wrap the cap around both ends. The same profile flares down to the
  // headland in three rings, keeping the stonework on the straight runs.
  const shoulder = (sign, x) => {
    const slope = new T.PlaneGeometry(1, 1, 10, 3)
    const radius = sign > 0 ? 1.25 : 1.55
    const front = depth(x) - z(x)
    for (let i = 0; i <= 10; i++) {
      const theta = Math.PI * (sign > 0 ? i : 10 - i) / 10
      const dx = sign * Math.sin(theta), dz = Math.cos(theta)
      for (const [j, spread] of [0, 0.53, 1.61, 2.87].entries()) {
        const u = x + dx * (radius + spread)
        const v = z(x) + dz * (front + spread * 0.64)
        if (!j && i && i < 10) edge.push([u, v])
        slope.attributes.position.setXYZ(j * 11 + i, u, y - 0.02 - (y + 0.1) * [0, 0.06, 0.57, 1][j], v)
      }
    }
    slope.computeVertexNormals()
    mesh(p, slope, turf, 0, 0, 0)
  }
  shoulder(1, east)
  edge.push([east, z(east) * 2 - depth(east)])
  for (let i = count - 2; i > 0; i -= 2) edge.push([at(i), z(at(i)) - 2.28 - 0.35 * Math.cos(i * 1.7)])
  edge.push([west, z(west) * 2 - depth(west)])
  shoulder(-1, west)
  const shape = new T.Shape()
  shape.moveTo(edge[0][0], -edge[0][1])
  for (const [x, a] of edge.slice(1)) shape.lineTo(x, -a)
  shape.closePath()
  const body = new T.ExtrudeGeometry(shape, { depth: y - 0.18, bevelEnabled: false })
  // Darken mortar bed by ~20% so relief masonry blocks read with crisp shadow joints.
  mesh(p, body.rotateX(-Math.PI / 2), snow ? '#5c707b' : '#4f6266', 0, 0, 0)
  const surface = new T.ExtrudeGeometry(shape, {
    depth: 0.13,
    bevelSize: 0.08,
    bevelThickness: 0.045,
    bevelSegments: 1,
  })
  mesh(p, surface.rotateX(-Math.PI / 2), turf, 0, y - 0.17, 0)
  const stonework = ['#8f9fa3', '#a6a89f', '#82959d', '#98a4a1', '#aea99e']
  const point = (x) => {
    const u = (x - west) / span,
      j = Math.min(count - 1, Math.floor(u))
    return edge[j][1] + (u - j) * (edge[j + 1][1] - edge[j][1])
  }
  // Cut-stone coping band immediately under the turf/snow overhang.
  for (let i = 0; i < count; i++) {
    const a = at(i),
      b = at(i + 1)
    const left = point(a),
      right = point(b)
    const len = Math.hypot(right - left, b - a) - 0.03
    const cope = bar(
      p,
      (a + b) / 2,
      y - 0.185,
      (left + right) / 2 + 0.048,
      len,
      0.095,
      0.13,
      i % 2 ? '#a5aba7' : '#96a2a3',
    )
    cope.rotation.y = -Math.atan2(right - left, b - a)
  }
  // Staggered ashlar stone blocks with genuine shallow relief (0.045..0.075 m) and warm/cool grey mix.
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < count + (k % 2); i++) {
      const a = at(Math.max(0, i - (k % 2) * 0.5)),
        b = at(Math.min(count, i + 1 - (k % 2) * 0.5))
      const left = point(a),
        right = point(b)
      const wBlock = Math.hypot(right - left, b - a) - 0.055
      const relief = 0.055 + ((i * 5 + k * 3) % 3) * 0.015
      const color = stonework[(i * 3 + k * 2 + Math.floor(i / 3)) % stonework.length]
      const block = bar(
        p,
        (a + b) / 2,
        y - 0.44 - 0.47 * k,
        (left + right) / 2 + relief * 0.45,
        wBlock,
        0.415,
        relief,
        color,
      )
      block.rotation.y = -Math.atan2(right - left, b - a)
    }
  }
}
function shore(kit) {
  const { p, n, R, F, snow, season } = kit
  const square = kit.plan.square
  kit.hills = hillside(kit.plan, kit.count, streetLayout(kit.lots, n, kit.count))
  const line = kit.hills.line,
    back = -F - line,
    a = R + (square ? 3.25 : n ? 2.08 : 4.35),
    b = R + (square ? 2.85 : n ? 2.2 : 3.8)
  const turf = terrain(kit) ?? (snow ? '#d4e2e3' : season === 'autumn' ? '#9e996e' : season === 'spring' ? '#8eac87' : '#739888')
  const hill = group(p, 0, 0, back)
  kit.back = back
  // Two sheltered coves with a headland at each end. Tide uncovers the sand.
  const contour = [
    [-a - 4.5, -6],
    [-R * 0.65, -4.1],
    [-R * 0.06, -2.12],
    [R * 0.74, -4.3],
    [b + 4.1, -5],
    [b + 3.1, line - 3],
    [b + 1.6, line + 1.65],
    [b - 0.8, line + 2],
    [b - 1.35, line - 3],
    [b - 2.26, 8],
    [b - 3.07, 3.66],
    [R * 0.65, 2.65],
    [R * 0.27, 3.62],
    [-0.68, 2.68],
    [-R * 0.48, 4.25],
    [-R * 0.88, 3.6],
    [-a + 1.25, 5.82],
    [-a + 1.4, line - 6],
    [-a + 0.84, line - 3.8],
    [-a - 1.3, line - 0.7],
    [-a - 4, line + 1],
    [-a - 4.25, line - 5],
  ]
  bank(hill, 0, 0.14, 0, contour, 1.3, snow ? '#b1c5c8' : '#c3b295', 0.8)
  bank(hill, 0, 0.69, 0, contour, 1.42, stone, 0.42)
  bank(hill, 0, 0.88, 0, contour, 0.33, turf, 0.22)
  for (const s of [-1, 1]) {
    const center = s * (R + 2.1)
    const ridge = [
      [-5.9, 1.02],
      [-4.2, -1.72],
      [-1, -2.53],
      [3.62, -2.08],
      [6.1, 1.02],
      [4.8, 3.6],
      [2.13, 3.1],
      [-1, 2.44],
      [-3.9, 2.68],
    ]
    bank(hill, center, 1.94, -4.73, ridge, 3.06, kit.halloween ? '#344c60' : snow ? '#c2d5de' : '#779599', 0.47)
    for (const [i, [u, v]] of [
      [-0.9, -0.67],
      [-2.32, 0.51],
      [1.93, 0.77],
      [3.04, 0.29],
      [3.83, 1.21],
    ].entries())
      pine(hill, center + s * u, 1.91, v - 4.71, 0.89 + ((0.73 * i) % 1) * 0.91, kit)
  }
  const { sites, rows, level, street, middle, east } = kit.hills
  const west = 2 * middle - east
  streetPosts(hill,kit)
  for (let tier = 0; tier < rows; tier++) {
    const y = level(tier)
    const row = sites.filter((t) => t.tier === tier).sort((a, b) => a.x - b.x)
    wall(hill, y, west + 1.18 + Math.min(0.64, 0.36 * tier), east - 1.75, (x) => street(tier, x), tier, turf, snow)
    for (let k = 1; k < row.length; k++) {
      if (row[k].entry) continue // The street sign occupies this gap.
      const x = (row[k - 1].x + row[k].x) / 2,
        z = street(tier, x)
      if ((k + tier) % 3 === 2) lantern(hill, x, y, z + 1.1, kit)
      else pine(hill, x, y - 0.04, z - 0.36, 0.84 + ((k + tier) % 3) * 0.29, kit)
    }
    for (const s of [-1, 1]) {
      const x = s < 0 ? row[0].x - 1.9 : row.at(-1).x + 1.72
      if (x > west + 1.2 && x < east - 0.75) pine(hill, x, y - 0.05, street(tier, x) - 0.28, 1.04, kit)
    }
  }
  for (const [i, site] of sites.entries()) {
    const { x, y, z, yaw } = site
    house(hill, x, y, z, yaw, i, kit)
  }
  if (kit.fest === 'cny') kit.hill = hill
  // Outcrops tie the cut stone to the headlands. Vary their silhouettes
  // along the exposed edge, keeping the eastern stair and doors clear.
  for (const [i, x] of [west + 0.84, west + 2.1, east - 2.56, east - 1.47].entries()) {
    const z = street(0, x) + 2.73
    const height = i % 2 ? 1.85 : 2.36
    coastalRock(hill, x, height, z, 1.18, (height - 0.4) * 0.72, 1.28, stone, i * 2.3 + 1.1)
    knoll(hill, x, height + 0.12, z, 0.94, 1.04, 0.18, turf)
    pine(hill, x, height + 0.08, z, 0.85 + 0.16 * (i % 3), kit)
  }
  for (let i = 0; i < 7; i++) {
    const z = 4.1 + i * 1.26
    const x = i % 2 ? -a + 0.1 : -a - 0.8
    pine(hill, x, 0.86, z, 0.86 + 0.14 * (i % 3), kit)
    if (i < 4) pine(hill, b + 1.56 - 0.42 * (i % 3), 0.85, z - 1.15, 1 + i * 0.11, kit)
  }
  mill(hill, -a - (n ? 0.36 : 1.46), 4.1, kit)
  clockTower(hill, R + (n ? 1.86 : 2.39), n ? 6.72 : 7.8, kit)
  for (const s of [-1, 1]) {
    const x = s > 0 ? b : -a
    // Kitchen gardens on the grass, with a low windbreak on the seaward edge.
    // Leave the inner bank free for the stairway and the clock tower.
    const across = s < 0 ? -2.1 : .84
    const patch = group(hill,x+across,.88,s<0 ? 9.31: 10.72)
    if (n) patch.scale.setScalar(0.72)
    patch.rotation.y = s * 0.24
    const greens = snow ? ['#dbe3df', '#c9dcda'] :
      season === 'autumn' ? ['#a49a63', '#7e8a57'] : ['#87a369', '#64895f']
    for (let i = 0; i < 2; i++) {
      const bed = group(patch, s * 0.23 * i, 0, (i - 0.5) * 1.54)
      const width = i ? 1.91 : 2.23
      box(bed, 0, 0.075, 0, width, 0.19, 1.26, snow ? '#c2d1d7' : '#897e69', 0.06)
      const head = new T.SphereGeometry(1, 8, 6)
      for (const z of [-0.29, 0.29])
        for (let k = -1; k <= 1; k++) {
          const m = mesh(bed, head, greens[i], k * width * 0.29, 0.19, z)
          m.scale.set(width * 0.14, 0.17, 0.27)
        }
    }
    for (const z of [-1.48, 0, 1.48]) bar(patch, s * 1.32, 0.32, z, 0.1, 0.64, 0.1, oak)
    bar(patch, s * 1.32, 0.41, 0, 0.092, 0.13, 3.22, oak)
    lantern(hill, x+(s<0?-1.5:.1), .87, 12.26, kit)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = side > 0 ? b - 1.08 : a * -1 + 1.16
      coastalRock(
        hill,
        x + side * 0.47 * Math.cos(i * 4.51),
        0.52 + 0.24 * Math.sin(i * 1.5),
        4 + i * 0.89,
        0.54 + (i % 3) * 0.16,
        0.82,
        0.68,
        i % 2 ? granite : stone,
        side * 4 + i * 1.7,
      )
    }
  }
}

function jetty(g, w, d, y) {
  box(g, 0, y - 0.185, 0, w, 0.23, d, timber, 0.08)
  const count = Math.round(d / 0.33)
  for (let i = 0; i < count; i++)
    bar(
      g,
      0,
      y - 0.043,
      ((i + 0.5) * d) / count - d / 2,
      w + 0.035,
      0.094,
      d / count - 0.016,
      i % 3 ? oak : '#b18c6a',
    )
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * (w / 2 - 0.12),
        z = t * (d / 2 - 0.14)
      cylinder(g, x, (y - 0.67) / 2, z, 0.113, y + 1.36, timber, 0.134, 8)
      cylinder(g, x, y + 0.22, z, 0.128, 0.084, ivory, 0.128, 8)
    }
}
function awning(p, x, y, z, w, d) {
  for (let j = 0; j < 7; j++) {
    const c = j % 2 ? ivory : mint,
      u = x + ((j - 3) * w) / 7
    bar(p, u, y, z, w / 7 + 0.003, 0.09, d, c).rotation.x = 0.21
    box(p, u, y - 0.11 * d - 0.065, z + d * 0.48, w / 7, 0.21, 0.115, c, 0.053)
  }
}
function fishMarket(kit) {
  const { p, n, R, F, snow, lamp } = kit,
    scale = kit.plan.square ? 0.84 : n ? 0.68 : 1
  const x = -R - (kit.plan.square ? 2.85 : n ? 2.19 : 4.21),
    z = -F + (kit.plan.square ? 2.48 : 1.32),
    g = group(p, x, 0, z)
  g.scale.setScalar(scale)
  anchor(kit, 'fishPier', g, 1.45, 3.9, 3.98)
  anchor(kit, 'stall', g, -0.37, 2.6, 3.08)
  jetty(g, 4.43, 10.56, 1.04)
  anchor(kit, 'fishingSpot', g, 0.68, 1.05, 4.96)
  const shed = group(g, -0.32, 1.05, -2.92)
  box(shed, 0, 0.99, 0, 3.21, 2, 3.13, '#708e90', 0.09)
  roof(shed, 0, 1.92, 0, 3.21, 3.13, blue, snow)
  bar(shed, 0, 0.8, 1.57, 2.38, 1.64, 0.11, ink)
  for (const s of [-1, 1]) {
    bar(shed, s * 1.22, 0.96, 1.64, 0.144, 1.91, 0.17, cream)
    bar(shed, s * 1.32, 0.5, 2.03, 0.16, 0.19, 1.6, oak).rotation.x = 0.41
  }
  pane(shed, 0, 2.24, 1.56, 0.72, 0.42, lamp)
  const shop = group(g, -0.37, 1.05, 1.52)
  shop.rotation.y = -0.19
  box(shop, 0, 0.8, 0, 2.8, 1.64, 2.16, cream, 0.065)
  roof(shop, 0, 1.61, 0, 2.8, 2.16, brick, snow)
  bar(shop, 0, 0.85, 1.09, 2.37, 0.92, 0.08, lamp)
  awning(shop, 0, 1.48, 1.46, 2.82, 0.97)
  for (const s of [-1, 1]) bar(shop, s * 1.32, 0.64, 1.84, 0.08, 1.35, 0.08, timber)
  box(shop, 0, 0.36, 1.65, 2.46, 0.73, 0.48, mint, 0.065)
  // A wooden fish hung above the striped stall.
  ball(shop, 0, 1.94, 1.17, 0.43, 0.21, 0.08, blue)
  cylinder(shop, -0.43, 1.94, 1.16, 0.035, 0.34, blue, 0.226, 3).rotation.z = -Math.PI / 2
  sign(shop, 0.23, 1.98, 1.218, 0.055, ivory)
  // The little derrick and the hanging net share the last pile of the slip.
  const crane = group(g, 1.45, 1.07, 3.98)
  cylinder(crane, 0, 1.44, 0, 0.112, 2.88, timber, 0.14, 9)
  rod(crane, [0, 1.34, 0], [-1.24, 2.6, 1.86], 0.095, oak)
  rod(crane, [0, 2.85, 0], [-1.24, 2.6, 1.86], 0.032, ink)
  rod(crane, [-1.24, 2.6, 1.86], [-1.24, 0.89, 1.86], 0.028, ink)
  ring(crane, -1.24, 0.73, 1.86, 0.167, 0.036, brass, 4.7)
  for (let i = 0; i < 4; i++) {
    const a = group(g, -1.64 + (i % 2) * 0.57, 1.33, 4.1 + Math.floor(i / 2) * 0.56)
    box(a, 0, 0, 0, 0.51, 0.55, 0.51, timber, 0.032)
    for (const s of [-1, 1]) bar(a, 0, s * 0.16, 0, 0.54, 0.066, 0.54, oak)
  }
  for (const z of [-3, 0.95]) cylinder(g, 1.94, 1.92, z, 0.068, 2.2, timber)
  for (let j = 0; j < 7; j++) {
    const z = -3 + j * 0.56,
      end = 1.54 + 0.13 * Math.sin(j)
    rod(g, [1.94, 2.84, z], [1.94, end, z + 0.59], 0.024, glass)
    rod(g, [1.94, 2.84, z + 0.56], [1.94, end, z], 0.024, glass)
    ball(g, 1.94, 2.84, z, 0.11, 0.11, 0.11, j % 2 ? cream : brick)
  }
  lantern(g, -1.9, 1.03, 0.02, kit)
  kit.glow(g, -0.38, 2, 3.29, 3.67)
  kit.reflection(x - 0.58 * scale, z + 5.49 * scale, 1.45 * scale)
  kit.reflection(x + 1.56 * scale, z + 5.6 * scale, 0.77 * scale)
}
function keepersWalk(kit) {
  const { p, n, R, F, lamp, snow } = kit
  const x = R + (kit.plan.square ? 3.06 : n ? 2.41 : 3.82),
    tower = kit.plan.edge - (kit.plan.square ? 2.75 : 0.85)
  const z = n ? -F + 12.7 : tower,
    end = z + (n ? 8.2 : 7.8)
  // Continuous undulating masonry causeway (replaces 40+ stacked 12-sided cylinders and saves triangles).
  const start = -F + 1.8
  const segs = Math.max(10, Math.ceil((end - start) / 1.15))
  const spine = []
  for (let i = 0; i <= segs; i++) {
    const v = i / segs
    const u = start + v * (end - start)
    const a = x + (n ? 0.55 : 1.02) * Math.sin(v * tau * 1.1) - 0.21
    spine.push([a, u, v])
  }
  const causewayContour = (halfW, jitter) => {
    const left = [],
      right = []
    for (let i = 0; i <= segs; i++) {
      const [ax, uz] = spine[i]
      const wL = halfW + jitter * Math.sin(i * 2.17 + 0.5)
      const wR = halfW + jitter * Math.cos(i * 1.93 + 1.1)
      left.push([ax - wL, uz])
      right.push([ax + wR, uz])
    }
    return [...left, ...right.reverse()]
  }
  // Wet dark lower rock footing + battered mid-grey masonry causeway wall
  bank(p, 0, 0.2, 0, causewayContour(1.18, 0.24), 1.35, '#435863', 0.26)
  bank(p, 0, 0.66, 0, causewayContour(0.86, 0.16), 0.72, stone, 0.18)
  // Varied bevelled flagstone pavers along the crest (3 warm/cool greys)
  const pavers = ['#8a9a9d', '#9ea7a1', '#7d9096']
  for (let i = 0; i < segs; i++) {
    const [a0, u0, v0] = spine[i],
      [a1, u1] = spine[i + 1]
    const mx = (a0 + a1) / 2,
      mz = (u0 + u1) / 2
    const ang = Math.atan2(a1 - a0, u1 - u0)
    const pw = 0.96 + (i % 3) * 0.12
    const pd = Math.hypot(a1 - a0, u1 - u0) * 0.84
    const slab = box(p, mx + (i % 2 ? 0.04 : -0.04), 0.71, mz, pw, 0.11, pd, pavers[i % 3], 0.025)
    slab.rotation.y = ang + ((i % 3) - 1) * 0.05
    if (i % 5 === 1 && Math.abs(mz - z) > 2.62) lantern(p, mx + 0.56, 0.74, mz, kit)
  }
  // Natural irregular coastal rock islet for the keeper's cottage (extended slightly forward for bridge landing)
  const g = group(p, x, 0, end)
  g.scale.setScalar(n ? 0.68 : 0.87)
  const islet = [
    [-2.18, -0.78],
    [-1.42, -2.05],
    [0.35, -2.28],
    [1.92, -1.58],
    [2.38, -0.05],
    [2.16, 1.48],
    [0.95, 2.38],
    [-0.65, 2.32],
    [-2.02, 1.42],
    [-2.34, 0.28],
  ]
  bank(g, 0, 0.25, 0, islet, 1.45, '#455b66', 0.28)
  bank(g, 0, 0.92, 0, islet.map(([u, v]) => [u * 0.94, v * 0.94]), 0.95, stone, 0.2)
  bank(
    g,
    0,
    1.08,
    0,
    islet.map(([u, v]) => [u * 0.87, v * 0.87]),
    0.2,
    snow ? '#dbe6e8' : '#829883',
    0.12,
  )
  pine(g, 1.18, 1, -0.99, 1.31, kit)
  anchor(kit, 'seawall', g, 0.72, 1.09, 1.72)
  anchor(kit, 'seawallBridge', g, 0.12, 1.09, 2.02)
  const house = group(g, -0.29, 1.07, 0.08)
  house.rotation.y = -0.34
  box(house, 0, 0.82, 0, 2.46, 1.66, 1.94, cream, 0.074)
  roof(house, 0, 1.63, 0, 2.46, 1.94, blue, snow)
  bar(house, 0.6, 0.56, 0.992, 0.52, 1.12, 0.1, brick)
  pane(house, -0.47, 0.86, 0.98, 0.75, 0.68, lamp)
  bar(house, 0.72, 2.12, -0.24, 0.31, 1.12, 0.34, stone)
  bar(house, 0.72, 2.69, -0.24, 0.42, 0.12, 0.45, granite)
  ring(house, 1.24, 0.96, 0, 0.361, 0.073, ivory).rotation.y = Math.PI / 2
  // Relocate lantern to left-side clear yard so the approach bridge never slices through the post.
  lantern(g, -1.68, 1.02, -0.32, kit)
  kit.glow(house, -0.47, 0.86, 1.06, 1.83)
  kit.reflection(x - 0.9, end + (n ? 1.61 : 2.06), n ? 0.76 : 1.13)
}

function coffee(kit) {
  const { n, R, F, lamp } = kit
  const scale = kit.plan.square ? 0.83 : n ? 0.75 : 0.92,
    x = -R + (kit.plan.square ? 5.86 : n ? 4.57 : 9.27),
    z = F + (kit.plan.square ? 2.37 : n ? 2.57 : 4.85)
  const g = group(kit.surface, x, 0, z)
  g.scale.setScalar(scale)
  anchor(kit, 'float', g, 0, 0.51, 0, kit.water)
  anchor(kit, 'coffee', g, -1.29, 2.17, 1, kit.water)
  jetty(g, 7.45, 2.65, 0.52)
  const kiosk = group(g, -1.29, 0.52, 0)
  box(kiosk, 0, 0.77, 0, 2.71, 1.56, 1.74, mint, 0.15)
  box(kiosk, 0, 1, 0.86, 2.23, 0.77, 0.11, lamp, 0.05)
  box(kiosk, 0, 0.62, 0.99, 2.51, 0.11, 0.45, oak, 0.053)
  box(kiosk, 0, 1.65, 0, 3.12, 0.24, 2.11, cream, 0.12)
  awning(kiosk, 0, 1.43, 0.98, 2.91, 0.8)
  // Ceramic coffee cup on the canopy. The rim and handle survive at 16 px.
  cylinder(kiosk, 0, 2.18, 0.06, 0.57, 0.78, ivory, 0.4, 16)
  ring(kiosk, 0.54, 2.21, 0.06, 0.27, 0.087, ivory)
  disk(kiosk, 0, 2.56, 0.06, 0.477, '#664835')
  cylinder(kiosk, 0, 1.81, 0.06, 0.63, 0.076, ivory, 0.53, 16)
  kit.glow(kiosk, 0, 1, 1.09, 2.39)
  // Shift umbrella table slightly left so the right deck edge gives a clean, unobstructed bridge landing.
  anchor(kit, 'cafeSeat', g, 2.34, 1.02, 0.24, kit.water)
  anchor(kit, 'cafeBridge', g, 3.12, 0.52, -1.24, kit.water)
  const table = group(g, 1.48, 0.52, 0.24)
  cylinder(table, 0, 0.75, 0, 0.075, 1.53, timber, 0.075, 10)
  disk(table, 0, 0.69, 0, 0.61, cream)
  for (const s of [-1, 1]) cylinder(table, s * 0.84, 0.25, 0, 0.27, 0.49, timber, 0.25, 12)
  cylinder(table, 0, 1.74, 0, 0.08, 0.52, brick, 1.08, 18)
  cylinder(table, 0, 1.47, 0, 1.07, 0.075, cream, 1.07, 18)
  for (const px of [-3.54, 3.58]) cylinder(g, px, 1.56, -0.94, 0.062, 2.85, timber, 0.068, 8)
  for (let i = 0; i < 11; i++) {
    const px = i * 0.647 - 3.54,
      py = 2.85 - 0.47 * Math.sin((i * Math.PI) / 11)
    rod(g, [px, py, -0.94], [px + 0.647, 2.85 - 0.47 * Math.sin(((i + 1) * Math.PI) / 11), -0.94], 0.022, ink)
    ball(g, px, py - 0.083, -0.94, 0.103, 0.127, 0.103, lamp)
    kit.glow(g, px, py - 0.083, -0.83, 0.74)
  }
  kit.reflection(x - 1.02, z + 1.28, 1.18)
}
function kayaks(kit) {
  const { n, R, F } = kit
  const k = group(kit.surface, -R - (kit.plan.square ? 2.81 : n ? 2.06 : 3.65), 0, F - (n ? 4.35 : 2.32))
  k.scale.setScalar(kit.plan.square ? 0.79 : n ? 0.67 : 0.94)
  jetty(k, 3.22, 4.66, 0.45)
  anchor(kit, 'kayakRail', k, 1.33, 0.5, 1.78, kit.water)
  // Bridge connects cleanly on the open north-east corner of the dock, clear of kayaks & port channel buoy.
  anchor(kit, 'kayakBridge', k, 1.62, 0.45, -1.25, kit.water)
  for (const z of [-1.26, 1.26]) bar(k, 0, 0.66, z, 3.1, 0.24, 0.2, timber)
  for (const i of [-1, 0, 1]) {
    const kayak = group(k, i * 0.939, 0.94, 0.11 * i)
    const c = [brick, '#d7bd89', mint][i + 1]
    ball(kayak, 0, 0, 0, 0.439, 0.285, 2.37, c)
    const eye = ring(kayak, 0, 0.25, 0.09, 0.29, 0.05, ivory)
    eye.rotation.x = Math.PI / 2
    eye.scale.y = 2.36
    ball(kayak, 0, 0.234, 0.09, 0.28, 0.071, 0.67, ink)
    for (const s of [-1, 1]) {
      bar(kayak, 0, 0.219, s * 1.27, 0.48, 0.05, 0.079, ink)
      bar(kayak, 0, 0.203, s * 1.42, 0.42, 0.05, 0.063, ink)
    }
  }
  rod(k, [-1.24, 1.36, 0.41], [1.08, 1.36, -0.78], 0.05, timber)
  for (const s of [-1, 1])
    ball(k, -0.08 + s * 1.13, 1.37, -0.185 - s * 0.58, 0.44, 0.066, 0.18, ivory).rotation.y = 0.49
  kit.reflection(-R - 1.86, F - 0.06, 0.67)
}
// World-space paths. Each shared span is built from the same endpoints that
// the walkers will consume. They reach the cutaway side, never the back wall.
function footpaths(kit) {
  const { p, back, R, n, anchors, homes } = kit
  const quay = back + 5.55,
    promenade = R + 0.41,
    entry = kit.plan.edge + 3.18
  const shoreY = W + 1.01
  const junction = [promenade, shoreY, quay]
  const pier = [promenade, floorY, -kit.F - 1.63]
  const deck = [promenade, floorY, entry]
  // End inside the 0.4 m perimeter of the office navigator.
  const office = [R - 0.55, floorY, entry]
  const shared = [junction, pier, deck, office]
  const laid = new Set()
  function span(a, b, width, c, overlap = 0) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      dy = b[1] - a[1],
      length = Math.hypot(dx, dz)
    if (length < 0.005) return
    const m = bar(
      p,
      a[0] + dx / 2,
      a[1] - W + dy / 2 - 0.074,
      a[2] + dz / 2,
      width,
      0.14,
      Math.hypot(length, dy) + overlap,
      c,
    )
    m.rotation.set(-Math.atan2(dy, length), Math.atan2(dx, dz), 0, 'YXZ')
  }
  // Structured timber footbridge with longitudinal stringers, chamfered cross planks,
  // low rope-rail stanchions and waterline pilings (replaces bare floating boards).
  function timberBridge(a, b, width = 0.68, pilings = true) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      dy = b[1] - a[1],
      horiz = Math.hypot(dx, dz),
      total = Math.hypot(horiz, dy)
    if (horiz < 0.04) return
    const bg = group(p, a[0] + dx / 2, a[1] - W + dy / 2, a[2] + dz / 2)
    bg.rotation.set(-Math.atan2(dy, horiz), Math.atan2(dx, dz), 0, 'YXZ')
    // Two dark teak longitudinal stringers under the deck
    for (const s of [-1, 1]) bar(bg, s * (width * 0.38), -0.11, 0, 0.095, 0.11, total, timber)
    // Chamfered cross planks with crisp hairline gaps
    const count = Math.max(2, Math.round(total / 0.32))
    const step = total / count
    for (let i = 0; i < count; i++) {
      const pz = -total / 2 + (i + 0.5) * step
      box(bg, 0, -0.025, pz, width + 0.03, 0.068, step - 0.024, i % 3 ? oak : '#b18c6a', 0.018)
    }
    // Low timber stanchions & slim side rope rails
    const posts = Math.max(2, Math.round(total / 1.55) + 1)
    for (const s of [-1, 1]) {
      const rx = s * (width * 0.49)
      for (let i = 0; i < posts; i++) {
        const pz = -total / 2 + (i / (posts - 1)) * (total - 0.24) + 0.12
        cylinder(bg, rx, 0.16, pz, 0.036, 0.36, timber, 0.042, 6)
        cylinder(bg, rx, 0.35, pz, 0.04, 0.036, ivory, 0.04, 6)
      }
      rod(bg, [rx, 0.28, -total / 2 + 0.12], [rx, 0.28, total / 2 - 0.12], 0.018, '#cbb089')
    }
    // Vertical waterline pilings seated cleanly beneath the bridge span
    if (pilings && total > 0.9) {
      const piles = Math.max(1, Math.floor(total / 2.2))
      for (let i = 1; i <= piles; i++) {
        const t = i / (piles + 1)
        const px = a[0] + dx * t,
          py = a[1] - W + dy * t,
          pz = a[2] + dz * t
        const nx = -dz / horiz,
          nz = dx / horiz
        const pileH = py + 1.05
        for (const s of [-1, 1]) {
          const ox = px + nx * s * (width * 0.38),
            oz = pz + nz * s * (width * 0.38)
          cylinder(p, ox, py - 0.12 - pileH / 2, oz, 0.065, pileH, '#334856', 0.08, 7)
        }
      }
    }
  }
  function bridgeLanding(x, y, z, w = 0.82, d = 0.82) {
    const py = y - W
    box(p, x, py - 0.095, z, w - 0.08, 0.12, d - 0.08, timber, 0.02)
    box(p, x, py - 0.02, z, w + 0.04, 0.07, d + 0.04, oak, 0.022)
    const pileH = py + 1.05
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const px = x + sx * (w * 0.44),
          pz = z + sz * (d * 0.44)
        cylinder(p, px, py - 0.12 - pileH / 2, pz, 0.068, pileH, '#334856', 0.082, 7)
        cylinder(p, px, py + 0.16, pz, 0.044, 0.32, timber, 0.048, 7)
        cylinder(p, px, py + 0.33, pz, 0.048, 0.036, ivory, 0.048, 7)
      }
  }
  function pavement(a, b, steps = false) {
    const key = [a, b].join(',')
    if (laid.has(key)) return
    laid.add(key)
    if (!steps) return span(a, b, 0.59, stone, 0)
    const count = Math.max(1, Math.ceil(Math.abs(a[1] - b[1]) / 0.16))
    for (let i = 0; i < count; i++) {
      const at = (t) => a.map((v, j) => v + ((b[j] - v) * (j === 1 ? i + 0.5 : t)) / count)
      span(at(i), at(i + 1), 0.54, i % 2 ? stone : '#a1a99f', 0.035)
    }
  }
  // Each front door joins a level path. The stairs follow the exposed
  // eastern edge, clear of the houses, rather than cutting through a lot.
  const { sites, rows, level, street, east } = kit.hills
  const links = []
  const corner = (tier, x) => [x, W + level(tier) + 0.033, back + street(tier, x) + 1.99]
  const landing = tier => corner(tier, east - (tier % 2 ? .56 : .84))
  for (let tier = 0; tier < rows; tier++) {
    const line = sites
      .map((s, i) => (s.tier === tier ? homes[i] : null))
      .filter(Boolean)
      .sort((a, b) => a.threshold[0] - b.threshold[0])
    const stairs = landing(tier)
    const streetPath = line.map((h) => corner(tier, h.threshold[0]))
    streetPath.push(stairs)
    const lower = tier ? landing(tier - 1) : [east - 1.28, shoreY, quay]
    const turn = [east + (tier ? 1.28 : .85), (stairs[1]+lower[1])/2, (stairs[2]+lower[2])/2]
    const runs = [stairs, turn, lower]
    for (const [i, a] of runs.entries()) {
      const b = runs[i+1]
      if (b) pavement(a, b, true)
      for (const s of [-1, 1]) {
        const above = ([x, y, z]) => [x + s * 0.34, y + 0.28, z]
        if (b) span(above(a), above(b), 0.083, oak, 0.04)
        bar(p, a[0] + s * 0.34, a[1] - W + 0.14, a[2], 0.12, 0.45, 0.12, timber)
      }
    }
    if (!tier) span(lower, junction, 0.72, stone, 0)
    links[tier] = [turn, lower, ...(links[tier - 1] ?? [])]
    for (const [i, home] of line.entries()) {
      // Stop the doorstep spur cleanly at the back edge of the street path (zero Z-fighting overlap).
      const target = streetPath[i]
      const spurEnd = [target[0], target[1] + 0.004, target[2] - 0.305]
      if (spurEnd[2] > home.threshold[2] + 0.05) pavement(home.threshold, spurEnd)
      span(streetPath[i], streetPath[i + 1], 0.61, '#aeaba0', 0)
      home.route = [home.threshold, ...streetPath.slice(i), ...links[tier], ...shared]
    }
  }
  // Keep the same continuous walking surface below the individual capstones.
  for (const [a, b] of [[junction, pier], [pier, deck], [deck, office]]) {
    const count = Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 1.26)
    const point = t => a.map((v, j) => v + (b[j] - v) * t + (j === 1 ? 0.014 : 0))
    span(a, b, 0.69, granite, 0)
    for (let i = 0; i < count; i++)
      span(point((i + 0.048) / count), point((i + 0.952) / count), 0.73, i % 3 ? '#788b90' : '#859699', 0)
  }
  for (let z = pier[2]; z < entry; z += 2.3) {
    cylinder(p, promenade, floorY - W - 1.52, z, 0.13, 2.91, granite, 0.16, 8)
  }
  anchor(kit, 'gangway', p, promenade, floorY - W, entry)
  const stops = ['cafeSeat', 'fishingSpot', 'kayakRail', 'seawall', 'gangway'].map((name, i) => ({
    name,
    anchor: anchors[name],
    yaw: [-Math.PI / 2, 0, Math.PI / 2, 0.4, -Math.PI / 2][i],
  }))
  // Connect each waterfront stop via clean timber footbridges & corner landings without cutting
  // through walls, parasols, lampposts or channel buoys. Walkers consume the exact same waypoints.
  const left = -R - 0.64,
    westDoor = [-R + 0.61, floorY, entry]
  const worldPos = (name) => anchors[name].getWorldPosition(new T.Vector3()).toArray()
  const cafeLand = worldPos('cafeBridge')
  const kayakLand = worldPos('kayakBridge')
  const seawallLand = worldPos('seawallBridge')
  const leftWalkLaid = new Set()
  const layWest = (a, b) => {
    const key = a.map((v) => v.toFixed(2)).join() + '>' + b.map((v) => v.toFixed(2)).join()
    if (leftWalkLaid.has(key)) return
    leftWalkLaid.add(key)
    timberBridge(a, b, 0.68, true)
  }
  for (const stop of stops) {
    const start = stop.anchor.getWorldPosition(new T.Vector3()).toArray()
    const [x, y, z] = start
    switch (stop.name) {
      case 'cafeSeat': {
        // Walk off the right side of the cafe deck (clear of umbrella) across a short bridge to a front apron landing.
        const apron = [cafeLand[0], floorY, kit.F + 0.36]
        const inside = [cafeLand[0], floorY, kit.F - 0.64]
        stop.route = [[cafeLand[0], y, z], cafeLand, apron, inside]
        bridgeLanding(apron[0], apron[1], apron[2], 0.84, 0.72)
        timberBridge(cafeLand, apron, 0.58, true)
        break
      }
      case 'fishingSpot': {
        const dockEdge = [x + 1.32, y, z]
        const cornerPt = [left, floorY, z]
        const westEntry = [left, floorY, entry]
        stop.route = [dockEdge, cornerPt, westEntry, westDoor]
        bridgeLanding(cornerPt[0], cornerPt[1], cornerPt[2], 0.84, 0.84)
        bridgeLanding(westEntry[0], westEntry[1], westEntry[2], 0.84, 0.84)
        timberBridge(dockEdge, cornerPt, 0.66, true)
        layWest(cornerPt, westEntry)
        break
      }
      case 'kayakRail': {
        const cornerPt = [left, floorY, kayakLand[2]]
        const doorZ = Math.min(kit.F - 1.85, Math.max(entry, kayakLand[2]))
        const westEntry = [left, floorY, doorZ]
        const kayakDoor = [-R + 0.61, floorY, doorZ]
        stop.route = [kayakLand, cornerPt, ...(Math.abs(doorZ - kayakLand[2]) > 0.15 ? [westEntry] : []), kayakDoor]
        bridgeLanding(cornerPt[0], cornerPt[1], cornerPt[2], 0.84, 0.84)
        timberBridge(kayakLand, cornerPt, 0.64, true)
        if (Math.abs(doorZ - kayakLand[2]) > 0.15) {
          bridgeLanding(westEntry[0], westEntry[1], westEntry[2], 0.84, 0.84)
          layWest(cornerPt, westEntry)
        }
        break
      }
      case 'seawall': {
        // Approach the keeper's islet from its clear front apron, completely clear of cottage walls & lamppost.
        const eastCorner = [promenade, floorY, seawallLand[2]]
        stop.route = [seawallLand, eastCorner, deck, office]
        bridgeLanding(eastCorner[0], eastCorner[1], eastCorner[2], 0.84, 0.84)
        timberBridge(seawallLand, eastCorner, 0.66, true)
        timberBridge(eastCorner, deck, 0.68, true)
        break
      }
      case 'gangway':
        stop.route = [office]
        break
    }
  }
  return { homes, stops, shared }
}
// Only illuminated panes are instanced. Their dark backing and muntins belong
// to the baked facade. A roster change invalidates the picture once.
function residences(kit, room, redraw) {
  const mat = kit.windows
  const lights = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat, kit.homes.length * 2)
  lights.count = 0
  lights.frustumCulled = false
  room.still.add(lights)
  const glow = new T.InstancedMesh(new T.PlaneGeometry(1, 1), kit.halo, kit.homes.length * 2)
  glow.count = 0
  glow.frustumCulled = false
  room.still.add(glow)
  const scale = new T.Vector3()
  const full = new T.Color(0xffffff), softer = new T.Color().setScalar(0.59)
  const tvMat = new T.MeshBasicMaterial({ color: '#90bfeb', toneMapped: false })
  room.townMaterials.push(tvMat)
  const tv = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), tvMat, kit.homes.length)
  tv.frustumCulled = false
  room.world.add(tv)
  const highlight = new T.Color().setScalar(1.23)
  const houseLight = new T.Color()
  let selected, last = '',
    latest
  function sync(people) {
    latest = people
    // Preserve the address across roster reordering, including reconnects.
    const residents = new Map(people.filter((a) => a.kind === 'bot').map((p) => [p.id, p]))
    const ids = [...kit.addresses.keys()]
    let count = 0,
      screens = 0,
      litKey = ''
    for (const [i, home] of kit.homes.entries()) {
      home.id = ids[i]
      const a = residents.get(home.id)
      home.name = a?.name
      home.resident = a
      const known = a && !a.unknown && !a.offline && !a.lost && a.status !== 'unknown' && a.state !== 'unknown'
      home.status = known && a.paused ? '暂停中' : ''
      const busy = known && a.busy && !a.paused
      const waiting = known && !busy && !a.paused && a.waitingHelpers > 0
      if (!known || busy || waiting || a.asks || a.paused || a.askUnknown) home.override = null
      home.state = !known || a.paused ? 'dark' : home.override==='window' ? 'window' : home.override==='tv' ? 'tv' : !kit.evening ? 'dark' :
        busy ? 'window' : waiting ? 'waiting' : (home.override ?? 'porch')
      const showing = known && home === selected && !a.paused ? 'visit' : home.state
      if (showing === 'dark') continue
      litKey += i + showing
      if (showing === 'tv') {
        tv.setMatrixAt(screens++, home.lights[0])
        continue
      }
      const tint = houseLight.copy(showing === 'visit' ? highlight : waiting ? softer : full)
      if(home.lightTint)tint.multiply(home.lightTint)
      for (const m of showing === 'porch' ? [home.door] : home.lights) {
        lights.setColorAt(count, tint)
        glow.setColorAt(count, tint)
        lights.setMatrixAt(count, m)
        const halo = m.clone()
        halo.extractRotation(m).copyPosition(m)
        halo.elements[14] += 0.09
        halo.scale(scale.setScalar(showing === 'visit' ? 1.48 : busy ? 1.55 : waiting ? 1.28 : 0.96))
        glow.setMatrixAt(count++, halo)
      }
    }
    tv.visible = screens > 0
    if (last === litKey) return false
    tv.count = screens
    tv.instanceMatrix.needsUpdate = true
    last = litKey
    glow.count = lights.count = count
    glow.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true
    if (count) glow.instanceColor.needsUpdate = lights.instanceColor.needsUpdate = true
    return true
  }
  function setWindow(id, mode) {
    const home = kit.homes.find((h) => h.id === id)
    if (!home || !['window', 'porch', 'tv', 'dark', null].includes(mode)) return false
    home.override = mode
    if (sync(latest)) redraw()
    return home.state === mode || mode === null
  }
  return {
    sync,
    setWindow,
    select(home) {
      if (selected === home) return
      selected = home
      if (sync(latest)) redraw()
    },
    tick(t) {
      if (tv.visible)
        tvMat.color.setRGB(0.26, 0.49, 0.9).multiplyScalar(0.87 + 0.12 * Math.sin(6 * t) + 0.08 * Math.sin(11 * t))
    },
  }
}
function launch(kit) {
  const route = voyage(mailRoute(kit.plan))
  const boat = group(kit.world)
  const hull = group(boat)
  hull.scale.setScalar(kit.n ? 0.72 : 1)
  ball(hull, 0, 0.16, 0, 0.67, 0.4, 1.36, brick)
  ball(hull, 0, 0.35, 0, 0.63, 0.32, 1.28, ivory)
  box(hull, 0, 0.68, -0.17, 0.92, 0.66, 1.06, cream, 0.14)
  box(hull, 0, 0.81, -0.17, 0.944, 0.29, 1.1, blue, 0.08)
  box(hull, 0, 1.045, -0.17, 1.16, 0.19, 1.26, blue, 0.083)
  cylinder(hull, 0, 1.24, -0.56, 0.106, 0.49, brass)
  cylinder(hull, 0, 1.56, -0.56, 0.133, 0.17, kit.lamp)
  // The sealed envelope, readable from the office's high camera.
  const flap = group(hull, 0, 1.33, 0.07)
  flap.rotation.x = -0.65
  box(flap, 0, 0, 0, 0.98, 0.59, 0.085, ivory, 0.039)
  for (const s of [-1, 1]) {
    rod(flap, [s * 0.46, 0.237, 0.052], [0, -0.069, 0.052], 0.04, brick)
    rod(hull, [s * 0.43, 0.063, -0.37], [s * 0.81, 0.063, -2.01], 0.056, '#a5d2d4')
  }
  batch(boat)
  boat.visible = false
  const seconds = kit.n ? 11 : 8
  let start = -Infinity
  return {
    boat,
    send(t) {
      if (!boat.visible) start = t
    },
    cancel() {
      start = -Infinity
      boat.visible = false
    },
    move(t, sea) {
      const f = (t - start) / seconds
      boat.visible = f >= 0 && f < 1
      if (!boat.visible) return
      const d = f * route.length,
        [x, z] = route.at(d),
        [u, v] = route.at(d + 0.08)
      boat.position.set(x, W + sea + 0.047 * Math.sin(t * 3), z)
      boat.rotation.set(0, Math.atan2(u - x, v - z), 0.042 * Math.cos(t * 2.6))
      boat.scale.setScalar(Math.min(1, f * 13, (1 - f) * 13))
    },
  }
}
export function buildTown(room, plan, theme, people, addresses, redraw, heads=new Map()) {
  const byLot = (rows) => {
    const lots = []
    for(const p of rows)if(p.kind==='bot')lots[addresses.get(p.id)]=p
    return lots
  }
  const residents = byLot(people)
  const style = list => list.map(p=>[p?.id, p?.computer, p?.host, p?.house?.form, p?.house?.useBadge, p?.house?.streetName].join('@')).join('|')
  const identity = style(residents)
  const p = group(room.still, 0, W),
    surface = group(room.station.water, 0, W)
  const windows = new T.MeshBasicMaterial({ toneMapped: false })
  const street = new T.MeshBasicMaterial({ toneMapped: false })
  room.townMaterials.push(windows, street)
  const kit = {
    p,
    surface,
    plan,
    windows,
    world: room.world,
    water: room.station.water,
    R: plan.width / 2,
    F: plan.depth / 2,
    n: plan.narrow,
    addresses,
    residents,
    fronts: new Map(),
    lots: lotsFor(residents), heads, homeStyle: holidayStyle(theme.festival) ?? theme.homeStyle,
    count: addresses.size,
    fest:theme.festival,
    season: theme.season,
    snow: theme.season === 'winter',
    newyear: theme.festival === 'newyear',
    halloween: theme.festival === 'halloween',
    evening: theme.evening,
    lamp: theme.evening ? street : glass,
    homes: [],
    anchors: { lighthouse: room.bayBeacon, fishingBoat: room.station.shore.mast },
  }
  lighting(kit, room.townMaterials)
  function light(color, brightness = 1) {
    windows.color.set(color).multiplyScalar(brightness)
    street.color
      .set(color)
      .lerp(new T.Color(0xffac56), 0.48)
      .multiplyScalar(0.94 * brightness)
    kit.halo.opacity = kit.evening ? 0.86 * brightness : 0
    if (room.town) redraw()
  }
  light(theme.phase === 'night' ? '#ffd586' : '#ffdc9e', theme.phase === 'night' ? 1 : 0.91)
  kit.sign = localSigns(kit,room.townMaterials,redraw)
  shore(kit)
  fishMarket(kit)
  keepersWalk(kit)
  coffee(kit)
  kayaks(kit)
  const residencesState = residences(kit, room, redraw)
  const { sync, setWindow } = residencesState
  const walks = footpaths(kit)
  for (const { front } of kit.fronts.values())
    front.traverse(o => { if (o.isMesh) o.userData.front = true })
  const pick = townPicker(kit,room.shorelineMask)
  // Retain the picker originals in world space. Only the small door/sign
  // batch changes when a resident changes outfits, never the port or sky.
  for (const { front } of kit.fronts.values()) {
    front.removeFromParent()
    front.matrixAutoUpdate = false
    front.matrix.copy(front.matrixWorld)
  }
  let details
  kit.packFronts = () => {
    const next = group(room.still)
    next.updateWorldMatrix(true, false)
    const inverse = next.matrixWorld.clone().invert()
    for (const { front } of kit.fronts.values()) {
      const copy = front.clone()
      copy.matrix.premultiply(inverse)
      next.add(copy)
    }
    batch(next)
    if (details) {
      details.removeFromParent()
      for (const o of details.children) o.geometry.dispose()
    }
    details = next
  }
  kit.packFronts()
  // townPicker measures the real roofs before their GPU buffers are released.
  if (kit.hill) {
    const dragon = group(p.parent, 0, W, kit.back)
    festivalRoad(dragon, kit, kit.hill)
    kit.dragon = batch(dragon)
    delete kit.hill
  }
  sync(people)
  batch(p)
  batch(surface)
  const mail = launch(kit)
  return {
    mail,
    dragon: kit.dragon,
    redraw,
    light,
    pick,
    select: residencesState.select,
    changed: list => style(byLot(list)) !== identity,
    outfits: (list, crew) => kit.updateSigns?.(list, crew),
    setWindow,
    walks,
    clock: kit.clock,
    anchors: kit.anchors,
    homes: kit.homes,
    sync,
    tick(t) {
      residencesState.tick(t)
      kit.sails.rotation.z = 0.65 + t * 0.19
      mail.move(t, room.station.sea)
    },
  }
}
