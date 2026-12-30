// Real 3D coastal bay environment for the Tide Bay Studio (harbor theme).
// Builds the sea and shoals below the separately loaded port (bay-town.mjs),
// wooden boarding pier with mooring lines & dinghy,
// two maritime channel buoys, and an interactive rocky-headland lighthouse (bayBeacon).
import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, box, ball, cylinder, ring, rod, bake, metal, lit } from './geometry.mjs'
import { foreshore } from './bay-foreshore.mjs'
import { seaside } from './bay-outdoor.mjs'
import { musterBell } from './bay-bell.mjs'

const TAU = Math.PI * 2
// The level the shore was drawn at. The tide moves the whole surface around it, and
// everything that stands in the water reaches further down than the lowest ebb.
const WATER_Y = -2.06
const EBB = -0.6, FLOOD = 0.38
const FOOT = 1.15

// A finite glide lets a stationary scene sleep even after a large change in
// team size. Always land exactly on the target, including at low frame rates.
export function tideHeight(from, to, seconds) {
  const u = seconds / (1.35 + 2.2 * Math.abs(to - from))
  return u >= 1 ? to : from + (to - from) * u * u * (3 - 2 * u)
}

const noise = (n) => {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return s - Math.floor(s)
}

function makeBeamFanTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')
  // Soft volumetric searchlight fan: bright warm core at left (x=0 = lantern),
  // fanning out smoothly to zero alpha before every edge (zero hard geometry rim!).
  const img = g.createImageData(c.width, c.height)
  const d = img.data
  for (let y = 0; y < c.height; y++) {
    const v = (y / (c.height - 1)) * 2 - 1 // -1..1 across beam width
    for (let x = 0; x < c.width; x++) {
      const u = x / (c.width - 1) // 0 (lantern) .. 1 (far sky)
      // Beam flares wider as u increases; Gaussian cross-section keeps edges buttery soft
      const halfSpread = 0.14 + u * 0.82
      const across = Math.abs(v) / halfSpread
      const radial = across >= 1 ? 0 : Math.pow(1 - across * across, 2.2)
      const axial = Math.sin(Math.min(1, u * 9) * (Math.PI / 2)) * Math.pow(1 - u, 1.55)
      const alpha = Math.max(0, Math.min(1, radial * axial * 0.92))
      const idx = (y * c.width + x) * 4
      d[idx] = 255
      d[idx + 1] = Math.round(236 - u * 26)
      d[idx + 2] = Math.round(176 - u * 48)
      d[idx + 3] = Math.round(alpha * 255)
    }
  }
  g.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function makeShimmerTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 62)
  rad.addColorStop(0.0, 'rgba(255, 244, 204, 0.92)')
  rad.addColorStop(0.32, 'rgba(255, 218, 134, 0.45)')
  rad.addColorStop(0.7, 'rgba(255, 194, 102, 0.12)')
  rad.addColorStop(1.0, 'rgba(255, 180, 88, 0.0)')
  g.fillStyle = rad
  g.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function seaPalette(phase) {
  if (phase === 'night') {
    return {
      deep: '#0f253b',
      mid: '#15344f',
      shoal: '#1e4e62',
      foam: '#548398',
      glint: '#8ec8dc',
      rock: '#182b3c',
      rockTop: '#243c4f',
      wood: '#7d5a40',
      woodDark: '#483528',
      piling: '#223342',
    }
  }
  if (phase === 'dusk') {
    return {
      deep: '#1b4059',
      mid: '#285a73',
      shoal: '#397886',
      foam: '#e2c7b1',
      glint: '#ffd8a8',
      rock: '#2b3f4f',
      rockTop: '#455966',
      wood: '#a1734e',
      woodDark: '#5b3f2d',
      piling: '#2a3e4d',
    }
  }
  if (phase === 'morning') {
    return {
      deep: '#2e7894',
      mid: '#3f92aa',
      shoal: '#5eb6c1',
      foam: '#e7f5f3',
      glint: '#fff2d6',
      rock: '#435c6b',
      rockTop: '#637d87',
      wood: '#b98658',
      woodDark: '#6e4c34',
      piling: '#344c59',
    }
  }
  return {
    deep: '#246d88',
    mid: '#33859e',
    shoal: '#56b1bc',
    foam: '#ddf2f0',
    glint: '#dff7f6',
    rock: '#3b5463',
    rockTop: '#59737e',
    wood: '#b68153',
    woodDark: '#694730',
    piling: '#2e4554',
  }
}

function sculptedRock(rx, ry, rz, seed, flatTop = false) {
  const g = new T.IcosahedronGeometry(1, 1)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const ang = Math.atan2(z, x)
    const bump =
      1 +
      0.14 * Math.sin(ang * 3 + seed * 1.9) +
      0.08 * Math.cos(ang * 5 - seed * 2.7 + y * 2.4) +
      0.06 * Math.sin(y * 4.5 + seed)
    x *= rx * bump
    z *= rz * bump
    if (flatTop && y > 0.35) y = 0.35 + (y - 0.35) * 0.32
    y *= ry
    pos.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  return g
}

function rockCluster(parent, water, x, z, radius, height, pal, seed = 1) {
  const g = group(parent, x, WATER_Y, z),
    line = group(water, x, WATER_Y, z)
  const shoal = cylinder(line, 0, 0.015, 0, radius * 1.46, 0.03, pal.shoal, radius * 1.54, 18)
  shoal.castShadow = false
  const foam = ring(line, 0, 0.032, 0, radius * 1.12, 0.05, pal.foam, TAU)
  foam.rotation.x = Math.PI / 2
  foam.castShadow = false
  // Organic stratified coastal rock mass with flat seating plateau for the lighthouse plinth
  const mainGeo = sculptedRock(radius * 1.06, height * 0.62, radius * 1.02, seed, true)
  const base = mesh(g, mainGeo, pal.rock, 0, height * 0.34, 0)
  base.castShadow = false
  const root = cylinder(g, 0, 0.02 - FOOT / 2, 0, radius * 1.08, FOOT, pal.rock, radius * 1.2, 12)
  root.rotation.y = seed * 0.7
  root.castShadow = false
  const crownGeo = sculptedRock(radius * 0.84, height * 0.34, radius * 0.82, seed + 2.1, true)
  const crown = mesh(g, crownGeo, pal.rockTop, radius * 0.04, height * 0.72, -radius * 0.03)
  crown.castShadow = false
  for (let i = 0; i < 4; i++) {
    const a = seed + i * 1.62 + noise(seed + i) * 0.35
    const dist = radius * (0.62 + noise(seed * 3 + i) * 0.24)
    const r = radius * (0.28 + noise(seed * 7 + i) * 0.16)
    const h = height * (0.28 + noise(seed * 11 + i) * 0.3)
    const bGeo = sculptedRock(r * 1.05, h * 0.68, r * 0.9, seed * 3 + i * 1.7, false)
    const boulder = mesh(
      g,
      bGeo,
      i % 2 ? pal.rock : pal.rockTop,
      Math.cos(a) * dist,
      h * 0.38,
      Math.sin(a) * dist,
    )
    boulder.rotation.set((noise(i + 2) - 0.5) * 0.18, a, (noise(i + 9) - 0.5) * 0.18)
    boulder.castShadow = false
  }
  return g
}

function buildCove(still, water, plan, pal) {
  const coast = group(still)

  // One sheet, with vertices concentrated at the shoreline. The continuous
  // depth gradient is baked with the other water, with no alpha or extra pass.
  const R = plan.width / 2, F = plan.depth / 2
  const coastAxis = (edge) => {
    const side = [0, 0.22, 0.5, 0.95, 1.7, 3, 5.5, 10, 17, 28, 55, 65536].map(d => edge + d)
    return [...side.map(x => -x).reverse(), 0, ...side]
  }
  const xs = coastAxis(R), zs = coastAxis(F)
  const sheet = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1)
  const colors = new T.BufferAttribute(new Float32Array(xs.length * zs.length * 3), 3)
  const mid = new T.Color(pal.mid), deep = new T.Color(pal.deep)
  const shoal = new T.Color(pal.shoal), foam = new T.Color(pal.foam), color = new T.Color()
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) {
    const x = xs[i], z = zs[j], k = j * xs.length + i
    const d = Math.hypot(Math.max(0, Math.abs(x) - R), Math.max(0, Math.abs(z) - F))
    const offshore = Math.hypot(x / (R + 15), (z - 1.5) / (F + 12))
    const fade = Math.max(0, Math.min(1, (offshore - 0.52) / 0.84))
    color.copy(mid).lerp(deep, fade * fade * (3 - 2 * fade))
      .lerp(shoal, Math.exp(-d * 0.52)).lerp(foam, Math.exp(-d * d * 4.5))
    colors.setXYZ(k, color.r, color.g, color.b)
    sheet.attributes.position.setXYZ(k, x, -z, 0)
  }
  sheet.setAttribute('color', colors)
  const sea = mesh(water, sheet, pal.mid, 0, WATER_Y, 0)
  sea.rotation.x = -Math.PI / 2
  sea.castShadow = false
  // The hull goes on below the lowest ebb, darker where the sea has been.
  const keel = box(coast, 0, WATER_Y + 0.03 - FOOT / 2, 0, plan.width + 0.4, FOOT, plan.depth + 0.4, '#123243', 0.05)
  keel.castShadow = false

}

// Lofted coastal sailboat hull with smooth sheer, open recessed cockpit & curved gunwale (zero boxy end-caps).
function buildLoftedHull(parent, hullLen, hullW, sailColor) {
  const N = 8
  const halfL = hullLen * 0.5
  const halfW = hullW * 0.5
  const profiles = []
  for (let i = 0; i <= N; i++) {
    const t = -1 + (2 * i) / N // -1 stern .. +1 pointed bow
    const z = t * halfL
    const bw =
      t >= 0
        ? Math.max(0.014, halfW * Math.pow(Math.max(0, 1 - Math.pow(t, 1.85)), 0.68))
        : halfW * (0.62 + 0.38 * Math.cos(t * Math.PI * 0.68))
    const sheer = 0.295 + 0.062 * t * t + 0.028 * Math.max(0, t)
    const chineY = 0.075 + 0.045 * t * t
    const keelY = -0.045 + 0.08 * t * t
    const innerW = Math.max(0.008, bw * 0.8)
    profiles.push({ t, z, bw, innerW, sheer, chineY, keelY })
  }
  const makeStrip = (quads, colorFn) => {
    const pos = [],
      uvs = [],
      cols = []
    const pushTri = (a, b, c, ca, cb, cc) => {
      pos.push(...a, ...b, ...c)
      uvs.push(0, 0, 1, 0, 1, 1)
      cols.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
    }
    for (const [a, b, c, d, ca, cb, cc, cd] of quads) {
      pushTri(a, b, c, ca, cb, cc)
      pushTri(a, c, d, ca, cc, cd)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
    geo.computeVertexNormals()
    return mesh(parent, geo, colorFn, 0, 0, 0)
  }
  const cDeep = new T.Color('#8e3f2d'),
    cMid = new T.Color('#c96449'),
    cTop = new T.Color('#d87659')
  const cGun = new T.Color('#f5e8d1'),
    cGunShade = new T.Color('#dfd0b6')
  const cWell = new T.Color('#143446'),
    cWellFloor = new T.Color('#1c485e')
  const hullQuads = [],
    gunQuads = [],
    wellQuads = []
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const p0 = profiles[i],
        p1 = profiles[i + 1]
      const k0 = [0, p0.keelY, p0.z],
        k1 = [0, p1.keelY, p1.z]
      const c0 = [s * p0.bw * 0.86, p0.chineY, p0.z],
        c1 = [s * p1.bw * 0.86, p1.chineY, p1.z]
      const r0 = [s * p0.bw, p0.sheer, p0.z],
        r1 = [s * p1.bw, p1.sheer, p1.z]
      const g0 = [s * (p0.bw + 0.025), p0.sheer + 0.04, p0.z],
        g1 = [s * (p1.bw + 0.025), p1.sheer + 0.04, p1.z]
      const i0 = [s * p0.innerW, p0.sheer + 0.04, p0.z],
        i1 = [s * p1.innerW, p1.sheer + 0.04, p1.z]
      const f0 = [s * p0.innerW * 0.88, 0.145, p0.z],
        f1 = [s * p1.innerW * 0.88, 0.145, p1.z]
      if (s > 0) {
        hullQuads.push([k0, c0, c1, k1, cDeep, cMid, cMid, cDeep])
        hullQuads.push([c0, r0, r1, c1, cMid, cTop, cTop, cMid])
        gunQuads.push([r0, g0, g1, r1, cGunShade, cGun, cGun, cGunShade])
        gunQuads.push([g0, i0, i1, g1, cGun, cGun, cGun, cGun])
        wellQuads.push([i0, f0, f1, i1, cWell, cWellFloor, cWellFloor, cWell])
        wellQuads.push([f0, [0, 0.145, p0.z], [0, 0.145, p1.z], f1, cWellFloor, cWellFloor, cWellFloor, cWellFloor])
      } else {
        hullQuads.push([k0, k1, c1, c0, cDeep, cDeep, cMid, cMid])
        hullQuads.push([c0, c1, r1, r0, cMid, cMid, cTop, cTop])
        gunQuads.push([r0, r1, g1, g0, cGunShade, cGunShade, cGun, cGun])
        gunQuads.push([g0, g1, i1, i0, cGun, cGun, cGun, cGun])
        wellQuads.push([i0, i1, f1, f0, cWell, cWell, cWellFloor, cWellFloor])
        wellQuads.push([f0, f1, [0, 0.145, p1.z], [0, 0.145, p0.z], cWellFloor, cWellFloor, cWellFloor, cWellFloor])
      }
    }
  }
  // Transom stern closure (at p = profiles[0])
  const st = profiles[0]
  hullQuads.push([
    [-st.bw * 0.86, st.chineY, st.z],
    [st.bw * 0.86, st.chineY, st.z],
    [st.bw, st.sheer, st.z],
    [-st.bw, st.sheer, st.z],
    cMid,
    cMid,
    cTop,
    cTop,
  ])
  hullQuads.push([
    [0, st.keelY, st.z],
    [st.bw * 0.86, st.chineY, st.z],
    [-st.bw * 0.86, st.chineY, st.z],
    [0, st.keelY, st.z],
    cDeep,
    cMid,
    cMid,
    cDeep,
  ])
  gunQuads.push([
    [-st.bw, st.sheer, st.z],
    [st.bw, st.sheer, st.z],
    [st.bw + 0.025, st.sheer + 0.04, st.z],
    [-(st.bw + 0.025), st.sheer + 0.04, st.z],
    cGunShade,
    cGunShade,
    cGun,
    cGun,
  ])
  wellQuads.push([
    [st.innerW, st.sheer + 0.04, st.z],
    [-st.innerW, st.sheer + 0.04, st.z],
    [-st.innerW * 0.88, 0.145, st.z],
    [st.innerW * 0.88, 0.145, st.z],
    cWell,
    cWell,
    cWellFloor,
    cWellFloor,
  ])
  makeStrip(hullQuads, '#c96449')
  makeStrip(gunQuads, '#f5e8d1')
  makeStrip(wellQuads, '#183d4f')

  // Three visible warm teak thwarts seated cleanly inside the recessed cockpit + rudder tiller
  for (const [tz, wFrac] of [
    [-0.36, 0.72],
    [-0.04, 0.82],
    [0.24, 0.72],
  ]) {
    box(parent, 0, 0.265, tz * hullLen, hullW * wFrac, 0.046, 0.21, '#c99562', 0.014)
  }
  rod(parent, [0, 0.34, -halfL + 0.04], [0.06, 0.39, -halfL + 0.44], 0.02, '#7d4f30')

  // Mast, boom, forestay & curved wind-billowing triangular sail (6x4 grid, double-sided via both windings)
  const mastH = hullLen < 2.5 ? 1.48 : 1.82
  const mastZ = 0.16
  cylinder(parent, 0, 0.26 + mastH / 2, mastZ, 0.03, mastH, '#8c5d3a', 0.04, 10)
  rod(parent, [0, 0.62, mastZ], [0, 0.62, -0.78], 0.022, '#8c5d3a')
  rod(parent, [0, 0.26 + mastH - 0.06, mastZ], [0, 0.38, halfL * 0.86], 0.009, '#d8c5a0')
  const su = 6,
    sv = 4
  const sailPos = [],
    sailUvs = [],
    sailCols = []
  const cSailBase = new T.Color(sailColor)
  const cSailLit = cSailBase.clone().multiplyScalar(1.06)
  const cSailShade = cSailBase.clone().multiplyScalar(0.88)
  const cSailTmp = new T.Color()
  const sailPt = (u, v) => {
    // u: 0 (foot) -> 1 (head); v: 0 (luff on mast) -> 1 (leech)
    const footZ = mastZ - 0.03 + v * (-0.74 - (mastZ - 0.03))
    const z = footZ * (1 - u) + (mastZ - 0.02) * u
    const y = 0.65 + u * (0.26 + mastH - 0.09 - 0.65)
    const belly = 0.16 * Math.sin(Math.min(1, u * 1.15) * Math.PI) * Math.sin(v * Math.PI) * (1 - 0.35 * u)
    const x = 0.02 + v * 0.13 + belly
    return [x, y, z, belly]
  }
  const emitSailTri = (a, b, c) => {
    for (const pt of [a, b, c]) {
      sailPos.push(pt[0], pt[1], pt[2])
      sailUvs.push(0, 0)
      cSailTmp.copy(cSailShade).lerp(cSailLit, Math.min(1, 0.35 + pt[3] * 4.2))
      sailCols.push(cSailTmp.r, cSailTmp.g, cSailTmp.b)
    }
  }
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = sailPt(i / su, j / sv),
        b = sailPt((i + 1) / su, j / sv),
        c = sailPt((i + 1) / su, (j + 1) / sv),
        d = sailPt(i / su, (j + 1) / sv)
      emitSailTri(a, b, c); emitSailTri(a, c, d)
      emitSailTri(a, c, b); emitSailTri(a, d, c)
    }
  }
  const sailGeo = new T.BufferGeometry()
  sailGeo.setAttribute('position', new T.Float32BufferAttribute(sailPos, 3))
  sailGeo.setAttribute('uv', new T.Float32BufferAttribute(sailUvs, 2))
  sailGeo.setAttribute('color', new T.Float32BufferAttribute(sailCols, 3))
  sailGeo.computeVertexNormals()
  mesh(parent, sailGeo, sailColor, 0, 0, 0)
  // Bow navigation lamp & brass mooring cleat
  cylinder(parent, 0, 0.4, halfL * 0.78, 0.036, 0.075, '#d69748', 0.04, 10)
  ball(parent, 0, 0.485, halfL * 0.78, 0.048, 0.048, 0.048, lit('#ffdf98'))
  return mastH
}

function buildPierAndBoat(still, water, world, plan, pal, own) {
  const F = plan.depth / 2
  const R = plan.width / 2
  const narrow = plan.narrow

  // Compute front-hull porthole X coordinates (matching bay-env-interior.mjs) so the boarding
  // steps always land cleanly centered between two portholes, never blocking any brass porthole.
  const portCount = Math.max(3, Math.floor((plan.width - 2.6) / 3.4))
  const portStep = (plan.width - 2.8) / Math.max(1, portCount - 1)
  const portholeXs = Array.from({ length: portCount }, (_, i) => (i - (portCount - 1) / 2) * portStep)
  const pierW = narrow ? 2.15 : 2.65
  const targetPierX = plan.square ? R - 4.1 : narrow ? R - 3.6 : R - 5.2
  let pierX = targetPierX
  let bestDist = Infinity
  for (let i = 0; i < portholeXs.length - 1; i++) {
    const mid = (portholeXs[i] + portholeXs[i + 1]) / 2
    if (mid > R - pierW * 0.5 - 1.05 || mid < 0) continue
    const d = Math.abs(mid - targetPierX)
    if (d < bestDist) {
      bestDist = d
      pierX = mid
    }
  }
  const pierY = -1.48
  const gangwayLen = narrow ? 0.78 : 0.92
  const jettyStart = F + gangwayLen
  const jettyLen = narrow ? 1.55 : 2.05
  const jettyCenter = jettyStart + jettyLen / 2

  const pier = group(still, pierX, 0, 0)

  // Solid timber boarding stairs with full side stringers, step risers & brass post caps
  const stepCount = 4
  const stairW = pierW * 0.66
  for (let i = 0; i < stepCount; i++) {
    const frac = (i + 0.5) / stepCount
    const sy = -0.22 - frac * 1.18
    const sz = F + 0.02 + frac * (gangwayLen - 0.04)
    box(pier, 0, sy, sz, stairW, 0.095, 0.27, pal.wood, 0.02)
    box(pier, 0, sy - 0.145, sz - 0.115, stairW - 0.04, 0.24, 0.04, pal.woodDark, 0.01)
  }
  const strLen = Math.hypot(gangwayLen + 0.08, 1.38)
  const strAngle = Math.atan2(1.38, gangwayLen + 0.08)
  for (const s of [-1, 1]) {
    const rx = s * (pierW * 0.35)
    const stringer = box(pier, rx, -0.82, F + gangwayLen * 0.5, 0.09, 0.2, strLen, pal.woodDark, 0.018)
    stringer.rotation.x = strAngle
    rod(pier, [rx, 0.45, F - 0.02], [rx, pierY + 0.64, jettyStart + 0.05], 0.03, '#193e52')
    rod(pier, [rx, -0.02, F - 0.02], [rx, pierY + 0.14, jettyStart + 0.05], 0.024, pal.woodDark)
    rod(pier, [rx, pierY + 0.04, jettyStart + 0.05], [rx, pierY + 0.66, jettyStart + 0.05], 0.032, '#193e52')
    ball(pier, rx, pierY + 0.68, jettyStart + 0.05, 0.044, 0.044, 0.044, metal('#d69748'))
    ball(pier, rx, 0.47, F - 0.02, 0.044, 0.044, 0.044, metal('#d69748'))
  }

  // Main low timber jetty deck (weathered teak planks, bearers, pilings & brass caps)
  for (const s of [-0.36, 0, 0.36]) {
    box(pier, s * pierW, pierY - 0.11, jettyCenter, 0.14, 0.16, jettyLen, pal.woodDark, 0.02)
  }
  const plankCount = Math.max(5, Math.round(jettyLen / 0.3))
  for (let i = 0; i < plankCount; i++) {
    const pz = jettyStart + ((i + 0.5) / plankCount) * jettyLen
    box(pier, 0, pierY, pz, pierW, 0.08, 0.25, i % 3 === 0 ? '#c38e5e' : pal.wood, 0.02)
  }
  const pilingZs = [jettyStart + 0.2, jettyStart + jettyLen - 0.18]
  for (const pz of pilingZs) {
    for (const s of [-1, 1]) {
      const px = s * (pierW / 2 + 0.04)
      cylinder(pier, px, pierY - 0.22 - FOOT / 2, pz, 0.13, 1.48 + FOOT, pal.piling, 0.145, 10)
      cylinder(pier, px, pierY + 0.54, pz, 0.14, 0.065, metal('#d69748'), 0.14, 10)
      const collar = ring(water, pierX + px, WATER_Y + 0.03, pz, 0.23, 0.028, pal.foam, TAU)
      collar.rotation.x = Math.PI / 2
      collar.castShadow = false
    }
  }

  // Mooring bollards on left edge of pier (facing the moored dinghy)
  const bollardZ1 = jettyStart + 0.38
  const bollardZ2 = jettyStart + jettyLen - 0.36
  const bollardX = -pierW / 2 + 0.24
  for (const bz of [bollardZ1, bollardZ2]) {
    cylinder(pier, bollardX, pierY + 0.13, bz, 0.075, 0.22, '#1b2f3d', 0.095, 10)
    cylinder(pier, bollardX, pierY + 0.25, bz, 0.11, 0.05, metal('#c9924c'), 0.1, 10)
  }
  // Warm pier bollard lantern on outer-right piling
  const lampX = pierW / 2 + 0.04
  const lampZ = jettyStart + jettyLen - 0.18
  cylinder(pier, lampX, pierY + 0.72, lampZ, 0.08, 0.22, '#173647', 0.09, 10)
  cylinder(pier, lampX, pierY + 0.72, lampZ, 0.064, 0.14, lit('#ffdf9c'), 0.064, 10)
  cylinder(pier, lampX, pierY + 0.88, lampZ, 0.025, 0.1, '#173647', 0.115, 10)

  // Neat coiled rope on pier
  for (let i = 0; i < 2; i++) {
    const coil = ring(pier, -pierW / 2 + 0.56, pierY + 0.06 + i * 0.024, bollardZ1 + 0.24, 0.14 - i * 0.03, 0.02, '#d8be94', TAU)
    coil.rotation.x = Math.PI / 2
  }

  // ---- Real 3D Lofted Moored Sailboat / Coastal Tender (broadside-oblique profile) ----
  const hullLen = narrow ? 2.25 : 2.75
  const hullW = narrow ? 0.92 : 1.06
  const boatX = pierX - pierW / 2 - (narrow ? 1.85 : 2.35)
  const boatZ = jettyCenter + 0.05
  const boat = group(world, boatX, WATER_Y + 0.14, boatZ)
  boat.rotation.y = narrow ? 1.24 : 1.12

  const hullBody = group(boat)
  buildLoftedHull(hullBody, hullLen, hullW, pal.festival === 'cny' ? '#f43423' : '#f7e7c4')
  bake(hullBody)

  // The muster bell calls idle teammates back to the lobby. It grows out of the inner right
  // piling and hangs over the water, below the edge of the deck, so it hides nobody.
  const bellScale = narrow ? 1.45 : 1.35
  // Far enough out not to hide the porthole beside the stairs.
  const bellArm = narrow ? 0.62 : 0.98
  const bell = musterBell(still, world, own, {
    x: pierX + pierW / 2 + 0.04 + bellArm * bellScale,
    y: 0.56,
    z: pilingZs[0],
    yaw: Math.PI,
    scale: bellScale,
    arm: bellArm,
    foot: pierY + 0.5,
  })

  // A tide staff on the front wall: keep it clear of any brass porthole too.
  let staffX = pierX - pierW / 2 - (narrow ? 4.15 : 5.4)
  for (const px of portholeXs) {
    if (Math.abs(staffX - px) < 0.68) staffX = px + (staffX >= px ? 0.82 : -0.82)
  }
  const staff = group(still, staffX, 0, F + 0.29)
  box(staff, 0, -1.78, 0, 0.36, 2.4, 0.07, '#f4ead6', 0.02)
  for (let i = 0; i < 7; i++)
    box(staff, i % 2 ? 0.07 : 0, -0.86 - i * 0.26, 0.045, i % 2 ? 0.2 : 0.34, 0.1, 0.02, i % 2 ? '#1d4a5e' : '#c96048', 0)

  const cosB = Math.cos(boat.rotation.y)
  const sinB = Math.sin(boat.rotation.y)
  const localToWorld = (lx, ly, lz) => [
    boatX + lx * cosB + lz * sinB,
    WATER_Y + 0.14 + ly,
    boatZ - lx * sinB + lz * cosB,
  ]
  return {
    boat,
    berth: [pierX, jettyStart + jettyLen],
    baseY: WATER_Y + 0.14,
    x: boatX,
    z: boatZ,
    yaw: boat.rotation.y,
    length: hullLen,
    beam: hullW,
    bell,
    staff: [staffX, -1.55, F + 0.3],
    // Pier bollards and the cleats they hold: [bollard, cleat] in world space at mean water.
    lines: [
      [[pierX + bollardX, pierY + 0.24, bollardZ2], localToWorld(0, 0.34, hullLen * 0.42), 0.16],
      [[pierX + bollardX, pierY + 0.24, bollardZ1], localToWorld(hullW * 0.32, 0.32, -hullLen * 0.16), 0.14],
    ],
  }
}

function buildChannelBuoys(water, world, plan, pal, own) {
  // Exactly TWO sculpted maritime channel buoys (Port coral-red & Starboard emerald-teal).
  const R = plan.width / 2
  const F = plan.depth / 2
  const back = -plan.depth / 2

  const specs = plan.narrow
    ? [
        // Narrow: left-front channel & upper-left bay cove (cleanly visible, zero edge clip)
        { x: -R + 1.15, z: F + 1.85, body: '#c85844', light: '#ff7f68', side: 'port' },
        { x: -R + 1.9, z: back - 3.6, body: '#2f8a78', light: '#68f2c8', side: 'starboard' },
      ]
    : [
        // Wide: port & starboard entrance markers framing the studio cove approach (well clear of kayak bridge)
        { x: -R - 2.15, z: F + 1.85, body: '#c85844', light: '#ff7f68', side: 'port' },
        { x: R + 2.25, z: F + 1.45, body: '#2f8a78', light: '#68f2c8', side: 'starboard' },
      ]

  // Batch both buoy beacon bulbs into one shared InstancedMesh (-1 per-frame draw call).
  const bulbMat = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
  own.push(bulbMat)
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.082, 10, 8), bulbMat, specs.length)
  bulbs.castShadow = bulbs.receiveShadow = false
  bulbs.frustumCulled = false
  world.add(bulbs)
  const tmpColor = new T.Color()

  const buoys = []
  for (const [idx, sp] of specs.entries()) {
    const foam = mesh(
      water,
      new T.TorusGeometry(0.68, 0.03, 6, 28),
      pal.foam,
      sp.x,
      WATER_Y + 0.032,
      sp.z,
    )
    foam.rotation.x = Math.PI / 2
    foam.castShadow = false

    const b = group(world, sp.x, WATER_Y + 0.04, sp.z)
    // Smooth 18-sided buoy hull with waterline band, deck collar & slim lantern guard cage
    cylinder(b, 0, 0.03, 0, 0.59, 0.1, '#1c3342', 0.61, 18)
    cylinder(b, 0, 0.18, 0, 0.52, 0.24, sp.body, 0.58, 18)
    cylinder(b, 0, 0.33, 0, 0.48, 0.075, '#f0e6d2', 0.51, 18)
    cylinder(b, 0, 0.41, 0, 0.35, 0.095, '#18374a', 0.42, 18)
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4 + Math.PI / 4
      rod(b, [Math.cos(a) * 0.29, 0.42, Math.sin(a) * 0.29], [Math.cos(a) * 0.12, 1.28, Math.sin(a) * 0.12], 0.022, sp.body)
    }
    const brace = ring(b, 0, 0.88, 0, 0.2, 0.02, '#f0e6d2', TAU)
    brace.rotation.x = Math.PI / 2
    cylinder(b, 0, 1.34, 0, 0.155, 0.12, '#18374a', 0.155, 14)
    if (sp.side === 'port') {
      cylinder(b, 0, 1.5, 0, 0.12, 0.18, sp.body, 0.12, 14)
    } else {
      cylinder(b, 0, 1.52, 0, 0.02, 0.22, sp.body, 0.14, 14)
    }
    // Slim top lantern collar & 4 micro guard struts framing the glowing beacon bulb
    cylinder(b, 0, 1.62, 0, 0.1, 0.03, '#18374a', 0.11, 12)
    cylinder(b, 0, 1.78, 0, 0.04, 0.04, '#18374a', 0.11, 12)
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4
      rod(b, [Math.cos(a) * 0.09, 1.62, Math.sin(a) * 0.09], [Math.cos(a) * 0.09, 1.76, Math.sin(a) * 0.09], 0.008, '#18374a')
    }
    bake(b)
    bulbs.setColorAt(idx, tmpColor.set(sp.light))
    buoys.push({ group: b, baseY: WATER_Y + 0.04, phase: idx * 2.4, bulbLocalY: 1.7 })
  }
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true
  const bulbMat4 = new T.Matrix4()
  const bulbPos = new T.Vector3()
  const bulbQuat = new T.Quaternion()
  const bulbScl = new T.Vector3(1, 1, 1)
  const syncBulbs = () => {
    for (let i = 0; i < buoys.length; i++) {
      const b = buoys[i]
      b.group.updateMatrix()
      bulbPos.set(0, b.bulbLocalY, 0).applyMatrix4(b.group.matrix)
      bulbQuat.copy(b.group.quaternion)
      bulbs.setMatrixAt(i, bulbMat4.compose(bulbPos, bulbQuat, bulbScl))
    }
    bulbs.instanceMatrix.needsUpdate = true
  }
  syncBulbs()
  return { list: buoys, syncBulbs }
}

function buildLighthouse(still, water, world, plan, pal, own) {
  const R = plan.width / 2
  const back = -plan.depth / 2
  const narrow = plan.narrow

  // Keep the entire tower on the exposed edge, outside the studio's roof.
  const outerX = R + (narrow ? 4.48 : 7.35)
  const lhX = pal.festival === 'newyear' ? R + (narrow ? 2.95 : 3.9)
    : pal.festival === 'halloween' ? R + (narrow ? 2.73 : plan.square ? 5.04 : 5.56)
    : pal.festival ? R + (narrow ? 2.73 : 4.28)
    : R + (plan.square ? 2.05 : narrow ? 1.67 : 2.3)
  const lhZ = plan.square ? plan.edge - 2.75 : narrow ? back + 12.7 : plan.edge - 0.85
  const rockH = narrow ? 2.45 : 1.55
  const towerScale = narrow ? 0.9 : 1.0

  rockCluster(still, water, lhX, lhZ, narrow ? 1.5 : 2.3, rockH, pal, 4.2)
  if (!narrow) {
    rockCluster(still, water, lhX + 1.35, lhZ + 1.25, 1.1, 0.92, pal, 8.7)
    rockCluster(still, water, lhX - 1.1, lhZ - 1.35, 0.95, 0.8, pal, 2.3)
  }

  const baseTop = WATER_Y + rockH * 0.88
  const tower = group(still, lhX, baseTop, lhZ)
  tower.scale.setScalar(towerScale)

  const towerH = narrow ? 6.15 : 6.35
  const deckY = 0.52 + towerH
  const lanternCenterY = pal.festival ? (narrow ? 9.91 : 10.34) : deckY + 0.74
  if (!pal.festival) {
  const rTop = 0.72
  const rBot = 1.06
  const rAt = (y) => {
    const f = Math.max(0, Math.min(1, (y - 0.52) / towerH))
    return rBot + (rTop - rBot) * f
  }
  // Stepped stone foundation plinth
  cylinder(tower, 0, 0.2, 0, 1.22, 0.42, '#223c4d', 1.38, 22)
  cylinder(tower, 0, 0.47, 0, 1.09, 0.16, '#365566', 1.2, 22)
  cylinder(tower, 0, 0.56, 0, 1.11, 0.055, '#dfd0b8', 1.11, 22)
  // Smooth 24-sided tapered masonry tower shaft
  cylinder(tower, 0, 0.52 + towerH * 0.5, 0, rTop, towerH, '#f2e0c4', rBot, 24)
  // Flush-fitted coastal terracotta maritime bands (minimal 0.008 step + crisp cream trim beads)
  for (const [cy, bh] of [
    [0.52 + towerH * 0.44, 1.14],
    [0.52 + towerH * 0.78, 0.44],
  ]) {
    cylinder(tower, 0, cy, 0, rAt(cy + bh / 2) + 0.009, bh, '#c96048', rAt(cy - bh / 2) + 0.009, 24)
    for (const s of [-1, 1]) {
      const ey = cy + s * (bh / 2)
      cylinder(tower, 0, ey, 0, rAt(ey) + 0.016, 0.032, '#e8d7bc', rAt(ey) + 0.016, 24)
    }
  }
  // Recessed coastal doorway with stone arch surround & sill (replaces pasted dark slabs)
  const doorG = group(tower, 0, 0.54, 0)
  doorG.rotation.y = -0.96
  const dr = rAt(0.96)
  box(doorG, 0, 0.48, dr - 0.03, 0.52, 0.92, 0.16, '#dfd0b8', 0.03)
  cylinder(doorG, 0, 0.92, dr - 0.03, 0.26, 0.16, '#dfd0b8', 0.26, 12).rotation.x = Math.PI / 2
  box(doorG, 0, 0.46, dr + 0.025, 0.36, 0.84, 0.08, '#1a384c', 0.02)
  cylinder(doorG, 0, 0.86, dr + 0.025, 0.18, 0.08, '#1a384c', 0.18, 12).rotation.x = Math.PI / 2
  box(doorG, 0, 0.04, dr + 0.06, 0.62, 0.08, 0.24, '#365566', 0.02)
  ball(doorG, 0.11, 0.46, dr + 0.075, 0.026, 0.026, 0.026, metal('#d89c4e'))
  // Two framed marine windows curving with the shaft
  for (const [wy, yaw] of [
    [0.52 + towerH * 0.58, -1.06],
    [0.52 + towerH * 0.3, 0.42],
  ]) {
    const winG = group(tower, 0, wy, 0)
    winG.rotation.y = yaw
    const wr = rAt(wy)
    box(winG, 0, 0, wr - 0.01, 0.34, 0.48, 0.11, '#efe2cc', 0.02)
    box(winG, 0, 0, wr + 0.03, 0.24, 0.36, 0.05, '#193a4f', 0.01)
    box(winG, 0, -0.25, wr + 0.035, 0.4, 0.06, 0.15, '#c7b89e', 0.015)
  }

  // Sculpted cantilevered gallery deck, corbel brackets & 12-post marine rail
  cylinder(tower, 0, deckY - 0.12, 0, 0.86, 0.14, '#24475c', 0.72, 24)
  cylinder(tower, 0, deckY + 0.02, 0, 1.08, 0.18, '#163549', 0.84, 24)
  cylinder(tower, 0, deckY + 0.14, 0, 1.1, 0.065, '#e8d7bc', 1.1, 24)
  for (const ry of [deckY + 0.34, deckY + 0.56]) {
    const rail = ring(tower, 0, ry, 0, 1.01, ry > deckY + 0.45 ? 0.028 : 0.016, '#1a3b50', TAU)
    rail.rotation.x = Math.PI / 2
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    rod(tower, [Math.cos(a) * 1.0, deckY + 0.14, Math.sin(a) * 1.0], [Math.cos(a) * 1.0, deckY + 0.56, Math.sin(a) * 1.0], 0.018, '#1a3b50')
  }

  // Lantern room pedestal, 8 slim glazing mullions, mid transom ring & curved cast-copper cupola dome
  cylinder(tower, 0, deckY + 0.28, 0, 0.68, 0.28, '#17374b', 0.71, 22)
  cylinder(tower, 0, deckY + 0.43, 0, 0.71, 0.045, metal('#d89c4e'), 0.71, 22)
  const midRing = ring(tower, 0, deckY + 0.76, 0, 0.635, 0.016, '#17374b', TAU)
  midRing.rotation.x = Math.PI / 2
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    rod(tower, [Math.cos(a) * 0.63, deckY + 0.42, Math.sin(a) * 0.63], [Math.cos(a) * 0.63, deckY + 1.12, Math.sin(a) * 0.63], 0.022, '#17374b')
  }
  // Eave cornice + two-tier curved copper cupola + brass ventilator ball & lightning rod
  cylinder(tower, 0, deckY + 1.15, 0, 0.88, 0.075, '#17374b', 0.68, 24)
  cylinder(tower, 0, deckY + 1.32, 0, 0.56, 0.28, metal('#1e4a60'), 0.86, 24)
  cylinder(tower, 0, deckY + 1.59, 0, 0.14, 0.3, metal('#173b4f'), 0.56, 24)
  cylinder(tower, 0, deckY + 1.75, 0, 0.16, 0.055, metal('#d89c4e'), 0.18, 16)
  ball(tower, 0, deckY + 1.88, 0, 0.12, 0.12, 0.12, metal('#d89c4e'))
  rod(tower, [0, deckY + 1.94, 0], [0, deckY + 2.42, 0], 0.022, '#153447')

  }
  // ---- Dynamic lantern components in world (for asks > 0 ON / asks === 0 OFF) ----
  const worldLanternY = baseTop + lanternCenterY * towerScale
  const beaconAnchor = new T.Group()
  beaconAnchor.name = 'bay-lighthouse-beacon'
  beaconAnchor.position.set(lhX, worldLanternY, lhZ)
  beaconAnchor.userData = { kind: 'bay-beacon', outerX, radius: pal.festival ? 2.25 : 1.15, baseTop,
    plaque: { y: baseTop + deckY * towerScale, rim: 1.08 * towerScale, width: 1.75 * towerScale } }
  world.add(beaconAnchor)
  beaconAnchor.updateWorldMatrix(true, false)

  const glassMat = new T.MeshBasicMaterial({
    color: '#4e6f82',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: 2,
    toneMapped: false,
  })
  own.push(glassMat)
  const lanternGlass = mesh(
    beaconAnchor,
    new T.CylinderGeometry(0.61 * towerScale, 0.61 * towerScale, 0.72 * towerScale, 14, 1, true),
    glassMat,
    0,
    0,
    0,
  )
  lanternGlass.castShadow = lanternGlass.receiveShadow = false
  lanternGlass.renderOrder = 3

  const coreMat = new T.MeshBasicMaterial({ color: '#344858', toneMapped: false })
  own.push(coreMat)
  // Faceted Fresnel prism core (single merged geometry, 1 draw call)
  const f1 = new T.CylinderGeometry(0.28 * towerScale, 0.28 * towerScale, 0.44 * towerScale, 12)
  const f2 = new T.CylinderGeometry(0.34 * towerScale, 0.34 * towerScale, 0.14 * towerScale, 12)
  const coreMesh = mesh(beaconAnchor, T.mergeGeometries([f1, f2]), coreMat, 0, 0, 0)
  if (pal.festival) coreMesh.visible = lanternGlass.visible = false
  coreMesh.castShadow = coreMesh.receiveShadow = false

  // Soft outer lantern glow halo (single merged crossed-plane geometry -> 1 draw call!)
  const haloTex = makeShimmerTexture()
  own.push(haloTex)
  const haloMat = new T.MeshBasicMaterial({
    map: haloTex,
    color: '#ffe094',
    transparent: true,
    opacity: 0,
    ...addLight,
    depthWrite: false,
    side: 2,
    toneMapped: false,
  })
  own.push(haloMat)
  const h1 = new T.PlaneGeometry(1, 1)
  const h2 = new T.PlaneGeometry(1, 1)
  h2.rotateY(Math.PI / 2)
  const halo = mesh(beaconAnchor, T.mergeGeometries([h1, h2]), haloMat, 0, 0, 0)
  halo.scale.setScalar(2.6 * towerScale)
  halo.castShadow = halo.receiveShadow = false
  halo.renderOrder = 5

  // Soft volumetric searchlight fan (crossed feathered planes -> ZERO hard cone ellipse rims!)
  // Points diagonally across the open coastal sky/bay BEHIND the studio roof (never washing over 2F desks!).
  const beamTex = makeBeamFanTexture()
  own.push(beamTex)
  const beamMat = new T.MeshBasicMaterial({
    map: beamTex,
    color: pal.festival === 'halloween' ? '#72ffbd' : '#ffe199',
    transparent: true,
    opacity: 0,
    ...addLight,
    depthWrite: false,
    side: 2,
    toneMapped: false,
  })
  own.push(beamMat)
  const beamRig = group(beaconAnchor, 0, 0, 0)
  beamRig.visible = false
  const beamLen = narrow ? 8.8 : 11.6
  const beamH = narrow ? 2.5 : 3.2
  // Plane extends along +X from x=0 (lantern) to x=beamLen (open sea sky), centered in Y
  const b1 = new T.PlaneGeometry(beamLen, beamH)
  b1.translate(beamLen / 2, 0, 0)
  const b2 = new T.PlaneGeometry(beamLen, beamH)
  b2.translate(beamLen / 2, 0, 0)
  b2.rotateX(Math.PI * 0.36)
  const beamMesh = mesh(beamRig, T.mergeGeometries([b1, b2]), beamMat, 0, 0, 0)
  beamMesh.castShadow = beamMesh.receiveShadow = false
  beamMesh.name = 'bay-beacon-fan'
  beamMesh.renderOrder = 4
  // Upward sea-sky pitch so the beam clears the coastline and never washes into indoor 2F seating
  beamMesh.rotation.z = narrow ? 0.28 : 0.24

  // Delicate golden water reflection streaks directly on the bay water beside the lighthouse rocks
  // (compact, strictly over water, never touching the studio floor!).
  const waterGlowMat = new T.MeshBasicMaterial({
    color: '#ffd280',
    transparent: true,
    opacity: 0,
    ...addLight,
    depthWrite: false,
    toneMapped: false,
  })
  own.push(waterGlowMat)
  const streaks = []
  for (let i = 0; i < 4; i++) {
    const g = new T.PlaneGeometry(1.5 - i * 0.24, 0.13)
    g.rotateX(-Math.PI / 2)
    g.translate((i % 2 ? 0.12 : -0.1), 0, i * 0.42)
    streaks.push(g)
  }
  const waterGlow = mesh(
    world,
    T.mergeGeometries(streaks),
    waterGlowMat,
    lhX + 0.15,
    WATER_Y + 0.055,
    lhZ + 2.25,
  )
  waterGlow.castShadow = waterGlow.receiveShadow = false
  waterGlow.renderOrder = 3
  waterGlow.visible = false

  return {
    beaconAnchor,
    glassMat,
    coreMat,
    haloMat,
    halo,
    beamRig,
    beamMat,
    waterGlow,
    waterGlowMat,
  }
}

function buildWaterGlints(world, plan, pal, own) {
  const count = plan.narrow ? 30 : 48
  const geo = new T.PlaneGeometry(1, 0.13)
  geo.rotateX(-Math.PI / 2)
  const mat = new T.MeshBasicMaterial({
    color: pal.glint,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    toneMapped: false,
  })
  own.push(mat)
  const inst = new T.InstancedMesh(geo, mat, count)
  inst.frustumCulled = false
  inst.castShadow = inst.receiveShadow = false
  inst.renderOrder = 2
  world.add(inst)

  const hw = plan.width / 2 + 1.2
  const hd = plan.depth / 2 + 1.0
  const spreadX = plan.square ? 22 : plan.narrow ? 14 : 34
  const spreadZ = plan.narrow ? 28 : 26
  const items = []
  let seed = 101
  while (items.length < count) {
    seed++
    const x = (noise(seed * 3.1) - 0.5) * spreadX * 2
    const z = (noise(seed * 7.3) - 0.5) * spreadZ * 2 - 2
    if (Math.abs(x) < hw && Math.abs(z) < hd) continue
    items.push({
      x,
      z,
      len: 0.65 + noise(seed * 11.7) * 1.4,
      phase: noise(seed * 5.9) * TAU,
      speed: 0.45 + noise(seed * 13.1) * 0.45,
    })
  }
  const m = new T.Matrix4()
  const pos = new T.Vector3()
  const quat = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 0.06)
  const scl = new T.Vector3()
  const update = (t) => {
    for (let i = 0; i < count; i++) {
      const it = items[i]
      const pulse = 0.55 + 0.45 * Math.sin(t * it.speed + it.phase)
      pos.set(it.x + Math.sin(t * 0.35 + it.phase) * 0.32, WATER_Y + 0.045, it.z)
      scl.set(it.len * pulse, 1, 0.8 + 0.35 * pulse)
      m.compose(pos, quat, scl)
      inst.setMatrixAt(i, m)
    }
    inst.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { inst, mat, update }
}

/**
 * Create the complete exterior 3D bay environment.
 * Static structures go under `still` (cached by still.mjs); animated elements go under `world`.
 */
export function buildBayEnvironment(still, world, plan, theme, own) {
  const pal = { ...seaPalette(theme.phase), festival: theme.festival }
  // The sea is a sheet of its own. It joins the still house after that has been merged,
  // so a tide only repaints the kept picture and never rebuilds it.
  const water = new T.Group()
  buildCove(still, water, plan, pal)
  const moored = buildPierAndBoat(still, water, world, plan, pal, own)
  const buoys = buildChannelBuoys(water, world, plan, pal, own)
  const lighthouse = buildLighthouse(still, water, world, plan, pal, own)
  const glints = buildWaterGlints(world, plan, pal, own)
  bake(water, 'keep')
  const fore = foreshore(water, world, own, plan, theme, pal, WATER_Y, moored)
  const shore = seaside(world, plan, pal, own, { level: WATER_Y, moored, beacon: lighthouse.beaconAnchor })

  // ---- Tide: a height between ebb and flood that follows how many are at work.
  let sea = 0,
    seaFrom = 0,
    seaTime = 0,
    seaGoal = 0,
    seaDrawn = 0,
    seaKnown = false,
    seaStale = false
  const heightOf = (busy) => EBB + (FLOOD - EBB) * (1 - Math.exp(-Math.max(0, busy) / 4.5))
  function flow() {
    seaDrawn = sea
    water.position.y = sea
    water.updateMatrix()
    glints.inst.position.y = sea
    lighthouse.waterGlow.position.y = WATER_Y + 0.055 + sea
  }

  let asksTarget = 0
  let glowLevel = 0
  let initialized = false
  let lastT = -1
  let eveningBoost = theme.evening ? 1 : 0.68

  const offGlass = new T.Color('#4a6d80')
  const onGlass = new T.Color('#ffe49e')
  const offCore = new T.Color('#2c4252')
  const onCore = new T.Color('#fff7d6')

  function applyLighthouseVisuals(level, t) {
    const litNow = level > 0.01 && (theme.evening || pal.festival !== 'newyear')
    const multiBoost = asksTarget >= 2 ? 1.12 : 1.0
    const pulse = litNow ? 0.93 + 0.07 * Math.sin(t * (asksTarget >= 2 ? 2.5 : 1.8)) : 1
    const k = Math.min(1, level * pulse)

    lighthouse.glassMat.color.copy(offGlass).lerp(onGlass, k)
    lighthouse.glassMat.opacity = 0.36 + k * 0.48
    lighthouse.coreMat.color.copy(offCore).lerp(onCore, k)

    lighthouse.haloMat.opacity = Number(litNow) * k * 0.52 * eveningBoost * multiBoost
    const haloScale = (1.8 + k * 0.72) * (plan.narrow ? 0.9 : 1)
    lighthouse.halo.scale.setScalar(haloScale)

    lighthouse.beamRig.visible = litNow
    if (litNow) {
      // Sweep strictly over the open seaward horizon (+X / -Z in wide, high rear sky in narrow),
      // keeping the searchlight completely clear of the 2F indoor lounge chairs and desks!
      const sweepSpeed = asksTarget >= 2 ? 0.48 : 0.34
      const centerAngle = plan.narrow ? 1.72 : 1.18
      const sweepArc = plan.narrow ? 0.16 : 0.24
      lighthouse.beamRig.rotation.y = centerAngle + Math.sin(t * sweepSpeed) * sweepArc
      lighthouse.beamMat.opacity = Math.min(0.72, k * 0.56 * eveningBoost * multiBoost)
    }

    lighthouse.waterGlow.visible = litNow
    if (litNow) {
      lighthouse.waterGlowMat.opacity = k * 0.55 * eveningBoost
      lighthouse.waterGlow.scale.set(0.95 + 0.08 * Math.sin(t * 2.1), 1, 1)
    }
  }

  applyLighthouseVisuals(0, 0)
  let ticking = false

  return {
    bell: moored.bell,
    bayBeacon: lighthouse.beaconAnchor,
    countdown(pulse) {
      if (pulse === null) {
        if (ticking) applyLighthouseVisuals(glowLevel, Math.max(0,lastT))
        ticking = false
        return
      }
      ticking = true
      // Only borrow the beam. The lantern and the real question count stay live.
      lighthouse.beamRig.visible = true
      lighthouse.beamRig.rotation.y = 2.27
      lighthouse.beamMat.opacity = (asksTarget ? .39 : .08) + .56 * pulse
    },
    water,
    fore,
    shore,
    setBusy(busy, immediate = false) {
      seaGoal = heightOf(busy)
      seaFrom = sea
      seaTime = 0
      if ((seaKnown && !immediate) || (seaKnown && sea === seaGoal)) return
      seaKnown = true
      sea = seaGoal
      flow()
      seaStale = true
    },
    /** Let the sea move on. True when the kept picture of the house is out of date. */
    tide(dt) {
      if (sea !== seaGoal) {
        seaTime += dt
        sea = tideHeight(seaFrom, seaGoal, seaTime)
      }
      if (seaStale) return !(seaStale = false)
      // Steps of about half a pixel: too small to see, few enough to be cheap.
      if (sea === seaDrawn || (Math.abs(sea - seaDrawn) < 0.017 && sea !== seaGoal)) return false
      flow()
      return true
    },
    get transitioning() {
      return sea !== seaGoal || Math.abs(glowLevel - (asksTarget > 0 ? 1 : 0)) > 0.002
    },
    get sea() {
      return sea
    },
    setAsks(asks, immediate = false) {
      const next = Math.max(0, Math.floor(Number(asks) || 0))
      if (initialized && next === asksTarget) return
      asksTarget = next
      if (!initialized || immediate) {
        initialized = true
        glowLevel = asksTarget > 0 ? 1 : 0
        applyLighthouseVisuals(glowLevel, Math.max(0, lastT))
      }
    },
    shine(light) {
      const nightFactor = Math.min(1, Math.max(0, (light.lamps - 14) / 42))
      eveningBoost = 0.62 + nightFactor * 0.44
      glints.mat.opacity = 0.24 + (1 - nightFactor) * 0.16
      applyLighthouseVisuals(glowLevel, Math.max(0, lastT))
    },
    tick(t) {
      const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastT))
      lastT = t
      const targetLevel = asksTarget > 0 ? 1 : 0
      if (Math.abs(targetLevel - glowLevel) > 0.002) {
        const rate = dt ? 1 - Math.exp(-dt * 4.5) : 1
        glowLevel += (targetLevel - glowLevel) * rate
        if (Math.abs(targetLevel - glowLevel) <= 0.002) glowLevel = targetLevel
      }
      if (glowLevel > 0.002 || targetLevel !== glowLevel) {
        applyLighthouseVisuals(glowLevel, t)
      }

      shore.swell(t, sea)

      // Two channel buoys gentle harmonic swell
      for (let i = 0; i < buoys.list.length; i++) {
        const b = buoys.list[i]
        b.group.position.y = b.baseY + sea + 0.052 * Math.sin(t * 1.65 + b.phase)
        b.group.rotation.z = 0.058 * Math.cos(t * 1.32 + b.phase)
        b.group.rotation.x = 0.03 * Math.sin(t * 1.15 + b.phase)
      }
      buoys.syncBulbs()

      glints.update(t)
    },
  }
}
