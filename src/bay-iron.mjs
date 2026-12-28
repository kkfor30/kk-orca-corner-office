import { group, cylinder, lit, ball } from './geometry.mjs'
import { tau } from './bay-fest.mjs'

const cinnabar = lit('#ed3217'),
  gold = lit('#ffb42d')
export const windows = () => ['#ff963b', 1]
export function lantern(fx, p, x, y, z, size) {
  const g = group(p, x, y, z)
  g.scale.setScalar(size)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    ball(g, 0.49 * Math.cos(a), 0, 0.49 * Math.sin(a), 0.6, 1, 0.6, i % 2 ? lit('#ff4811') : cinnabar)
  }
  for (const d of [-1, 1]) cylinder(g, 0, d * 0.95, 0, 0.45, 0.16, gold, 0.51, 8)
  cylinder(g, 0, -1.34, 0, 0.1, 0.58, gold, 0.19, 6)
  fx.pool(g, 0, 0.12, 0.98, 6.9, 6.6, '#ff2e09', 0.9)
  fx.pool(g, 0, 0.02, 1.16, 2.86, 2.41, '#ffad2e', 0.8)
}
export const show = () => import('./bay-iron-show.mjs')
