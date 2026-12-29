import * as T from '../assets/vendor/three.mjs'
import { group, mesh, cylinder, lit, ball } from './geometry.mjs'
import { tau } from './bay-fest.mjs'

const pumpkinOrange = lit('#ff7913'),
  ember = lit('#ffbc3d'),
  candle = lit('#fff5ad'),
  velvet = lit('#462045')
const night = lit('#0d1829'),
  emerald = lit('#15777a'),
  mint = lit('#76ffbe'),
  bone = lit('#c1ffdd')
export const windows = () => ['#ffab41', 0.61]

function patch(p, shape, x, y, z, color) {
  const path = new T.Shape()
  for (const [i, [a, b]] of shape.entries()) path[i ? 'lineTo' : 'moveTo'](a, b)
  path.closePath()
  return mesh(p, new T.ExtrudeGeometry(path, { depth: 0.01, bevelEnabled: false }), color, x, y, z)
}
function pumpkin(fx, p, x, y, z, k) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  g.rotation.x = -0.489
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const b = ball(
      g,
      0.52 * Math.sin(a),
      0,
      0.52 * Math.cos(a),
      0.355,
      0.792,
      0.522,
      i % 2 ? lit('#d24511') : pumpkinOrange,
    )
    b.rotation.y = a
  }
  cylinder(g, 0, 0.18, 0, 0.53, 1.006, pumpkinOrange)
  cylinder(g, 0, 0.847, 0, 0.101, 0.53, lit('#4a4931'), 0.169, 8).rotation.z = -0.35
  for (const d of [-1, 1])
    patch(
      g,
      [
        [-0.176, -0.137],
        [0.196, -0.137],
        [0.027, 0.156],
      ],
      d * 0.32,
      0.227,
      1.036,
      candle,
    )
  patch(
    g,
    [
      [-0.59, -0.05],
      [-0.21, -0.133],
      [-0.21, -0.219],
      [-0.091, -0.219],
      [-0.092, -0.137],
      [0.405, -0.087],
      [0.59, 0.019],
      [0.348, -0.33],
      [0.171, -0.413],
      [0.164, -0.322],
      [0.041, -0.322],
      [0.044, -0.444],
      [-0.308, -0.37],
    ],
    0,
    0,
    1.031,
    candle,
  )
  fx.pool(g, 0, 0.118, 1, 2.8, 2.59, '#ff7b1b', 0.57)
  fx.pool(g, 0, 0.04, 0.57, 4.23, 3.6, '#fe5a04', 0.38)
}
export { pumpkinOrange, ember, candle, velvet, night, emerald, mint, bone, patch, pumpkin }
export const show = () => import('./bay-ghost.mjs')
