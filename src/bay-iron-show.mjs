// Only imported during a performance or while its reduced-motion pose is visible.
import * as T from '../assets/vendor/three.mjs'
import { group, bake, box, ball, lit } from './geometry.mjs'
import { ease } from './bay-eve.mjs'
import { noise } from './bay-fest.mjs'
import { lotus } from './bay-dragon.mjs'
import { lantern } from './bay-iron.mjs'
import { procession } from './bay-dragon-swim.mjs'
import { showKit } from './bay-show-kit.mjs'
import { forge } from './bay-sparks.mjs'
export { stillTime } from './bay-sparks.mjs'

function river(fx) {
  const flowers = []
  const paper = new T.Group()
  lotus(paper, { pool() {}, reflection() {} }, 0, 0, 1)
  bake(paper, false)
  const model = paper.children.find((child) => child.isMesh)
  for (let i = 0; i < 33; i++) {
    const u = 0.04 + noise(i + 0.73) * 0.9,
      v = i < 16 ? 0.922 + noise(i + 0.4) * 0.065 : 0.678 + noise(i + 0.5) * 0.051
    if ((v > 0.94 && u < 0.22) || (v < 0.8 && u > 0.586)) continue
    const k = 6 + 9 * noise(i + 3)
    const g = fx.float(u, v, k)
    g.add(model.clone())
    fx.pool(g, 0, 0.744, 0.15, 2.54, 2.54, '#ff9829', 0.91)
    fx.reflect(g, 0, 0, 1.224, 2.664, '#ffae31', 0.83)
    flowers.push({ g, k: k / fx.scale, delay: 18.1 + 5.5 * noise(i + 0.9), x: g.position.x })
  }
  return (t) => {
    for (const { g, k, delay, x } of flowers) {
      g.scale.setScalar(k * ease((t - delay) / 1.78) * (1 - ease((t - 26) / 2.6)))
      g.position.x = x + 0.166 * (t - delay)
      g.rotation.y = 0.19 * t
    }
  }
}
function redPackets(parent) {
  const packets = []
  for (let j = 0; j < 3; j++) {
    const p = group(parent)
    box(p, 0, 0, 0, 0.455, 0.59, 0.075, lit('#ff3216'), 0)
    ball(p, 0, 0.064, 0.053, 0.102, 0.101, 0.028, lit('#ffe055'))
    bake(p, false)
    packets.push(p)
  }
  const a = new T.Vector3(),
    b = new T.Vector3()
  return (t, visitors) => {
    for (const [j, p] of packets.entries()) {
      const pair = visitors.slice(2 * j, 2 * j + 2)
      p.visible = pair.length === 2 && pair.every((q) => q.phase === 'settled' && q.at?.kind === 'muster')
      if (!p.visible) continue
      const s = (t + j * 0.71) % 5
      const f = s < 2.5 ? ease((s - 0.48) / 1.2) : 1 - ease((s - 2.98) / 1.2)
      p.position.copy(a.copy(pair[0].anchor.position)).lerp(b.copy(pair[1].anchor.position), 0.22 + f * 0.56)
      p.position.z += 0.51
      p.position.y += 1.01 + 0.57 * Math.sin(f * Math.PI)
      p.rotation.z = 0.43 - 0.86 * f
    }
  }
}
export function createShow(room, layout) {
  const fx = showKit(room, layout)
  fx.lantern = (...args) => lantern(fx, ...args)
  const swim = procession(fx),
    strike = forge(fx),
    drift = river(fx),
    pass = redPackets(fx.root)
  // Long, broken pools cast by the fishing lights and the lamps along the pier.
  const pools = [0.085, 0.15, 0.283, 0.392, 0.522, 0.608, 0.717, 0.93].map((x, i) => {
    const g = fx.float(x, 0.61 + 0.045 * noise(i), fx.h)
    return fx.reflect(
      g,
      0,
      0,
      0.12 + noise(i + 0.29) * 0.13,
      0.78 - 0.21 * noise(i + 1),
      i % 3 ? '#ff6331' : '#ffab47',
      0,
    )
  })
  return fx.seal((t, visitors) => {
    const night = ease(t / 3) * (1 - ease((t - 26.6) / 3.4)) * (fx.small ? 0.19 : 0.26)
    pools.forEach((light, i) => (light.opacity = night * (0.81 + 0.18 * Math.sin(1.3 * t + i))))
    swim(t)
    strike(t)
    drift(t)
    pass(t, visitors)
  })
}
