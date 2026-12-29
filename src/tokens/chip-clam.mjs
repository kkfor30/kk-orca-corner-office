import { group, ball, box, ink, gold, foam } from './kit.mjs'

export default function build(g, mini) {
  const pearl = '#ffefeb', shell = '#5454aa'
  // Each valve pivots around the back edge. The pearl lip faces the chip.
  const lid = group(g, 0, .365, -.36)
  lid.rotation.x = -.82
  for (const side of [-1, 1]) {
    const valve = side > 0 ? lid : group(g, 0, .29, -.36)
    ball(valve, 0, 0, .36, .565, .077, .47, pearl)
    ball(valve, 0, side * .085, .36, .535, .205, .45, shell)
    if (!mini) for (const k of [-1, 1]) {
      const ridge = ball(valve, k * .265, side * .1, .405, .21, .176, .366, '#6465bc')
      ridge.rotation.y = k * .33
    }
  }
  for (const k of [-1, 1]) {
    ball(lid, k * .19, .154, .758, .06, .063, .06, ink)
    if (!mini) ball(lid, k * .19, .184, .8, .016, .015, .016, pearl)
    for (const t of [-.135, 0, .135]) {
      box(g, t, .397, k * .227, .053, .058, .09, gold, 0)
      if (!mini) box(g, k * .227, .397, t, .09, .058, .053, gold, 0)
    }
  }
  box(g, 0, .422, 0, .45, .136, .45, ink, .035)
  box(g, 0, .503, 0, .332, .046, .332, gold, .018)
  box(g, 0, .537, 0, .25, .048, .25, foam, .018)
}
