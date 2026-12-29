import { cylinder, turn, ring, ball, ink, milk, red, gold, foam, gleam } from './kit.mjs'
export function buoy(g, mini) {
  turn(
    g,
    [
      [0, 0],
      [0.211, 0],
      [0.398, 0.185],
      [0.42, 0.283],
      [0.365, 0.32],
      [0, 0.32],
    ],
    red,
  )
  cylinder(g, 0, 0.35, 0, 0.335, 0.096, milk, 0.385)
  cylinder(g, 0, 0.503, 0, 0.141, 0.234, red, 0.258)
  cylinder(g, 0, 0.613, 0, 0.215, 0.065, ink)
  cylinder(g, 0, 0.679, 0, 0.162, 0.061, gold)
  ball(g, 0, 0.807, 0, 0.155, 0.186, 0.155, foam)
  gleam(g, -0.057, 0.855, 0.139, 0.6)
  ring(g, 0, 1.006, 0, 0.089, 0.027, ink)
  ring(g, 0, 0.222, 0, 0.417, 0.039, ink).rotation.x = Math.PI / 2
  if (!mini)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      ball(g, Math.sin(a) * 0.437, 0.223, Math.cos(a) * 0.437, 0.036, 0.041, 0.036, gold)
    }
}
