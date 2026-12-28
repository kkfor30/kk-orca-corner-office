import { box, ball, rod, ring, ink, sea, milk, red, foam, gleam } from './kit.mjs'
export function sub(g, mini) {
  const lemon = '#f9de51'
  ball(g, 0.061, 0.354, 0, 0.519, 0.345, 0.336, lemon)
  ball(g, 0.046, 0.243, 0, 0.456, 0.236, 0.294, sea)
  box(g, 0.032, 0.666, 0, 0.31, 0.165, 0.255, lemon, 0.065)
  rod(g, [0.045, 0.704, 0], [0.045, 0.911, 0], 0.044, ink)
  rod(g, [0.005, 0.901, 0], [0.211, 0.901, 0], 0.058, red)
  for (const s of [-1, 1]) {
    ring(g, 0.192, 0.399, s * 0.313, 0.158, 0.041, ink)
    ball(g, 0.192, 0.399, s * 0.315, 0.142, 0.142, 0.082, foam)
    if (!mini) gleam(g, 0.157, 0.445, s * 0.392, 0.58)
    ring(g, -0.129, 0.397, s * 0.308, 0.066, 0.021, milk)
    ball(g, -0.129, 0.397, s * 0.31, 0.059, 0.059, 0.036, ink)
  }
  box(g, -0.429, 0.421, 0, 0.128, 0.391, 0.133, red, 0.055).rotation.z = 0.36
  rod(g, [-0.566, 0.327, 0], [-0.369, 0.327, 0], 0.05, ink)
  if (!mini)
    for (const s of [-1, 1])
      ball(g, -0.538, 0.327 + s * 0.088, 0, 0.044, 0.108, 0.049, foam).rotation.x = 0.47
}
