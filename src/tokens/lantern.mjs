import { cylinder, turn, ring, rod, ball, ink, red, gold, milk } from './kit.mjs'
export function lantern(g, mini) {
  ring(g, 0, 0.87, 0, 0.169, 0.034, ink)
  cylinder(g, 0, 0.091, 0, 0.246, 0.141, ink, 0.311)
  cylinder(g, 0, 0.166, 0, 0.336, 0.057, gold)
  turn(
    g,
    [
      [0.22, 0.171],
      [0.318, 0.262],
      [0.352, 0.439],
      [0.312, 0.62],
      [0.24, 0.724],
    ],
    '#fff1af',
  )
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const at = (r, h) => [Math.sin(a) * r, h, Math.cos(a) * r]
    for (const h of [0.172, 0.715]) rod(g, at(0.262, h), at(0.365, 0.443), 0.02, red)
    if (!mini) ball(g, ...at(0.29, 0.805), 0.027, 0.027, 0.027, milk)
  }
  turn(
    g,
    [
      [0, 0.671],
      [0.386, 0.671],
      [0.409, 0.719],
      [0.338, 0.782],
      [0.14, 0.884],
      [0, 0.884],
    ],
    red,
  )
  cylinder(g, 0, 0.891, 0, 0.113, 0.063, ink, 0.139)
  if (!mini) {
    cylinder(g, 0, 0.07, 0, 0.308, 0.035, red)
    for (const y of [0.271, 0.595]) ring(g, 0, y, 0, 0.324, 0.014, gold).rotation.x = Math.PI / 2
  }
}
