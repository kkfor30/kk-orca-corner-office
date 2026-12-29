// Interior coastal architecture, three craft bays upstairs, consoles downstairs,
// and the unfolding oval nautical chart-table meeting corner for the harbor theme.
import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, box, ball, cylinder, ring, rod, bake, metal, lit } from './geometry.mjs'
import { floorY, RISE, DESK, ALCOVE } from './plan.mjs'

const TAU = Math.PI * 2

// Shared coastal studio architectural palette: warm teak & chart cream vs deep marine teal & brass.
const TEAK = '#be8752'
const TEAK_LIGHT = '#d6a572'
const TEAK_DARK = '#7d5434'
const CREAM = '#efe6d5'
const SEA_DARK = '#143447'
const SEA_MID = '#1e5063'
const SEA_TEAL = '#2c7684'
const BRASS = '#d89b4a'
const CORAL = '#c9654b'
const MINT = '#65d6c2'
const SLATE = '#223847'

function makeChartTexture(glowMode = false) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')

  if (glowMode) {
    g.clearRect(0, 0, 512, 512)
    const bg = g.createRadialGradient(256, 256, 18, 256, 256, 245)
    bg.addColorStop(0, 'rgba(98, 224, 212, 0.55)')
    bg.addColorStop(0.55, 'rgba(40, 136, 152, 0.34)')
    bg.addColorStop(1, 'rgba(20, 62, 82, 0.0)')
    g.fillStyle = bg
    g.fillRect(0, 0, 512, 512)
  } else {
    g.fillStyle = '#194657'
    g.fillRect(0, 0, 512, 512)
    const grad = g.createRadialGradient(256, 256, 20, 256, 256, 260)
    grad.addColorStop(0, '#2a6d7c')
    grad.addColorStop(1, '#143848')
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 512)
  }

  // Bathymetric depth contour rings
  g.strokeStyle = glowMode ? 'rgba(176, 248, 236, 0.72)' : 'rgba(136, 212, 214, 0.34)'
  g.lineWidth = glowMode ? 3 : 2
  for (const [rx, ry, dx, dy] of [
    [195, 220, 0, 0],
    [150, 174, 8, -10],
    [104, 126, 14, -14],
    [58, 72, 10, -8],
  ]) {
    g.beginPath()
    g.ellipse(256 + dx, 256 + dy, rx, ry, 0.14, 0, TAU)
    g.stroke()
  }

  // Nautical rhumb lines & compass ticks
  g.strokeStyle = glowMode ? 'rgba(255, 223, 154, 0.78)' : 'rgba(232, 194, 130, 0.42)'
  g.lineWidth = glowMode ? 2.5 : 1.5
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    g.beginPath()
    g.moveTo(256 + Math.cos(a) * 34, 256 + Math.sin(a) * 34)
    g.lineTo(256 + Math.cos(a) * 212, 256 + Math.sin(a) * 212)
    g.stroke()
  }

  // Stylised bay headland silhouette in chart center
  g.fillStyle = glowMode ? 'rgba(255, 218, 138, 0.52)' : 'rgba(232, 188, 128, 0.35)'
  g.beginPath()
  g.moveTo(118, 126)
  g.quadraticCurveTo(210, 74, 344, 118)
  g.quadraticCurveTo(400, 142, 386, 186)
  g.quadraticCurveTo(306, 150, 216, 168)
  g.quadraticCurveTo(154, 182, 118, 126)
  g.closePath()
  g.fill()

  // Compass rose ring
  g.strokeStyle = glowMode ? '#ffe7ad' : '#e0b16a'
  g.lineWidth = glowMode ? 4 : 3
  g.beginPath()
  g.arc(256, 256, 86, 0, TAU)
  g.stroke()
  g.beginPath()
  g.arc(256, 256, 24, 0, TAU)
  g.stroke()

  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * Pierced back & side maritime walls with real transparent sea-glass panoramic windows,
 * circular brass-rimmed 1F portholes, curved structural portal ribs, clean architectural cove
 * lighting, refined hull plinth, and vaulted coastal conservatory roof canopy.
 */
export function buildBayArchitecture(shell, plan, theme, own, { TOP, FRONT }) {
  const { width: W, depth: D, edge, narrow, stairs } = plan
  const back = -D / 2
  const left = -W / 2
  const R = W / 2
  const F = D / 2
  const upper = RISE + 2

  const glassMat = new T.MeshBasicMaterial({
    color: theme.evening ? '#5b8ea6' : '#a8e4ea',
    transparent: true,
    opacity: theme.evening ? 0.16 : 0.18,
    depthWrite: false,
    side: 2,
  })
  own.push(glassMat)

  const coveMat = new T.MeshBasicMaterial({
    color: theme.evening ? '#ffd699' : '#fff0cf',
    toneMapped: false,
  })
  own.push(coveMat)

  const seaGlowMat = new T.MeshBasicMaterial({
    color: theme.evening ? '#62d4cc' : '#8ce4dc',
    toneMapped: false,
  })
  own.push(seaGlowMat)

  // ---- 1. Pierced 2F Back Wall with Real Transparent Panoramic Bay Windows ----
  const bays = Math.max(3, Math.floor((W - 0.8) / 6.2) - (Math.floor((W - 0.8) / 6.2) % 2 ? 0 : 1))
  const bayW = (W - 0.6) / bays
  const middle = (bays - 1) / 2
  const signX = left + 0.4 + bayW * (middle + 0.5)

  const backWindows = []
  for (let i = 0; i < bays; i++) {
    if (i === middle) continue
    backWindows.push({
      x: left + 0.4 + bayW * (i + 0.5),
      y: upper + 0.18,
      w: bayW - 1.05,
      h: 2.68,
    })
  }
  backWindows.sort((a, b) => a.x - b.x)

  // Construct pierced 2F back wall segments around real window openings
  const wallZ = back + 0.12
  const wallBot = RISE
  const wallTop = TOP
  let cursorX = left
  for (const win of backWindows) {
    const x0 = win.x - win.w / 2
    const x1 = win.x + win.w / 2
    const y0 = win.y - win.h / 2
    const y1 = win.y + win.h / 2
    if (x0 > cursorX + 0.02) {
      box(shell, (cursorX + x0) / 2, (wallBot + wallTop) / 2, wallZ, x0 - cursorX, wallTop - wallBot, 0.24, theme.plain, 0.01)
    }
    // Lower apron & upper lintel around real opening
    if (y0 > wallBot) {
      box(shell, win.x, (wallBot + y0) / 2, wallZ, win.w, y0 - wallBot, 0.24, theme.plain, 0)
    }
    if (wallTop > y1) {
      box(shell, win.x, (y1 + wallTop) / 2, wallZ, win.w, wallTop - y1, 0.24, theme.plain, 0)
    }
    cursorX = x1

    // Curved-corner coastal window frame + transparent sea-glass pane
    const fg = group(shell, win.x, win.y, wallZ + 0.02)
    const pane = mesh(fg, new T.PlaneGeometry(win.w, win.h), glassMat, 0, 0, 0)
    pane.castShadow = pane.receiveShadow = false
    // Outer deep-teal marine frame
    box(fg, 0, win.h / 2, 0.04, win.w + 0.16, 0.12, 0.22, SEA_DARK, 0.02)
    box(fg, 0, -win.h / 2 - 0.06, 0.08, win.w + 0.26, 0.1, 0.3, TEAK, 0.02)
    for (const s of [-1, 1]) {
      box(fg, s * (win.w / 2), 0, 0.04, 0.12, win.h + 0.12, 0.22, SEA_DARK, 0.02)
      // Slim interior brass trim bead along side jambs (replaces bulky dark half-cylinder gussets)
      box(fg, s * (win.w / 2 - 0.075), 0, 0.11, 0.024, win.h - 0.06, 0.024, metal(BRASS), 0)
    }
    // Slim maritime mullions (2 vertical + 1 upper transom bar)
    for (const frac of [-0.18, 0.18]) {
      box(fg, frac * win.w, 0, 0.03, 0.055, win.h, 0.12, SEA_MID, 0.01)
    }
    box(fg, 0, win.h * 0.28, 0.03, win.w, 0.055, 0.12, SEA_MID, 0.01)
    // Subtle brass sill rail accent
    box(fg, 0, -win.h / 2 + 0.03, 0.18, win.w - 0.1, 0.025, 0.03, metal(BRASS), 0)
  }
  if (R > cursorX + 0.02) {
    box(shell, (cursorX + R) / 2, (wallBot + wallTop) / 2, wallZ, R - cursorX, wallTop - wallBot, 0.24, theme.plain, 0.01)
  }

  // Warm vertical timber-slat architectural backing behind the central ORCA studio emblem
  box(shell, signX, upper + 0.06, back + 0.25, Math.min(bayW - 0.55, 4.4), 3.65, 0.06, TEAK_LIGHT, 0.02)
  box(shell, signX, upper + 0.06, back + 0.275, Math.min(bayW - 0.85, 4.1), 3.4, 0.03, CREAM, 0.015)

  // ---- 2. Pierced Left Wall: 2F Panoramic Window + 1F Circular Brass Portholes ----
  const wallX = left + 0.12
  const upstairsWin = { z: (back + edge) / 2, y: RISE + 2.15, w: Math.min(4.0, edge - back - 1.8), h: 2.35 }
  // 2F left pierced wall
  {
    const z0 = upstairsWin.z - upstairsWin.w / 2
    const z1 = upstairsWin.z + upstairsWin.w / 2
    const y0 = upstairsWin.y - upstairsWin.h / 2
    const y1 = upstairsWin.y + upstairsWin.h / 2
    box(shell, wallX, TOP / 2, (back + z0) / 2, 0.24, TOP, z0 - back, theme.plain, 0)
    box(shell, wallX, y0 / 2, upstairsWin.z, 0.24, y0, upstairsWin.w, theme.plain, 0)
    box(shell, wallX, (y1 + TOP) / 2, upstairsWin.z, 0.24, TOP - y1, upstairsWin.w, theme.plain, 0)
    box(shell, wallX, TOP / 2, (z1 + edge) / 2, 0.24, TOP, edge - z1, theme.plain, 0)

    const fg = group(shell, wallX + 0.04, upstairsWin.y, upstairsWin.z)
    fg.rotation.y = Math.PI / 2
    const pane = mesh(fg, new T.PlaneGeometry(upstairsWin.w, upstairsWin.h), glassMat, 0, 0, 0)
    pane.castShadow = pane.receiveShadow = false
    box(fg, 0, upstairsWin.h / 2, 0.04, upstairsWin.w + 0.14, 0.11, 0.22, SEA_DARK, 0.02)
    box(fg, 0, -upstairsWin.h / 2 - 0.05, 0.07, upstairsWin.w + 0.22, 0.09, 0.28, TEAK, 0.02)
    for (const s of [-1, 1]) box(fg, s * (upstairsWin.w / 2), 0, 0.04, 0.11, upstairsWin.h, 0.22, SEA_DARK, 0.02)
    box(fg, 0, 0, 0.03, 0.05, upstairsWin.h, 0.12, SEA_MID, 0)
  }

  // 1F left wall: real pierced circular brass-rimmed marine porthole windows!
  const portholeZs = []
  for (let z = edge + 2.6; z < F - 1.8; z += 4.4) portholeZs.push(z)
  const portY = 1.88
  const portR = 0.88
  let curZ = edge
  for (const pz of portholeZs) {
    const z0 = pz - portR
    const z1 = pz + portR
    if (z0 > curZ + 0.02) {
      box(shell, wallX, FRONT / 2, (curZ + z0) / 2, 0.24, FRONT, z0 - curZ, theme.plain, 0)
    }
    box(shell, wallX, (portY - portR) / 2, pz, 0.24, portY - portR, portR * 2, theme.plain, 0)
    box(shell, wallX, (portY + portR + FRONT) / 2, pz, 0.24, FRONT - portY - portR, portR * 2, theme.plain, 0)
    curZ = z1

    // Circular brass & marine-teal porthole assembly sitting inside the square opening
    const pg = group(shell, wallX + 0.02, portY, pz)
    pg.rotation.y = Math.PI / 2
    // Corner spandrel filler ring so opening reads cleanly circular
    const outerFrame = ring(pg, 0, 0, 0, portR * 0.96, 0.14, SEA_DARK, TAU)
    outerFrame.scale.set(1, 1, 1.8)
    // Burnished brass inner & outer porthole flange
    const brassRing = ring(pg, 0, 0, 0.13, portR * 0.86, 0.055, metal(BRASS), TAU)
    brassRing.scale.set(1, 1, 0.8)
    // Small brass porthole dogs/bolts around rim
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6
      ball(pg, Math.cos(a) * portR * 0.86, Math.sin(a) * portR * 0.86, 0.16, 0.032, 0.032, 0.025, metal(BRASS))
    }
    // Real transparent circular sea-glass pane (flat thin cylinder; CircleGeometry is tree-shaken out)
    const circle = mesh(pg, new T.CylinderGeometry(portR * 0.84, portR * 0.84, 0.012, 20), glassMat, 0, 0, 0.02)
    circle.rotation.x = Math.PI / 2
    circle.castShadow = circle.receiveShadow = false
  }
  if (F > curZ + 0.02) {
    box(shell, wallX, FRONT / 2, (curZ + F) / 2, 0.24, FRONT, F - curZ, theme.plain, 0)
  }

  // Deep marine-teal lower dado band on inside of left wall for crisp warm-wood/teal contrast
  box(shell, left + 0.25, 0.52, (edge + F) / 2, 0.04, 0.86, F - edge - 0.1, SEA_MID, 0)
  box(shell, left + 0.26, 0.96, (edge + F) / 2, 0.06, 0.06, F - edge - 0.1, TEAK, 0.01)

  // ---- 3. Real Load-Bearing Timber/Steel Structure & Clean Architectural Cove Strips ----
  // Portal columns & curved knee-braces placed cleanly BETWEEN window openings (never blocking ORCA sign!)
  const colXs = [left + 0.34, R - 0.28]
  // Frame the central ORCA feature bay symmetrically on left & right
  colXs.push(signX - bayW * 0.46, signX + bayW * 0.46)
  // Add intermediate mullions between adjacent outer windows (skipping the wide central ORCA span)
  for (let i = 0; i < backWindows.length - 1; i++) {
    const mid = (backWindows[i].x + backWindows[i + 1].x) / 2
    if (Math.abs(mid - signX) > bayW * 0.6) colXs.push(mid)
  }
  for (const cx of colXs) {
    // 2F rear structural pilaster
    box(shell, cx, RISE + 2.0, back + 0.32, 0.24, 3.9, 0.26, SEA_DARK, 0.04)
    box(shell, cx, RISE + 2.0, back + 0.45, 0.09, 3.4, 0.04, TEAK, 0.01)
    // Structural knee-brace supporting roof eave
    rod(shell, [cx, TOP - 0.72, back + 0.38], [cx, TOP - 0.12, back + 1.02], 0.055, TEAK_DARK)
  }

  // 2F cantilevered deck fascia (warm honey-teak bullnose + deep marine-teal beam + clean warm cove strip)
  for (const [a, b] of [[-R, stairs.x - 1.2], [stairs.x + 1.2, R]]) {
    const w = b - a
    if (w < 0.2) continue
    const mx = (a + b) / 2
    box(shell, mx, RISE - 0.1, edge + 0.13, w, 0.38, 0.16, SEA_DARK, 0.04)
    box(shell, mx, RISE + 0.08, edge + 0.15, w + 0.02, 0.09, 0.22, TEAK_LIGHT, 0.025)
    // Clean recessed warm architectural LED cove strip under 2F deck lip (replaces harsh cyan neon)
    const strip = mesh(shell, new T.BoxGeometry(w - 0.16, 0.036, 0.03), coveMat, mx, RISE - 0.24, edge + 0.22)
    strip.castShadow = false
  }
  // Real load-bearing steel-and-teak diagonal haunch brackets under 2F mezzanine columns
  for (const cx of [R - 0.2, stairs.x - 1.5, stairs.x + 1.5]) {
    box(shell, cx, RISE / 2 - 0.08, edge - 0.1, 0.2, RISE - 0.3, 0.2, SEA_DARK, 0.03)
    box(shell, cx, 0.22, edge - 0.1, 0.32, 0.18, 0.32, metal(BRASS), 0.02)
    rod(shell, [cx, RISE - 0.85, edge - 0.1], [cx, RISE - 0.22, edge - 0.72], 0.055, SEA_MID)
  }

  // ---- 4. Sculpted Curved-Eave Maritime Roof Canopy & Vaulted Conservatory Dome ----
  const roofY = TOP + 0.14
  // Main overhanging maritime roof canopy along back wall (shelters 2F windows with curved timber soffit)
  box(shell, 0, roofY, back + 0.32, W + 0.64, 0.22, 1.56, SEA_DARK, 0.08)
  box(shell, 0, roofY + 0.11, back + 0.32, W + 0.56, 0.07, 1.48, CREAM, 0.035)
  box(shell, 0, roofY - 0.11, back + 0.42, W + 0.36, 0.05, 1.24, TEAK, 0.02)
  // Left-wall cantilevered roof cap
  box(shell, left + 0.24, roofY, (back + edge) / 2, 0.92, 0.2, edge - back + 0.46, SEA_DARK, 0.07)
  box(shell, left + 0.24, roofY + 0.1, (back + edge) / 2, 0.84, 0.06, edge - back + 0.38, CREAM, 0.03)
  // 1F left parapet trim cap
  box(shell, left + 0.12, FRONT + 0.03, (edge + F) / 2, 0.38, 0.1, F - edge + 0.16, TEAK, 0.03)
  // Clean warm architectural cove under back roof canopy
  const roofStrip = mesh(shell, new T.BoxGeometry(W - 0.3, 0.04, 0.04), coveMat, 0, roofY - 0.15, back + 1.06)
  roofStrip.castShadow = false

  // Vaulted coastal glass conservatory dome centered above the studio (smooth elliptic brass bezel & fitted ribs)
  const roofCenter = group(shell, 0, roofY + 0.14, back + 0.26)
  const domeSpan = Math.min(3.3, W * 0.22)
  const domeDepth = 1.08
  const domeRise = 1.24

  // Build uniform-cross-section swept tubes along true ellipses (avoids non-uniform torus stretching corners)
  const sweepPath = (points, radius, sides, closed, material) => {
    const n = points.length
    const ringCount = closed ? n : n - 1
    const verts = [], uvs = []
    const frames = []
    const up = new T.Vector3(0, 1, 0), fallback = new T.Vector3(1, 0, 0)
    for (let i = 0; i < n; i++) {
      const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)]
      const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
      const tan = next.clone().sub(prev).normalize()
      const ref = Math.abs(tan.dot(up)) > 0.92 ? fallback : up
      const norm = new T.Vector3().crossVectors(tan, ref).normalize()
      const binorm = new T.Vector3().crossVectors(tan, norm).normalize()
      const ringPts = []
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides
        const c = Math.cos(a) * radius, s = Math.sin(a) * radius
        ringPts.push(new T.Vector3(
          points[i].x + norm.x * c + binorm.x * s,
          points[i].y + norm.y * c + binorm.y * s,
          points[i].z + norm.z * c + binorm.z * s,
        ))
      }
      frames.push(ringPts)
    }
    for (let i = 0; i < ringCount; i++) {
      const r0 = frames[i], r1 = frames[(i + 1) % n]
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides
        const a = r0[j], b = r1[j], c = r1[j1], d = r0[j1]
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
        uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    g.computeVertexNormals()
    return mesh(roofCenter, g, material, 0, 0, 0)
  }

  // Stepped architectural plinth + inner shaded coastal bed
  cylinder(roofCenter, 0, 0.11, 0, 1, 0.22, CREAM, 1.03, 36).scale.set(domeSpan + 0.04, 1, domeDepth + 0.04)
  cylinder(roofCenter, 0, 0.235, 0, 1, 0.05, SEA_DARK, 1.01, 36).scale.set(domeSpan + 0.01, 1, domeDepth + 0.01)
  const bed = cylinder(roofCenter, 0, 0.262, 0, 1, 0.045, SEA_TEAL, 1, 36)
  bed.scale.set(domeSpan * 0.96, 1, domeDepth * 0.94)
  // Soft radial darkening at the outer rim of the conservatory bed for depth
  {
    const g = (bed.geometry = bed.geometry.clone())
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const c = new T.Color()
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i))
      c.set(SEA_TEAL).multiplyScalar(1.06 - 0.22 * Math.min(1, r * r))
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
  }

  // True elliptic brass curb bezel sitting cleanly flush on the plinth rim
  const curbPts = Array.from({ length: 40 }, (_, i) => {
    const a = (i * TAU) / 40
    return new T.Vector3(Math.cos(a) * domeSpan, 0.278, Math.sin(a) * domeDepth)
  })
  sweepPath(curbPts, 0.048, 6, true, metal(BRASS))

  // Curated lush coastal planters inside the conservatory dome (terracotta lipped pots + layered broad foliage)
  const plantColors = ['#2b7868', '#449b7e', '#65bc94', '#398b74']
  for (let i = -2; i <= 2; i++) {
    const px = (domeSpan * i) / 3.35
    const pz = 0.12 * Math.cos(i * 2.1)
    const sz = 0.7 + 0.24 * (1 - Math.abs(i) / 3)
    const pg = group(roofCenter, px, 0.28, pz)
    pg.scale.setScalar(sz)
    cylinder(pg, 0, 0.13, 0, 0.21, 0.26, '#c77e56', 0.15, 12)
    cylinder(pg, 0, 0.255, 0, 0.235, 0.055, '#d89167', 0.22, 12)
    cylinder(pg, 0, 0.275, 0, 0.19, 0.02, '#432d21', 0.19, 10)
    for (let j = 0; j < 7; j++) {
      const k = (j * TAU) / 7 + i * 0.45
      const low = j % 2 === 0
      const r = low ? 0.21 : 0.12
      const h = low ? 0.42 : 0.56
      const leaf = ball(pg, r * Math.cos(k), h, r * Math.sin(k), low ? 0.13 : 0.1, low ? 0.22 : 0.26, 0.048, plantColors[j % 4])
      leaf.rotation.set(0, -k, low ? -0.78 : -0.34, 'YXZ')
    }
    if (i % 2 === 0) ball(pg, 0.04, 0.68, 0.03, 0.055, 0.055, 0.055, '#fff0c8')
  }

  // Vaulted conservatory glass canopy sharing crystal-clear glassMat (zero extra GLASS draw call!)
  const domeGlass = mesh(roofCenter, new T.SphereGeometry(1, 32, 12, 0, TAU, 0, Math.PI / 2), glassMat, 0, 0.275, 0)
  domeGlass.scale.set(domeSpan * 0.992, domeRise, domeDepth * 0.992)
  domeGlass.castShadow = false

  // 5 true elliptic ribs seated precisely on the brass bezel + 1 longitudinal crest rib tying them together
  for (const d of [-0.68, -0.34, 0, 0.34, 0.68]) {
    const k = Math.sqrt(1 - d * d)
    const x = d * domeSpan
    const archPts = Array.from({ length: 17 }, (_, j) => {
      const u = (j * Math.PI) / 16
      return new T.Vector3(x, 0.275 + Math.sin(u) * k * domeRise * 1.006, Math.cos(u) * k * domeDepth * 1.006)
    })
    sweepPath(archPts, 0.036, 5, false, CREAM)
    for (const s of [-1, 1]) {
      box(roofCenter, x, 0.305, s * k * domeDepth, 0.095, 0.065, 0.095, metal(BRASS), 0.015)
    }
  }
  const spinePts = Array.from({ length: 21 }, (_, j) => {
    const u = (j * Math.PI) / 20
    return new T.Vector3(Math.cos(u) * domeSpan * 1.004, 0.275 + Math.sin(u) * domeRise * 1.008, 0)
  })
  sweepPath(spinePts, 0.032, 5, false, metal(BRASS))

  // Compact nautical windvane / weather mast: upper-right in wide mode, upper-left in narrow mode
  // (so in narrow mode the upper-right sky belongs cleanly to the bay lighthouse!).
  const mast = group(roofCenter, narrow ? -R + 1.45 : R - 1.55, 0.06, 0)
  cylinder(mast, 0, 0.14, 0, 0.32, 0.28, SEA_DARK, 0.4, 14)
  cylinder(mast, 0, 0.76, 0, 0.045, 1.12, CREAM, 0.06, 10)
  // Anemometer cross-arm & cups + coral wind pennant (echoing SVG rooftop pennant!)
  rod(mast, [-0.42, 1.24, 0], [0.42, 1.24, 0], 0.02, metal(BRASS))
  for (const s of [-1, 1]) ball(mast, s * 0.44, 1.24, 0, 0.07, 0.07, 0.07, metal(BRASS))
  box(mast, 0.34, 0.94, 0, 0.62, 0.24, 0.035, CORAL, 0.012)
  ball(mast, 0, 1.38, 0, 0.075, 0.075, 0.075, metal(BRASS))

  // ---- 5. Sculpted Coastal Hull Caisson & Brass Porthole Plinth Below 1F ----
  // Replaces harsh sci-fi server vents with clean maritime timber/stone cornice + portholes.
  box(shell, 0, -0.14, 0, W + 0.56, 0.26, D + 0.56, TEAK_LIGHT, 0.09)
  box(shell, 0, -0.4, 0, W + 0.44, 0.26, D + 0.44, CREAM, 0.07)
  box(shell, 0, -1.24, 0, W + 0.24, 1.46, D + 0.24, SEA_DARK, 0.08)
  box(shell, 0, -1.94, 0, W + 0.48, 0.22, D + 0.48, SEA_MID, 0.06)
  // Subtle clean sea-glass accent line along caisson cornice
  const waterLineFront = mesh(shell, new T.BoxGeometry(W + 0.42, 0.034, 0.04), seaGlowMat, 0, -0.55, F + 0.22)
  waterLineFront.castShadow = false
  const waterLineRight = mesh(shell, new T.BoxGeometry(0.04, 0.034, D + 0.42), seaGlowMat, R + 0.22, -0.55, 0)
  waterLineRight.castShadow = false

  // Clean recessed circular brass portholes & structural vertical ribs along the front & right hull faces
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const face = group(shell, sideIdx ? R + 0.13 : 0, -1.16, sideIdx ? 0 : F + 0.13)
    face.rotation.y = sideIdx ? Math.PI / 2 : 0
    const len = sideIdx ? D : W
    const count = Math.max(3, Math.floor((len - 2.6) / 3.4))
    for (let i = 0; i < count; i++) {
      const px = (i - (count - 1) / 2) * ((len - 2.8) / Math.max(1, count - 1))
      // Recessed circular porthole with brass rim & subtle warm interior glow
      ring(face, px, 0, 0.03, 0.28, 0.045, metal(BRASS), TAU)
      cylinder(face, px, 0, 0.01, 0.24, 0.03, theme.evening ? lit('#ffd896') : '#386f82', 0.24, 16).rotation.x = Math.PI / 2
      // Vertical timber hull fender between portholes
      if (i < count - 1) {
        const fx = px + (len - 2.8) / Math.max(1, count - 1) / 2
        box(face, fx, -0.08, 0.05, 0.16, 1.32, 0.1, TEAK_DARK, 0.025)
      }
    }
  }

  // Refined deck edge trim & corner mooring bollards on the open front/right edges of 1F
  for (const [x, z, len, rot] of [
    [0, F - 0.03, W, 0],
    [R - 0.03, (edge + F) / 2, F - edge, Math.PI / 2],
  ]) {
    const trimG = group(shell, x, floorY, z)
    trimG.rotation.y = rot
    box(trimG, 0, -0.02, 0, len, 0.075, 0.14, TEAK_DARK, 0.015)
    box(trimG, 0, 0.022, 0, len - 0.12, 0.024, 0.05, metal(BRASS), 0)
  }
  for (const s of [-1, 1]) {
    const boll = group(shell, s * (R - 0.34), floorY, F - 0.36)
    cylinder(boll, 0, 0.12, 0, 0.22, 0.24, SEA_DARK, 0.26, 14)
    cylinder(boll, 0, 0.32, 0, 0.11, 0.28, CREAM, 0.12, 12)
    cylinder(boll, 0, 0.49, 0, 0.13, 0.08, metal(BRASS), 0.11, 12)
  }

  // Brass maritime spyglass/telescope neatly placed at front-right viewing corner
  const scope = group(shell, R - 1.45, floorY, F - 0.88)
  scope.rotation.y = 0.52
  for (let i = 0; i < 3; i++) {
    rod(scope, [Math.cos((i * TAU) / 3) * 0.42, 0, Math.sin((i * TAU) / 3) * 0.42], [0, 1.08, 0], 0.034, TEAK_DARK)
  }
  const tube = group(scope, 0, 1.12, 0)
  tube.rotation.x = -0.32
  for (const [z, r, l, c] of [
    [-0.38, 0.075, 0.3, SEA_DARK],
    [0, 0.145, 0.64, metal(BRASS)],
    [0.34, 0.162, 0.09, CREAM],
    [0.39, 0.128, 0.025, lit('#94efe8')],
  ]) {
    cylinder(tube, 0, 0, z, r, l, c, r, 14).rotation.x = Math.PI / 2
  }

  // Refined companionway arrival arch at plan.door (replaces loud cyan teleporter)
  const dock = group(shell, plan.door.x, floorY, plan.door.z)
  cylinder(dock, 0, 0.015, 0, 0.8, 0.04, SEA_DARK, 0.84, 24)
  const dockRing = ring(dock, 0, 0.045, 0, 0.66, 0.03, metal(BRASS), TAU)
  dockRing.rotation.x = Math.PI / 2
  for (const s of [-1, 1]) {
    box(dock, s * 0.78, 1.22, -0.26, 0.12, 2.44, 0.18, CREAM, 0.04)
    box(dock, s * 0.78, 1.22, -0.16, 0.04, 1.9, 0.03, metal(BRASS), 0)
  }
  const archTop = ring(dock, 0, 2.44, 0, 0.78, 0.075, SEA_DARK, TAU)
  archTop.rotation.x = Math.PI / 2
  const archBrass = ring(dock, 0, 2.38, 0, 0.69, 0.024, metal(BRASS), TAU)
  archBrass.rotation.x = Math.PI / 2

  return {
    bays,
    bayW,
    middle,
    signX,
    shine(light) {
      const nightFactor = Math.min(1, Math.max(0, (light.lamps - 14) / 42))
      glassMat.opacity = 0.13 + nightFactor * 0.08
      glassMat.color.set(nightFactor > 0.5 ? '#4c7b96' : '#a8e4ea')
      coveMat.color.set(nightFactor > 0.5 ? '#ffcf86' : '#fff1d4')
      seaGlowMat.color.set(nightFactor > 0.5 ? '#4dc4bd' : '#85ded8')
    },
  }
}

/**
 * Determine the craft zone for a desk on 1F (helm) or 2F (media / ops / dispatch).
 * Upstairs: splits cleanly into 3 unmistakable craft zones across columns (wide) or rows (narrow).
 */
export function classifyBayDesks(plan) {
  const upPods = plan.pod.filter((p) => p.floor === 1)
  const xs = [...new Set(upPods.map((p) => Math.round(p.x * 10) / 10))].sort((a, b) => a - b)
  const zs = [...new Set(upPods.map((p) => Math.round(p.z * 10) / 10))].sort((a, b) => a - b)
  const useCols = xs.length >= 3
  const keys = useCols ? xs : zs
  const kinds = ['media', 'ops', 'dispatch']

  const zoneOfPod = (pod) => {
    if (pod.floor === 0) return 'helm'
    const val = Math.round((useCols ? pod.x : pod.z) * 10) / 10
    const idx = Math.max(0, keys.indexOf(val))
    return kinds[Math.min(2, idx)]
  }

  const deskZones = plan.desks.map((s) => {
    if (s.floor === 0) return 'helm'
    let nearest = upPods[0]
    let best = Infinity
    for (const pod of upPods) {
      const d = Math.hypot(pod.x - s.x, pod.z - s.z)
      if (d < best) {
        best = d
        nearest = pod
      }
    }
    return nearest ? zoneOfPod(nearest) : 'ops'
  })

  return { deskZones, zoneOfPod, upPods, useCols, xs, zs }
}

/**
 * Flush architectural floor zone mats under the three craft bays upstairs (media, ops, dispatch),
 * giving clear visual zoning without cluttering walkways or blocking characters.
 */
export function buildBayZoneFloors(ground, plan, rug) {
  const { zoneOfPod, upPods } = classifyBayDesks(plan)
  const groups = { media: [], ops: [], dispatch: [] }
  for (const pod of upPods) groups[zoneOfPod(pod)].push(pod)

  const styles = {
    media: { base: '#214858', trim: CORAL, inner: '#275566' },
    ops: { base: '#1a3d50', trim: MINT, inner: '#214c61' },
    dispatch: { base: '#2a535e', trim: BRASS, inner: '#366570' },
  }
  const y = RISE + floorY + 0.005
  for (const [key, list] of Object.entries(groups)) {
    if (!list.length) continue
    const minX = Math.min(...list.map((p) => p.x)) - 2.65
    const maxX = Math.max(...list.map((p) => p.x)) + 2.65
    const minZ = Math.min(...list.map((p) => p.z)) - 1.95
    const maxZ = Math.max(...list.map((p) => p.z)) + 1.95
    const cx = (minX + maxX) / 2
    const cz = (minZ + maxZ) / 2
    const w = maxX - minX
    const d = maxZ - minZ
    const look = rug ? { base: rug[0], trim: rug[1], inner: rug[2] } : styles[key]
    // Ultra-thin architectural woven zone mat + colored craft border inlay
    const outer = box(ground, cx, y, cz, w, 0.016, d, look.base, 0.006)
    outer.castShadow = false
    const border = box(ground, cx, y + 0.003, cz, w - 0.16, 0.016, d - 0.16, look.trim, 0.005)
    border.castShadow = false
    const inner = box(ground, cx, y + 0.006, cz, w - 0.34, 0.016, d - 0.34, look.inner, 0.005)
    inner.castShadow = false
  }
}

/**
 * Build one crafted workstation desk in local `spot` coordinates (aligned with plan.desks).
 * Preserves exact screen coordinates (0, DESK + 0.629, 1.255) & prop slot (0.639, DESK, 0.724).
 */
export function buildBayDesk(spot, zone, theme, bulb, shadowFn) {
  const desk = group(spot, 0, 0, 0.86)
  shadowFn(spot, 0, 0.012, -0.02, 1.75, 1.75, 0.48)
  shadowFn(desk, 0, 0.012, 0, 2.25, 1.4, 0.38)

  const alu = metal('#c2c7cc')
  const brass = metal(BRASS)

  if (zone === 'helm') {
    // Downstairs console: warm honey-teak chamfered desktop, cream chart blotter, deep-teal & brass legs.
    box(desk, 0, DESK - 0.045, 0, 1.94, 0.09, 1.08, TEAK_LIGHT, 0.025)
    box(desk, 0, DESK - 0.095, 0.02, 1.84, 0.03, 0.96, SEA_DARK, 0.01)
    box(desk, 0, DESK - 0.045, -0.545, 1.72, 0.025, 0.02, brass, 0)
    // Sculpted marine-teal A-frame trestle legs with warm brass foot ferrules
    for (const s of [-1, 1]) {
      box(desk, s * 0.82, 0.39, 0.04, 0.13, 0.74, 0.86, SEA_DARK, 0.045)
      box(desk, s * 0.83, 0.42, -0.18, 0.145, 0.44, 0.18, TEAK, 0.03)
      box(desk, s * 0.82, 0.06, 0.02, 0.19, 0.1, 0.98, brass, 0.02)
    }
    // Recessed nautical chart-cream desk mat + keyboard
    box(desk, 0.06, DESK + 0.005, -0.28, 1.18, 0.01, 0.42, '#dfd3be', 0)
    box(desk, 0, DESK + 0.02, -0.31, 0.72, 0.026, 0.22, '#f3ece0', 0)
    for (let k = 0; k < 3; k++) box(desk, 0, DESK + 0.036, -0.37 + k * 0.062, 0.66, 0.01, 0.044, SEA_MID, 0)
    box(desk, -0.52, DESK + 0.022, -0.31, 0.1, 0.03, 0.15, '#f3ece0', 0.01)
    // Slim dark-navy studio display with beveled rear housing & warm brass spine strip
    const mon = group(desk, 0, 0, 0.203)
    box(mon, 0, DESK + 0.012, 0.24, 0.46, 0.024, 0.26, brass, 0)
    box(mon, 0, DESK + 0.17, 0.29, 0.075, 0.32, 0.045, SEA_DARK, 0)
    box(mon, 0, DESK + 0.62, 0.22, 1.44, 0.85, 0.05, SEA_DARK, 0.018)
    box(mon, 0, DESK + 0.62, 0.254, 1.06, 0.54, 0.024, '#1f495d', 0)
    box(mon, 0, DESK + 0.62, 0.272, 0.56, 0.042, 0.018, brass, 0)
    // Classic coastal brass drafting lamp
    const lx = -0.78
    cylinder(desk, lx, DESK + 0.018, 0.32, 0.095, 0.035, SEA_DARK, 0.105, 12)
    rod(desk, [lx, DESK + 0.02, 0.32], [lx - 0.02, DESK + 0.42, 0.36], 0.015, brass)
    rod(desk, [lx - 0.02, DESK + 0.42, 0.36], [lx + 0.12, DESK + 0.54, 0.12], 0.015, brass)
    cylinder(desk, lx + 0.14, DESK + 0.5, 0.08, 0.05, 0.12, brass, 0.13, 12)
    ball(desk, lx + 0.14, DESK + 0.445, 0.08, 0.07, 0.03, 0.07, bulb)
  } else if (zone === 'media') {
    // Upstairs bay 0 — 影像工坊 (Media / Optics): lifted warm walnut console + crisp trim + detailed cinema hood rear.
    box(desk, 0, DESK - 0.045, 0, 1.94, 0.09, 1.08, '#ad7850', 0.022)
    box(desk, 0, DESK - 0.095, 0.02, 1.84, 0.03, 0.96, '#2b3946', 0)
    box(desk, 0, DESK - 0.045, -0.546, 1.72, 0.028, 0.022, CORAL, 0)
    for (const s of [-1, 1]) {
      box(desk, s * 0.82, 0.39, 0.06, 0.14, 0.74, 0.86, '#2c3c4a', 0.03)
      box(desk, s * 0.83, 0.44, -0.18, 0.15, 0.4, 0.16, CORAL, 0.02)
      box(desk, s * 0.82, 0.06, 0.04, 0.18, 0.09, 0.96, brass, 0)
    }
    // Acoustic blotter + color-grading jog wheel with clear value separation at dusk/night
    box(desk, 0.06, DESK + 0.005, -0.28, 1.24, 0.01, 0.42, '#3a4a57', 0)
    box(desk, 0.04, DESK + 0.02, -0.31, 0.68, 0.024, 0.21, '#586673', 0)
    // Rotary color-grading controller pad (unmistakably Media!)
    box(desk, -0.56, DESK + 0.022, -0.24, 0.26, 0.036, 0.28, '#283642', 0)
    cylinder(desk, -0.56, DESK + 0.046, -0.24, 0.075, 0.024, alu, 0.08, 12)
    // Reference cinema monitor WITH sculpted light-shield hood & vented rear backplate
    const mon = group(desk, 0, 0, 0.203)
    box(mon, 0, DESK + 0.012, 0.24, 0.44, 0.024, 0.26, alu, 0)
    box(mon, 0, DESK + 0.16, 0.29, 0.08, 0.3, 0.05, '#3b4a57', 0)
    box(mon, 0, DESK + 0.62, 0.22, 1.44, 0.86, 0.055, '#25313c', 0.014)
    box(mon, 0, DESK + 0.62, 0.258, 1.04, 0.56, 0.028, '#364654', 0)
    box(mon, 0, DESK + 0.72, 0.278, 0.72, 0.034, 0.014, alu, 0)
    box(mon, 0, DESK + 0.54, 0.278, 0.54, 0.034, 0.014, CORAL, 0)
    // Cinema hood top visor & slim side visors projecting toward viewer (-Z in desk space)
    box(mon, 0, DESK + 1.055, 0.12, 1.48, 0.04, 0.22, '#34424f', 0)
    for (const s of [-1, 1]) box(mon, s * 0.72, DESK + 0.76, 0.14, 0.038, 0.56, 0.16, '#34424f', 0)
    // Coral tally indicator on top center of hood
    box(mon, 0, DESK + 1.085, 0.2, 0.22, 0.03, 0.05, CORAL, 0)
    // Compact softbox studio key light on left corner
    const lx = -0.78
    rod(desk, [lx, DESK, 0.34], [lx, DESK + 0.52, 0.34], 0.018, alu)
    box(desk, lx + 0.08, DESK + 0.55, 0.24, 0.26, 0.14, 0.08, '#364552', 0.018).rotation.y = 0.45
    box(desk, lx + 0.09, DESK + 0.55, 0.2, 0.21, 0.1, 0.02, bulb, 0).rotation.y = 0.45
  } else if (zone === 'ops') {
    // Upstairs bay 1 — 运维工坊 (Ops / Telemetry): lifted marine-slate console + brushed aluminum trim for clear dusk/night read.
    box(desk, 0, DESK - 0.045, 0, 1.94, 0.09, 1.08, '#3c687c', 0.02)
    box(desk, 0, DESK - 0.095, 0, 1.88, 0.03, 1.02, '#1c3e50', 0)
    box(desk, 0, DESK - 0.045, -0.546, 1.74, 0.028, 0.024, lit(MINT), 0)
    for (const s of [-1, 1]) {
      box(desk, s * 0.83, 0.39, 0.04, 0.13, 0.74, 0.88, '#1e4256', 0.025)
      box(desk, s * 0.84, 0.39, -0.18, 0.14, 0.46, 0.16, '#3f8a98', 0)
      box(desk, s * 0.83, 0.06, 0.04, 0.19, 0.09, 1.0, alu, 0)
    }
    rod(desk, [-0.76, 0.24, 0.32], [0.76, 0.66, 0.32], 0.026, '#5c8a9e')
    // Raised telemetry shelf bridge behind keyboard
    box(desk, 0, DESK + 0.065, 0.22, 1.56, 0.04, 0.32, '#2d5163', 0)
    for (const s of [-0.62, 0.62]) box(desk, s, DESK + 0.03, 0.22, 0.05, 0.06, 0.28, alu, 0)
    // Crisp mechanical keyboard & blotter with clear value contrast
    box(desk, 0.06, DESK + 0.005, -0.28, 1.2, 0.01, 0.4, '#244152', 0)
    box(desk, 0, DESK + 0.02, -0.31, 0.72, 0.026, 0.22, '#dce5eb', 0)
    for (let k = 0; k < 3; k++) box(desk, 0, DESK + 0.036, -0.37 + k * 0.062, 0.66, 0.01, 0.044, '#415e6e', 0)
    box(desk, -0.52, DESK + 0.022, -0.31, 0.1, 0.03, 0.15, '#dce5eb', 0)
    // Precision technical monitor with beveled aluminum spine & sea-teal bar
    const mon = group(desk, 0, 0, 0.203)
    box(mon, 0, DESK + 0.19, 0.28, 0.09, 0.28, 0.06, alu, 0)
    box(mon, 0, DESK + 0.62, 0.22, 1.44, 0.85, 0.055, '#243c4b', 0.014)
    box(mon, 0, DESK + 0.62, 0.255, 1.12, 0.56, 0.024, '#325366', 0)
    box(mon, 0, DESK + 0.62, 0.274, 0.68, 0.048, 0.018, lit(MINT), 0)
    box(mon, 0, DESK + 0.46, 0.274, 0.18, 0.28, 0.016, alu, 0)
    // Sleek overhead linear bar lamp on corner post
    const lx = -0.78
    rod(desk, [lx, DESK, 0.34], [lx, DESK + 0.56, 0.34], 0.016, alu)
    box(desk, lx + 0.14, DESK + 0.56, 0.22, 0.36, 0.035, 0.06, '#234456', 0)
    box(desk, lx + 0.14, DESK + 0.54, 0.22, 0.3, 0.014, 0.035, bulb, 0)
  } else {
    // Upstairs bay 2 (Dispatch / Publishing): chart-cream & honey-oak drafting bench + chart-roll cradle + brass trim.
    box(desk, 0, DESK - 0.045, 0, 1.94, 0.09, 1.08, CREAM, 0.025)
    box(desk, 0, DESK - 0.095, 0, 1.88, 0.035, 1.02, TEAK, 0)
    box(desk, 0, DESK - 0.045, -0.545, 1.66, 0.024, 0.02, brass, 0)
    for (const s of [-1, 1]) {
      box(desk, s * 0.82, 0.39, 0.04, 0.12, 0.74, 0.84, TEAK, 0.03)
      box(desk, s * 0.83, 0.42, -0.18, 0.135, 0.38, 0.16, CREAM, 0.02)
      box(desk, s * 0.82, 0.06, 0.04, 0.18, 0.09, 0.96, SEA_MID, 0)
    }
    // Warm sand blotter + keyboard + rolled chart tube holder on left edge (unmistakably Dispatch/Publishing!)
    box(desk, 0.08, DESK + 0.005, -0.28, 1.14, 0.01, 0.4, '#c7a47c', 0)
    box(desk, 0, DESK + 0.02, -0.31, 0.85, 0.026, 0.22, '#f5efe3', 0)
    for (let k = 0; k < 3; k++) box(desk, 0, DESK + 0.036, -0.37 + k * 0.062, 0.804, 0.01, 0.044, '#5a4d41', 0)
    // Rolled nautical dispatch tubes in brass cradle on left edge
    box(desk, -0.68, DESK + 0.04, .091, 0.24, 0.06, 0.34, SEA_MID, 0)
    for (let j = 0; j < 2; j++) {
      const roll = cylinder(desk, -0.73 + j * 0.1, DESK + 0.095, .091, 0.042, 0.36, j ? '#f6ebd5' : '#e8c48d', 0.042, 10)
      roll.rotation.x = Math.PI / 2
    }
    // Cream-backed editorial display with warm brass arch stand
    const mon = group(desk, 0, 0, 0.203)
    box(mon, 0, DESK + 0.012, 0.24, 0.44, 0.024, 0.26, brass, 0)
    box(mon, 0, DESK + 0.16, 0.29, 0.07, 0.3, 0.045, brass, 0)
    box(mon, 0, DESK + 0.62, 0.22, 1.44, 0.85, 0.05, '#2b3d4a', 0.018)
    box(mon, 0, DESK + 0.62, 0.25, 1.32, 0.76, 0.018, CREAM, 0)
    box(mon, 0, DESK + 0.62, 0.264, 0.46, 0.04, 0.016, brass, 0)
    // Warm dome banker desk lamp
    const lx = -0.78
    cylinder(desk, lx, DESK + 0.018, 0.32, 0.09, 0.035, brass, 0.1, 12)
    rod(desk, [lx, DESK + 0.02, 0.32], [lx + 0.04, DESK + 0.48, 0.24], 0.015, brass)
    cylinder(desk, lx + 0.1, DESK + 0.5, 0.14, 0.06, 0.11, '#f0d8a8', 0.14, 12)
    ball(desk, lx + 0.1, DESK + 0.445, 0.14, 0.065, 0.03, 0.065, bulb)
  }

  return desk
}

/**
 * 1F Maritime Chart-Table Meeting Corner (交流角) replacing the dead blank rectangle table.
 * - Preserves plan.table footprint, plan.meeting 6 seat coords, laptop clearance (|x| >= 0.43),
 *   and cat landing spot (table.x, table.z + 2.458, DESK).
 * - Unfolds smoothly in tick() when meeting === true; lights participant pips (0..6).
 */
export function buildBayMeetingCorner(ground, world, plan, theme, own, shadowFn) {
  const { x: tx, z: tz } = plan.table
  const brass = metal(BRASS)

  // ---- 1. Pill-Shaped Woven Coastal Rug Framing the Meeting Corner (static in ground/still) ----
  const rugG = group(ground, tx, floorY + 0.005, tz)
  const pill = (yOff, w, straightLen, color) => {
    const r = w / 2
    const mid = box(rugG, 0, yOff, 0, w, 0.018, straightLen, color, 0)
    mid.castShadow = false
    for (const s of [-1, 1]) {
      const cap = cylinder(rugG, 0, yOff, s * (straightLen / 2), r, 0.018, color, r, 16)
      cap.castShadow = false
    }
  }
  const rug = theme.holiday?.rug || ['#194959', '#d8b27c', '#235e6e']
  pill(0.0, 4.95, 2.25, rug[0])
  pill(0.004, 4.62, 2.22, rug[1])
  pill(0.008, 4.44, 2.18, rug[2])
  // Subtle compass axis tick lines on rug ends
  for (const s of [-1, 1]) {
    const pip = box(rugG, 0, 0.012, s * 3.16, 0.07, 0.014, 0.34, BRASS, 0)
    pip.castShadow = false
  }

  // ---- 2. Sculpted Oval/Stadium Teak & Brass Chart Table (static base in ground/still) ----
  const tbl = group(ground, tx, floorY, tz)
  shadowFn(tbl, 0, 0.015, 0, 2.7, 6.2, 0.46)

  const tableW = 2.02
  const halfW = tableW / 2 // 1.01 (supports laptops at ±0.66, clears chairs at ±1.32)
  const straightL = 3.62 // total length = 3.62 + 2.02 = 5.64 (supports cat at z + 2.458, inside blocks 2.9!)
  const topY = DESK - 0.045

  // Sculpted stadium/oval tabletop (center block + two smooth semicircular teak endcaps)
  box(tbl, 0, topY, 0, tableW, 0.09, straightL, TEAK_LIGHT, 0.025)
  for (const s of [-1, 1]) {
    cylinder(tbl, 0, topY, s * (straightL / 2), halfW, 0.09, TEAK_LIGHT, halfW, 28)
    // Inlaid dark-teal nautical arc border on the two rounded ends
    const arc = ring(tbl, 0, DESK + 0.003, s * (straightL / 2), halfW - 0.16, 0.024, SEA_MID, Math.PI)
    arc.rotation.x = Math.PI / 2
    arc.rotation.z = s > 0 ? 0 : Math.PI
  }
  // Under-apron hull bevel & continuous brass edge trim
  box(tbl, 0, DESK - 0.105, 0, tableW - 0.18, 0.055, straightL - 0.08, SEA_DARK, 0.02)
  for (const s of [-1, 1]) {
    cylinder(tbl, 0, DESK - 0.105, s * (straightL / 2), halfW - 0.09, 0.055, SEA_DARK, halfW - 0.12, 24)
    box(tbl, s * (halfW - 0.005), DESK - 0.045, 0, 0.025, 0.032, straightL, brass, 0)
  }

  // Twin sculpted maritime keel-pedestal legs + brass stretcher tie-rod (replaces plain 4 metal sticks)
  for (const s of [-1, 1]) {
    const pz = s * 1.62
    cylinder(tbl, 0, 0.045, pz, 0.56, 0.09, SEA_DARK, 0.64, 20)
    cylinder(tbl, 0, 0.1, pz, 0.44, 0.04, brass, 0.48, 20)
    cylinder(tbl, 0, 0.44, pz, 0.24, 0.68, SEA_MID, 0.34, 18)
    // Fluted vertical teak ribs on pedestal
    for (let k = 0; k < 4; k++) {
      const a = (k * TAU) / 4 + Math.PI / 4
      box(tbl, Math.cos(a) * 0.27, 0.44, pz + Math.sin(a) * 0.27, 0.06, 0.62, 0.06, TEAK, 0.015).rotation.y = a
    }
  }
  rod(tbl, [0, 0.28, -1.55], [0, 0.28, 1.55], 0.045, brass)

  // Recessed central chart-well bezel (fits strictly inside x ∈ [-0.39, +0.39], z ∈ [-0.84, +0.84]
  // so it is 100% clear of all 6 laptops!)
  const wellMat = new T.MeshStandardMaterial({
    map: makeChartTexture(false),
    roughness: 0.42,
    metalness: 0.08,
  })
  own.push(wellMat)
  box(tbl, 0, DESK + 0.002, 0, 0.78, 0.012, 1.68, brass, 0.004)
  const wellPlane = mesh(tbl, new T.PlaneGeometry(0.7, 1.58), wellMat, 0, DESK + 0.01, 0)
  wellPlane.rotation.x = -Math.PI / 2
  wellPlane.castShadow = false

  // ---- 3. Dynamic Unfolding Chart Craft Mechanism (lives in world, animated in tick) ----
  const mech = group(world, tx, floorY + DESK, tz)

  // Two curved teak-and-brass deck shutter leaves that slide apart along ±Z when meeting === true!
  // Width 0.72 (x ∈ [-0.36, +0.36]) guarantees ZERO collision with laptops at |x| >= 0.43!
  const makeLeaf = (side) => {
    const lf = group(mech, 0, 0.018, side * 0.41)
    box(lf, 0, 0, 0, 0.72, 0.024, 0.8, TEAK_LIGHT, 0.008)
    box(lf, 0, 0.013, -side * 0.385, 0.7, 0.008, 0.028, brass, 0)
    // Half-compass brass inlay at meeting seam
    const halfArc = ring(lf, 0, 0.015, -side * 0.39, 0.16, 0.016, brass, Math.PI)
    halfArc.rotation.x = Math.PI / 2
    halfArc.rotation.z = side > 0 ? 0 : Math.PI
    // Subtle engraved teak grip notch at outer end
    box(lf, 0, 0.013, side * 0.24, 0.22, 0.008, 0.036, SEA_DARK, 0.004)
    bake(lf)
    return lf
  }
  const leafNorth = makeLeaf(-1)
  const leafSouth = makeLeaf(1)

  // Center rising illuminated nautical sea-chart hologram/glass plate + rotating brass compass ring
  const core = group(mech, 0, 0.006, 0)
  core.visible = false
  const glowTex = makeChartTexture(true)
  own.push(glowTex)
  const glowMat = new T.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0,
    ...addLight,
    depthWrite: false,
    toneMapped: false,
  })
  own.push(glowMat)
  const chartGlow = mesh(core, new T.PlaneGeometry(0.68, 1.42), glowMat, 0, 0.045, 0)
  chartGlow.rotation.x = -Math.PI / 2
  chartGlow.castShadow = chartGlow.receiveShadow = false
  chartGlow.renderOrder = 3

  // Sculpted low brass compass bezel + gently rotating compass needle + miniature island relief
  const compassRig = group(core, 0, 0.048, 0)
  const cRing = ring(compassRig, 0, 0, 0, 0.31, 0.018, brass, TAU)
  cRing.rotation.x = Math.PI / 2
  const innerRing = ring(compassRig, 0, 0.012, 0, 0.21, 0.01, lit('#94f5ea'), TAU)
  innerRing.rotation.x = Math.PI / 2
  // Miniature translucent sea-island relief pin in the center
  const relief = cylinder(compassRig, 0, 0.025, 0, 0.05, 0.05, lit('#ffdf9c'), 0.12, 7)
  relief.castShadow = false
  bake(compassRig, false)

  // Rotating brass compass needle (separate child so only it spins)
  const needle = group(core, 0, 0.068, 0)
  box(needle, 0, 0, -0.1, 0.028, 0.012, 0.22, lit('#ff9e66'), 0.003)
  box(needle, 0, 0, 0.1, 0.028, 0.012, 0.22, lit('#8af2e4'), 0.003)
  bake(needle, false)

  // 6 participant indicator pips batched in one InstancedMesh (saves 5 draw calls).
  const pipCoords = [
    [-0.58, -1.35],
    [-0.58, 0.0],
    [0.58, 0.0],
    [0.58, -1.35],
    [-0.58, 1.35],
    [0.58, 1.35],
  ]
  const pipGeo = new T.CylinderGeometry(0.055, 0.065, 0.024, 10)
  const pipMat = new T.MeshBasicMaterial({ color: '#7af0df', transparent: true, opacity: 0, toneMapped: false })
  own.push(pipMat)
  const pips = new T.InstancedMesh(pipGeo, pipMat, pipCoords.length)
  pips.castShadow = pips.receiveShadow = false
  pips.frustumCulled = false
  pips.visible = false
  pips.count = 0
  mech.add(pips)
  const pipMat4 = new T.Matrix4()
  const pipPos = new T.Vector3()
  const pipQuat = new T.Quaternion()
  const pipScale = new T.Vector3()

  // State tracked smoothly in tick()
  let meetingTarget = false
  let participantCount = 0
  let openLevel = 0
  let initialized = false
  let lastT = -1

  function applyChartVisuals(k, t) {
    // Ease out cubic for smooth mechanical glide
    const ease = 1 - Math.pow(1 - k, 3)
    // Leaves slide cleanly along ±Z from ±0.41 to ±1.21 (staying clear of laptops at |x| >= 0.43 & cat at +2.458)
    const slide = 0.41 + ease * 0.8
    leafNorth.position.z = -slide
    leafSouth.position.z = slide
    // Subtle tuck-down as they slide so they rest sleekly flush
    const leafY = 0.018 - ease * 0.004
    leafNorth.position.y = leafY
    leafSouth.position.y = leafY

    const active = k > 0.02
    core.visible = active
    if (active) {
      core.position.y = 0.004 + ease * 0.068
      const pulse = 0.88 + 0.12 * Math.sin(t * 2.2)
      const partBoost = 0.72 + Math.min(6, participantCount) * 0.06
      glowMat.opacity = Math.min(0.92, ease * 0.78 * pulse * partBoost)
      needle.rotation.y = t * 0.65 + Math.sin(t * 1.4) * 0.22
      pipMat.opacity = ease * 0.9 * (0.85 + 0.15 * Math.sin(t * 2.6))
    }

    const activePips = meetingTarget ? Math.max(0, Math.min(6, participantCount)) : 0
    const showPips = active && activePips > 0
    pips.visible = showPips
    if (showPips) {
      pips.count = activePips
      pipScale.setScalar(0.85 + 0.18 * ease)
      for (let i = 0; i < activePips; i++) {
        const [px, pz] = pipCoords[i]
        pipPos.set(px, 0.016, pz)
        pipMat4.compose(pipPos, pipQuat, pipScale)
        pips.setMatrixAt(i, pipMat4)
      }
      pips.instanceMatrix.needsUpdate = true
    }
  }

  applyChartVisuals(0, 0)

  return {
    setMeeting(meeting, participants, immediate = false) {
      const nextMeet = Boolean(meeting)
      const nextCount = Math.max(0, Math.min(6, Math.floor(Number(participants) || 0)))
      if (initialized && nextMeet === meetingTarget && nextCount === participantCount) return
      meetingTarget = nextMeet
      participantCount = nextCount
      if (!initialized || immediate) {
        initialized = true
        openLevel = meetingTarget ? 1 : 0
        applyChartVisuals(openLevel, Math.max(0, lastT))
      }
    },
    tick(t) {
      const dt = lastT < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastT))
      lastT = t
      const target = meetingTarget ? 1 : 0
      if (Math.abs(target - openLevel) > 0.002) {
        const rate = dt ? 1 - Math.exp(-dt * 5.2) : 1
        openLevel += (target - openLevel) * rate
        if (Math.abs(target - openLevel) <= 0.002) openLevel = target
      }
      if (openLevel > 0.002 || target !== openLevel) {
        applyChartVisuals(openLevel, t)
      }
    },
  }
}
