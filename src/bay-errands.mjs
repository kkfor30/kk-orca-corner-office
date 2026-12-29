import * as T from '../assets/vendor/three.mjs'
import { catalog, defaultStyle } from './tokens/catalog.mjs'

const styles = [...catalog.keys()]
const mix = (a, b, k) => a + (b - a) * k

// A single translucent batch for the channel. The cabin silhouettes are the
// exact same six renders as on the counter, including the owner's preference.
function flotilla(world, own) {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 256
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 128, 128, 128)
  const bloom = ctx.createRadialGradient(192, 192, 0, 192, 192, 62)
  bloom.addColorStop(0, 'white')
  bloom.addColorStop(0.35, 'rgba(255,255,255,.46)')
  bloom.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = bloom
  ctx.fillRect(128, 128, 128, 128)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  const tokens = new Image()
  tokens.onload = () => {
    ctx.drawImage(tokens, 0, 0)
    map.needsUpdate = true
  }
  tokens.src = new URL('./tokens/overview.webp', import.meta.url).href
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: 2,
    forceSinglePass: true,
    toneMapped: false,
  })
  own.push(material)
  const geo = new T.BufferGeometry()
  const add = (name, n) => {
    const attr = new T.BufferAttribute(new Float32Array(3072 * n), n)
    geo.setAttribute(name, attr)
    return attr
  }
  const xyz = add('position', 3),
    rgba = add('color', 4),
    uv = add('uv', 2)
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  world.add(mesh)
  const rgb = new T.Color(),
    right = new T.Vector3(),
    up = new T.Vector3()
  let count = 0
  function point(p, alpha, u = 64, v = 192) {
    xyz.setXYZ(count, p[0], p[1], p[2])
    rgba.setXYZW(count, rgb.r, rgb.g, rgb.b, alpha)
    uv.setXY(count++, u / 1024, 1 - v / 256)
  }
  function face(tint, a, b, c, d, alpha = 1) {
    rgb.set(tint)
    point(a, alpha)
    point(b, alpha)
    point(c, alpha)
    if (d) {
      point(a, alpha)
      point(c, alpha)
      point(d, alpha)
    }
  }
  let lastCount = 0
  function countBuoy(n) {
    if (n === lastCount) return
    lastCount = n
    ctx.clearRect(256, 128, 384, 128)
    ctx.fillStyle = '#123951'
    ctx.strokeStyle = '#c0f3f4'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.roundRect(263, 137, 369, 110, 53)
    ctx.fill()
    ctx.stroke()
    ctx.font = '600 55px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fcf9dc'
    ctx.fillText(
      document.documentElement.lang === 'en' ? '+' + n + ' more' : '还有 ' + n + ' 条',
      448,
      193,
      335,
    )
    map.needsUpdate = true
  }
  function icon(p, width, height, col, tint = '#fff', alpha = 1, flat = false) {
    const [x, y, z] = p
    const corner = (a, b) => {
      const i = (a - 0.5) * width,
        j = (0.5 - b) * height
      const q = flat
        ? [x + i, y, z - j]
        : [x + i * right.x + j * up.x, y + j * up.y, z + i * right.z + j * up.z]
      if (col === -2) point(q, alpha, 256 + a * 384, 128 + b * 128)
      else
        point(
          q,
          alpha,
          col < 0 ? (a ? 252 : 132) : col * 128 + 2 + a * 124,
          col < 0 ? 130 + 124 * b : 2 + 124 * b,
        )
    }
    rgb.set(tint)
    corner(0, 0)
    corner(1, 0)
    corner(1, 1)
    corner(0, 0)
    corner(1, 1)
    corner(0, 1)
  }
  return {
    mesh,
    face,
    icon,
    countBuoy,
    start(camera) {
      count = 0
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      up.setFromMatrixColumn(camera.matrixWorld, 1)
    },
    finish() {
      geo.setDrawRange(0, count)
      mesh.visible = !!count
      for (const attr of [xyz, rgba, uv]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, count * attr.itemSize)
        attr.needsUpdate = true
      }
    },
  }
}

function shoal(draw, layout, t, theme) {
  if (theme.season === 'winter') return
  const { at, h, w, scale } = layout,
    { face, icon } = draw
  const k = (Math.min(1, w / 980) * 25) / scale
  if (!theme.dark) {
    for (let i = 0; i < 13; i++) {
      const u =
        (w < 950 ? 0.31 : 0.178) + 0.036 * Math.sin(t * 0.19) + 0.016 * (i % 4) + 0.022 * Math.sin(i * 3.73)
      const [x, z] = at(u, h - 30 + 12 * Math.cos(i * 1.42) + 5 * Math.sin(t * 0.73 + i))
      const a = (0.39 + 0.14 * Math.cos(i * 3.22)) * k,
        dir = Math.cos(t * 0.19)
      const p = (dx, dz) => [x + a * dx * dir, 0.019, z + a * (dz + dx * 0.33)]
      face('#104761', p(-0.66, 0), p(0.05, -0.39), p(1, 0), p(0.05, 0.39), 0.42)
      const tail = 0.21 * Math.sin(t * 3.3 + i)
      face('#15435b', p(-0.53, 0), p(-1.09, -0.38 + tail), p(-1.09, 0.38 + tail), null, 0.43)
    }
  } else {
    for (let i = 0; i < 26; i++) {
      const [x, z] = at(0.699 + 0.021 * Math.sin(i * 2.2 + t * 0.31), h - 68 + i * 2.61)
      icon(
        [x, 0.02, z],
        k * (2.15 + Math.sin(i * 2.41)),
        k * 0.31,
        -1,
        '#a1ddff',
        0.51 + 0.27 * Math.cos(i + t),
        true,
      )
    }
    for (let i = 0; i < 10; i++) {
      const [x, z] = at(
        (w < 950 ? 0.34 : 0.199) + 0.043 * Math.sin(i * 2.4) + 0.015 * Math.sin(t * 0.16 + i),
        h - 32 + 14 * Math.sin(i * 1.39),
      )
      const r = k * (0.36 + 0.15 * Math.sin(i * 4.3)) * (1 + 0.12 * Math.sin(t * 1.34 + i))
      const tint = i % 3 ? '#6bfae5' : '#beaeff'
      icon([x, 0.02, z], r * 5, r * 4, -1, tint, 0.44, true)
      icon([x, 0.022, z], r * 2.17, r * 1.84, -1, tint, 0.91, true)
      for (let d = -1; d <= 1; d++) {
        const a = x + r * 0.32 * d,
          b = a + r * 0.34 * Math.sin(i + t * 0.7)
        face(tint, [a, 0.02, z], [a + 0.05 * k, 0.02, z], [b, 0.02, z + 1.58 * r], null, 0.52)
      }
    }
  }
}

function launch(draw, boat, t, night) {
  const { face, icon } = draw
  const { x, z, heading, k, row } = boat,
    { tone, style, color } = row
  const c = Math.cos(heading) * k,
    s = Math.sin(heading) * k
  const p = (a, y, b) => [x + c * a - s * b, k * y, z + s * a + c * b]
  const lit = tone !== 'failed' && tone !== 'moored',
    flag = tone === 'ask' || tone === 'failed'
  const tint = lit ? color : '#586474'
  icon(p(0, 0.02, 0.03), k * 3.4, k * 1.92, -1, '#062542', 0.86, true)
  if (tone === 'busy' || tone === 'done') {
    for (const d of [-1, 1]) {
      face(
        '#c7f9ff',
        p(0.72, 0.032, 0),
        p(-0.74, 0.032, 0.52 * d),
        p(-1.67, 0.032, 0.75 * d),
        p(-0.56, 0.032, 0.37 * d),
        0.57,
      )
      face(
        '#b3edff',
        p(-0.93, 0.031, 0.31 * d),
        p(-1.63, 0.031, 0.41 * d),
        p(-2.17, 0.031, 0.47 * d),
        null,
        0.36,
      )
    }
  }
  if (lit) {
    icon(
      p(-0.17, 0.038, 0.32),
      k * (night ? 1.94 : 3.4),
      k * (night ? 1.25 : 2.3),
      -1,
      color,
      night ? 0.46 : 0.48,
      true,
    )
    for (let i = 0; i < 3; i++)
      icon(
        p(-0.17 + 0.127 * Math.sin(t + i * 3), 0.039, 0.48 + i * 0.23),
        k * (0.82 - i * 0.16),
        k * 0.16,
        -1,
        color,
        0.56 - i * 0.15,
        true,
      )
  }
  const rim = [
    [-0.86, -0.29],
    [-0.22, -0.43],
    [0.44, -0.37],
    [1.04, 0],
    [0.44, 0.37],
    [-0.22, 0.43],
    [-0.86, 0.29],
  ]
  const nRim = rim.length
  const edge = (i, h, r = 1) => p(rim[i][0] * r, h, rim[i][1] * r)
  for (let i = 0; i < nRim; i++) {
    const j = (i + 1) % nRim
    face('#183451', edge(i, 0.03, 0.78), edge(j, 0.03, 0.78), edge(j, 0.33), edge(i, 0.33))
    face(tint, edge(i, 0.22, 0.94), edge(j, 0.22, 0.94), edge(j, 0.33), edge(i, 0.33))
    // Thick cream gunwale collar framing the recessed cockpit
    face('#f6ecd4', edge(i, 0.34, 1.02), edge(j, 0.34, 1.02), edge(j, 0.34, 0.8), edge(i, 0.34, 0.8))
    face('#122b42', edge(i, 0.34, 0.8), edge(j, 0.34, 0.8), edge(j, 0.24, 0.74), edge(i, 0.24, 0.74))
  }
  // Recessed cockpit deck floor + foredeck cap + two warm teak benches
  for (let i = 1; i < nRim - 1; i++) face('#254a63', edge(0, 0.24, 0.74), edge(i, 0.24, 0.74), edge(i + 1, 0.24, 0.74))
  face('#fff1cb', edge(2, 0.345, 0.96), edge(3, 0.345, 0.96), edge(4, 0.345, 0.96))
  for (const bx of [-0.46, 0.1]) {
    face('#c8925d', p(bx - 0.1, 0.31, -0.3), p(bx + 0.1, 0.31, -0.3), p(bx + 0.1, 0.31, 0.3), p(bx - 0.1, 0.31, 0.3))
  }
  if (tone === 'moored') return
  icon(
    p(-0.07, 0.83, 0),
    k * 1.43,
    k * 1.43,
    styles.indexOf(style ?? defaultStyle),
    lit ? '#fff' : '#93959e',
  )
  if (flag) {
    const d = lit ? '#ff8316' : '#fff'
    const [a, , b] = p(-0.49, 0, 0)
    const pole = (dx, y) => [a + dx * k, k * y, b]
    face('#5f4330', pole(-0.033, 0.29), pole(0.033, 0.29), pole(0.033, 1.74), pole(-0.033, 1.74))
    face(d, pole(0, 1.73), pole(-0.64, 1.68), pole(-0.56, 1.34), pole(0, 1.37))
  }
  if (lit) {
    const bulb = p(0.54, 0.47, 0.03)
    icon(bulb, k * 0.85, k * 0.85, -1, tint, night ? 0.79 : 1)
    icon(bulb, k * 0.47, k * 0.47, -1, '#fffde3')
  }
}

const berths = 8
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// Do not infer a homecoming from a missing, paused or disconnected worker.
// Only the counter's receipts (including one still in transit) prove a return.
// Keep lanes by ID across new priorities, clothing changes and room rebuilds.
function reconcile(rows, voyages, still, reset, flying) {
  const active = rows.filter((r) => r.tone !== 'done')
  const sailing = active.slice(0, berths)
  const shown = new Map(sailing.map((r) => [r.id, r]))
  const receipts = new Map(rows.filter((r) => r.tone === 'done').map((r) => [r.id, r]))
  const free = new Set(Array.from({ length: berths }, (_, i) => i))
  let room = berths - sailing.length
  if (reset) voyages.clear()
  for (const [id, b] of voyages) {
    if (shown.has(id)) {
      b.row = shown.get(id)
    } else if (!still && room && (receipts.has(id) || flying.has(id))) {
      b.row = receipts.get(id) ?? { ...b.row, tone: 'done' }
      room--
    } else {
      voyages.delete(id)
      continue
    }
    free.delete(b.i)
  }
  for (const row of sailing)
    if (!voyages.has(row.id)) {
      const i = free.values().next().value
      free.delete(i)
      const cruise = reset || still || row.tone !== 'busy'
      voyages.set(row.id, { row, i, phase: i * 2.52, leg: cruise ? 1 : 0 })
    }
  return { extra: active.length - sailing.length, tail: sailing.at(-1)?.id }
}

// In wide plans divide only open stretches of sea into lanes. When the cast
// grows the coffee stall moves left and the pier moves right with the walls.
function stations(layout, moored, cafe) {
  const { pixel, w, scale } = layout
  const coffee = pixel(cafe.x, cafe.z)[0]
  const sail = pixel(moored.x, moored.z)[0]
  const pier = pixel(...moored.berth)[0]
  const banks = [
    [0.124 * w, coffee - 4.08 * scale],
    [coffee + 4.08 * scale, sail - 2 * scale],
    [pier + 1.95 * scale, 0.86 * w],
  ]
  const spans = banks.map(([a, b]) => ({ a, width: b - a, n: 0 }))
  for (let i = 0; i < berths; i++) {
    spans.sort((p, q) => q.width / (q.n + 1) - p.width / (p.n + 1))
    spans[0].n++
  }
  const free = spans.flatMap(({ a, width, n }) =>
    Array.from({ length: n }, (_, i) => (a + (width * (i + 0.5)) / n) / w),
  )
  return [0.21, 0.445, 0.77, 0.54, 0.262, 0.61, 0.145, 0.5].map((u) => {
    free.sort((a, b) => Math.abs(a - u) - Math.abs(b - u))
    return free.shift()
  })
}

function channel(plan, layout, moored, cafe) {
  const { at, w, h, scale } = layout
  const { berth } = moored
  const compact = plan.narrow || plan.square
  const lanes = compact
    ? w < 720
      ? [plan.square ? 0.149 : 0.184, 0.606, 0.752, 0.449, 0.373, 0.678, 0.825, 0.528]
      : [0.157, 0.584, 0.781, 0.46, 0.294, 0.678, 0.848, 0.374]
    : stations(layout, moored, cafe)
  const gaps = compact ? [73, 31, 41, 39, 32, 30, 42, 36] : [70, 44, 44, 42, 57, 38, 61, 47]
  const [pier, jetty] = berth
  const order = [...lanes].sort((a, b) => a - b)
  return lanes.map((u, i) => {
    const rank = order.indexOf(u) - 3.5
    const spacing = Math.min(...lanes.filter((v) => u !== v).map((v) => Math.abs(v - u)))
    const k = Math.min(27, (w * spacing) / 3.26, w * (compact && !i ? 0.021 : 0.026), h * 0.036) / scale
    const [x, z] = at(u, h - gaps[i])
    const start = pier + rank * 0.66
    const end = jetty + 1.05 + Math.abs(rank) * 0.055
    // A curved run in front of the sailboat and the floating coffee stall.
    const bend = Math.max(z, end) + Math.min(4.7, Math.abs(x - start) * 0.41)
    return { x, z, k, start, end, bend }
  })
}

function pilot(b, lane, dt) {
  const {
    row: { tone },
  } = b
  const moving = tone === 'busy' || tone === 'done'
  const { start, end, bend, k } = lane
  const home = tone === 'done'
  if (moving && dt > 0) {
    if (home) b.leg = Math.max(0, b.leg - dt / 4.1)
    else if (b.leg < 1) b.leg = Math.min(1, b.leg + dt / 4.3)
    else b.phase += dt * 0.35
  }
  // The harbour berths are in the same order as the lanes, so simultaneous
  // departures fan out. The very small hull at the jetty grows into view.
  const leg = b.leg,
    f = leg * leg * (3 - 2 * leg),
    phase = b.phase
  const right = Math.sin(phase),
    forward = Math.cos(phase)
  const x = lane.x + k * 0.56 * right
  const z = lane.z + k * 0.47 * forward
  const arc = f * (1 - f)
  b.k = k * (0.24 + 0.76 * f)
  b.x = mix(start, x, f)
  b.z = mix(end, z, f) + arc * (2 * bend - end - z)
  const cruise = Math.atan2(-0.47 * right, 0.67 * forward)
  const course = Math.atan2(z - end + (1 - 2 * f) * (2 * bend - end - z), x - start)
  const target = home ? course + Math.PI : course + turn(course, cruise) * Math.max(0, 1 - (1 - f) * 8)
  if (b.heading == null) b.heading = moving ? target : 0.21
  else if (moving) b.heading += turn(b.heading, target) * Math.min(1, dt * 5)
}

// When a returning ship passes a stopped one, pass it on its seaward side.
function giveWay(boats) {
  const priority = (b) => (b.row.tone === 'failed' || b.row.tone === 'ask' ? 2 : b.leg)
  const traffic = [...boats].sort((a, b) => priority(b) - priority(a))
  for (let i = 1; i < traffic.length; i++) {
    const b = traffic[i]
    if (priority(b) === 2) continue
    for (let j = 0; j < i; j++) {
      const a = traffic[j],
        r = (a.k + b.k) * 1.05,
        x = b.x - a.x
      if (Math.abs(x) < r) {
        const clearance = Math.sqrt(r * r - x * x)
        if (Math.abs(b.z - a.z) < clearance) {
          b.z = a.z + clearance + 0.001
          j = -1
        }
      }
    }
  }
}

// Leave room for the whole silhouette, not only the waterline. The café and
// tender supply their real anchors; their horizontal span changes with the plan.
function fairway(layout, plan, moored, cafe) {
  const { at, pixel, scale, h } = layout
  const { berth, boat, length } = moored
  const margins = []
  function margin(x, z, width, extra = 0) {
    const [px, py] = pixel(x, z)
    margins.push({ px, py: py + extra, r: width * scale })
  }
  if (cafe) {
    const k = plan.square ? 0.83 : plan.narrow ? 0.75 : 0.92
    margin(cafe.x, cafe.z + 1.48 * k, 4 * k)
  }
  margin(berth[0], berth[1], plan.narrow ? 1.31 : 1.63, 0.35 * scale)
  margin(boat.position.x, boat.position.z + 1, length * 0.65)
  return (b) => {
    const [x, y] = pixel(b.x, b.z)
    let depth = y
    for (const { px, py, r } of margins) {
      const d = (Math.abs(x - px) - r) / (b.k * scale)
      if (d > 1.58) continue
      const near = Math.min(1, (1.58 - d) / 0.48)
      const room = Math.max(0.28, (h - 15 - py) / (1.82 * scale))
      b.k = Math.min(b.k, mix(b.k, room, near))
      depth = Math.max(depth, mix(y, py + 1.7 * b.k * scale + 3, near))
    }
    if (depth > y) [b.x, b.z] = at(x / layout.w, depth)
  }
}

export function errands(world, own, plan, theme, moored) {
  const { berth } = moored
  const draw = flotilla(world, own)
  const rayPoint = new T.Vector3()
  let layout,
    lanes,
    t = 0,
    last,
    voyages = new Map(),
    extra = 0,
    tail
  return {
    layout(next) {
      layout = next
      lanes = null
    },
    update(rows, states, still, reset, flying) {
      voyages = states
      const overflow = reconcile(rows, states, still, reset, flying)
      extra = overflow.extra
      tail = overflow.tail
      if (extra) draw.countBuoy(extra)
    },
    tick(now, still, camera, level, cafe) {
      if (!cafe) {
        draw.mesh.visible = false
        return
      }
      lanes ??= channel(plan, layout, moored, cafe)
      const dt = still || last == null ? 0 : now - last
      last = now
      t += dt
      draw.start(camera)
      shoal(draw, layout, t, theme)
      const clear = fairway(layout, plan, moored, cafe)
      for (const [id, b] of voyages) {
        pilot(b, lanes[b.i], dt)
        clear(b)
        b.level = level
        if (b.row.tone === 'done' && (still || !b.leg)) voyages.delete(id)
      }
      const boats = [...voyages.values()]
      giveWay(boats)
      for (const b of boats.sort((a, b) => a.z - b.z)) {
        launch(draw, b, t, theme.dark)
        if (extra && tail === b.row.id) {
          const { x, z } = b
          const { w, h, scale, at, pixel } = layout
          const width = w < 720 ? 52 : 60,
            sign = width / scale
          const [px, py] = pixel(x, z)
          const dx = py > h - 32 ? (px > w * 0.5 ? -1 : 1) * width : 0
          const height = sign * 0.23
          const [endX, endZ] = at(
            Math.max(229, Math.min(w - 113, px + dx)) / w,
            Math.min(h - 14, py + 24) + width * 0.19,
          )
          draw.face(
            '#cfbe94',
            [x, 0.04, z],
            [x + 0.045, 0.04, z],
            [endX + 0.045, height, endZ],
            [endX, height, endZ],
          )
          draw.icon([endX, height, endZ], sign, sign / 3, -2)
        }
      }
      if (!boats.length) {
        for (const side of [-1, 1])
          launch(
            draw,
            {
              x: berth[0] + side * 0.7,
              z: berth[1] + 0.56,
              k: 0.58,
              heading: 0.06,
              row: { tone: 'moored' },
            },
            0,
            theme.dark,
          )
      }
      draw.finish()
      draw.mesh.position.y = level
    },
    pick(ray, people) {
      for (const boat of voyages.values()) {
        const { x, z, k, row, level } = boat
        rayPoint.set(x, level + 0.71 * k, z)
        if (ray.distanceSqToPoint(rayPoint) < k * k * 1.16) {
          const person = people.find((p) => p.id === row.id)
          const work = person?.taskTitle || row.activity || person?.task || person?.name
          return {
            helper: row.tone === 'done' || !row.model ? row.owner : row.id,
            name: [row.name, work !== row.name && work].filter(Boolean).join(' · '),
          }
        }
      }
    },
  }
}
