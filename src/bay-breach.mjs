import { mailRoute, voyage } from './bay-routes.mjs'
import { ease } from './bay-eve.mjs'

const tau = 2 * Math.PI
const noise = (n) => Math.abs(Math.sin(n * 9.47 + 1.2) * 9847.32) % 1
const foam = [0.78, 0.97, 1],
  water = [0.13, 0.59, 0.94]
export function breach(room, plan) {
  const shore = room.station.shore
  const route = voyage(mailRoute(plan))
  const [, z] = route.at(route.length * 0.74)
  const R = plan.width / 2
  return function jump(t, s, sea, project, line) {
    if (t < 0 || t > 5.1 || shore.whale.body.visible) return
    const roomLeft = project(-R, sea, z)[0] / s
    if (roomLeft < 1.5) return
    const size = Math.min(2.58, roomLeft / 5.1)
    const x = -R - roomLeft * .51
    const k = Math.min(1, t / 3.12),
      arc = 4 * k * (1 - k)
    const { body, tail } = shore.whale
    if (t < 3.13) {
      body.visible = true
      body.scale.setScalar(size)
      body.position.set(x + (k - 0.5) * 2.01 * size, sea + size * (arc * 4.31 - 2.02), z + size * 0.6 * (k - 0.5))
      body.rotation.set(
        -1.37 + 2.62 * k - 0.37 * arc,
        1.02 + 0.39 * Math.sin(k * Math.PI),
        -0.26 - 0.61 * Math.sin(k * tau),
        'YXZ',
      )
      tail.rotation.x = -0.42 + 0.64 * Math.sin(1.25 * k * tau)
    }
    // Columns of water have both a crest and a foot on the sea. Break them
    // into ballistic droplets as the sheet thins; the landing throws a wider fan.
    for (const [start, cx, force] of [
      [0.24, x - size * 0.76, 1.04],
      [2.29, x + size * 0.96, 1.2],
    ]) {
      const age = t - start
      if (age <= 0 || age > 2.8) continue
      const ring = (1 - ease((age - 0.68) / 1.92)) * ease(age / 0.24)
      for (let i = 0; i < 98; i++) {
        const theta = tau * noise(i * 17 + 41)
        const u = Math.cos(theta),
          v = Math.sin(theta)
        const r = size * (0.06 + noise(i) ** 0.5 * (0.31 + age * 0.94))
        const [px, py, d] = project(cx + u * r, sea + 0.18, z + v * r * 0.83)
        line(px - 3, py, px + 3, py, 0.54 + noise(i) * 1.3, water, ring * 0.34, ring * 0.08, d)
        const a = age - noise(i + 33) * 0.66
        if (a <= 0) continue
        const speed = (2.2 + noise(i + 217) * 4.5) * force
        const velocity = (0.46 + noise(i + 131) * 1.28) * size
        const sample = (time) => {
          const reach = size * 0.26 + time * velocity
          const y = sea + 0.1 + size * (speed * time - 4.8 * time * time)
          return [cx + u * reach, y, z + v * reach]
        }
        const [lx, ly, lz] = sample(a)
        if (ly < sea) continue
        const [tx, ty, tz] = project(lx, ly, lz)
        const [bx, by] = project(...sample(Math.max(0, a - 0.056)))
        const w = Math.max(0.7, s * size * (0.027 + 0.035 * noise(i + 22)))
        const sheet = 1 - ease((a - 0.15) / 0.63)
        if (sheet) {
          const [gx, gy] = project(cx + u * size * 0.32, sea + 0.09, z + v * size * 0.32)
          line(gx, gy, tx, ty, w * 2.4, water, sheet * 0.36, sheet * 0.135, tz)
        }
        line(bx, by, tx, ty, w, foam, 0.25, 0.88, tz)
      }
    }
  }
}
