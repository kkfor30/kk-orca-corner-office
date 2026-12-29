// The muster bell by the gangway. Its post is part of the still house. The bell itself is
// kept there too and only steps out among the living while it swings, so at rest it costs
// nothing to draw. See `lend` in still.mjs.
import * as T from '../assets/vendor/three.mjs'
import { box, cylinder, group } from './geometry.mjs'

// A free swing: turns per second as an angular rate, how fast it dies, the push of a strike.
const RATE = 8.4,
  FADE = 1.8,
  PUSH = 5,
  // Under half a pixel of travel at the rim. From here on it may as well hang still.
  REST = 0.012
/** Seconds from one side of the swing to the other, for the sound. */
export const BEAT = Math.PI / RATE

// Half the outline of the bell, from the crown down over the lip and back inside.
const outline = [
  [0, 0], [0.12, -0.005], [0.2, -0.05], [0.235, -0.14], [0.25, -0.3], [0.28, -0.44],
  [0.35, -0.55], [0.44, -0.62], [0.45, -0.66], [0.41, -0.67], [0.33, -0.6],
].map(([r, y]) => [r, y - 0.06])
/** The trimmed three.js has no lathe. */
function turned(line, n = 32) {
  const at = [], index = [], w = n + 1
  for (const [r, y] of line)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      at.push(r * Math.sin(a), y, r * Math.cos(a))
    }
  for (let j = 0; j < line.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = j * w + i, b = a + w
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
/** One mesh in several colours. */
function painted(parent, material, parts) {
  const list = parts.map(([g, color, move]) => {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    if (move) g.applyMatrix4(move)
    const { r, g: green, b } = new T.Color(color), n = g.attributes.position.count, tint = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) tint.set([r, green, b], i * 3)
    g.setAttribute('color', new T.BufferAttribute(tint, 3))
    return g
  })
  const m = new T.Mesh(T.mergeGeometries(list), material)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
const shift = (y) => new T.Matrix4().makeTranslation(0, y, 0)

/** (x, y, z) is where the bell hangs, `arm` how far its post is, `foot` the height that stands on. */
export function musterBell(still, world, own, { x, y, z, yaw = 0, scale = 1, arm = 0.62, foot }) {
  const frame = group(still, x, y, z)
  frame.rotation.y = yaw
  frame.scale.setScalar(scale)
  const post = 0.25 - (foot - y) / scale
  cylinder(frame, arm, 0.25 - post / 2, 0, 0.075, post, '#7a4a2b')
  cylinder(frame, arm, 0.28, 0, 0.11, 0.1, '#e2a548')
  box(frame, (arm - 0.22) / 2, 0.06, 0, arm + 0.38, 0.1, 0.11, '#8a5733', 0.03)
  box(frame, arm - 0.22, -0.16, 0, 0.5, 0.07, 0.08, '#7a4a2b', 0.02).rotation.z = -0.8

  const brass = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.3, side: 2 })
  own.push(brass)
  const body = new T.Group(), hang = group(body), tongue = group(hang, 0, -0.12, 0)
  body.name = 'muster-bell'
  body.position.set(x, y, z)
  body.rotation.y = yaw
  body.scale.setScalar(scale)
  // Stands with the house until it is struck.
  body.userData.parks = true
  const flat = new T.Matrix4().makeRotationX(Math.PI / 2)
  painted(hang, brass, [
    [turned(outline), '#f0ab35'],
    [new T.TorusGeometry(0.262, 0.018, 6, 32), '#b5322b', shift(-0.4).multiply(flat)],
    [new T.TorusGeometry(0.07, 0.022, 6, 14), '#f0ab35', shift(-0.02)],
  ])
  painted(tongue, brass, [
    [new T.CylinderGeometry(0.018, 0.018, 0.5, 6), '#6d4526', shift(-0.3)],
    [new T.SphereGeometry(0.08, 10, 8), '#8a5a2c', shift(-0.6)],
  ])
  world.add(body)

  let angle = 0, speed = 0, swinging = false
  function pose() {
    hang.rotation.z = angle
    // The tongue hangs on while the bell leaves, and never comes out through its side.
    tongue.rotation.z = Math.max(-0.45, Math.min(0.45, -speed * 0.085))
  }
  function rest() {
    angle = speed = 0
    swinging = false
    pose()
  }
  return {
    body,
    /** Middle of the bell, for the button over it and for its shadow. */
    at: [x, y - 0.36 * scale, z],
    size: 0.92 * scale,
    get swinging() {
      return swinging
    },
    /** Again while it still swings: the new push goes along with the movement. */
    strike() {
      speed = speed < 0 ? -PUSH : PUSH
      swinging = true
    },
    rest,
    tick(dt) {
      if (!swinging) return
      for (let left = Math.min(dt, 0.15); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        speed -= (RATE * RATE * angle + FADE * speed) * h
        angle += speed * h
      }
      if (Math.hypot(angle, speed / RATE) < REST) rest()
      else pose()
    },
  }
}
