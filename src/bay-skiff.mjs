import * as T from '../assets/vendor/three.mjs'
import { mesh, ball, lit } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'
const gold = lit('#ffbc47'),
  pearl = lit('#fff1ad'),
  ochre = lit('#cc6425')
// Rounded sheer rises at either end, with two thin strokes of gold leaf.
export function skiff(p, big) {
  const length = big ? 4.22 : 2.32,
    beam = big ? 1.36 : 0.73
  function plank(y, h, c, k, foot) {
    const g = new T.CylinderGeometry(k, foot, h, 24)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i)
      pos.setXYZ(i, x * length, pos.getY(i) + 0.53 * x ** 4, z * beam * (1 - 0.26 * x ** 2))
    }
    g.computeVertexNormals()
    mesh(p, g, c, 0, y, 0)
  }
  plank(0.19, 0.5, lit('#451e2a'), 0.94, 0.77)
  plank(0.42, 0.072, ochre, 0.96, 0.94)
  plank(0.56, 0.28, lit('#a72a1f'), 1, 0.955)
  plank(0.74, 0.095, gold, 1.01, 1)
  plank(0.81, 0.054, lit('#774030'), 0.928, 0.928)
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.227
      const z = s * beam * (1 - 0.26 * x * x) * Math.sqrt(1 - x * x)
      ball(p, x * length, 0.555 + 0.53 * x ** 4, z, 0.067, 0.069, 0.073, pearl)
    }
    ball(p, s * length, 1.34, 0, 0.135, 0.21, 0.135, pearl)
    curl(
      p,
      [
        [s * length * 0.76, 0.92, 0, 0.065],
        [s * length * 0.94, 1.13, 0, 0.12],
        [s * length * 1.048, 1.55, 0, 0.015],
      ],
      gold,
    )
  }
}
