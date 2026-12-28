// Life on the water and the perks that come from it: the dinghy's round trip, the whale,
// the gulls, a bottle with a note and the lighthouse as a spotlight.
// Everything here is play. It is told what to show and never decides what is true.
// At rest only the moored boat and its lines are drawn; the rest is hidden and idle.
import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, box, ball, cylinder, ring, rod, bake, metal, lit } from './geometry.mjs'
import { floorY, DESK } from './plan.mjs'
import { voyage, fishingRoute } from './bay-routes.mjs'

const TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const mix = (a, b, k) => a + (b - a) * k
const smooth = (x, a = 0, b = 1) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const ink = '#153447', cream = '#f6efe2', coral = '#cf6a50'

/** Small round bits in one draw: spray, steam, crumbs. Hidden while nothing flies. */
function motes(world, own, color, count) {
  const material = new T.MeshBasicMaterial({ color })
  own.push(material)
  const inst = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), material, count)
  inst.frustumCulled = inst.castShadow = inst.receiveShadow = inst.visible = false
  world.add(inst)
  const bits = Array.from({ length: count }, () => ({ from: 0, to: -1 }))
  const m = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), size = new T.Vector3()
  let next = 0, last = -1
  return {
    emit(t, x, y, z, vx, vy, vz, life, r, { pull = 6, grow = 0, floor = -9 } = {}) {
      Object.assign(bits[next], { from: t, to: t + life, x, y, z, vx, vy, vz, r, pull, grow, floor })
      next = (next + 1) % count
      last = Math.max(last, t + life)
    },
    clear() {
      for (const b of bits) b.to = -1
      last = -1
      inst.visible = false
    },
    draw(t) {
      inst.visible = t < last
      if (!inst.visible) return
      for (const [i, b] of bits.entries()) {
        const age = t - b.from
        if (age < 0 || t >= b.to) size.setScalar(0)
        else {
          const k = age / (b.to - b.from)
          at.set(b.x + b.vx * age, Math.max(b.floor, b.y + b.vy * age - (b.pull * age * age) / 2), b.z + b.vz * age)
          size.setScalar(b.r * (1 + b.grow * k) * Math.min(1, k * 9) * smooth(1 - k, 0, 0.45))
        }
        inst.setMatrixAt(i, m.compose(at, turn, size))
      }
      inst.instanceMatrix.needsUpdate = true
    },
  }
}

/** Foam left behind on the surface. */
function trail(world, own, color, width, life = 2.4) {
  const N = 30, past = [], index = []
  const geometry = new T.BufferGeometry(), position = new T.Float32BufferAttribute(new Float32Array(N * 6), 3)
  for (let i = 0; i < N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  geometry.setAttribute('position', position)
  geometry.setIndex(index)
  const material = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, side: 2 })
  own.push(material)
  const sheet = new T.Mesh(geometry, material)
  sheet.frustumCulled = sheet.visible = false
  sheet.renderOrder = 2
  world.add(sheet)
  return {
    draw(t, x, y, z, moving) {
      if (moving && (!past.length || Math.hypot(past[0].x - x, past[0].z - z) > 0.24)) past.unshift({ x, z, t })
      while (past.length && (past.length > N || t - past.at(-1).t > life)) past.pop()
      sheet.visible = past.length > 2
      if (!sheet.visible) return
      for (let i = 0; i < N; i++) {
        const k = Math.min(i, past.length - 1), p = past[k], a = past[Math.max(0, k - 1)], b = past[Math.min(past.length - 1, k + 1)]
        const dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1
        const w = width * (0.45 + 0.9 * (k / N)) * smooth(1 - (t - p.t) / life, 0, 0.7)
        position.setXYZ(i * 2, p.x - (dz / l) * w, y, p.z + (dx / l) * w)
        position.setXYZ(i * 2 + 1, p.x + (dz / l) * w, y, p.z - (dx / l) * w)
      }
      position.needsUpdate = true
    },
    clear() {
      past.length = 0
      sheet.visible = false
    },
  }
}

function buildWhale(world) {
  const body = group(world), hull = group(body), tail = group(body, 0, 0.02, -1.5)
  const round = (p, x, y, z, w, h, d, c) => {
    const m = mesh(p, new T.SphereGeometry(1, 26, 16), c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  round(hull, 0, 0, 0, 0.74, 0.7, 1.95, ink)
  round(hull, 0, -0.17, 0.2, 0.68, 0.6, 1.72, cream)
  for (const s of [-1, 1]) {
    const patch = round(hull, s * 0.42, 0.33, 0.96, 0.15, 0.12, 0.34, cream)
    patch.rotation.set(-0.12, s * 0.3, s * -0.45)
    ball(hull, s * 0.5, 0.1, 1.36, 0.05, 0.05, 0.05, '#0a1e2b')
    const fin = round(hull, s * 0.92, -0.2, 0.62, 0.44, 0.07, 0.25, ink)
    fin.rotation.set(0.1, s * 0.42, s * -0.32)
  }
  const dorsal = new T.Shape()
  dorsal.moveTo(0.42, 0)
  dorsal.bezierCurveTo(0.2, 0.35, -0.02, 0.8, -0.3, 0.92)
  dorsal.bezierCurveTo(-0.24, 0.5, -0.32, 0.22, -0.4, 0)
  const blade = new T.ExtrudeGeometry(dorsal, { depth: 0.09, bevelEnabled: true, bevelSegments: 2, bevelThickness: 0.04, bevelSize: 0.04, curveSegments: 10 })
  blade.translate(0, 0, -0.045)
  blade.rotateY(-Math.PI / 2)
  mesh(hull, blade, ink, 0, 0.6, -0.12)
  round(hull, 0, 0.42, -0.72, 0.42, 0.24, 0.42, '#8fa6b0')
  cylinder(hull, 0, 0.69, 0.86, 0.07, 0.03, '#0a1e2b')
  round(tail, 0, -0.02, -0.12, 0.33, 0.29, 0.74, ink)
  for (const s of [-1, 1]) {
    const fluke = round(tail, s * 0.42, 0, -0.86, 0.55, 0.07, 0.26, ink)
    fluke.rotation.y = s * 0.42
  }
  bake(hull, false)
  bake(tail, false)
  body.visible = false
  return { body, tail }
}

function buildGull(world) {
  const body = group(world), trunk = group(body), wings = []
  ball(trunk, 0, 0.33, -0.02, 0.2, 0.18, 0.31, '#fbfaf5')
  ball(trunk, 0, 0.52, 0.2, 0.145, 0.14, 0.15, '#fbfaf5')
  cylinder(trunk, 0, 0.5, 0.4, 0.012, 0.17, '#e8913c', 0.045, 8).rotation.x = Math.PI / 2
  for (const s of [-1, 1]) ball(trunk, s * 0.105, 0.56, 0.29, 0.024, 0.024, 0.024, ink)
  box(trunk, 0, 0.36, -0.36, 0.17, 0.04, 0.2, '#fbfaf5', 0.015).rotation.x = 0.2
  bake(trunk, false)
  const legs = group(body)
  for (const s of [-1, 1]) {
    rod(legs, [s * 0.07, 0.2, 0], [s * 0.07, 0.02, 0.02], 0.02, '#e8913c')
    ball(legs, s * 0.07, 0.015, 0.05, 0.045, 0.014, 0.075, '#e8913c')
    const w = group(body, s * 0.15, 0.4, 0)
    ball(w, s * 0.3, 0, -0.02, 0.34, 0.035, 0.17, '#a9bcc4')
    ball(w, s * 0.62, 0, -0.07, 0.15, 0.03, 0.09, ink)
    bake(w, false)
    wings.push(w)
  }
  bake(legs, false)
  const shade = cylinder(world, 0, 0, 0, 0.24, 0.002, new T.MeshBasicMaterial({ color: '#12262f', transparent: true, opacity: 0.22, depthWrite: false }), 0.24, 16)
  body.visible = shade.visible = false
  return {
    body, legs, shade,
    /** `flap` 0 folded .. 1 beating. */
    pose(t, flap, seed) {
      for (const [i, w] of wings.entries()) {
        const s = i ? 1 : -1
        w.rotation.z = s * mix(-1.12, 0.2 + 0.72 * Math.sin(t * 17 + seed), flap)
        w.rotation.y = s * mix(0.95, 0, flap)
        w.scale.x = mix(0.62, 1, flap)
      }
    },
  }
}

function buildBottle(world, own) {
  const body = group(world), glass = new T.MeshStandardMaterial({ color: '#6fcabf', transparent: true, opacity: 0.7, roughness: 0.14, metalness: 0.1, depthWrite: false })
  own.push(glass)
  const scroll = (p, y) => {
    const g = group(p, 0, y, 0)
    cylinder(g, 0, 0, 0, 0.075, 0.36, '#fff3d6', 0.075, 12)
    cylinder(g, 0, 0, 0, 0.083, 0.06, coral, 0.083, 12)
    return bake(g, false)
  }
  const inner = scroll(body, 0.25)
  const profile = [[0.2, 0.42, 0.21, 0.2], [0.09, 0.16, 0.48, 0.2], [0.09, 0.14, 0.62, 0.09]]
  for (const [top, h, y, bottom] of profile) cylinder(body, 0, y, 0, top, h, glass, bottom, 18).renderOrder = 4
  const cork = cylinder(body, 0, 0.74, 0, 0.085, 0.14, '#b98352', 0.072, 10)
  cork.castShadow = false
  // The letter unrolls into a small sheet that turns to the viewer.
  const page = group(world), sheet = group(page)
  box(sheet, 0, 0, 0, 0.62, 0.44, 0.02, '#fff6de', 0.008)
  for (const [i, w] of [0.4, 0.44, 0.26].entries()) box(sheet, (w - 0.44) / 2, 0.1 - i * 0.1, 0.014, w, 0.028, 0.006, '#3c6474', 0)
  for (const s of [-1, 1]) cylinder(sheet, 0, s * 0.23, 0, 0.034, 0.68, '#efdcb2', 0.034, 10).rotation.z = Math.PI / 2
  bake(sheet, false)
  body.visible = page.visible = false
  return { body, inner, cork, page }
}

/** A round spot of light, brightest in the middle. */
function glowMap(own) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 63)
  r.addColorStop(0, '#ffffff')
  r.addColorStop(0.55, '#ffffffb0')
  r.addColorStop(0.82, '#ffffff66')
  r.addColorStop(1, '#ffffff00')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  own.push(map)
  return map
}

function buildLamp(world, own, beacon) {
  const map = glowMap(own)
  const light = () => {
    const m = new T.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, ...addLight, toneMapped: false })
    own.push(m)
    return m
  }
  const pool = mesh(world, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), light(), 0, 0, 0)
  pool.renderOrder = 17
  const flash = mesh(world, new T.PlaneGeometry(1, 1), light(), 0, 0, 0)
  flash.renderOrder = 19
  // The rest of the picture dims a little, so one person can stand out in broad daylight.
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { at: { value: new T.Vector3() }, reach: { value: new T.Vector3(1, 1, 1) }, k: { value: 0 } },
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 p; uniform vec3 at, reach; uniform float k; void main() { float d = length((p - at.xy) / reach.xy); gl_FragColor = vec4(0.02, 0.07, 0.12, k * smoothstep(0.72, 1.7, d)); }',
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }))
  veil.renderOrder = 18
  veil.frustumCulled = false
  own.push(veil.material)
  world.add(veil)
  const N = 16, geometry = new T.BufferGeometry(), index = [], uv = []
  const position = new T.Float32BufferAttribute(new Float32Array(N * 6), 3)
  for (let i = 0; i < N; i++) {
    uv.push(0, i / (N - 1), 1, i / (N - 1))
    if (i < N - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
  }
  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const beam = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color() }, k: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; uniform vec3 tint; uniform float k; void main() { float a = abs(at.x - 0.5) * 2.0; gl_FragColor = vec4(tint, k * pow(1.0 - a * a, 1.7) * mix(0.95, 0.14, smoothstep(0.1, 0.9, at.y))); }',
    transparent: true, depthTest: false, depthWrite: false, ...addLight, toneMapped: false, side: 2,
  }))
  beam.frustumCulled = false
  beam.renderOrder = 19
  own.push(beam.material)
  world.add(beam)
  pool.visible = flash.visible = veil.visible = beam.visible = false
  const from = new T.Vector3(), to = new T.Vector3(), along = new T.Vector3(), side = new T.Vector3(), eye = new T.Vector3(), p = new T.Vector3()
  return {
    off() {
      pool.visible = veil.visible = beam.visible = false
    },
    /** `k` strength, `swing` 0 out over the bay .. 1 on the target. */
    aim(k, swing, target, tone, dim, camera, night) {
      const on = k > 0.004
      pool.visible = beam.visible = on
      veil.visible = on && dim > 0
      if (!on) return
      beacon.getWorldPosition(from)
      const x = target.x, y = floorY + target.y, z = target.z
      to.set(mix(from.x - 9, x, swing), mix(from.y + 1.5, y + 0.05, swing), mix(from.z - 5, z, swing))
      along.subVectors(to, from)
      camera.getWorldDirection(eye)
      side.crossVectors(along, eye).normalize()
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), w = mix(0.2, 1.15, u)
        p.copy(from).addScaledVector(along, u)
        position.setXYZ(i * 2, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w)
        position.setXYZ(i * 2 + 1, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w)
      }
      position.needsUpdate = true
      beam.material.uniforms.tint.value.set(tone)
      beam.material.uniforms.k.value = k * (dim ? 0.72 : 0.5)
      pool.position.set(x, y + 0.035, z)
      pool.scale.setScalar(3.5)
      pool.material.color.set(tone)
      pool.material.opacity = k * smooth(swing, 0.72, 1) * (night ? 0.45 : 0.62)
      if (!veil.visible) return
      p.set(x, y + 1.15, z).project(camera)
      veil.material.uniforms.at.value.copy(p)
      veil.material.uniforms.reach.value.set((1.75 * 2) / (camera.right - camera.left), (1.95 * 2) / (camera.top - camera.bottom), 1)
      veil.material.uniforms.k.value = k * dim * smooth(swing, 0.3, 1)
    },
    /** Two short winks of the lantern: nothing is waiting. */
    wink(age, camera) {
      flash.visible = age >= 0 && age < 1.5
      if (!flash.visible) return
      beacon.getWorldPosition(flash.position)
      flash.quaternion.copy(camera.quaternion)
      const k = Math.max(0, Math.sin((age / 0.75) * TAU - 0.4))
      flash.scale.setScalar(1.6 + 2.2 * k)
      flash.material.color.set('#d9fbff')
      flash.material.opacity = 0.95 * k
    },
  }
}

/**
 * `level` is the drawn water line, `moored` what the pier builder left behind.
 * The caller owns the clock and says when each scene begins.
 */
export function seaside(world, plan, pal, own, { level, moored, beacon }) {
  const R = plan.width / 2, F = plan.depth / 2, narrow = plan.narrow
  const whaleZ = plan.square ? F - 11.4 : narrow ? F - 12.5 : F - 9.5
  const pale = new T.Color(pal.foam).lerp(new T.Color('#ffffff'), 0.72)
  const spray = motes(world, own, pale, 110)
  const crumbs = motes(world, own, '#d9a566', 18)
  const lamp = buildLamp(world, own, beacon)
  const whale = buildWhale(world), gulls = Array.from({ length: narrow ? 5 : 6 }, () => buildGull(world))
  for (const g of gulls) own.push(g.shade.material)
  // The menu asks for this on the first idle slice. A direct receipt can
  // also request the same model, without opening the menu or sending mail.
  let bottle, drift
  function prepareBottle() {
    if (!bottle) {
      const root = group(world)
      bottle = { root, ...buildBottle(root, own) }
      drift = trail(root, own, pal.foam, 0.12, 1.2)
    }
    return bottle.root
  }
  const { boat } = moored
  const foam = (r, thick) => {
    const m = new T.Mesh(new T.TorusGeometry(r, thick, 5, 40), new T.MeshBasicMaterial({ color: pal.foam, transparent: true, depthWrite: false }))
    own.push(m.material)
    m.rotation.x = Math.PI / 2
    m.renderOrder = 2
    world.add(m)
    return m
  }
  const collar = foam(moored.beam * 0.9, 0.03), ripple = foam(1, 0.055)
  ripple.visible = false
  const wash = trail(world, own, pal.foam, 0.42)

  // ---- Mooring lines hang between bollard and cleat, whatever the tide.
  const SEG = 6, twine = new T.InstancedMesh(new T.CylinderGeometry(0.02, 0.02, 1, 5), new T.MeshStandardMaterial({ color: '#e2ca9e', roughness: 0.8 }), SEG * 2)
  own.push(twine.material)
  twine.castShadow = false
  twine.frustumCulled = false
  world.add(twine)
  const UP = new T.Vector3(0, 1, 0), A = new T.Vector3(), B = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), V = new T.Vector3()
  let tied = ''
  function tie(sea, hold) {
    const key = sea.toFixed(3) + hold.toFixed(3)
    if (tied === key) return
    tied = key
    twine.visible = hold > 0.01
    moored.lines.forEach(([a, b, sag], n) => {
      const point = (k, out) => {
        const h = k * hold
        return out.set(mix(a[0], b[0], h), mix(a[1], b[1] + sea, h) - Math.sin(Math.PI * k) * sag * hold, mix(a[2], b[2], h))
      }
      for (let i = 0; i < SEG; i++) {
        point(i / SEG, A)
        point((i + 1) / SEG, B)
        V.subVectors(B, A)
        const l = V.length()
        Q.setFromUnitVectors(UP, V.divideScalar(l || 1))
        twine.setMatrixAt(n * SEG + i, M.compose(A.add(B).multiplyScalar(0.5), Q, S.set(1, l, 1)))
      }
    })
    twine.instanceMatrix.needsUpdate = true
  }

  const bx = moored.x, bz = moored.z
  const route = voyage(fishingRoute(plan,bx,bz))
  const SAIL = narrow ? 17 : 19
  let left = -99, heading = moored.yaw, sea = 0, casts = true
  const shadows = (on) => {
    if (casts === on) return
    casts = on
    boat.traverse((o) => o.isMesh && (o.castShadow = on))
  }
  /** Boat and lines. Runs every frame, also at rest. */
  function swell(t, height) {
    sea = height
    const age = t - left, out = age >= 0 && age < SAIL
    let x = bx, z = bz, yaw = moored.yaw, lean = 0
    if (out) {
      const k = age / SAIL, a = 0.13
      const run = (k < a ? (k * k) / (2 * a) : k > 1 - a ? 1 - a - (1 - k) ** 2 / (2 * a) : k - a / 2) / (1 - a)
      const d = run * route.length
      ;[x, z] = route.at(d)
      const [ax, az] = route.at(d - 0.35), [cx, cz] = route.at(d + 0.35)
      const course = Math.atan2(cx - ax, cz - az)
      yaw = moored.yaw + wrap(course - moored.yaw) * smooth(age, 0.15, 1.9) * (1 - smooth(age, SAIL - 1.7, SAIL - 0.1))
      const turn = wrap(yaw - heading)
      lean = clamp(turn * 2.4, -0.24, 0.24)
      yaw = heading + turn * 0.35
      wash.draw(t, x - Math.sin(yaw) * moored.length * 0.4, level + sea + 0.05, z - Math.cos(yaw) * moored.length * 0.4, run > 0.004 && run < 0.985)
    } else wash.draw(t, 0, level + sea + 0.05, 0, false)
    heading = yaw
    shadows(!out)
    boat.position.set(x, moored.baseY + sea + 0.042 * Math.sin(t * 1.45), z)
    boat.rotation.set(0.022 * Math.cos(t * 1.32), yaw, 0.044 * Math.sin(t * 1.18 + 0.6) + lean)
    collar.position.set(x, level + sea + 0.03, z)
    collar.rotation.z = -yaw
    collar.scale.set(1, moored.length / (moored.beam * 1.45), 1)
    tie(sea, out ? Math.max(1 - smooth(age, 0, 0.5), smooth(age, SAIL - 0.55, SAIL - 0.05)) : 1)
  }

  // ---- One whale for everything that finishes close together.
  const SHOW = 8.6
  let rise = -99, berth = { x: 0, z: 0, k: 1, yaw: 0 }
  function drawWhale(t) {
    const age = t - rise
    whale.body.visible = age > 0 && age < SHOW
    ripple.visible = age > 0.35 && age < SHOW + 0.7
    if (!ripple.visible) return
    const { x, z, k, yaw } = berth
    const up = smooth(age, 0.1, 1.5), down = smooth(age, 5.9, 7.7)
    const go = -1.4 + 3.3 * (age / SHOW) + 0.9 * down
    const px = x + Math.sin(yaw) * go * k, pz = z + Math.cos(yaw) * go * k
    const nose = -0.34 * up * (1 - smooth(age, 1.0, 2.2)) + 0.62 * smooth(age, 5.7, 6.9)
    whale.body.position.set(px, level + sea + k * (mix(-1.35, 0.08, up) - 1.75 * down + 0.05 * Math.sin(age * 2.1)), pz)
    whale.body.rotation.set(nose, yaw, 0.04 * Math.sin(age * 1.7), 'YXZ')
    whale.body.scale.setScalar(k)
    whale.tail.rotation.x = -0.12 + 0.16 * Math.sin(age * 2.6) - 0.95 * smooth(age, 5.7, 6.7) * (1 - smooth(age, 7.2, 7.9))
    const flat = smooth(age, 0.3, 1.2) * (1 - smooth(age, 6.8, SHOW + 0.6))
    ripple.position.set(px, level + sea + 0.04, pz)
    ripple.rotation.z = -yaw
    ripple.scale.set(k * (0.75 + 0.35 * smooth(age, 5.9, SHOW)), k * (1.75 + 0.1 * Math.sin(age * 2)) * mix(0.5, 1, up), 1)
    ripple.material.opacity = flat
    // Two breaths. The blowhole sits forward of the fin.
    for (const [a, b, n] of [[1.7, 3.1, 1], [3.8, 4.9, 0.8]]) {
      const now = Math.floor((age - a) * 38), before = Math.floor((age - a - berth.dt) * 38)
      if (age < a || age > b) continue
      for (let i = Math.max(before, 0); i < now; i++) {
        const w = (i * 2.399) % TAU, s = 0.25 + ((i * 7) % 5) * 0.12
        spray.emit(t, px + Math.sin(yaw) * 0.86 * k, level + sea + 0.74 * k, pz + Math.cos(yaw) * 0.86 * k,
          Math.cos(w) * s * k * 1.25, (5.2 + ((i * 3) % 4) * 0.42) * n * Math.sqrt(k), Math.sin(w) * s * k * 1.25, 1.6, (0.12 + ((i * 5) % 3) * 0.04) * mix(0.75, 1, k), { floor: level + sea })
      }
    }
    if (age > 7.15 && !berth.slap) {
      berth.slap = true
      for (let i = 0; i < 16; i++) spray.emit(t, px - Math.sin(yaw) * k * 1.6, level + sea + 0.1, pz - Math.cos(yaw) * k * 1.6, Math.cos(i * 2.4) * 1.3 * k, 1.7 + (i % 4) * 0.4, Math.sin(i * 2.4) * 1.3 * k, 0.9, 0.08 * k + 0.02, { floor: level + sea })
    }
  }

  // ---- Gulls: down for a handful of crumbs, up again when the cat pounces.
  let fed = -99, dish = null, scare = 8
  function drawGulls(t) {
    const age = t - fed, on = dish && age < scare + 2.6
    for (const [i, g] of gulls.entries()) {
      const land = 1.2 + i * 0.27, off = scare + ((i * 3) % gulls.length) * 0.07
      g.body.visible = !!on && age > land - 0.15 && age < off + 1.95
      g.shade.visible = g.body.visible && age > land + 1.1 && age < off + 0.25
      if (!g.body.visible) continue
      const a = (i / gulls.length) * TAU + 0.5, r = 0.72 + (i % 3) * 0.3
      const x = dish.x + Math.cos(a) * r * 1.25, z = dish.z + Math.sin(a) * r * 0.9
      const inward = Math.atan2(dish.x - x, dish.z - z)
      if (age < land + 1.5) {
        const k = clamp((age - land) / 1.5), e = 1 - (1 - k) ** 2
        const sx = x + 6.5 + i, sy = 7 + i * 0.4, sz = z + 6 + (i % 3) * 1.6
        g.body.position.set(mix(sx, x, e), floorY + mix(sy, 0, 1 - (1 - e) ** 1.5), mix(sz, z, e))
        g.body.rotation.set(-0.5 * smooth(k, 0.6, 0.9) * (1 - smooth(k, 0.92, 1)), mix(Math.atan2(x - sx, z - sz), inward, smooth(k, 0.8, 1)), 0, 'YXZ')
        g.pose(t, 1 - smooth(k, 0.9, 1), i)
      } else if (age < off) {
        const w = age * (4.6 + (i % 3) * 0.5) + i * 1.7, dip = Math.max(0, Math.sin(w)) ** 2
        const startle = smooth(age, scare - 0.35, scare - 0.1)
        const jump = Math.abs(Math.sin(age * 1.3 + i * 2)) > 0.985 ? 0.12 : 0
        g.body.position.set(x, floorY + jump, z)
        g.body.rotation.set(0.86 * dip * (1 - startle), inward + 0.35 * Math.sin(age * 0.9 + i * 2), 0, 'YXZ')
        g.pose(t, startle * 0.6, i)
      } else {
        const k = (age - off) / 1.95, e = k * k * 0.6 + k * 0.4
        const away = dish.yaw + (i - gulls.length / 2) * 0.32
        g.body.position.set(x + Math.sin(away) * 11 * e, floorY + 8.5 * e, z + Math.cos(away) * 11 * e)
        g.body.rotation.set(-0.35, away, 0.2 * Math.sin(i * 3), 'YXZ')
        g.pose(t, 1, i)
      }
      g.body.scale.setScalar(1.42 * (1 - smooth(age, off + 1.5, off + 1.95)))
      g.shade.position.set(g.body.position.x, floorY + 0.02, g.body.position.z)
      // Crumbs go one peck at a time.
    }
  }

  // ---- A bottle: along the front of the house, up on a wave, down beside somebody.
  let mail = null
  const land = new T.Vector3(), start = new T.Vector3(), hopTop = 3.1
  function resting(a) {
    if (a.inside) return land.set(...a.house.window)
    const desk = a.phase === 'settled' && ['desk', 'table'].includes(a.at?.kind)
    const [lx, ly, lz] = desk ? [-0.44, DESK + 0.01, 0.56] : [0.62, 0, 0.62]
    land.set(a.x + lx * Math.cos(a.yaw) + lz * Math.sin(a.yaw), floorY + a.y + ly, a.z - lx * Math.sin(a.yaw) + lz * Math.cos(a.yaw))
  }
  function drawMail(t, camera) {
    if (!mail) return
    const { a } = mail
    const FLOAT = 2.7, UP = 1.5, OPEN = FLOAT + UP, READ = OPEN + 1.5
    // Still on their way somewhere: the bottle bobs about until they have arrived.
    if (!mail.flying && !mail.over && t - mail.from >= FLOAT - 0.05) {
      if (a.phase === 'settled' || t - mail.sent > 26) mail.flying = true
      else mail.from = t - FLOAT + 0.05
    }
    const age = t - mail.from
    if (!mail.over && !mail.ok(a)) {
      // Called away or gone: the scene folds up, and nobody pretends to have read it.
      mail.over = t
    }
    const fade = mail.over ? 1 - smooth(t, mail.over, mail.over + 0.45) : 1 - smooth(age, mail.span - 0.6, mail.span)
    if (fade <= 0) {
      mail = null
      bottle.body.visible = bottle.page.visible = false
      return
    }
    bottle.body.visible = true
    const { body, inner, cork, page } = bottle
    if (age < FLOAT) {
      const k = age / FLOAT, x = mix(mail.x0, mail.x, smooth(k, 0, 1))
      const y = level + sea + 0.02 + 0.07 * Math.sin(t * 3.2) + 1.1 * (1 - smooth(age, 0, 0.32))
      body.position.set(x, y, mail.z)
      body.rotation.set(0.35 + 0.16 * Math.sin(t * 2.3), 0, -1.05 + 0.2 * Math.sin(t * 2.7))
      drift.draw(t, x, level + sea + 0.05, mail.z, age > 0.3)
      if (age > 0.28 && !mail.splash) {
        mail.splash = 1
        for (let i = 0; i < 9; i++) spray.emit(t, x, level + sea, mail.z, Math.cos(i * 2.4) * 0.8, 1.7 + (i % 3) * 0.4, Math.sin(i * 2.4) * 0.6, 0.7, 0.06, { floor: level + sea })
      }
      start.copy(body.position)
    } else {
      drift.draw(t, 0, 0, 0, false)
      if (mail.splash < 2) {
        mail.splash = 2
        for (let i = 0; i < 16; i++) spray.emit(t, start.x, level + sea, start.z, Math.cos(i * 2.4) * 1.1, 2.6 + (i % 4) * 0.55, Math.sin(i * 2.4) * 0.8, 0.95, 0.075, { floor: level + sea })
      }
      if (!mail.landed) resting(a)
      const k = clamp((age - FLOAT) / UP), e = smooth(k)
      body.position.lerpVectors(start, land, mix(k, e, 0.5))
      const rise = Math.max(hopTop, land.y - start.y > 4 ? 2.3 : hopTop)
      body.position.y += 4 * k * (1 - k) * rise
      const settle = age - OPEN
      if (settle > 0) body.position.y += 0.12 * Math.abs(Math.sin(settle * 11)) * Math.exp(-settle * 6)
      body.rotation.set(0.35 * (1 - e), 0, -1.05 + (1.05 + TAU) * e + (settle > 0 ? 0.12 * Math.sin(settle * 14) * Math.exp(-settle * 5) : 0))
      if (settle >= 0 && !mail.landed) {
        mail.landed = true
        mail.open(t + 0.5)
      }
    }
    const pop = mail.queued ? -1 : age - OPEN - 0.42
    inner.visible = pop < 0.05
    cork.position.set(pop > 0 ? 0.5 * Math.min(pop, 0.7) : 0, 0.74 + (pop > 0 ? 2.1 * pop - 3.4 * pop * pop : 0), 0)
    cork.visible = pop < 0.62
    // Drawn larger while it is a speck on the sea, and to size once it stands on a desk.
    body.scale.setScalar(Math.max(0.001, mix(2.1, 1.12, smooth(age, FLOAT + 0.5, OPEN)) * fade))
    page.visible = pop > 0
    if (page.visible) {
      const k = smooth(pop, 0, 0.5) * fade * (1 - smooth(age, READ - 0.3, READ + 0.2))
      page.position.set(body.position.x, land.y + 0.4 + 0.3 * smooth(pop, 0, 0.6) + 0.03 * Math.sin(t * 2.4), body.position.z)
      page.quaternion.copy(camera.quaternion)
      page.scale.set(Math.max(0.001, k), Math.max(0.001, k * smooth(pop, 0.1, 0.55)), Math.max(0.001, k))
    }
  }

  // ---- Lighthouse as a lamp.
  let show = null, winked = -99
  function drawLamp(t, camera, night) {
    lamp.wink(t - winked, camera)
    if (!show) return
    const age = t - show.from
    show.out ??= !show.hold(age) ? t : null
    const k = smooth(age, 0, 0.4) * (show.out === null ? 1 : 1 - smooth(t, show.out, show.out + 0.55))
    if (show.out !== null && k <= 0) {
      show = null
      return lamp.off()
    }
    lamp.aim(k, smooth(age, 0.05, 0.85), show.a, show.tone, show.dim, camera, night)
  }

  let until = -1
  const busy = (t, seconds) => {
    until = Math.max(until, t + seconds)
    return seconds
  }
  return {
    swell,
    whale,
    mast: group(boat,0,narrow?1.48:1.82,0),
    get until() {
      return until
    },
    /** Middle of the boat at its mooring, for the button over it. */
    boat: [bx, level + 0.75, bz],
    staff: moored.staff,
    sailing: (t) => t - left < SAIL,
    sail(t) {
      if (t - left < SAIL) return 0
      left = t
      heading = moored.yaw
      return busy(t, SAIL + 2.4)
    },
    /** Where the whale would come up. `gap` is the open water left of the house, in metres. */
    reach: { x: -R - 1.25, y: level, z: whaleZ },
    whaling: (t) => t - rise < SHOW + 0.7,
    hail(t, gap) {
      // Beside a tall panel there is only a strip of sea, so it swims close to the hull.
      const strip = (narrow || plan.square) && gap < 4, k = strip ? clamp((gap + 0.55) / 2.5, 0.55, 1) : clamp(gap / 3.2, 0.5, 1.22)
      berth = { x: strip ? -R - 0.72 - (gap + 0.55) / 2 : -R - 1.25 - clamp(gap * 0.5, 0.7, 3.6), z: whaleZ, k, yaw: strip ? 0.06 : 0.62, slap: false, dt: 0.02 }
      rise = t
      return busy(t, SHOW + 0.7)
    },
    feeding: (t) => !!dish && t - fed < scare + 2,
    /** `scared` is when the cat gets there, in seconds from now. */
    feed(t, x, z, yaw, scared) {
      fed = t
      dish = { x, z, yaw }
      scare = scared
      crumbs.clear()
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, r = 0.16 + 0.05 * i
        const fly = 0.75, ex = x + Math.cos(a) * r, ez = z + Math.sin(a) * r * 0.8
        const sx = x + 0.4, sy = floorY + 2.2, sz = z + 1.6
        crumbs.emit(t + i * 0.02, sx, sy, sz, (ex - sx) / fly, 2.0, (ez - sz) / fly, fly, 0.07, { pull: (2 * (sy + 2.0 * fly - floorY - 0.05)) / (fly * fly) })
      }
      dish.lay = t + 0.78
      return busy(t, scare + 2.6)
    },
    prepareBottle,
    mailing: () => !!mail,
    // Cancel only the visual trip. The receipt has already been handled by the host.
    cancelBottle() {
      if (!mail) return
      mail = null
      bottle.body.visible = bottle.page.visible = false
      drift.clear()
    },
    /** Only a verified receipt starts a trip. Queued bottles stay sealed. */
    post(t, a, hooks) {
      const x = clamp(a.x, -R + 2.5, narrow ? R - 6.6 : bx - 3.6), from = x > 0 ? -1 : 1
      mail = { a, from: t, sent: t, x, x0: x + from * (narrow ? 3.4 : 6), z: F + (narrow ? 1.75 : 2.1), span: 6.1, ...hooks }
      return busy(t, 6.3)
    },
    /** Light somebody up for as long as `hold(age)` says so. */
    shine(t, a, { tone = '#fff3d2', dim = 0.52, hold }) {
      show = { a, from: t, tone, dim, hold, out: null }
      return busy(t, 3)
    },
    get shining() {
      return !!show
    },
    wink(t) {
      winked = t
      return busy(t, 1.6)
    },
    tick(t, dt, camera, night) {
      berth.dt = dt
      drawWhale(t)
      drawGulls(t)
      if (dish?.lay && t > dish.lay) {
        // Crumbs lie where they fell until the birds have been.
        for (let i = 0; i < 16; i++) {
          const a = i * 2.4, r = 0.16 + 0.05 * i
          crumbs.emit(dish.lay - 0.2, dish.x + Math.cos(a) * r, floorY + 0.05, dish.z + Math.sin(a) * r * 0.8, 0, 0, 0, (scare - 0.8) * (0.45 + 0.55 * ((i * 7) % 16) / 16), 0.07, { pull: 0 })
        }
        dish.lay = 0
      }
      drawMail(t, camera)
      if (!mail) drift?.draw(t, 0, 0, 0, false)
      drawLamp(t, camera, night)
      spray.draw(t)
      crumbs.draw(t)
    },
  }
}
