import * as T from '../assets/vendor/three.mjs'
import { mesh, lit } from './geometry.mjs'
const unit = lit('#ffffff'),
  V = T.Vector3
// Sweep a tapering profile through control points [x, y, z, radius].
// Reuse the last cross section's normal to avoid a sudden half turn on a curl.
export function curl(p, path, c, flat = 1, sides = 7, silk = false) {
  const n = (path.length - 1) * 4
  const geo = new T.PlaneGeometry(1, 1, sides, n),
    pos = geo.attributes.position
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const samples = []
  for (let i = 0; i <= n; i++) {
    const j = Math.min(path.length - 2, Math.floor(i / 4)),
      t = i / 4 - j
    const [a, b, d, e] = [
      path[Math.max(0, j - 1)],
      path[j],
      path[j + 1],
      path[Math.min(path.length - 1, j + 2)],
    ]
    samples.push(
      b.map(
        (v, k) =>
          v +
          t *
            0.5 *
            (d[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * d[k] - e[k] + t * (3 * (v - d[k]) + e[k] - a[k]))),
      ),
    )
  }
  let u = new V(0, 0, 1)
  const point = new V(),
    v = new V(),
    dir = new V(),
    normal = new V()
  for (let i = 0; i <= n; i++) {
    const [x, y, z, r] = samples[i]
    point.set(x, y, z)
    dir
      .fromArray(samples[Math.min(n, i + 1)])
      .sub(normal.fromArray(samples[Math.max(0, i - 1)]))
      .normalize()
    if (Math.abs(dir.dot(u)) > 0.995) u.set(0, 1, 0)
    u.addScaledVector(dir, -dir.dot(u)).normalize()
    v.crossVectors(dir, u)
    for (let j = 0; j <= sides; j++) {
      const a = (j * 2 * Math.PI) / sides,
        k = i * (sides + 1) + j
      normal
        .copy(u)
        .multiplyScalar(Math.cos(a) * flat)
        .addScaledVector(v, -Math.sin(a))
      const s = Math.max(0.003, r)
      pos.setXYZ(k, x + normal.x * s, y + normal.y * s, z + normal.z * s)
      if (silk) {
        const rim = Math.sin((Math.PI * (i % 8)) / 8) ** 2
        const light = Math.max(0, 0.89 * normal.y + 0.39 * normal.z)
        const glow = Math.max(0, 0.42 * normal.y + 0.88 * normal.z) ** 4
        const goldTrim = Math.max(0, 1 - 3 * Math.abs(normal.y + 0.26))
        colors.setXYZ(
          k,
          0.34 + 0.43 * rim + 0.28 * light + glow * 0.45,
          0.009 + 0.036 * light + 0.17 * rim * glow + 0.27 * goldTrim,
          0.01 + 0.005 * rim + 0.02 * goldTrim,
        )
      } else {
        const l = 0.61 + normal.y * 0.36 + normal.z * 0.15
        colors.setXYZ(k, c.color.r * l, c.color.g * l, c.color.b * l)
      }
    }
  }
  geo.setAttribute('color', colors)
  geo.computeVertexNormals()
  mesh(p, geo, unit, 0, 0, 0)
}
