import { toys } from './models.mjs'
import { plates } from './plates.mjs'
import { floorY, DESK } from '../plan.mjs'

import { seats } from './roster.mjs'
export { sockets } from './roster.mjs'
function corner({ x, y, z, yaw }, side = 0.88, forward = 0.85, lift = 0.13) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return [x + c * side + s * forward, y + floorY + DESK + lift, z - s * side + c * forward]
}
// A dispatch occupies exactly one place. Receipts use the counter, overflow
// workers use their owner's desk when it is visible.
export function placements(rows, desks) {
  const perDesk = new Map(), counter = []
  for (const row of rows) {
    if (row.tone === 'done' || row.tone === 'failed' || !desks[row.desk]) {
      counter.push(row)
      continue
    }
    if (!perDesk.has(row.desk)) perDesk.set(row.desk, [])
    perDesk.get(row.desk).push(row)
  }
  return { perDesk, counter }
}
export function display(world, own, desks, spots) {
  // The studio exposes this tick function directly to the stage.
  function tick(t, camera, scale) {
    models.tick(t, camera, scale)
    labels.tick(camera)
  }
  const models = toys(world, own, spots.length + 3 * desks.length, () => tick.redraw?.())
  const labels = plates(world, own, spots.length + desks.length)
  return {
    markAt: (i) => corner(desks[i]),
    show(rows) {
      const items = [], signs = []
      const { perDesk, counter } = placements(rows, desks)
      for (const [i, list] of perDesk) {
        const seat = desks[i]
        list.slice(0, 3).forEach((row, j) => {
          const at = corner(seat, j === 1 ? 0.864 : 0.841, [1.157, 0.835, 0.513][j], 0.003)
          items.push({ ...row, at, mini: true, yaw: 0.59 })
        })
        if (list.length > 3)
          signs.push({ at: corner(seat, 0.903, 0.846, 0.435), text: '×' + list.length, width: 0.434 })
      }
      const { visible, more } = seats(counter)
      visible.forEach((row, i) => {
        const [x, y, z] = spots[i],
          yaw = (i - 2.5) * 0.17
        items.push({ ...row, at: spots[i], yaw })
        signs.push({
          at: [x + Math.sin(yaw) * 0.35, y - 0.288, z + Math.cos(yaw) * 0.554],
          width: 0.548,
          tone: row.tone,
          color: row.color,
          text: row.badge,
          count: row.count,
        })
      })
      if (more) {
        const [x, y, z] = spots.at(-1)
        signs.push({
          at: [x, y + 0.195, z],
          width: 0.641,
          text: '+' + more,
        })
      }
      models.set(items, more ? spots.at(-1) : null)
      labels.set(signs)
    },
    tick,
  }
}
