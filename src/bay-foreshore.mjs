import * as T from '../assets/vendor/three.mjs'
import { bake, box, cylinder, group, mesh, lit } from './geometry.mjs'
import { angle, framePlan, officeAngle, officeFrame } from './panel-shape.mjs'
import { motion } from './bay-harbor-motion.mjs'
import { ease } from './bay-eve.mjs'
import { errands } from './bay-errands.mjs'

const tau = Math.PI * 2

// Lay out the channel once in the default projection. All positions stay in the
// world when the viewer pans, turns the camera or approaches a boat.
function chart(plan, w, h, level) {
  const v = plan.welcome ? officeAngle(plan) : angle(plan),
    fit = plan.welcome ? officeFrame(plan, w, h, v) : framePlan(plan, w, h, v)
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw)
  const at = (u, y) => {
    const a = ((u - 0.5) * w) / fit.scale
    const b = ((y - h / 2) / fit.scale + level * Math.cos(v.pitch)) / Math.sin(v.pitch)
    return [fit.x + a * c + b * s, fit.z - a * s + b * c]
  }
  const pixel = (x, z) => [
    w / 2 + ((x - fit.x) * c - (z - fit.z) * s) * fit.scale,
    h / 2 +
      (((x - fit.x) * s + (z - fit.z) * c) * Math.sin(v.pitch) - level * Math.cos(v.pitch)) * fit.scale,
  ]
  return {
    at,
    pixel,
    w,
    h,
    scale: fit.scale,
    yaw: v.yaw,
    square: plan.square,
    welcome: plan.welcome,
    wide: pixel(plan.width / 2 + 2.25, plan.depth / 2 + 1.45)[0] > w * 0.85,
  }
}

function ledges(chart, theme, pal, raft) {
  const { at, w, h, scale, yaw } = chart
  const land = new T.Group()
  const night = theme.dark,
    winter = theme.season === 'winter'
  const foam = night ? '#719db8' : '#d5f5ed'
  const rock = new T.IcosahedronGeometry(1)
  const round = new T.SphereGeometry(1, 9, 6)
  const k = Math.min(w * (w < 950 ? 0.084 : 0.099), h * 0.155) / scale
  function piece(u, y, size) {
    const [x, z] = at(u, y)
    const g = group(land, x, 0, z)
    g.scale.setScalar(size)
    g.rotation.y = yaw
    return g
  }
  function oval(g, x, y, z, a, b, d, color) {
    const o = mesh(g, round, color, x, y, z)
    o.scale.set(a, b, d)
    return o
  }
  function surf(g, x, z, a, b, arc, start) {
    const strip = new T.PlaneGeometry(1, 1, 17, 1)
    for (let i = 0; i <= 17; i++) {
      const theta = start + (arc * i) / 17,
        c = Math.cos(theta),
        s = Math.sin(theta)
      const r = 1 + 0.045 * Math.sin(theta * 5) + 0.026 * Math.cos(theta * 7)
      strip.attributes.position.setXYZ(i, (r - 0.019) * c, (r - 0.019) * s, 0)
      strip.attributes.position.setXYZ(i + 18, r * c, r * s, 0)
    }
    const band = mesh(g, strip, foam, x, 0.012, z)
    band.rotation.x = -Math.PI / 2
    band.scale.set(a, b, 1)
  }
  function kelp(g, x, y, z) {
    for (let i = -2; i <= 2; i++) {
      const leaf = mesh(
        g,
        new T.CylinderGeometry(0.014, 0.032, 0.137 + 0.036 * Math.cos(i * 2), 5),
        ['#31756e', '#68aa83', '#a5c379'][Math.abs(i)],
        x + i * 0.032,
        y + 0.048,
        z + 0.024 * (i % 2),
      )
      leaf.rotation.set(i * 0.24, i, -i * 0.41)
    }
  }
  for (const d of [-1, 1]) {
    const g = piece(d < 0 ? 0.018 : 0.982, h - (d < 0 ? 62 : 47), k)
    const stone = (x, z, r, height, color, tilt) => {
      const o = mesh(g, rock, color, -d * x, -0.09, z)
      o.scale.set(r, height, r * 0.78)
      o.rotation.set(tilt, d * r * 4, 0.15 * d)
    }
    oval(g, -d * 0.14, 0.002, 0, 1.07, 0.009, 0.87, night ? '#20425c' : '#428f99')
    surf(g, -d * 0.14, 0, 1.09, 0.88, tau, 0)
    surf(g, -d * 0.14, 0, 1.21, 0.96, 1.19, d < 0 ? 0.31 : 1.52)
    stone(-0.25, 0.09, 0.84, d < 0 ? 0.63 : 0.77, pal.rockTop, 0.22)
    stone(0.29, -0.22, 0.51, 0.43, pal.rock, -0.05)
    stone(0.63, 0.18, 0.45, 0.37, pal.rockTop, 0.14)
    stone(0.19, 0.53, 0.5, 0.54, pal.rock, 0.1)
    stone(0.96, -0.17, 0.16, 0.21, pal.rock, -0.2)
    kelp(g, -d * 0.51, 0.22, 0.07)
    kelp(g, d * 0.05, 0.42, 0.22)
    if (d > 0) kelp(g, -0.08, 0.39, -0.31)
  }
  // A brass mouth, a dark clapper and a pair of iron uprights above a painted float.
  const bell = piece(
    w < 750 ? 0.033 : w < 950 ? 0.028 : chart.wide ? 0.058 : 0.092,
    h - (w < 750 ? (chart.square ? 87 : 110) : w < 950 ? 89 : 117),
    Math.min(25, w * 0.024) / scale,
  )
  surf(bell, 0, 0, 0.79, 0.68, tau, 0)
  cylinder(bell, 0, 0.11, 0, 0.54, 0.23, '#b44332', 0.65, 10)
  cylinder(bell, 0, 0.264, 0, 0.48, 0.085, '#fff4ce', 0.54, 10)
  cylinder(bell, 0, 0.34, 0, 0.39, 0.12, '#ce5035', 0.47, 10)
  for (const d of [-1, 1]) box(bell, d * 0.29, 0.83, 0, 0.066, 0.96, 0.08, '#263c45', 0)
  box(bell, 0, 1.31, 0, 0.66, 0.069, 0.09, '#263c45', 0)
  cylinder(bell, 0, 0.953, 0, 0.105, 0.365, '#e5a448', 0.211, 8)
  cylinder(bell, 0, 0.785, 0, 0.226, 0.079, '#ffca60', 0.26, 8)
  oval(bell, 0, 0.69, 0, 0.075, 0.09, 0.075, '#764d35')
  oval(bell, 0, 1.43, 0, 0.107, 0.13, 0.107, '#ffe593')
  if (raft) {
    const floe = (u, y, size) => {
      const g = piece(u, y, k * size)
      const base = cylinder(g, 0, 0.065, 0, 1, 0.126, winter ? '#90cfdc' : '#975238', 0.91, 8)
      base.scale.z = 0.63
      cylinder(g, 0, 0.147, 0, 0.91, 0.065, winter ? '#edfaff' : '#ffcb7a', 1, 8).scale.z = 0.63
      surf(g, 0, 0, 1.06, 0.68, 3.83, 2.85)
      return g
    }
    const home = chart.welcome ? (w < 750 ? .86 : .893) : w < 750 ? 0.888 : w < 950 ? 0.894 : chart.wide ? 0.891 : 0.884
    const y = h - (chart.welcome ? (w < 380 ? 146 : w < 750 ? 118 : 85) : w < 750 ? (chart.square ? 163 : 114) : w < 950 ? 143 : chart.wide ? 157 : 146)
    const ice = floe(home, y, chart.welcome ? Math.min(42 / (k * scale), .96) : w < 750 ? 0.7 : 0.58)
    if (winter) {
      floe(home - 0.043, y + 38, 0.19)
      floe(home + 0.042, y - 30, 0.145)
    }
    raft.position.copy(ice.position)
    raft.rotation.copy(ice.rotation)
    raft.scale.copy(ice.scale).multiplyScalar(2)
    raft.updateWorldMatrix(false, true)
  }
  bake(land, false)
  rock.dispose()
  round.dispose()
  return land.children.find((o) => o.isMesh).geometry
}

// Both costumes and the sleeping pup use the same local coordinates. Register
// the extremities before their parents so the batch bakes each vertex once.
export function sealPup(raft, move, fest, small = false) {
  const ghost = fest === 'halloween'
  const body = group(raft, 0, 0.27, 0)
  const face = group(body, -0.211, 0.084, 0.047)
  const eyes = group(face, 0, 0.034, 0.148)
  const tail = group(body, 0.236, -0.04, 0)
  const fins = []
  const prop = group(raft)
  const dark = '#18233c'
  const orb = new T.SphereGeometry(1, small ? 12 : 16, small ? 8 : 10)
  const bead = new T.SphereGeometry(1, 8, 5)
  const mote = new T.SphereGeometry(1, 5, 3)
  function oval(p, x, y, z, a, b, c, color) {
    const o = mesh(p, a >= 0.15 ? orb : a < 0.033 ? mote : bead, lit(color), x, y, z)
    // Festival colours get their key light from harbor(). The winter pup
    // outside that batch needs its own soft modelling on the round shapes.
    if (!fest) {
      const geo = o.geometry.clone()
      o.geometry = geo
      const n = geo.attributes.normal
      const rgb = new T.BufferAttribute(new Float32Array(3 * n.count), 3)
      const tint = o.material.color
      for (let i = 0; i < n.count; i++) {
        const light = 0.54 + 0.6 * Math.max(0, -0.43 * n.getX(i) + 0.76 * n.getY(i) + 0.47 * n.getZ(i))
        rgb.setXYZ(i, tint.r * light, tint.g * light, tint.b * (light + 0.063))
      }
      geo.setAttribute('color', rgb)
    }
    o.scale.set(a, b, c)
    return o
  }
  oval(body, 0.034, 0, 0, 0.299, 0.158, 0.18, ghost ? '#d8efe9' : '#9db6cd')
  oval(body, 0.014, -0.071, 0, 0.228, 0.103, 0.164, '#fff1d7')
  oval(face, 0, 0, 0, 0.183, 0.189, 0.167, ghost ? '#f3fffb' : '#d5e1ea')
  for (const d of [-1, 1]) {
    oval(eyes, d * 0.076, 0, 0, 0.023, ghost ? 0.048 : 0.028, 0.018, dark)
    oval(eyes, d * 0.076 - 0.005, 0.009, 0.015, 0.007, 0.007, 0.005, '#ffffff')
    oval(face, d * 0.114, -0.011, 0.122, 0.029, 0.016, 0.017, '#ff8d87')
    oval(tail, 0.105, 0, d * 0.064, 0.126, 0.044, 0.065, '#6686a7').rotation.y = -0.43 * d
    const fin = group(body, -0.06, -0.028, d * 0.14)
    oval(fin, 0.078, 0, d * 0.047, 0.139, 0.046, 0.073, '#7291b0').rotation.y = -0.56 * d
    fins.push(fin)
  }
  oval(face, 0, -0.037, 0.171, 0.066, 0.043, 0.034, '#fff2d5')
  oval(face, 0, -0.016, 0.207, 0.026, 0.019, 0.016, dark)
  if (!fest) {
    for (let i = 0; i < 3; i++) {
      const x = 0.026 + i * 0.075
      const y = 0.158 * Math.sqrt(1 - ((x - 0.034) / 0.299) ** 2 - (0.04 / 0.18) ** 2)
      oval(body, x, y, 0.04, 0.03, 0.012, 0.025, '#6788a6').rotation.set(0.18, 0, -0.35 * i / 2)
    }
    oval(prop, 0, 0, 0, 0.123, 0.123, 0.123, '#117f65')
    for (let i = -1; i <= 1; i++)
      oval(prop, 0.056 * i, 0, 0, 0.036, 0.131 - 0.015 * Math.abs(i), 0.129 - 0.01 * Math.abs(i),
        i === 0 ? '#a9db50' : '#55bc64').rotation.z = -0.31
    oval(prop, 0.052, 0.123, 0, 0.035, 0.071, 0.023, '#85c83f').rotation.z = -0.92
  }
  const rings = [0, 1].map(() => {
    const g = group(raft)
    mesh(g, new T.TorusGeometry(1, 0.038, 3, 26), lit('#baffff'), 0, 0, 0).rotation.x = -Math.PI / 2
    return g
  })
  const drops = Array.from({ length: 7 }, (_, i) => {
    const g = group(raft)
    oval(g, 0, 0, 0, 0.032, 0.048, 0.032, i % 2 ? '#57dfff' : '#e4ffff')
    return g
  })
  for (const part of [eyes, face, tail, ...fins, body, prop, ...rings, ...drops]) move(part, null, true)

  const nose = new T.Vector3()
  const home = new T.Vector3(0, 0.17, 0)
  if (!fest || fest === 'christmas') home.set(-0.031, 0.049, 0.201)
  const tilt = fest === 'newyear' ? 0.185 : ghost ? -0.464 : 0
  const contact = !fest ? 0.132 : ghost ? 0.106 : fest === 'newyear' ? 0.071 : 0.055
  // In portrait the right-hand shore is close. Surface off the front
  // corner instead, keeping the seal's face and the spout inside the frame.
  const exitX = small ? 0.416 : 0.61
  const exitZ = small ? 0.41 : 0.19
  const durations = [3.42, 3.18, 4.52]
  let next = 0, start, last, paused, over = false, look = 0
  let aimX = 0, aimY = 0, yaw = 0, pitch = 0
  const clamp = x => Math.max(0, Math.min(1, x))
  function pose(t) {
    const dt = last === undefined ? 0 : Math.min(0.15, t - last)
    last = t
    const a = start === undefined ? -1 : t - start
    const trick = a < 0 ? -1 : next
    const step = (from, to) => ease((a - from) / (to - from))
    const beat = (from, peak, to) => step(from, peak) - step(peak, to)
    const awake = trick < 0 ? 0 : step(0, 0.26) - step(durations[trick] - 0.42, durations[trick])
    look += (Number(over) - look) * Math.min(1, dt * 8)
    if (!over && look < 0.003) look = 0
    yaw += (aimX - yaw) * Math.min(1, dt * 11)
    pitch += (aimY - pitch) * Math.min(1, dt * 11)
    const alert = Math.max(look, awake)
    let x = 0, y = 0.27, z = 0, roll = 0, bow = 0, squash = 0, stroke = 0, flip = 0, blink = 0
    let lift = 0.084 + 0.069 * alert - (fest ? 0 : 0.068 * (1 - alert))
    let nod = -0.43 - 0.21 * alert - pitch * look, turn = -0.24 + yaw * look
    let balance = 0, flight = 0, splash = 0, pat = 0, back = 0
    if (trick === 0) {
      // Tip the headpiece forward, load the neck, flick and cushion the catch.
      const dip = beat(0.23, 0.65, 0.92) + beat(2.18, 2.4, 2.7)
      const toss = beat(0.65, 0.92, 1.45)
      balance = step(0.1, 0.59) - step(2.61, 3.14)
      flight = clamp((a - 0.92) / 1.26)
      bow = 0.14 * dip - 0.29 * toss
      lift += 0.053 * toss - 0.077 * dip
      nod += -0.78 * balance + 0.23 * dip
      turn -= 0.47 * balance
      squash = 0.12 * dip
      flip = 0.44 * dip - 0.32 * toss
      blink = dip ** 4
    } else if (trick === 1) {
      // Present the belly, pat it twice, then use the kick to roll through.
      pat = beat(0.68, 0.84, 1.12) + beat(1.17, 1.33, 1.64)
      back = step(0.19, 0.78) - step(1.66, 2.49)
      const land = beat(2.31, 2.52, 2.76)
      roll = 0.32 * beat(0, 0.19, 0.49) - 2.16 * back - tau * step(1.66, 2.49) -
        0.16 * land + 0.08 * beat(2.52, 2.74, 3.04)
      z = 0.01 * back + 0.075 * beat(1.64, 2.35, 3.12)
      // Clear the raft with the crown points or the ghost hood upside down.
      const clearance = fest === 'newyear' || ghost ? 0.285 : 0.21
      y += 0.044 * back + clearance * beat(1.65, 2.04, 2.49) - 0.024 * land
      lift -= 0.145 * back
      squash = 0.19 * pat + 0.2 * land
      stroke = -0.46 * back * (1 - pat)
      flip = 0.55 * pat - 0.46 * beat(1.44, 1.7, 2.18)
      blink = pat + land
    } else if (trick === 2) {
      // Dive head first. Cross beneath the waterline, then push up in two strokes.
      const load = beat(0, 0.29, 0.54)
      const jump = step(0.28, 1.06)
      const rise = step(1.49, 2.08)
      const swim = step(2.8, 4.17)
      const heave = beat(2.84, 3.24, 3.58) + 0.55 * beat(3.56, 3.83, 4.12)
      const land = beat(3.89, 4.12, 4.38)
      const spray = step(2.04, 2.22) - step(2.45, 2.79)
      splash = a < 1.57 ? 0.79 : 1.81
      x = 0.09 * load - 0.78 * jump + (0.78 + exitX) * step(1.03, 1.66) - exitX * swim
      z = 0.19 * jump + (exitZ - 0.19) * step(1.03, 1.66) - exitZ * swim
      y += 0.22 * beat(0.28, 0.59, 0.89) - 0.92 * step(0.62, 1.13) +
        0.705 * rise + 0.215 * step(2.78, 3.5) + 0.089 * heave - 0.034 * land
      bow = -0.47 * beat(0.26, 0.54, 0.75) + 1.03 * beat(0.54, 0.91, 1.35) -
        1.33 * (step(1.27, 1.66) - step(2.77, 3.59)) - 0.23 * heave
      turn += 0.29 * rise * (1 - swim)
      nod -= 0.44 * spray
      squash = 0.21 * (load + land)
      lift -= 0.088 * load
      flip = 0.74 * load - 0.51 * jump * (1 - rise) + 0.41 * heave
      stroke = -0.82 * beat(0.31, 0.59, 0.98) + 0.94 * heave
      blink = load + land
    }
    body.position.set(x, y, z)
    body.rotation.set(roll, -0.117, bow, 'YZX')
    body.scale.set(1 + 0.54 * squash, 1 - squash, 1 + 0.31 * squash)
    face.position.y = lift
    face.rotation.set(nod + 2.04 * back, turn, -0.7 * bow - 0.19 * back, 'ZXY')
    eyes.scale.y = 0.2 + 0.8 * (fest ? 1 : alert) * (1 - clamp(blink))
    tail.rotation.z = 0.38 + flip + look * (0.18 + 0.29 * Math.sin(t * 9))
    fins.forEach((fin, i) => {
      const d = i ? 1 : -1
      fin.position.set(-0.06, -0.028 - 0.103 * pat, d * (0.14 - 0.015 * pat))
      fin.rotation.set(d * (0.21 + stroke) * (1 - pat), d * 1.22 * pat, -0.15 - 0.72 * stroke - 0.43 * pat, 'ZXY')
    })
    body.updateMatrix()
    face.updateMatrix()
    nose.set(0, -0.016, 0.212).applyMatrix4(face.matrix).applyMatrix4(body.matrix)
    prop.position.copy(home)
    prop.quaternion.copy(body.quaternion)
    if (fest && fest !== 'christmas') {
      prop.position.applyMatrix4(face.matrix)
      prop.quaternion.multiply(face.quaternion)
    }
    prop.position.applyMatrix4(body.matrix)
    prop.rotateZ(tilt)
    if (balance > 0) {
      const arc = 4 * flight * (1 - flight)
      prop.position.lerp(nose, balance)
      prop.position.y += contact * balance + 0.57 * arc + 0.17 * Math.sin(Math.PI * balance)
      prop.position.x -= 0.049 * balance + 0.12 * arc
      prop.position.z += 0.18 * Math.sin(Math.PI * balance) - 0.025 * balance
      prop.quaternion.slerp(flat, balance)
      prop.rotateZ(tau * 2 * flight)
    }
    if (!fest) prop.scale.setScalar(balance)
    waterPlay(a, splash)
    raft.updateWorldMatrix(true, true)
    if (start !== undefined && t >= start + durations[next]) {
      start = undefined
      next = (next + 1) % durations.length
    }
  }
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.38)
  function waterPlay(a, splash) {
    const exit = splash > 1
    const x = exit ? exitX : -0.72
    const z = exit ? exitZ : 0.19
    rings.forEach((ring, i) => {
      const age = (a - splash - i * 0.16) / (exit ? 1.37 : 0.61)
      const k = !splash || age <= 0 || age >= 1 ? 0 : 0.11 + 0.39 * age
      // Let each crest sink below the sea as it spreads.
      ring.position.set(x, 0.026 - 0.05 * ease((age - 0.61) / 0.39), z)
      ring.scale.setScalar(k)
    })
    const jet = a > 2.14
    drops.forEach((drop, i) => {
      const u = jet ? (a - 2.14 - i * 0.054) / 0.59 : (a - splash - i * 0.009) / (exit ? 0.27 : 0.57)
      if (!splash || u <= 0 || u >= 1) return drop.scale.setScalar(0)
      const arc = 4 * u * (1 - u)
      const az = i * 2.4
      if (jet) {
        drop.position.copy(nose)
        drop.position.x -= u * (0.38 + 0.083 * Math.cos(az))
        drop.position.y += 0.39 * arc - 0.11 * u
        drop.position.z += 0.12 * u * Math.sin(az)
      } else {
        drop.position.set(x + 0.36 * u * Math.cos(az), arc * (0.19 + 0.04 * (i % 4)), z + 0.34 * u * Math.sin(az))
      }
      drop.rotation.z = 0.9 - u * 2.1
      drop.scale.setScalar(Math.sqrt(arc))
    })
  }

  const point = new T.Vector3()
  const center = new T.Vector3()
  const inverse = new T.Matrix4()
  const local = new T.Raycaster().ray
  const near = (x, y, z, r) => local.distanceSqToPoint(center.set(x, y, z)) < r * r
  return {
    body, face, prop,
    hit(ray) {
      if (raft.parent?.visible === false) return false
      local.copy(ray).applyMatrix4(inverse.copy(raft.matrixWorld).invert())
      // Keep the original footprint during a dive: a rapid second tap
      // must not reach a building or become a double-click to reset zoom.
      const footprint = near(-0.215, 0.36, 0.04, 0.29) || near(0.04, 0.27, 0, 0.26) || near(0.32, 0.245, 0, 0.185)
      const item = prop.scale.x > 0 && local.distanceSqToPoint(prop.position) < 0.17 ** 2
      if (!footprint && !item && !(start !== undefined && local.distanceSqToPoint(nose) < 0.34 ** 2)) return false
      local.closestPointToPoint(center.set(-0.21, 0.36, 0.04), point)
      aimX = 1.38 * clamp((point.x + 0.49) / 0.83) - 0.47
      aimY = 0.69 * clamp((point.y - 0.12) / 0.48) - 0.34
      return true
    },
    hover(value) {
      over = value && start === undefined
    },
    play(t) {
      if (start !== undefined) return 0
      start = t
      over = false
      return durations[next]
    },
    tick(t, still) {
      if (still) over = false
      if (still && !paused && (look || start !== undefined)) {
        start = undefined
        look = 0
        pose(t)
      }
      paused = still
      if (start !== undefined || over || look || last === undefined) pose(t)
      else last = t
    },
  }
}

export function foreshore(water, world, own, plan, theme, pal, level, moored) {
  let fleet, raft, layout, coast
  const shore = {
    mountSeal(raft, move, small) {
      shore.seal = sealPup(raft, move, theme.festival, small)
      return shore.seal
    },
    pick(ray, people) {
      if (shore.seal?.hit(ray)) return 'seal'
      return fleet?.pick(ray, people)
    },
    update(...args) {
      fleet?.update(...args)
    },
    tick(t, still, camera, w, h, cafe) {
      if (fleet && (layout?.w !== w || layout.h !== h)) {
        layout = chart(plan, w, h, level)
        coast.geometry.dispose()
        coast.geometry = ledges(layout, theme, pal, raft)
        fleet.layout(layout)
      }
      const surface = level + water.position.y
      if (raft && raft.position.y !== surface) {
        raft.position.y = surface
        raft.updateWorldMatrix(false, true)
      }
      shore.seal?.tick(t, still)
      fleet?.tick(t, still, camera, surface, cafe)
    },
  }
  if (!plan.studio || plan.focused) return theme.festival ? shore : undefined
  fleet = errands(world, own, plan, theme, moored)
  if (!theme.festival && (theme.season === 'winter' || plan.welcome)) {
    raft = new T.Group()
    // In an empty office the pup greets visitors on a float in warm weather, ice in winter.
    const rig = motion()
    shore.mountSeal(raft, rig.move)
    rig.finish(world, own)
  }
  // The cached colour passes include these outlying rocks. They need no shadow
  // map, depth prepass or continuous redraw. Their parent already follows the tide.
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, transparent: true })
  coast = new T.Mesh(new T.BufferGeometry(), mat)
  coast.position.y = level
  coast.updateMatrix()
  water.add(coast)
  own.push(mat)
  return shore
}
