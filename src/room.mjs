import { SEATS } from './templates.mjs'
import { house, decks } from './house.mjs'
import { rigging } from './perks/rigging.mjs'
// Tide studio, cut away at the front and right.
import * as T from '../assets/vendor/three.mjs'
import { geo, group, mesh, box, ball, cylinder, rod, bake, lamplight, metal, lit } from './geometry.mjs'
import { DESK, SEAT, floorY, RISE, ALCOVE, TOP } from './plan.mjs'
import { cabin, cabins, candelabra } from './bay-cabin.mjs'
import { screenMaterial, frameOf, broadcast } from './screens.mjs'
import { harbor, podChair } from './harbor.mjs'
import {
  buildBayArchitecture,
  buildBayZoneFloors,
  classifyBayDesks,
  buildBayDesk,
  buildBayMeetingCorner,
} from './bay-env-interior.mjs'
import { shared } from './still.mjs'
import { studio as fixtures } from './bay-studio.mjs'
import { lettering, enamel } from './bay-lettering.mjs'
import { surfaces } from './bay-sight.mjs'
export { TOP }
export const FRONT = 3.3

function texture(fn, w = 256, h = 256) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  fn(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
// Chairs and laptops move among people, and are shaded by them.
const movers = new Map()
function moving(m) {
  if (!m.isMeshStandardMaterial) return m
  if (!movers.has(m)) movers.set(m, shared(m))
  return movers.get(m)
}
const noise = (n) => {
  const s = Math.sin(n * 91.7) * 43758.5
  return s - Math.floor(s)
}
const shade = texture((g) => {
  const a = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  a.addColorStop(0, 'rgba(24,18,16,.8)')
  a.addColorStop(0.5, 'rgba(28,22,20,.36)')
  a.addColorStop(1, 'rgba(28,22,20,0)')
  g.fillStyle = a
  g.fillRect(0, 0, 256, 256)
})
export function shadow(p, x, y, z, w, d, o = 0.5) {
  // One material for all of them. How dark is written into the corners.
  const m = geo(
    'shade',
    () =>
      new T.MeshBasicMaterial({ map: shade, transparent: true, vertexColors: true, depthWrite: false }),
  )
  const sheet = geo('shade' + o, () => {
    const g = new T.PlaneGeometry(1, 1)
    g.setAttribute(
      'color',
      new T.Float32BufferAttribute(
        [0, 1, 2, 3].flatMap(() => [1, 1, 1, o]),
        4,
      ),
    )
    return g
  })
  const a = mesh(p, sheet, m, x, y, z)
  a.renderOrder = 1
  a.rotation.x = -Math.PI / 2
  a.scale.set(w, d, 1)
  return a
}

// A small picture above the monitor, so a screen reads from every angle.
const frame = new T.MeshBasicMaterial({
  map: texture(
    (g, w, h) => {
      g.fillStyle = '#1d2024'
      g.beginPath()
      g.roundRect(8, 8, w - 16, h - 46, 20)
      g.fill()
      g.beginPath()
      g.moveTo(w / 2 - 20, h - 40)
      g.lineTo(w / 2 + 20, h - 40)
      g.lineTo(w / 2, h - 12)
      g.fill()
    },
    512,
    320,
  ),
  transparent: true,
  toneMapped: false,
})

const tile = (fn) => {
  const t = texture(fn, 512, 512)
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
// One tile covers four units: long boards with staggered joints and quiet grain.
const boards = (tones) =>
  tile((g, w, h) => {
    const rows = 8,
      d = h / rows
    for (let i = 0; i < rows; i++) {
      const joint = noise(i + 2) * w
      for (const [k, x] of [joint - w, joint].entries()) {
        g.fillStyle = tones[Math.floor(noise(i * 7 + (k ? 1 : 1)) * tones.length)]
        g.fillRect(x, i * d, w, d)
      }
      g.globalAlpha = 0.09
      for (let n = 0; n < 7; n++) {
        g.fillStyle = n % 2 ? '#20140c' : '#fff3e2'
        g.fillRect(0, i * d + noise(i * 13 + n) * d, w, 1 + noise(n + i) * 2)
      }
      g.globalAlpha = 0.42
      g.fillStyle = '#1c120b'
      g.fillRect(0, i * d, w, 1.6)
      g.fillRect(joint, i * d, 2, d)
      g.globalAlpha = 1
    }
  })
export function office(parent, plan, theme, stages) {
  const holiday = plan.studio && cabins[theme.festival]
  if (holiday) theme = { ...theme, ...holiday, holiday }
  const { width: W, depth: D, edge, narrow, stairs } = plan,
    back = -D / 2,
    left = -W / 2,
    R = W / 2,
    F = D / 2,
    bar = edge - ALCOVE
  // Whatever never moves goes under `still` and ends up as one mesh per material.
  const world = group(parent),
    still = group(world),
    shell = group(still),
    ground = group(still),
    lamps = []
  const { steel, trim, accent } = theme
  const own = []
  const surface = (map, roughness = 0.8) => {
    const m = new T.MeshStandardMaterial({ map, roughness })
    own.push(m)
    return m
  }
  const wood = surface(boards(theme.floor), 0.58),
    indoors = [wood]
  function sheet(x, y, z, w, h, material, { turn = 0, flat = false, unit = 4, seed = 0 } = {}) {
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * w) / unit + seed, (uv.getY(i) * h) / unit)
    const m = mesh(shell, g, material, x, y, z)
    if (flat) m.rotation.x = -Math.PI / 2
    else m.rotation.y = turn
    return m
  }

  // ---- Baked light -------------------------------------------------------
  // Soft additive pools stand in for dozens of small lamps, and dark ramps for
  // the contact shadow where walls, floors and furniture meet.
  const { light: mood } = theme
  // Lamplight multiplies what it falls on, as real light does. Added on top, it
  // turns white rugs and snow into glowing stickers.
  const cream = new T.Color('#ffd894')
  const bright = (material, { glow, pool }) =>
    material.color
      .set(glow)
      .lerp(cream, 0.5)
      .multiplyScalar(pool * 0.95)
  const lamplit = () => {
    const m = new T.MeshBasicMaterial({
      map: glowMap,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      fog: false,
      toneMapped: false,
    })
    own.push(m)
    bright(m, mood)
    return m
  }
  const glowMap = texture((g) => {
    // A long, even falloff on black: black adds nothing.
    const a = g.createRadialGradient(128, 128, 0, 128, 128, 127)
    for (let i = 0; i <= 16; i++) {
      const r = i / 16,
        v = Math.round((255 * (Math.exp(-3.2 * r * r) - Math.exp(-3.2))) / (1 - Math.exp(-3.2)))
      a.addColorStop(r, `rgb(${v},${v},${v})`)
    }
    g.fillStyle = '#000'
    g.fillRect(0, 0, 256, 256)
    g.fillStyle = a
    g.fillRect(0, 0, 256, 256)
  })
  const warm = lamplit()
  const glowSheet = (p, x, y, z, w, h, k = 1, material = warm) => {
    const g = new T.PlaneGeometry(w, h)
    g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(k), 3))
    const m = mesh(p, g, material, x, y, z)
    m.renderOrder = 2
    return m
  }
  const flat = (p, material, x, y, z, w, d) => {
    const m = mesh(p, new T.PlaneGeometry(w, d), material, x, y, z)
    m.rotation.x = -Math.PI / 2
    m.renderOrder = 1
    return m
  }
  const glowFlat = (p, x, y, z, w, d, k, material) => {
    const m = glowSheet(p, x, y, z, w, d, k, material)
    m.rotation.x = -Math.PI / 2
    return m
  }
  // Indoors light lands twice, which lets a dark floor glow without ever
  // washing out what is already bright.
  const lightPool = (x, y, z, r, k = 1) => {
    glowFlat(shell, x, y, z, r * 2, r * 1.7, k)
    glowFlat(shell, x, y + 0.001, z, r * 2, r * 1.7, k)
  }
  // A fan of light on the wall behind a lamp.
  const wash = (x, y, z, w, h) => {
    // Light stops where the wall does.
    const from = Math.max(left + 0.3, x - w / 2),
      to = Math.min(R - 0.05, x + w / 2)
    const m = glowSheet(shell, (from + to) / 2, y, z, to - from, h, 0.62),
      uv = m.geometry.attributes.uv
    for (let i = 0; i < 4; i++) uv.setX(i, ((uv.getX(i) ? to : from) - x) / w + 0.5)
  }
  const ramp = new T.MeshBasicMaterial({
    map: texture((g) => {
      const a = g.createLinearGradient(0, 0, 0, 256)
      a.addColorStop(0, 'rgba(16,10,8,.72)')
      a.addColorStop(0.3, 'rgba(16,10,8,.3)')
      a.addColorStop(1, 'rgba(16,10,8,0)')
      g.fillStyle = a
      g.fillRect(0, 0, 256, 256)
    }),
    transparent: true,
    opacity: mood.ao,
    depthWrite: false,
  })
  own.push(ramp)
  /** Dark along one edge of the floor, fading over `reach`. */
  function crease(x, y, z, length, reach, turn = 0) {
    const a = group(shell, x, y, z)
    a.rotation.y = turn
    flat(a, ramp, 0, 0, reach / 2, length, reach)
  }
  /** The same on a wall. `roll` picks the dark edge: 0 top, PI bottom, PI / 2 left. */
  function corner(x, y, z, w, h, roll) {
    const side = roll === Math.PI / 2
    mesh(shell, new T.PlaneGeometry(side ? h : w, side ? w : h), ramp, x, y, z).rotation.z = roll
  }

  // ---- Shell -------------------------------------------------------------
  box(shell, 0, -0.17, 0, W, 0.4, D, theme.slab, 0.03)
  sheet(0, floorY - 0.004, (bar + F) / 2, W, F - bar, wood, { flat: true })
  sheet(0, RISE + floorY - 0.004, (back + edge) / 2, W, edge - back, wood, { flat: true, seed: 0.37 })
  box(shell, 0, RISE / 2 - 0.1, (back + bar) / 2, W, RISE - 0.1, bar - back, theme.dado, 0)
  box(shell, 0, RISE - 0.08, (back + edge) / 2, W, 0.36, edge - back, theme.top, 0.02)
  const upper = RISE + 2
  const bayArch = buildBayArchitecture(shell, plan, theme, own, { TOP, FRONT })
  // Record the curved greenhouse, its plants and the overhanging eaves before baking.
  const shorelineMask = surfaces(shell)
  const {bayW:bay,signX}=bayArch
  const battens = (...a) => {
    const m = surface(...a)
    indoors.push(m)
    return m
  }
  // Timber battens along the back of the ground floor.
  sheet(
    0,
    RISE / 2 - 0.1,
    bar + 0.01,
    W - 0.4,
    RISE - 0.3,
    battens(
      tile((g, w, h) => {
        g.fillStyle = theme.top
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 32; i++) {
          g.fillStyle = 'rgba(20,12,6,.55)'
          g.fillRect((i * w) / 32, 0, 4, h)
          g.fillStyle = noise(i) > 0.5 ? 'rgba(255,240,215,.1)' : 'rgba(40,24,10,.12)'
          g.fillRect((i * w) / 32 + 4, 0, w / 32 - 4, h)
        }
      }),
      0.7,
    ),
  )
  for (const [y, z] of [
    [floorY, bar + 0.05],
    [RISE + floorY, back + 0.3],
  ])
    box(shell, 0, y + 0.1, z, W - 0.4, 0.2, 0.06, trim, 0.01)

  // Where surfaces meet.
  const low = floorY + 0.004,
    high = RISE + floorY + 0.004
  crease(0, low, bar + 0.02, W, 2.7)
  crease(left + 0.24, low, (bar + F) / 2, F - bar, 1.1, Math.PI / 2)
  crease(0, high, back + 0.26, W, 1.6)
  crease(left + 0.24, high, (back + edge) / 2, edge - back, 1.3, Math.PI / 2)
  corner(0, RISE - 0.8, bar + 0.03, W, 1.1, 0)
  corner(0, RISE + 0.75, back + 0.275, W, 1.3, Math.PI)
  corner(left + 0.95, RISE + 2, back + 0.275, 1.4, 4, Math.PI / 2)
  corner(left + 0.95, RISE / 2, bar + 0.03, 1.4, RISE - 0.4, Math.PI / 2)
  shadow(shell, stairs.x, low + 0.004, edge + 1.7, 3.6, 5.2, 0.62)
  // Small enamel deck plates keep the device assignment visible even at a distance.
  const signs = lettering(world, own)
  const floorSigns = [], plates=[]
  if(plan.zoned){
    // The 1F plate stops short of the cafe footbridge (bay-town.mjs coffee()), which would otherwise cross it.
    for(const [caption,h,z,accent] of [[decks[0].plate,.115,F+.58,'#ffcc87'],[decks[1].plate,RISE+.055,edge+.42,'#79f5d7']]){
      const tag=signs.add(left+(h<1?(plan.square?6.45:narrow?4.9:8.65):2.26),h,z,2.82,.876,-.34,enamel(caption,accent))
      plates.push({tag,accent,caption})
      floorSigns.push(tag.corners)
    }
  }
  // The studio sign sits on the middle bay, over a low credenza.
  const span = Math.min(3.7, bay - 0.6)
  const nameSign = signs.add(signX, upper + 0.55, back + 0.34, span, span*.39, 0,
    (g, w, h) => {
      g.fillStyle = theme.dark ? '#184357' : '#f7ecda'
      g.fillRect(-2,-2,w+4,h+4)
      g.strokeStyle = '#ce9d61'
      g.lineWidth = h*.036
      g.strokeRect(w*.014,h*.04,w*.972,h*.92)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = theme.dark ? '#f7e5c2' : theme.sign
      g.shadowColor = theme.dark ? '#ffb85c' : 'transparent'
      g.shadowBlur = theme.dark ? h*.16 : 0
      g.font = '800 '+Math.min(h*.69,w*.26)+'px "Helvetica Neue", Arial, sans-serif'
      g.letterSpacing = w*.032+'px'
      g.fillText(house.wall, w * .516, h * .54, w*.89)
    },
  )
  floorSigns.push(nameSign.corners)

  /** Bake a template into one mesh that is drawn in many places. */
  function many(template, count) {
    bake(template)
    const [{ geometry, material }] = template.children.filter((o) => o.isMesh)
    const all = new T.InstancedMesh(geometry, moving(material), count)
    all.castShadow = all.receiveShadow = !!material.isMeshStandardMaterial
    all.frustumCulled = false
    world.add(all)
    return all
  }

  // ---- Joinery -----------------------------------------------------------
  const spines = [theme.counter, theme.cabinet, accent, theme.sofa[0], theme.dado, theme.leaf[2]]
  function books(p, x, y, z, n, k = 1) {
    for (let i = 0; i < n; i++) {
      const h = (0.3 + 0.12 * noise(i + n)) * k
      box(
        p,
        x + i * 0.085 * k,
        y + h / 2,
        z,
        0.07 * k,
        h,
        0.24 * k,
        spines[(i * 5 + n) % spines.length],
        0,
      )
    }
  }
  const bulb = lit(holiday?.bulb || (theme.evening ? '#ffd48a' : '#ffe9c2'))
  const rig = rigging(theme,bulb,holiday && theme.festival === 'halloween' ? candelabra : null)
  function plant(x, y, z, k = 1) {
    const a = group(ground, x, floorY + y, z)
    a.scale.setScalar(k)
    shadow(a, 0, 0.012, 0, 1.3, 1.1, 0.5)
    cylinder(a, 0, 0.27, 0, 0.32, 0.54, theme.pot, 0.25, 20)
    cylinder(a, 0, 0.535, 0, 0.28, 0.02, '#3b2a20')
    rig.plant(x,floorY+y,z,k)
  }
  function sprig(p, x, y, z) {
    box(p, x, y + 0.08, z, 0.17, 0.16, 0.17, theme.pot, 0.02)
    for (let j = 0; j < 6; j++) {
      const l = ball(
        p,
        x + Math.sin(j) * 0.07,
        y + 0.25,
        z + Math.cos(j) * 0.07,
        0.03,
        0.14,
        0.03,
        theme.leaf[j % 4],
      )
      l.rotation.set(Math.cos(j) * 0.5, 0, -Math.sin(j) * 0.5)
    }
  }
  function credenza(p, x, y, z, w, h = 0.85) {
    const a = group(p, x, y, z)
    shadow(a, 0, 0.012, 0.1, w * 1.2, 1.3, 0.45)
    box(a, 0, h / 2 + 0.08, 0, w, h - 0.16, 0.6, theme.top, 0.015)
    box(a, 0, h + 0.02, 0, w + 0.06, 0.05, 0.66, theme.counter, 0.01)
    const doors = Math.round(w / 0.75)
    for (let i = 1; i < doors; i++)
      box(a, (i / doors - 0.5) * w, h / 2 + 0.08, 0.301, 0.018, h - 0.22, 0.01, steel, 0)
    for (const d of [-1, 1]) box(a, d * (w / 2 - 0.12), 0.05, 0, 0.05, 0.12, 0.5, steel, 0)
    return a
  }
  /** Solid top on two black steel frames. */
  function table(p, x, y, z, w, d, h = DESK, top = theme.top) {
    const a = group(p, x, y, z)
    shadow(a, 0, 0.012, 0, w * 1.22, d * 1.4, 0.42)
    box(a, 0, h - 0.04, 0, w, 0.08, d, top, 0.012)
    const along = d > w
    for (const s of [-1, 1]) {
      const frameAt = group(a, along ? 0 : s * (w / 2 - 0.14), 0, along ? s * (d / 2 - 0.3) : 0)
      if (along) frameAt.rotation.y = Math.PI / 2
      const span = (along ? w : d) - 0.16
      for (const q of [-1, 1])
        box(frameAt, 0, (h - 0.08) / 2, (q * span) / 2, 0.06, h - 0.08, 0.06, steel, 0)
      box(frameAt, 0, h - 0.11, 0, 0.06, 0.06, span, steel, 0)
      box(frameAt, 0, 0.03, 0, 0.06, 0.05, span, steel, 0)
    }
    return a
  }

  // Railing: slim posts, a flat handrail and clear glass.
  const glass = geo(
    'glass',
    () =>
      new T.MeshBasicMaterial({ color: '#cfe0e2', transparent: true, opacity: 0.16, depthWrite: false }),
  )
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      n = Math.max(1, Math.round(len / 2))
    const g = group(ground, (x0 + x1) / 2, RISE + floorY, (z0 + z1) / 2)
    g.rotation.y = Math.atan2(z0 - z1, x1 - x0)
    box(g, 0, 0.96, 0, len, 0.05, 0.09, theme.top, 0.01)
    for (let i = 0; i <= n; i++) box(g, (i / n - 0.5) * len, 0.47, 0, 0.04, 0.96, 0.04, steel, 0)
    mesh(g, new T.PlaneGeometry(len, 0.72), glass, 0, 0.5, 0)
  }
  rail(left + 0.3, edge - 0.1, stairs.x - 1.2, edge - 0.1)
  rail(stairs.x + 1.2, edge - 0.1, R - 0.08, edge - 0.1)
  rail(R - 0.08, edge - 0.1, R - 0.08, back + 0.3)

  // ---- Coffee bar ---------------------------------------------------------
  const kx = plan.kitchen.x
  const counter = group(ground, kx, floorY, plan.kitchen.z)
  shadow(counter, 0, 0.012, 0.1, 5.4, 2.2, 0.5)
  box(counter, 0, 0.56, 0, 4.5, 1.04, 0.9, theme.cabinet, 0.025)
  // Rhythmic marine wainscoting slats (18 wider fluted ribs save triangles while reading cleaner than 30 thin strips)
  for (let i = 0; i < 18; i++)
    box(counter, -2.125 + i * 0.25, 0.57, 0.458, 0.08, 0.92, 0.032, theme.cabinet, 0)
  box(counter, 0, 1.075, 0.46, 4.54, 0.032, 0.04, metal(accent), 0)
  box(counter, 0, 1.12, 0.03, 4.62, 0.085, 1.02, theme.counter, 0.024)
  box(counter, 0, 0.06, 0.02, 4.44, 0.1, 0.86, steel, 0)
  const chrome = metal('#c9ccd0')
  const brassBar = metal('#d89b4a')
  if (!holiday) {
    // Refined dual-group espresso bar machine: rounded stainless hood, cup rail, dual pressure gauges & drip tray
    const machine = group(counter, -0.3, 1.16, 0)
    box(machine, 0, 0.075, 0.04, 1.38, 0.13, 0.74, chrome, 0.022)
    box(machine, 0, 0.145, 0.24, 1.24, 0.018, 0.26, steel, 0)
    box(machine, 0, 0.36, -0.22, 1.28, 0.48, 0.28, chrome, 0.025)
    box(machine, 0, 0.44, -0.04, 1.36, 0.36, 0.58, metal(steel), 0.042)
    box(machine, 0, 0.64, -0.04, 1.4, 0.055, 0.62, metal(accent), 0.02)
    // Brass cup-warmer guard rail around top
    for (const s of [-1, 1]) rod(machine, [s * 0.64, 0.72, -0.3], [s * 0.64, 0.72, 0.2], 0.014, brassBar)
    rod(machine, [-0.64, 0.72, -0.3], [0.64, 0.72, -0.3], 0.014, brassBar)
    // Pressure dial + dual brew groups & angled portafilters
    cylinder(machine, 0, 0.46, 0.255, 0.065, 0.024, '#f4efe6', 0.065, 12).rotation.x = Math.PI / 2
    for (const d of [-0.36, 0.36]) {
      cylinder(machine, d, 0.27, 0.14, 0.085, 0.095, chrome, 0.085, 10)
      rod(machine, [d, 0.25, 0.16], [d, 0.2, 0.46], 0.028, '#2b1e16')
      cylinder(machine, d, 0.19, 0.14, 0.055, 0.08, '#f4efe6', 0.045, 10)
    }
    for (let i = 0; i < 4; i++)
      cylinder(machine, -0.39 + i * 0.26, 0.72, -0.06, 0.065, 0.11, i % 2 ? '#f4efe6' : accent, 0.055, 8)
    const grinder = group(counter, 0.78, 1.16, -0.05)
    box(grinder, 0, 0.18, 0, 0.26, 0.36, 0.32, metal(steel), 0.03)
    cylinder(grinder, 0, 0.5, 0, 0.17, 0.3, '#5b3a26', 0.1, 10)
    cylinder(grinder, 0, 0.66, 0, 0.18, 0.03, metal(steel), 0.18, 10)
    sprig(counter, 1.5, 1.16, -0.1)
    for (let i = 0; i < 3; i++)
      cylinder(
        counter,
        1.85 + (i % 2) * 0.16,
        1.24,
        0.15 - i * 0.1,
        0.055,
        0.16,
        ['#6f4a2f', '#33463a', '#8d8474'][i],
        0.055,
        8,
      )
    for (const y of [2.05, 2.75]) {
      box(ground, kx, y, bar + 0.24, 3.4, 0.06, 0.34, theme.top, 0.015)
      for (const d of [-1.5, 1.5]) box(ground, kx + d, y - 0.12, bar + 0.18, 0.04, 0.2, 0.26, steel, 0)
      for (let i = 0; i < 13; i++) {
        const x = kx - 1.44 + i * 0.24
        if (y < 2.5) cylinder(ground, x, y + 0.11, bar + 0.24, 0.07, 0.15, i % 4 ? '#efe9de' : accent, 0.06, 8)
        else
          cylinder(
            ground,
            x,
            y + 0.16,
            bar + 0.24,
            0.05,
            0.22 + noise(i) * 0.12,
            ['#6f4a2f', '#33463a', '#a98a5d', '#59626b'][i % 4],
            0.055,
            8,
          )
      }
    }
  }
  for (const d of [-1.6, 0, 1.6]) {
    rig.light(kx + d, RISE - 0.25, edge - 0.55)
    glowFlat(shell, kx + d, floorY + 1.17, plan.kitchen.z + 0.05, 1.7, 1, 0.48)
    lamps.push({ x: kx + d, y: 2.9, z: edge - 0.55, reach: 4.2, power: 2.1 })
    lightPool(kx + d, low + 0.006, edge + 0.35, 1.3, 0.38)
    wash(kx + d, 2.35, bar + 0.05, 2.4, 2.6)
  }

  // ---- Record player, cabinet games, front door ----------------------------
  const deck = plan.turntable
  const hifi = credenza(ground, deck.x, floorY, bar + 0.42, 1.9)
  box(hifi, 0, 0.96, 0.02, 0.62, 0.1, 0.46, '#1b1c1e', 0.02)
  rod(hifi, [0.24, 1.05, -0.12], [0.1, 1.05, 0.12], 0.012, chrome)
  for (const d of [-1, 1]) {
    box(hifi, d * 0.68, 1.2, 0, 0.36, 0.58, 0.36, '#26282b', 0.02)
    for (const [y, r] of [
      [1.1, 0.12],
      [1.34, 0.065],
    ]) {
      const cone = cylinder(hifi, d * 0.68, y, 0.185, r, 0.02, '#0f1011', r, 24)
      cone.rotation.x = Math.PI / 2
      const cap = cylinder(hifi, d * 0.68, y, 0.198, r * 0.4, 0.02, metal(accent), r * 0.4, 20)
      cap.rotation.x = Math.PI / 2
    }
  }
  const record = group(world, deck.x - 0.06, floorY + 1.03, bar + 0.44)
  cylinder(record, 0, 0, 0, 0.2, 0.014, '#101113', 0.2, 32)
  cylinder(record, 0, 0.009, 0, 0.07, 0.006, accent, 0.07, 24)
  box(record, 0.12, 0.009, 0, 0.09, 0.004, 0.012, '#5a5d62', 0)
  bake(record)

  const arcade = group(ground, plan.arcade.x, floorY, bar + 0.62)
  shadow(arcade, 0, 0.012, 0.1, 1.8, 1.5, 0.5)
  box(arcade, 0, 0.52, 0, 1.05, 1.04, 0.85, '#202328', 0.02)
  box(arcade, 0, 1.5, -0.18, 1.05, 1.4, 0.5, '#202328', 0.02)
  box(arcade, 0, 1.07, 0.34, 1.02, 0.07, 0.46, theme.top, 0.01)
  box(arcade, 0, 2.24, -0.02, 1.08, 0.26, 0.74, '#202328', 0.02)
  box(arcade, 0, 2.24, 0.36, 0.86, 0.13, 0.02, bulb, 0)
  rod(arcade, [-0.25, 1.1, 0.38], [-0.25, 1.28, 0.38], 0.022, chrome)
  ball(arcade, -0.25, 1.3, 0.38, 0.06, 0.06, 0.06, '#a63b2d')
  for (let k = 0; k < 3; k++)
    cylinder(arcade, 0.08 + k * 0.14, 1.12, 0.38, 0.045, 0.04, ['#c9a25f', '#e9e3d8', '#a63b2d'][k])

  const doorX = plan.door.x
  box(shell, doorX, 1.5, bar + 0.05, 1.8, 2.9, 0.14, steel, 0.01)
  for (const [x, y] of [
    [-0.4, 0.8],
    [0.4, 0.8],
    [-0.4, 2.1],
    [0.4, 2.1],
  ])
    box(shell, doorX + x, y, bar + 0.13, 0.66, 1.12, 0.03, theme.dark ? '#7a6a55' : '#b9c4c6', 0)
  box(shell, doorX + 0.02, 1.4, bar + 0.2, 0.05, 0.5, 0.06, metal(accent), 0)
  if (!narrow)
    for (const x of plan.storage) {
      const unit = credenza(ground, x, floorY, bar + 0.4, 2.3)
      books(unit, -0.95, 0.87, 0, 9)
      sprig(unit, 0.75, 0.87, 0)
    }
  const lobby = credenza(ground, signX, RISE + floorY, back + 0.66, Math.min(3.4, bay - 1))
  books(lobby, -0.3, 0.87, 0, 8)
  sprig(lobby, 0.9, 0.87, 0)
  sprig(lobby, -1.05, 0.87, 0)

  // ---- Desks --------------------------------------------------------------
  // Every monitor, laptop and the arcade in one mesh. Changing the picture on one
  // of them moves four texture corners.
  const screens = []
  const addScreen = (p, x, y, z, w, h, back = true) => {
    const m = mesh(
      p,
      geo('screen' + w, () => new T.PlaneGeometry(w, h)),
      screenMaterial,
      x,
      y,
      z,
    )
    if (back) m.rotation.y = Math.PI
    m.userData.loose = true
    screens.push({ m, channel: '' })
  }
  const bayZones = classifyBayDesks(plan).deskZones
  buildBayZoneFloors(ground, plan, holiday?.rug)
  for (const [deskIdx, s] of plan.desks.entries()) {
    const spot = group(ground, s.x, floorY + s.y, s.z)
    spot.rotation.y = s.yaw
    const lampAt = -0.78
    const desk = buildBayDesk(spot, bayZones[deskIdx], theme, bulb, shadow)
    glowFlat(desk, lampAt + 0.32, DESK + 0.012, -0.05, 1.5, 1.05, 0.22)
    lightPool(s.x, floorY + s.y + 0.008, s.z, 1.9, 0.14)
    const face = group(world, s.x, floorY + s.y, s.z)
    face.rotation.y = s.yaw
    addScreen(face, 0, DESK + 0.629, 1.255, 1.36, 0.765)
    const [lx, lz] = [lampAt + 0.14, 0.96]
    lamps.push({
      x: s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw),
      y: floorY + s.y + DESK + 0.45,
      z: s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw),
      reach: 1.5,
      power: 0.34,
    })
  }

  // ---- Long table and lounges ---------------------------------------------
  const rug = (x, z, w, d, y = 0) => {
    box(ground, x, floorY + y + 0.004, z, w, 0.02, d, theme.rug[0], 0.004)
    box(ground, x, floorY + y + 0.007, z, w - 0.3, 0.02, d - 0.3, theme.rug[1], 0.004)
    box(ground, x, floorY + y + 0.01, z, w - 0.42, 0.02, d - 0.42, theme.rug[0], 0.004)
  }
  const long = plan.table
  const bayMeeting = buildBayMeetingCorner(ground, world, plan, theme, own, shadow)
  // Laptops come out when somebody sits down.
  const laptop = group(new T.Group())
  const alu = metal('#b4b8bc')
  box(laptop, 0, DESK + 0.014, 0.66, 0.72, 0.026, 0.46, alu, 0.01)
  box(laptop, 0, DESK + 0.03, 0.59, 0.6, 0.008, 0.22, metal('#34373c'), 0)
  const lid = group(laptop, 0, DESK + 0.26, 0.95)
  lid.rotation.x = 0.22
  box(lid, 0, 0, 0, 0.74, 0.48, 0.02, alu, 0.008)
  const laptops = many(laptop, plan.meeting.length)
  for (const s of plan.meeting) {
    const place = group(world, s.x, floorY, s.z)
    place.rotation.y = s.yaw
    const top = group(place, 0, DESK + 0.26, 0.95)
    top.rotation.x = 0.22
    addScreen(top, 0, 0, -0.014, 0.7, 0.44)
  }

  function sofa(x, z, y) {
    const a = group(ground, x, floorY + y, z),
      [dark, main] = theme.sofa
    shadow(a, 0, 0.014, 0.1, 5, 2.7, 0.55)
    // Tapered splayed teak legs with brass ferrules (preserves exact footprint & SEAT height)
    for (const d of [-1, 1])
      for (const q of [-1, 1]) {
        const leg = cylinder(a, d * 1.72, 0.065, q * 0.54, 0.036, 0.14, theme.top, 0.024, 8)
        leg.rotation.set(q * 0.14, 0, -d * 0.14)
        cylinder(a, d * 1.73, 0.015, q * 0.55, 0.026, 0.03, brassBar, 0.024, 8)
      }
    // Rounded timber plinth trim + soft-edged upholstered frame
    box(a, 0, 0.175, 0, 3.82, 0.14, 1.42, dark, 0.04)
    box(a, 0, 0.12, 0.02, 3.74, 0.045, 1.38, theme.top, 0.015)
    box(a, 0, 0.58, -0.62, 3.78, 0.76, 0.22, dark, 0.075)
    for (const d of [-1, 1]) {
      // Plush chamfered seat & angled lumbar cushions (exact SEAT surface so sitters never clip)
      box(a, d * 0.79, SEAT - 0.08, 0.06, 1.54, 0.21, 1.26, main, 0.085)
      const pad = box(a, d * 0.79, 0.69, -0.43, 1.5, 0.54, 0.24, main, 0.095)
      pad.rotation.x = -0.15
      // Rolled coastal armrests (rounded body + bolster cylinder cap)
      box(a, d * 1.77, 0.41, 0, 0.26, 0.44, 1.42, dark, 0.06)
      const roll = cylinder(a, d * 1.77, 0.64, 0, 0.145, 1.42, main, 0.145, 12)
      roll.rotation.x = Math.PI / 2
    }
    // Two angled accent throw pillows + folded woven throw draped over right armrest (clear of seat centers ±0.78)
    const p1 = box(a, -1.36, 0.62, -0.22, 0.44, 0.42, 0.17, accent, 0.075)
    p1.rotation.set(-0.24, 0.34, 0.08)
    const p2 = box(a, 1.38, 0.6, -0.24, 0.38, 0.38, 0.15, '#f2e7d2', 0.07)
    p2.rotation.set(-0.2, -0.36, -0.06)
    box(a, 1.77, 0.66, 0.26, 0.32, 0.14, 0.46, '#f0e4cd', 0.055)
    box(a, 1.89, 0.44, 0.26, 0.075, 0.42, 0.44, '#e2d2b5', 0.025)
  }
  for (const { x, z, floor } of plan.lounges) {
    const y = floor * RISE
    rug(x, z + 0.55, 5, 3.9, y)
    sofa(x, z - 0.62, y)
    const tea = table(ground, x, floorY + y, z + 1.62, 1.6, 0.72, 0.46)
    books(tea, -0.58, 0.46, 0.04, 4, 0.7)
    // Serving tray + two coastal ceramic mugs on the coffee table
    box(tea, 0.35, 0.475, 0, 0.52, 0.028, 0.36, '#efe6d5', 0.012)
    cylinder(tea, 0.24, 0.535, 0.04, 0.058, 0.1, accent, 0.046, 10)
    cylinder(tea, 0.44, 0.53, -0.05, 0.052, 0.09, '#2b6d7c', 0.044, 10)
    // Refined floor lamp: weighted base with brass ring, slender column, brass collar & banded linen shade
    const g = group(ground, x + 2.25, floorY + y, z - 0.7)
    cylinder(g, 0, 0.03, 0, 0.24, 0.055, steel, 0.26, 16)
    cylinder(g, 0, 0.065, 0, 0.15, 0.025, brassBar, 0.18, 14)
    cylinder(g, 0, 1.14, 0, 0.024, 2.16, steel, 0.028, 8)
    cylinder(g, 0, 2.04, 0, 0.042, 0.08, brassBar, 0.036, 10)
    cylinder(g, 0, 2.31, 0, 0.19, 0.44, lit(theme.evening ? '#ffd896' : '#f7ecd6'), 0.31, 18)
    cylinder(g, 0, 2.53, 0, 0.195, 0.024, brassBar, 0.195, 18)
    cylinder(g, 0, 2.09, 0, 0.315, 0.024, brassBar, 0.315, 18)
    ball(g, 0, 2.18, 0, 0.075, 0.075, 0.075, bulb)
    lightPool(x + 1.7, floorY + y + 0.03, z + 0.2, 3, 0.5)
    if (floor) wash(x + 2.25, RISE + 2.2, back + 0.33, 3.2, 3.6)
    lamps.push({ x: x + 2.25, y: floorY + y + 2.05, z: z - 0.5, reach: 5, power: 4.2 })
  }
  // The record player gets a pool of its own that breathes with the music.
  const disco = lamplit(),
    dance = glowFlat(world, deck.x, low + 0.02, edge + 0.2, 6.4, 5)
  dance.material = disco
  dance.visible = false
  plant(left + 0.8, 0, F - 0.75, 1)
  plant(R - 0.75, 0, F - 0.8, 1.1)
  plant(left + 0.8, RISE, edge - 0.85, 0.85)
  if (!narrow) plant(R - 0.65, RISE, edge - 0.85, 0.85)

  // ---- Chairs: every seat swivels, one draw call ----------------------------
  const seats = [...plan.desks, ...plan.meeting]
  const families = Array.from({length:6},(_,i)=>{
    const g=new T.Group()
    podChair(g,i)
    const m=many(g,seats.length)
    m.count=0
    m.userData.swivel=true
    return m
  })
  const chairType = seats.map((s,i)=>s.kind==='table'?3:i%4)
  // All bubble seats share a single glass shell draw. The cutout faces the desktop.
  let domes
  {
    const tint=new T.MeshBasicMaterial({color:'#73dcde',transparent:true,opacity:.185,depthWrite:false,side:2})
    tint.forceSinglePass=true
    own.push(tint)
    const shell=new T.SphereGeometry(1,14,10,Math.PI-.21,Math.PI+.42,.22,2.32)
    shell.scale(.714,.791,.784)
    shell.translate(0,SEAT+.47,-.053)
    domes=new T.InstancedMesh(shell,tint,seats.length)
    domes.frustumCulled=false
    world.add(domes)
  }
  const pose = new T.Matrix4()
  const angles=seats.map(s=>s.yaw),indices=seats.map((_,i)=>i)
  function packSeats(){
    families.forEach(m=>m.count=0)
    if(domes)domes.count=0
    seats.forEach((seat,i)=>{
      indices[i]=families[chairType[i]].count++
      swivel(i,angles[i])
    })
  }
  function swivel(i, yaw, shift=0) {
    const s = seats[i]
    pose.makeRotationY(yaw+shift*.31).setPosition((s.chairX ?? s.x)+shift, floorY + s.y, s.chairZ ?? s.z)
    const chairs=families[chairType[i]]
    angles[i]=yaw
    if(domes && chairType[i]===3){
      domes.setMatrixAt(indices[i],pose)
      domes.count=Math.max(domes.count,indices[i]+1)
      domes.instanceMatrix.needsUpdate=true
    }
    chairs.setMatrixAt(indices[i], pose)
    chairs.instanceMatrix.needsUpdate = true
  }
  packSeats()
  plan.meeting.forEach((_, i) => laptops.setMatrixAt(i, pose.makeScale(0, 0, 0)))

  // The little orange lamp of somebody who needs a decision.
  const signal = group(new T.Group())
  cylinder(signal, 0, 0.015, 0, 0.09, 0.03, lit('#20232c'))
  cylinder(signal, 0, 0.19, 0, 0.014, 0.34, lit('#20232c'))
  ball(signal, 0, 0.42, 0, 0.09, 0.09, 0.09, lit('#ffa21f'))
  ball(signal, -0.02, 0.445, 0.05, 0.045, 0.045, 0.045, lit('#ffd58a'))
  const signals = many(signal, seats.length),
    raised = seats.map(() => false),
    spotAt = new T.Vector3()
  seats.forEach((_, i) => signals.setMatrixAt(i, pose.makeScale(0, 0, 0)))
  function beacon(i, on) {
    if (raised[i] === on) return
    raised[i] = on
    const s = seats[i],
      [x, z] = s.kind === 'table' ? [0.62, 0.68] : [0.8, 0.88]
    if (on) {
      pose.makeRotationY(s.yaw)
      spotAt.set(x, DESK, z).applyMatrix4(pose)
      pose.setPosition(s.x + spotAt.x, floorY + s.y + spotAt.y, s.z + spotAt.z)
    } else pose.makeScale(0, 0, 0)
    signals.setMatrixAt(i, pose)
    signals.instanceMatrix.needsUpdate = true
  }

  lightPool(long.x, low + 0.03, long.z, 4, 0.34)
  for (let x = plan.studio && !narrow ? left + 2.4 : kx + 4.4; x < R - 1; x += 4.2) {
    // The bar has lamps of its own.
    if (plan.studio && Math.abs(x - kx) < 3.4) continue
    wash(x, 2.5, bar + 0.05, 3.6, 3)
    lightPool(x, low + 0.007, edge - 0.9, 2, 0.36)
  }
  const studio = plan.studio ? fixtures(ground, world, plan, theme, own, { shadow, lightPool, signs }) : null
  signs.seal()
  const station = harbor(still,world,plan,theme,own)
  const party = holiday ? cabin(still, plan, theme, signX) : null
  // The arcade never sleeps.
  const cabinet = group(world, plan.arcade.x, floorY + 1.66, bar + 0.71)
  addScreen(cabinet, 0, 0, 0, 0.9, 0.6, false)

  // Screens: gather the corners, then forget the separate planes.
  const wall = new T.BufferGeometry(),
    corners = new Float32Array(screens.length * 12),
    pictures = new Float32Array(screens.length * 8),
    tip = new T.Vector3()
  world.updateWorldMatrix(true, true)
  for (const [i, s] of screens.entries()) {
    const at = s.m.geometry.attributes.position
    s.corners = []
    for (let k = 0; k < 4; k++)
      s.corners.push(...tip.fromBufferAttribute(at, k).applyMatrix4(s.m.matrixWorld))
    s.m.removeFromParent()
    s.center = new T.Vector3().fromArray(s.corners).lerp(tip.fromArray(s.corners,9),.5)
    s.radius = s.center.distanceTo(tip)
    corners.set(s.corners, i * 12)
  }
  wall.setAttribute('position', new T.BufferAttribute(corners, 3))
  wall.setAttribute('uv', new T.BufferAttribute(pictures, 2))
  wall.setIndex(screens.flatMap((_, i) => [0, 2, 1, 2, 3, 1].map((k) => k + i * 4)))
  const gallery = new T.Mesh(wall, screenMaterial)
  gallery.frustumCulled = false
  world.add(gallery)
  function display(i, channel) {
    const s = screens[i]
    if (s.channel === channel) return
    s.channel = channel
    const [l, b, r, t] = frameOf(channel)
    pictures.set([l, t, r, t, l, b, r, b], i * 8)
    wall.attributes.uv.needsUpdate = true
    // A laptop that nobody uses folds away, screen and all.
    const seat = plan.meeting[i - plan.desks.length]
    if (!seat) return
    const away = channel === 'off'
    corners.set(away ? new Float32Array(12) : s.corners, i * 12)
    wall.attributes.position.needsUpdate = true
    if (away) pose.makeScale(0, 0, 0)
    else pose.makeRotationY(seat.yaw).setPosition(seat.x, floorY, seat.z)
    laptops.setMatrixAt(i - plan.desks.length, pose)
    laptops.instanceMatrix.needsUpdate = true
  }
  screens.forEach((_, i) => display(i, i === screens.length - 1 ? 'lagoon' : 'off'))

  // Ceiling light over every island, the long table and the wall units.
  for (const { x, z, floor } of plan.pod)
    lamps.push({ x, y: floor * RISE + 3.1, z: z + 0.6, reach: 4.6, power: 2.1 })
  for (const d of [-2, 0, 2]) lamps.push({ x: long.x, y: 3, z: long.z + d, reach: 4.4, power: 1.8 })
  for (let x = left + 3; x < R; x += 4) {
    lamps.push({ x, y: 3, z: edge + 0.6, reach: 4.2, power: 1.7 })
    lamps.push({ x, y: RISE + 3, z: back + 2.4, reach: 4.2, power: 1.4 })
  }
  // A holiday change can prepare the replacement off scene over several
  // paints. Initial layout and context restoration still finish synchronously.
  function lightRoom() {
    const strength = { night: 1.5, dusk: 0.9 }[theme.phase] ?? 0.28
    for (const l of lamps) Object.assign(l, { color: holiday?.glowTint || '#ffca94', power: l.power * strength })
    lamplight(still, party ? lamps.concat(party.lamps) : lamps)
    if (station) still.add(station.water)
    still.traverse((o) => (o.matrixAutoUpdate = false))
  }
  if (stages) stages.push(() => rig.build(still), lightRoom)
  else {
    rig.build(still)
    lightRoom()
  }

  let baySynced = false
  let lastBayAsks = 0
  let lastBayMeeting = false
  let lastBayParticipants = 0
  let lastBusy = -1
  function bayState(next) {
    const busy = Math.max(0, Math.floor(Number(next?.busy) || 0))
    if (busy !== lastBusy || next?.still) {
      station.setBusy(busy, lastBusy < 0 || !!next?.still)
      lastBusy = busy
    }
    const asks = Math.max(0, Math.floor(Number(next?.asks) || 0))
    const meeting = Boolean(next?.meeting)
    const participants = Math.max(0, Math.min(6, Math.floor(Number(next?.participants) || 0)))
    if (
      baySynced &&
      asks === lastBayAsks &&
      meeting === lastBayMeeting &&
      participants === lastBayParticipants
    ) {
      return
    }
    const immediate = !baySynced
    baySynced = true
    lastBayAsks = asks
    lastBayMeeting = meeting
    lastBayParticipants = participants
    station?.setAsks(asks, immediate)
    bayMeeting?.setMeeting(meeting, participants, immediate)
  }

  return {
    world,
    townMaterials: own,
    lettering: signs,
    floorSigns,
    updatePlates(){
      plates.forEach((p,i)=>{
        if(p.caption===decks[i].plate)return
        p.caption=decks[i].plate
        p.tag.draw=enamel(p.caption,p.accent)
        p.tag.dirty=true
      })
    },
    shorelineMask,
    /** Everything in here stands still until the room is rebuilt. */
    still,
    /** World-space anchor at the center of the bay lighthouse lantern room (harbor theme only). */
    bayBeacon: station?.bayBeacon ?? null,
    /** Per-frame safe state hook for lighthouse (asks) and unfolding chart table (meeting/participants). */
    bayState,
    /** Follow the light through the day without rebuilding anything. */
    shine(light) {
      bright(warm, light)
      // Lamplight bounces around the rooms and warms every surface in them.
      const k = Math.min(1, light.lamps / 58)
      const floorWarmth = 0.42
      for (const m of indoors)
        m.color.setRGB(1 + 1.2 * k * floorWarmth, 1 + 0.74 * k * floorWarmth, 1 + 0.12 * k * floorWarmth)
      bright(disco, light)
      ramp.opacity = light.ao
      bayArch?.shine(light)
      station?.shine(light)
    },
    swivel, rig,
    slide(shift,occupied){
      seats.forEach((s,i)=>swivel(i,angles[i],occupied?.has(s)?0:shift))
    },
    station,
    cabin: party,
    personalize(slots, colors){
      if(!station)return
      station.assign(slots.map(s=>s?.desk??''))
      slots.forEach((s,i)=>{chairType[i]=SEATS[s?.seat]?.chair??3})
      packSeats()
      return party?.personalize(colors)
    },
    turntable: { x: deck.x, y: floorY + 1.15, z: bar + 0.44 },
    /** Seat indices follow plan.desks, then plan.meeting. */
    display,
    beacon,
    // The desk pictures face the camera even while they grow and fold away.
    // Share their projected footprint with the work indicators.
    pictureBounds(project, scale, boxes) {
      for (const { pop } of screens) if (pop?.visible) {
        const { x, y, z } = pop.position
        const [u, v] = project(x, y, z)
        const { width, height } = pop.children[0].geometry.parameters
        const k = pop.scale.x * scale / 2
        boxes.push({left:u-width*k, right:u+width*k, top:v-height*k, bottom:v+height*k})
      }
    },
    /** Pop pictures up over the given desks and turn them to the viewer. */
    peek(open, guests, camera, dt, time, calm, quiet) {
      // The crew just selected its channels. A still frame may be the only one painted.
      // The wall is batched, so ordinary object culling cannot skip its canvas uploads.
      const watched = new Set()
      for (const [i, s] of screens.entries()) {
        tip.copy(s.center).applyMatrix4(camera.matrixWorldInverse)
        if (open.has(i) || s.pop?.visible ||
          Math.abs(tip.x) <= camera.right + s.radius && Math.abs(tip.y) <= camera.top + s.radius)
          watched.add(s.channel)
      }
      broadcast(watched, time, quiet ? 0 : calm ? 6 : 12)
      for (const [i, seat] of plan.desks.entries()) {
        const s = screens[i],
          want = open.has(i) && s.channel && s.channel !== 'off' ? 1 : 0
        if (!want && !s.pop?.visible) continue
        if (!s.pop) {
          const pop = (s.pop = group(world, seat.x, floorY + seat.y + DESK + 1.75, seat.z))
          pop.position.x += Math.sin(seat.yaw) * 1.48
          pop.position.z += Math.cos(seat.yaw) * 1.48
          pop.scale.setScalar(0.001)
          const card = mesh(
            pop,
            geo('pop', () => new T.PlaneGeometry(1.9, 1.19)),
            frame,
            0,
            0,
            0,
          )
          card.castShadow = card.receiveShadow = false
          s.picture = mesh(pop, new T.PlaneGeometry(1.68, 0.9), screenMaterial, 0, 0.07, 0.02)
          s.picture.castShadow = s.picture.receiveShadow = false
        }
        if (want && s.shown !== s.channel) {
          s.shown = s.channel
          const [l, b, r, t] = frameOf(s.channel)
          s.picture.geometry.attributes.uv.array.set([l, t, r, t, l, b, r, b])
          s.picture.geometry.attributes.uv.needsUpdate = true
        }
        const k = s.pop.scale.x + (want - s.pop.scale.x) * (dt ? 1 - Math.exp(-dt * 10) : 1)
        s.pop.scale.setScalar(Math.max(0.001, k))
        s.pop.visible = k > 0.02
        // Two heads need more room underneath.
        const lift = DESK + (guests.has(i) ? 2.85 : 1.75)
        s.pop.position.y +=
          (floorY + seat.y + lift - s.pop.position.y) * (dt ? 1 - Math.exp(-dt * 6) : 1)
        s.pop.quaternion.copy(camera.quaternion)
      }
    },
    // The record player and arcade are only available in the room.
    spots: [
      [deck.x, 1.3, bar + 0.5, 'vinyl'],
      [plan.arcade.x, 1.6, bar + 0.7, 'lan'],
    ].map(([x, y, z, act]) => ({ x, y, z, act })).concat(studio?.spots ?? [], station?.spots ?? []),
    studio,
    tick(t, acts, scale, camera) {
      station?.tickBay(t)
      bayMeeting?.tick(t)
      studio?.tick(t, camera, scale)
      const beat = 0.9 + 0.1 * Math.sin(t * 3.6)
      signals.material.color.setScalar(beat)
      const playing = acts.vinyl > t
      if (playing) record.rotation.y = -t * 3.4
      dance.visible = playing
      if (playing) dance.scale.setScalar(1 + 0.06 * Math.sin(t * 8))
    },
    dispose(retiring) {
      signs.dispose()
      world.removeFromParent()
      world.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        if (o.isMesh) o.geometry.dispose()
      })
      for (const m of own) {
        m.map?.dispose()
        // The room also owns standalone textures. Release those and maps immediately.
        if (retiring && m.isMaterial) retiring.push(m)
        else m.dispose()
      }
    },
  }
}
