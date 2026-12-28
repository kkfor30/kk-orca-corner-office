import { ball, rod, ring, group, gleam, milk, gold } from './kit.mjs'
export function shell(g, mini) {
  const body = group(g, -0.082, 0.487, 0)
  body.rotation.z = 0.06
  ball(body, 0, 0, 0, 0.445, 0.437, 0.363, '#ea78a5')
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.18
    ball(
      body,
      0.275 + 0.112 * i,
      -0.09,
      0.01,
      k * 0.208,
      k * 0.305,
      k * 0.288,
      i % 2 ? '#df6796' : '#ffb5bb',
    ).rotation.z = 0.17
  }
  ball(body, 0.695, -0.06, 0, 0.083, 0.093, 0.092, milk)
  const curve = (i) => {
    const a = i * 0.29 - 1.96,
      r = 0.418 - i * 0.0119
    return [r * Math.cos(a), r * Math.sin(a), 0.353 * Math.sqrt(1 - (r / 0.462) ** 2)]
  }
  for (let i = 0; i < 30; i++) rod(body, curve(i), curve(i + 1), 0.043, milk)
  ball(body, 0, 0, 0.366, 0.082, 0.082, 0.066, gold)
  if (!mini) {
    ring(body, -0.213, -0.234, 0, 0.198, 0.049, '#ffa7be').rotation.y = 1.05
    gleam(body, -0.218, 0.205, 0.28, 0.76)
    for (let i = 0; i < 5; i++)
      ball(body, -0.32 + 0.127 * i, 0.291 + Math.sin(i * 0.75) * 0.108, 0.09, 0.055, 0.055, 0.055, milk)
  }
}
