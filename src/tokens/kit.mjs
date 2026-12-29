import * as T from '../../assets/vendor/three.mjs'
export { box, ball, cylinder, rod, ring, group } from '../geometry.mjs'
import { mesh, ball } from '../geometry.mjs'

export const ink = '#143353',
  milk = '#fff7de',
  sea = '#078c9e',
  foam = '#60e3d6',
  red = '#ed3859',
  gold = '#efd47c'
export function turn(g, profile, color) {
  for (let i = 1; i < profile.length; i++) {
    const [bottom, y] = profile[i - 1],
      [top, end] = profile[i]
    mesh(
      g,
      new T.CylinderGeometry(top, bottom, Math.max(0.001, end - y), 16, 1, true),
      color,
      0,
      (end + y) / 2,
      0,
    )
  }
}
// Small catchlights on the glazed parts.
export function gleam(g, x, y, z, k = 1) {
  ball(g, x, y, z, 0.043 * k, 0.095 * k, 0.03 * k, '#ffffff').rotation.z = -0.35
  ball(g, x + 0.06 * k, y + 0.119 * k, z - 0.01 * k, 0.027 * k, 0.027 * k, 0.022 * k, milk)
}
