// Register the moving parts before the house is baked. They reuse the harbor's
// single dynamic draw, including when a quiet sidebar reuses its cached room.
import * as T from '../assets/vendor/three.mjs'
import { group } from './geometry.mjs'
import { DESK, RISE, floorY } from './plan.mjs'
import { ease } from './bay-eve.mjs'

export function move(node, step) {
  if (node.isMesh) {
    const pivot = group(node.parent)
    pivot.position.copy(node.position)
    node.position.set(0, 0, 0)
    pivot.add(node)
    node = pivot
  }
  node.userData.step = step
  return node
}

export function animateCabin(root, plan, fest) {
  const parts = []
  root.updateWorldMatrix(true, true)
  root.traverse((node) => {
    if (node.userData.step) parts.push(node)
  })
  // Some steam rises from the removable dinner setting. Detach the nested
  // parts first, and retain their individual pivot and original coordinate frame.
  for (const node of parts.reverse()) {
    const frame = new T.Group()
    frame.matrixAutoUpdate = false
    frame.matrix.copy(node.parent.matrixWorld)
    frame.matrixWorldNeedsUpdate = true
    frame.add(node)
  }
  let motion,
    last,
    time = 0
  const clock = { time: 0, at: null, reserved: false, cover: [] }
  const panels = [plan.studio.review, plan.studio.board]
  const destinations = {
    cny: [plan.meeting[1], plan.meeting[2]],
    christmas: plan.views.filter((s) => s.kind === 'rail'),
    halloween: plan.coffee,
    newyear: plan.views.filter((s) => s.kind === 'window'),
  }
  return {
    fest,
    visits: destinations[fest],
    get reserved() {
      return clock.reserved
    },
    mount(rig) {
      for (const node of parts) rig.move(node, null)
      motion = rig
    },
    tick(now, quiet, reserved, cue, project, scale) {
      clock.reserved = reserved
      this.pause = quiet || !!cue?.watch
      if (!motion) return
      if (!quiet && last != null && now - last < 1000) time += (now - last) * 0.001
      last = now
      clock.time = time
      clock.at = !quiet && cue?.start ? cue.at : null
      if (fest === 'newyear') {
        // In the countdown the balloons cross both floors. Keep a clear
        // rectangle around the lettering, even when the camera is turned.
        if (clock.at !== null && clock.at >= 0 && clock.at < 6) {
          clock.scale = scale
          clock.project = project
          clock.cover = panels.map(({ x, z, w, floor }) => {
            const corners = []
            for (const dx of [-w / 2, w / 2])
              for (const y of [0.71, 2.77]) corners.push(project(x + dx, floorY + floor * RISE + y, z + 0.1))
            const xs = corners.map((p) => p[0]),
              ys = corners.map((p) => p[1])
            return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
          })
        }
      }
      for (const node of parts) {
        node.userData.step(node, clock)
        node.updateWorldMatrix(true, false)
      }
    },
  }
}

export function balloonFall(node, i, radius, plan) {
  const rest = node.position.clone()
  const side = Math.sign(rest.x)
  const world = node.parent.position
  move(node, (o, { time, at, scale, project, cover }) => {
    const elapsed = (at ?? -1) - (i % 7) * 0.163
    if (elapsed < 0 || elapsed >= 6) {
      o.position.copy(rest)
      o.position.y += 0.043 * Math.sin(time * 0.91 + i)
      o.scale.setScalar(1)
      return
    }
    if (elapsed >= 4.4) {
      o.position.copy(rest)
      o.scale.setScalar(ease((elapsed - 4.4) / 1.6))
      return
    }
    const fall = ease(elapsed / 3.3)
    const front = i % 2 === 0
    const floor = front ? 0 : RISE
    const height = world.y + rest.y - floor - radius - 0.32
    o.position.x = rest.x + fall * (-rest.x * 0.52 + side * Math.sin(i * 1.77 + elapsed * 1.24) * 1.88)
    o.position.y = rest.y - fall * height + fall * 0.44 * Math.sin(elapsed * 3.1 + i)
    o.position.z = rest.z + ease(elapsed / 2.5) * (plan.edge - world.z + (front ? 3 + (i % 8) : -2 - (i % 7)))
    const [x, y] = project(o.position.x + world.x, o.position.y + world.y, o.position.z + world.z)
    // The show lens is closer to the desks. Taper the falling balloons
    // as they cross the decks, leaving the fixed garland untouched.
    let size = (1 - .52 * ease(elapsed / .71)) * (1 - ease((elapsed - 3.1) / 1.3))
    for (const [l, r, t, b] of cover)
      size = Math.min(size, Math.max(0, Math.max(l - x, x - r, t - y, y - b) / (scale * radius * 1.42)))
    o.scale.setScalar(size)
  })
}

// A short radius at the lift keeps the locomotive and each wagon on the
// track in turn. The train reverses at each end rather than teleporting.
export function railway(rail, engine, cars, a, b, k, plan, parcel) {
  const bend = b - 1.12,
    radius = 0.91
  const start = a + 6.78 * k,
    end = b + 1.16
  const position = (x) => {
    const arc = Math.min(Math.max(0, x - bend) / radius, Math.PI / 2)
    const extra = Math.max(0, x - bend - (radius * Math.PI) / 2)
    return [Math.min(x, bend) + radius * Math.sin(arc), radius * (1 - Math.cos(arc)) + extra, arc]
  }
  const carriages = [engine, ...cars]
  carriages.forEach((car, i) => {
    rail.add(car)
    car.scale.setScalar(k)
    move(car, (o, { time }) => {
      const d = start + (end - start) * (0.5 - 0.5 * Math.cos(time * 0.247 + 1.57))
      const [x, z, angle] = position(d - 1.99 * i * k)
      o.position.set(x, 0.081 - 0.095 * z + 0.009 * Math.sin(time * 5.28 + i), z)
      o.rotation.y = -angle
      o.rotation.z = -0.095 * Math.sin(angle)
    })
  })
  const targets = plan.desks.map((s) =>
    new T.Vector3(-0.779, DESK + 0.03, 0.632)
      .applyAxisAngle(new T.Vector3(0, 1, 0), s.yaw)
      .add(new T.Vector3(s.x, s.y + floorY, s.z))
      .sub(rail.position),
  )
  move(parcel, (o, { time }) => {
    const j = Math.floor(time / 8),
      u = Math.min(1, (time % 8) / 3.7)
    const from = start + (end - start) * (0.5 - 0.5 * Math.cos(j * 8 * 0.247 + 1.57))
    const [x, z] = position(from - 1.99 * k)
    o.position.set(x, 1.14 * k, z).lerp(targets[j % targets.length], ease(u))
    o.position.y += 1.2 * Math.sin(Math.PI * u)
    o.scale.setScalar(0.34 * ease(u * 7) * (1 - ease((u - 0.89) / 0.11)))
    o.rotation.y = Math.PI * 2 * ease(u)
  })
  return position
}
