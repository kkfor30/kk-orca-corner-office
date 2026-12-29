import * as T from '../../assets/vendor/three.mjs'
import { mesh } from '../geometry.mjs'
import { rod, ball, ink, milk, sea, foam, red, gold } from './kit.mjs'

export function boat(g, mini) {
  // Separate folded sheets, including their backs, so the crease reads from above.
  function fold(color, ...points) {
    const geo = new T.BufferGeometry()
    const [a, b, c] = points
    geo.setAttribute('position', new T.Float32BufferAttribute([a, b, c, c, b, a].flat(), 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2))
    geo.computeVertexNormals()
    mesh(g, geo, color, 0, 0, 0)
  }
  const bow = [0.61, 0.43, 0],
    stern = [-0.61, 0.43, 0],
    tip = [-0.045, 0.815, 0]
  for (const s of [-1, 1]) {
    const edge = [0, 0.295, s * 0.274],
      l = [-0.309, 0.015, s * 0.115],
      r = [0.309, 0.015, s * 0.115]
    fold(milk, bow, edge, r)
    fold('#c3e1f4', stern, edge, l)
    fold(sea, l, r, edge)
    fold('#fdfaf3', tip, [-0.435, 0.22, 0], edge)
    fold('#6ec7df', tip, [0.435, 0.22, 0], edge)
    fold(foam, l, r, [0, 0, 0])
    rod(g, l, r, 0.019, ink)
    if (!mini) {
      rod(g, bow, edge, 0.012, milk)
      rod(g, stern, edge, 0.012, milk)
      for (const x of [-0.115, 0, 0.115]) ball(g, x, 0.116, 0.182 * s, 0.029, 0.029, 0.025, gold)
    }
  }
  rod(g, [-0.045, 0.72, 0], [-0.045, 0.997, 0], 0.017, ink)
  fold(red, [-0.045, 1, 0], [0.249, 0.922, 0.028], [-0.045, 0.839, 0])
  ball(g, -0.045, 1, 0, 0.034, 0.034, 0.034, gold)
}
