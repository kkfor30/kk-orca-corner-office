import * as T from '../assets/vendor/three.mjs'
import { group, mesh, box, lit, ring } from './geometry.mjs'
import { tau } from './bay-fest.mjs'

const gold = lit('#ffbf49'),
  candy = lit('#eb2142'),
  cream = lit('#fff3ca'),
  pine = lit('#157564')
export const windows = () => ['#ffe6a1', 1]
function star(p, x, y, z, r, color) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10,
      d = i % 2 ? r * 0.47 : r
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * d, Math.cos(a) * d)
  }
  shape.closePath()
  return mesh(
    p,
    new T.ExtrudeGeometry(shape, {
      depth: r * 0.1,
      bevelThickness: r * 0.041,
      bevelSize: r * 0.037,
      bevelSegments: 1,
    }),
    color,
    x,
    y,
    z,
  )
}
function shade(m) {
  const geo = (m.geometry = m.geometry.clone()),
    n = geo.attributes.normal
  const color = new T.BufferAttribute(new Float32Array(n.count * 3), 3)
  for (let i = 0; i < n.count; i++) {
    const c = m.material.color
      .clone()
      .multiplyScalar(0.35 + 0.49 * Math.max(0, n.getZ(i)) + 0.96 * Math.max(0, n.getY(i)))
    color.setXYZ(i, ...c.toArray())
  }
  geo.setAttribute('color', color)
}
function present(p, x, y, z, k, id) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  const paper = [candy, pine, lit('#ea5059'), lit('#55b2cf')][id % 4],
    ribbon = id % 2 ? cream : gold
  const wrap = box(g, 0, 0, 0, 1, 0.9, 0.82, paper, 0.035)
  shade(wrap)
  shade(box(g, 0, 0.28, 0, 1.08, 0.25, 0.91, paper, 0))
  box(g, 0, 0, 0, 0.167, 0.94, 0.94, ribbon, 0)
  box(g, 0, 0.04, 0, 1.1, 0.13, 0.933, ribbon, 0)
  for (const s of [-1, 1]) {
    const loop = ring(g, s * 0.152, 0.563, 0, 0.13, 0.042, ribbon)
    loop.scale.x = 1.34
    loop.rotation.z = s * 0.57
  }
  return g
}
// A parcel aims for the actual rim, including the house scale on the new terraces.
export const chimneyTops = new WeakMap()
export function decorate(fx) {
  const { world, homes, pool } = fx
  for (const home of homes) {
    if (!home.form || !home.chimney) continue
    const chimney = group(world, ...home.chimney)
    chimney.rotation.y = home.yaw
    chimney.scale.setScalar(home.scale)
    box(chimney, 0, 0.041, 0, 0.27, 0.56, 0.36, '#755255', 0)
    const rim = box(chimney, 0, 0.363, 0, 0.367, 0.109, 0.421, '#effaff', 0)
    chimneyTops.set(home, rim.localToWorld(new T.Vector3(0, 0.109 / 2, 0)))
    for (let j = 0; j < 5; j++) {
      const size = 0.62 + 0.187 * j
      pool(
        chimney,
        -0.031 - j * j * 0.039,
        0.61 + j * 0.263,
        0.042,
        size * 1.25,
        size,
        '#afddff',
        0.24 - j * 0.043,
      )
    }
  }
}
export { star, present, shade, gold, candy, cream }
export const show = () => import('./bay-flight.mjs')
