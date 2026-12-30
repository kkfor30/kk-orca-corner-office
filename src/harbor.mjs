// Marine studio equipment, chairs, coastal transfer lift, office cat,
// and live station status bindings for the Tide Bay Studio (harbor theme).
import * as T from '../assets/vendor/three.mjs'
import { group, mesh, box, ball, cylinder, ring, rod, bake, lit, metal } from './geometry.mjs'
import { floorY as F, RISE as Y, DESK, SEAT, RUN, navigator } from './plan.mjs'
import { buildBayEnvironment } from './bay-environment.mjs'

const cream = '#efe6d6', mist = '#b8d4d6', sea = '#1f6775', ink = '#153447', edge = '#244b5e'
const sun = '#e89d4d', coral = '#cf6a50', sage = '#57a885', steel = '#567889'
const tealGlow = lit('#6ae8d6'), pearl = lit('#fff4d4'), amber = lit('#ffbe62')
const brass = metal('#d69748')
const tau = 2 * Math.PI

function wheel(p, x, y, z, r, t, c, n = 1) {
  const w = ring(p, x, y, z, r, t, c, tau * n)
  w.rotation.x = Math.PI / 2
  return w
}
function stripe(p, x, y, z, w, h, d, c) {
  return box(p, x, y, z, w, h, d, c, 0)
}
function dot(p, x, y, z, r, c) {
  return ball(p, x, y, z, r, r, r, c)
}

export function podChair(g, type) {
  if(type===5){
    // A low lily pad with a single notch and a folded bud on the far edge.
    cylinder(g,0,.068,-.027,.401,.114,ink,.449,14)
    cylinder(g,0,.157,-.027,.357,.082,brass,.374,14)
    cylinder(g,0,.239,-.027,.498,.123,sea,.395,18)
    cylinder(g,0,.293,-.027,.547,.06,cream,.52,18)
    const leaf=wheel(g,0,.318,-.027,.458,.061,'#68aa75',.952)
    leaf.rotation.z=.978
    cylinder(g,0,.329,-.027,.443,.063,'#9ac675',.496,20)
    for(const s of [-1,1]){
      const rib=box(g,s*.474,.325,.002,.31,.032,.042,'#b3d177',.014)
      rib.rotation.y=-.253*s
    }
    const lily=group(g,-.508,.364,-.181)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      const petal=ball(lily,.068*Math.sin(a),0,.068*Math.cos(a),.045,.051,.078,i%2?'#ff9399':'#ffbdad')
      petal.rotation.set(-.43,a,0,'YXZ')
    }
    dot(lily,0,.046,0,.058,sun)
    return
  }
  if(type===4){
    // Open stern for a swimming tail, a low upholstered ring for the fins.
    cylinder(g,0,.063,0,.403,.08,ink,.435,16)
    cylinder(g,0,.11,0,.351,.053,mist,.383,16)
    cylinder(g,0,.161,0,.265,.056,steel,.304,14)
    cylinder(g,0,.334,0,.235,.396,sea,.299,14)
    cylinder(g,0,.504,0,.319,.115,mist,.252,14)
    cylinder(g,0,.597,0,.379,.135,steel,.316,14)
    wheel(g,0,.562,0,.332,.033,tealGlow)
    g=group(g,0,.436,0)
    cylinder(g,0,.226,0,.51,.1,cream,.459,18)
    cylinder(g,0,.286,0,.482,.108,sea,.506,18)
    wheel(g,0,.332,0,.395,.064,ink)
    wheel(g,0,.367,0,.391,.035,mist)
    for(let i=0;i<8;i++){
      const cushion=wheel(g,0,.364,0,.466,.082,i%2?cream:coral,.122)
      cushion.rotation.z=i*Math.PI*.25
    }
    cylinder(g,0,.368,0,.323,.035,'#347b88',.339,14)
    for(const s of [-1,1]){
      box(g,s*.505,.49,0,.108,.26,.406,cream,.04)
      box(g,s*.506,.636,.004,.122,.081,.469,sea,.034)
      cylinder(g,s*.569,.494,.023,.071,.014,brass,.071,10).rotation.z=Math.PI/2
    }
    return
  }
  // One material family per chair type so all chairs of that family remain one instanced draw.
  const c = [sea, '#395575', '#c26850', '#356a78'][type]
  const t = [mist, '#9ec4e8', '#f5bf7e', '#8ce0cf'][type]
  // The front of the cushion stops behind the knees, including on short
  // figures. The plinth leaves room for boots to swing on the footwell.
  const base=group(g,0,0,-.154)
  base.scale.z=.719
  cylinder(base, 0, 0.063, 0, 0.385, 0.093, ink, 0.435, 14)
  cylinder(base, 0, 0.104, 0, 0.349, 0.051, t, 0.373, 14)
  cylinder(base, 0, 0.142, 0, 0.317, 0.03, edge, 0.333, 14)
  if (type !== 0) cylinder(base, 0, 0.218, 0, 0.112, 0.152, steel, 0.153, 10)
  box(g, 0, SEAT - 0.092-(type===3?.054:0), -.16, 1.037, 0.191, type===3?.486:.635, c, 0.095)
  box(g, 0, SEAT - 0.183, -.172, 1.052, 0.074, 0.617, cream, 0.036)
  const back = group(g, 0, SEAT + 0.406, -0.477)
  back.rotation.x = type === 2 ? -0.182 : -0.101
  if(type===1||type===2){
    // Only the lower back is supported. The upper edge clears loose locks and capes.
    back.position.y-=.136
    back.scale.y=.747
  }
  if(type===0){
    back.position.y-=.043
    back.rotation.x=-.155
    back.scale.y=.902
  }
  if (type === 3) {
    back.position.z-=.133
    const padGeo = new T.SphereGeometry(1, 12, 8)
    const outer = mesh(back, padGeo, cream, 0, 0.065, -0.126)
    outer.scale.set(0.653, 0.609, 0.199)
    const inner = mesh(back, padGeo, c, 0, 0.076, -0.065)
    inner.scale.set(0.597, 0.548, 0.193)
  } else {
    box(back, 0, 0.09, -0.058, 1.068, 1.007, 0.19, cream, 0.09)
    box(back, 0, 0.076, 0.034, 0.938, 0.878, 0.143, c, 0.067)
    if (type === 1) {
      for (const s of [-1, 1]) {
        box(back, 0.432 * s, 0.207, 0.021, 0.174, 0.851, 0.226, ink, 0.07).rotation.z = -s * 0.17
      }
    }
  }
  box(back, 0, 0.337, -0.226, 0.562, 0.122, 0.06, ink, 0)
  box(back, 0, 0.337, -0.26, 0.346, 0.037, 0.018, t, 0)
  const arms=group(g,0,0,-.122)
  arms.scale.set(type===3?1.164:1.028,1,.79)
  for (const s of [-1, 1]) {
    box(arms, s * 0.539, SEAT + 0.08, -0.011, 0.104, 0.429, 0.43, cream, 0.047)
    box(arms, s * 0.539, SEAT + 0.281, -0.011, 0.129, 0.082, 0.53, c, 0.04)
    cylinder(arms, s * 0.601, SEAT + 0.107, -0.071, 0.095, 0.046, ink, 0.095, 10).rotation.z = Math.PI / 2
    cylinder(arms, s * 0.627, SEAT + 0.107, -0.071, 0.06, 0.018, t, 0.06, 10).rotation.z = Math.PI / 2
  }
}

function equipment(g, k) {
  // Real tabletop studio prop, named by a figure's "desk". g is in tabletop coordinates.
  if (k === 'bars') {
    box(g, 0, 0.032, 0, 0.414, 0.064, 0.226, ink, 0.027)
    for (let i = 0; i < 3; i++) {
      const rise = 0.132 + i * 0.11
      box(g, (i - 1) * 0.127, 0.068 + rise / 2, 0, 0.091, rise, 0.121, [sea, coral, sun][i], 0.018)
    }
  } else if (k === 'parcel') {
    box(g, 0, 0.144, 0, 0.336, 0.292, 0.291, '#c6834e', 0.023)
    box(g, 0, 0.151, 0, 0.072, 0.294, 0.299, '#f2c888', 0.011)
    stripe(g, -0.09, 0.104, -0.15, 0.106, 0.074, 0.014, '#f8e6c6')
    stripe(g, -0.09, 0.104, -0.16, 0.062, 0.025, 0.01, ink)
  } else if (k === 'microphone') {
    cylinder(g, 0, 0.029, 0, 0.141, 0.055, ink)
    rod(g, [0, 0.05, 0], [0, 0.18, 0], 0.023, edge)
    for (const d of [-1, 1]) {
      rod(g, [0, 0.165, 0], [d * 0.123, 0.207, 0], 0.023, edge)
      rod(g, [d * 0.123, 0.207, 0], [d * 0.123, 0.282, 0], 0.023, edge)
    }
    box(g, 0, 0.31, 0, 0.19, 0.265, 0.183, sea, 0.088)
    for (let i = 0; i < 3; i++) stripe(g, 0, 0.264 + i * 0.058, -0.096, 0.127, 0.017, 0.013, pearl)
  } else if (k === 'camera') {
    box(g, 0, 0.118, 0, 0.345, 0.209, 0.18, ink)
    for (const s of [-1, 1]) {
      cylinder(g, s * 0.084, 0.286, 0, 0.09, 0.098, steel).rotation.x = Math.PI / 2
      cylinder(g, s * 0.084, 0.286, 0.057, 0.056, 0.012, pearl).rotation.x = Math.PI / 2
    }
    cylinder(g, 0.216, 0.133, 0, 0.085, 0.11, sea, 0.053).rotation.z = -Math.PI / 2
  } else if (k === 'books') {
    for (let j = 0; j < 3; j++) {
      const h = 0.045 + 0.089 * j, w = 0.366 - j * 0.039
      box(g, 0, h, 0, w, 0.081, 0.246, [sun, cream, sea][j], 0.014)
      stripe(g, 0.011, h, 0, 0.055, 0.085, 0.25, ink)
    }
  } else if (k === 'server') {
    box(g, 0, 0.222, 0, 0.282, 0.444, 0.286, edge)
    for (let j = 0; j < 4; j++) {
      stripe(g, 0, 0.092 + j * 0.086, -0.15, 0.215, 0.064, 0.025, ink)
      stripe(g, 0.065, 0.092 + j * 0.086, -0.17, 0.043, 0.026, 0.022, j === 0 ? amber : tealGlow)
    }
  } else if (k === 'brushes') {
    cylinder(g, 0, 0.109, 0, 0.117, 0.219, coral, 0.081)
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 0.062
      rod(g, [x * 0.21, 0.115, 0], [x, 0.342 + 0.042 * (j % 3), 0], 0.017, [sun, sea, coral, ink, sage][j])
      ball(g, x, 0.362 + 0.042 * (j % 3), 0, 0.027, 0.044, 0.027, pearl)
    }
  } else if (k === 'globe') {
    cylinder(g, 0, 0.033, 0, 0.143, 0.066, ink)
    dot(g, 0, 0.223, 0, 0.119, sea)
    ring(g, 0, 0.222, 0, 0.176, 0.014, brass).rotation.x = 0.42
    ring(g, 0, 0.222, 0, 0.164, 0.013, tealGlow).rotation.y = 0.91
  } else {
    cylinder(g, 0, 0.031, 0, 0.154, 0.062, ink)
    rod(g, [0, 0.065, 0], [-0.078, 0.239, 0], 0.048, sea)
    rod(g, [-0.078, 0.239, 0], [0.12, 0.335, 0], 0.038, sun)
    dot(g, -0.078, 0.239, 0, 0.058, ink)
    for (const d of [-1, 1]) rod(g, [0.12, 0.335, 0], [0.146 + d * 0.055, 0.249, 0], 0.016, ink)
  }
}

function ferry(p, plan, glass) {
  // Coastal timber-and-steel inclined transfer lift between the two storeys.
  // Keeps exact stairs.x, RUN, Y geometry for walking/riding compatibility.
  const { stairs: s } = plan
  const g = group(p, s.x, F, s.top)
  const teak = '#b88350'
  for (const j of [-1, 1]) {
    const x = j * 1.14
    rod(g, [x, -0.15, RUN], [x, Y - 0.15, 0], 0.115, ink)
    rod(g, [x, 0.02, RUN], [x, Y + 0.02, 0], 0.032, brass)
    rod(g, [x, 0.76, RUN], [x, Y + 0.76, 0], 0.062, teak)
    for (let k = 0; k <= 4; k++) {
      rod(g, [x, (k * Y) / 4 - 0.15, RUN * (1 - k / 4)], [x, (k * Y) / 4 + 0.75, RUN * (1 - k / 4)], 0.032, edge)
    }
    const shield = mesh(g, new T.PlaneGeometry(Math.hypot(Y, RUN), 0.62), glass, x, Y / 2 + 0.38, RUN / 2)
    shield.rotation.order = 'YXZ'
    shield.rotation.y = Math.PI / 2
    shield.rotation.z = Math.atan2(Y, RUN)
    for (const k of [0, 1]) {
      const z = k ? 0 : RUN, h = k ? Y : 0
      cylinder(g, x, h + 0.48, z, 0.095, 0.96, ink)
      cylinder(g, x, h + 0.95, z, 0.098, 0.11, j < 0 ? amber : tealGlow)
      for (let i = 0; i < 2; i++) {
        rod(
          g,
          [j * 0.55 - 0.19 + i * 0.38, h + 0.02, z + 0.14 - 0.18 * k],
          [j * 0.55, h + 0.02, z + 0.14 - 0.18 * k - j * 0.14],
          0.024,
          j < 0 ? amber : tealGlow,
        )
      }
    }
    rod(g, [j * 0.53, -0.22, RUN], [j * 0.53, Y - 0.22, 0], 0.075, steel)
  }
  for (let i = 1; i <= 3; i++) {
    const z = (RUN * i) / 4
    box(g, 0, (Y * (1 - i / 4) - 0.28) / 2, z, 2.02, Y * (1 - i / 4) - 0.28, 0.12, edge, 0.02)
    stripe(g, 0, Y * (1 - i / 4) - 0.4, z + 0.08, 1.72, 0.045, 0.02, brass)
  }
}

function capsule(parent) {
  const pad = group(parent)
  cylinder(pad, 0, -0.104, 0, 0.57, 0.155, ink, 0.485, 22)
  cylinder(pad, 0, -0.026, 0, 0.55, 0.045, cream, 0.562, 22)
  wheel(pad, 0, -0.072, 0, 0.565, 0.024, tealGlow)
  for (const s of [-1, 1]) {
    rod(pad, [s * 0.51, -0.1, 0], [s * 0.51, 0.39, -0.15], 0.038, edge)
    rod(pad, [s * 0.51, 0.394, -0.19], [s * 0.51, 0.394, 0.24], 0.044, brass)
  }
  return bake(pad)
}

function pet(world, plan) {
  const cat = group(world), body = group(cat)
  ball(body, 0, 0.265, 0, 0.182, 0.174, 0.29, ink)
  ball(body, 0, 0.246, 0.07, 0.158, 0.156, 0.223, cream)
  ball(body, 0, 0.372, 0.217, 0.24, 0.207, 0.19, ink)
  ball(body, 0, 0.36, 0.313, 0.197, 0.162, 0.117, cream)
  for (const d of [-1, 1]) {
    cylinder(body, d * 0.136, 0.545, 0.207, 0.007, 0.231, ink, 0.102, 8).rotation.z = -d * 0.27
    dot(body, d * 0.086, 0.4, 0.414, 0.039, ink)
    dot(body, d * 0.093, 0.414, 0.441, 0.013, pearl)
    dot(body, d * 0.119, 0.116, 0.178, 0.086, cream)
    dot(body, d * 0.119, 0.114, -0.114, 0.082, ink)
  }
  dot(body, 0, 0.346, 0.438, 0.019, coral)
  wheel(body, 0, 0.235, 0.203, 0.143, 0.024, amber)
  const tail = group(cat, 0, 0.261, -0.226)
  rod(tail, [0, 0, 0], [0, 0.222, -0.226], 0.046, ink)
  rod(tail, [0, 0.222, -0.226], [0.036, 0.368, -0.186], 0.044, ink)
  dot(tail, 0.036, 0.37, -0.18, 0.051, cream)
  bake(body)
  bake(tail)
  const { x, z } = plan.table
  const pathfinder = navigator(plan)
  const start = { x, z: z + 3.54, floor: 0 }, stop = { x: plan.kitchen.x + 0.6, z: plan.edge + 0.82, floor: 0 }
  const route = pathfinder.route(start, stop)
  const points = [[x, start.z], ...(route ?? [])], L = [0]
  for (let i = 1; i < points.length; i++) {
    L.push(L[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  }
  const duration = L.at(-1) / 1.88
  const cycle = duration * 2 + 16
  let shift = 1, hunt = null
  /** Walk a list of points at a pace, by distance. */
  const along = (list, d) => {
    for (let i = 1; i < list.length; i++) {
      const [x0, z0] = list[i - 1], [x1, z1] = list[i], l = Math.hypot(x1 - x0, z1 - z0)
      if (d <= l || i === list.length - 1) {
        const f = Math.min(1, d / Math.max(0.001, l))
        return [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, Math.atan2(x1 - x0, z1 - z0)]
      }
      d -= l
    }
    return [...list[0], 0]
  }
  const sum = (list) => list.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - list[i][0], p[1] - list[i][1]), 0)
  /** Birds on the deck: creep up and pounce. Returns the seconds until it lands, or 0. */
  function lure(t, tx, tz) {
    const high = cat.position.y > F + 0.12
    const from = { x: high ? x : cat.position.x, z: high ? start.z : cat.position.z, floor: 0 }
    const way = pathfinder.route(from, { x: tx, z: tz, floor: 0 }), home = pathfinder.route({ x: tx, z: tz, floor: 0 }, start)
    if (!way?.length || !home?.length) return 0
    const list = [[from.x, from.z], ...way], long = Math.max(0, sum(list) - 1.5)
    // The birds get their meal first: the cat watches for a while, then sets off.
    const pace = Math.max(1.5, Math.min(3.4, long / 5)), wait = Math.max(0.8, 6.4 - long / pace)
    const creep = wait + long / pace, pounce = creep + 0.75
    if (pounce > 13) return 0
    hunt = { t, list, long, pace, wait, creep, pounce, high: high ? [cat.position.x, cat.position.z] : null, to: [tx, tz], back: [[tx, tz], ...home], angle: 0 }
    hunt.end = pounce + 0.36 + 2.6 + sum(hunt.back) / 1.88
    return pounce + 0.1
  }
  function stalk(t) {
    const h = hunt, age = t - h.t
    let y = 0, low = 0, a, b, angle
    if (age < h.wait) {
      const k = h.high ? Math.max(0, (age - h.wait + 0.7) / 0.7) : 1, at = h.high ?? h.list[0]
      a = at[0] + (h.list[0][0] - at[0]) * k
      b = at[1] + (h.list[0][1] - at[1]) * k
      y = h.high ? DESK * (1 - k) + 0.4 * Math.sin(Math.PI * k) : 0
      angle = Math.atan2(h.to[0] - a, h.to[1] - b)
    } else if (age < h.pounce) {
      const d = Math.min(h.long, (age - h.wait) * h.pace)
      ;[a, b, angle] = along(h.list, d)
      if (d < h.long) y = 0.06 * Math.abs(Math.sin(9 * t))
      low = Math.max(0, Math.min(1, (age - h.creep + 0.3) / 0.35))
      if (age > h.creep) angle += 0.1 * Math.sin(t * 21) * low
    } else if (age < h.pounce + 2.96) {
      const k = Math.min(1, (age - h.pounce) / 0.36), from = along(h.list, h.long), to = h.back[0]
      a = from[0] + (to[0] - from[0]) * k
      b = from[1] + (to[1] - from[1]) * k
      y = 0.72 * Math.sin(Math.PI * k)
      // Sits where the birds were and looks after them.
      angle = from[2] + (0.4 - from[2]) * Math.max(0, Math.min(1, (age - h.pounce - 0.5) / 0.5))
    } else {
      ;[a, b, angle] = along(h.back, (age - h.pounce - 2.96) * 1.88)
      y = 0.065 * Math.abs(Math.sin(7.24 * t))
    }
    body.scale.y = 1 - 0.3 * low
    cat.position.set(a, F + y, b)
    cat.rotation.y = angle
    tail.rotation.z = (0.42 + 0.3 * low) * Math.sin(t * (2.9 + 5 * low))
    body.rotation.z = 0.037 * Math.sin(t * 6)
    if (age < h.end) return
    // Back at the long table: pick the old round up from there.
    hunt = null
    body.scale.y = 1
    shift = 12.5 + 2 * duration - (t % cycle) + cycle
  }
  const walkabout = (t) => {
    if (hunt) return stalk(t)
    const time = (t + shift) % cycle
    let y = 0, a = 0, b = 0, angle = 0
    if (time < 9) {
      const f = Math.min(1, time / 0.72, (9 - time) / 0.72)
      a = x
      b = start.z - 1.082 * f
      y = DESK * f + Math.sin(Math.PI * f) * 0.52
      angle = Math.PI * (1 - Math.min(1, Math.max(0, (time - 4) / 1.35)))
      if (f >= 1) angle += 0.34 * Math.sin(time * 1.94)
    } else {
      const elapsed = time - 9, back = elapsed > duration + 3.5
      const d = Math.max(0, Math.min(duration, back ? 2 * duration + 3.5 - elapsed : elapsed)) * 1.88
      let i = 1
      while (i < L.length - 1 && L[i] < d) i++
      const [x0, z0] = points[i - 1], [x1, z1] = points[i] ?? points[0]
      const f = (d - L[i - 1]) / Math.max(0.001, L[i] - L[i - 1])
      a = x0 + (x1 - x0) * f
      b = z0 + (z1 - z0) * f
      angle = Math.atan2(x1 - x0, z1 - z0) + (back ? Math.PI : 0)
      if (d > 0.01 && d < L.at(-1) - 0.01) y = 0.065 * Math.abs(Math.sin(7.24 * t))
    }
    cat.position.set(a, F + y, b)
    cat.rotation.y = angle
    tail.rotation.z = 0.42 * Math.sin(t * 2.9)
    body.rotation.z = 0.037 * Math.sin(t * 6)
  }
  return { tick: walkabout, lure }
}

export function harbor(still, world, plan, theme, own) {
  const g = group(still)
  const glass = new T.MeshBasicMaterial({
    color: '#9adce0',
    opacity: 0.2,
    transparent: true,
    depthWrite: false,
    side: 2,
  })
  own.push(glass)

  // Inclined coastal transfer lift
  ferry(g, plan, glass)

  // Complete real-3D coastal bay exterior: sea, headlands, harbor breakwater, wooden pier & dinghy,
  // two maritime channel buoys, and the interactive rocky-headland lighthouse (bayBeacon).
  const bayEnv = buildBayEnvironment(still, world, plan, theme, own)

  const tray = group(world), signals = group(world), pads = [], arrivals = []
  const workLight = lit('#38e8bc'), confirmLight = lit('#ffb13d')
  let key = '', lastSignals = ''
  const hatch = group(world, plan.door.x, F + 0.12, plan.door.z)
  wheel(hatch, 0, 0, 0, 0.64, 0.03, tealGlow)
  const paws = pet(world, plan)

  return {
    bayBeacon: bayEnv.bayBeacon,
    /** The sheet of water. It joins the still house last, on its own. */
    water: bayEnv.water,
    fore: bayEnv.fore,
    shore: bayEnv.shore,
    bell: bayEnv.bell,
    countdown: bayEnv.countdown,
    festival: theme.festival,
    spots: [
      { act: 'roll', rings: true, x: bayEnv.bell.at[0], y: bayEnv.bell.at[1], z: bayEnv.bell.at[2], w: bayEnv.bell.size, h: bayEnv.bell.size, least: 28 },
      { act: 'boat', x: bayEnv.shore.boat[0], y: bayEnv.shore.boat[1], z: bayEnv.shore.boat[2], w: 2.2, h: 1.9, least: 40, floats: true },
      { act: 'tide', x: bayEnv.shore.staff[0], y: bayEnv.shore.staff[1], z: bayEnv.shore.staff[2], w: 0.9, h: 1.7, least: 36 },
    ],
    setBusy: bayEnv.setBusy,
    tide: bayEnv.tide,
    get transitioning() { return bayEnv.transitioning },
    get sea() {
      return bayEnv.sea
    },
    lure: paws.lure,
    setAsks(asks, immediate) {
      bayEnv.setAsks(asks, immediate)
    },
    shine(light) {
      bayEnv.shine(light)
    },
    tickBay(t) {
      bayEnv.tick(t)
    },
    // One fused set of desk status light rings & strips. A status change does not rebuild the room.
    indicate(flags) {
      const next = flags.join('')
      if (next === lastSignals) return
      lastSignals = next
      for (const item of signals.children) item.geometry?.dispose()
      signals.clear()
      flags.forEach((flag, i) => {
        if (!flag) return
        const s = plan.desks[i], d = group(signals, s.x, F + s.y, s.z)
        d.rotation.y = s.yaw
        const glow = flag & 1 ? workLight : confirmLight
        wheel(d, 0, 0.044, -0.02, 0.72, 0.042, glow)
        stripe(d, 0, DESK + 1.076, 1.302, 1.36, 0.055, 0.055, glow)
        stripe(d, 0, DESK - 0.045, 0.315, 1.66, 0.042, 0.024, glow)
        if (flag === 3) wheel(d, 0, 0.046, -0.02, 0.81, 0.02, confirmLight)
      })
      bake(signals, false)
      for (const item of [...signals.children]) if (!item.isMesh) signals.remove(item)
    },
    assign(seats) {
      const next = seats.join(',')
      if (key === next) return
      key = next
      for (const c of tray.children) c.geometry?.dispose()
      tray.clear()
      seats.forEach((slot, i) => {
        if (!slot) return
        const s = plan.desks[i], p = group(tray, s.x, F + s.y + DESK, s.z)
        p.rotation.y = s.yaw
        equipment(group(p, slot==='parcel'?.743:.639, 0, slot==='parcel'?.967:.724), slot)
      })
      bake(tray)
      for (const c of [...tray.children]) if (!c.isMesh) tray.remove(c)
    },
    tick(t, crew) {
      let births = 0
      for (const a of crew) {
        if (!a.atDeskBirth || !a.mesh) continue
        if (a.grow >= 1) {
          a.atDeskBirth = false
          continue
        }
        const pulse = arrivals[births] ?? (arrivals[births] = wheel(world, 0, 0, 0, 0.64, 0.028, tealGlow))
        pulse.visible = true
        pulse.position.set(a.x, F + a.y + 0.09 + a.grow * 1.85, a.z)
        pulse.scale.setScalar(Math.max(0.04, Math.sin(Math.PI * a.grow)))
        births++
      }
      for (; births < arrivals.length; births++) arrivals[births].visible = false
      let k = 0
      for (const a of crew) {
        if (!a.riding || !a.mesh) continue
        const pad = pads[k] ?? (pads[k] = capsule(world))
        pad.visible = true
        pad.position.set(a.x, F + a.y, a.z)
        k++
      }
      for (; k < pads.length; k++) pads[k].visible = false
      paws.tick(t)
      const materializing = crew.some(
        (a) =>
          a.p.kind === 'agent' &&
          (a.at?.kind === 'door' || a.to?.kind === 'door' || a.leaving) &&
          (a.phase !== 'settled' || a.leaving || a.next) &&
          Math.hypot(a.x - plan.door.x, a.z - plan.door.z) < 1.06,
      )
      hatch.visible = materializing
      hatch.position.y = F + 0.12 + ((t * 2.1) % 2.25)
    },
  }
}
