import { box, cylinder, ink, milk, sea, gold } from './kit.mjs'

export default function build(g, mini) {
  cylinder(g, 0, 0.10, 0, 0.39, 0.20, ink, 0.34, 12)
  cylinder(g, 0, 0.42, 0, 0.33, 0.49, sea, 0.39, 12)
  box(g, 0, 0.70, 0, 0.58, 0.12, 0.47, milk, 0)
  box(g, 0, 0.82, 0.03, 0.12, 0.12, 0.37, gold, 0).rotation.y = 0.55
  if (!mini) {
    for (const x of [-0.16, 0.16]) box(g, x, 0.50, 0.31, 0.055, 0.06, 0.04, milk, 0)
  }
}
