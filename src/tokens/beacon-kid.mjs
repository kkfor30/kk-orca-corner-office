import { ball, box, cylinder, ink, milk, ring } from './kit.mjs'

export default function build(g, mini) {
  const red = '#e33634', sand = '#bba48e', amber = '#ffb721'
  cylinder(g, 0, .045, 0, .401, .09, sand, .42, 20)
  for (let i = 0; i < 4; i++)
    cylinder(g, 0, .16 + i * .14, 0, .337 - i * .022, .14, i % 2 ? red : milk, .359 - i * .022, 20)
  box(g, 0, .178, .34, .143, .207, .055, '#995338', .027)
  if (!mini) {
    ball(g, 0, .26, .335, .072, .075, .028, '#995338')
    ball(g, .032, .18, .37, .016, .016, .015, amber)
    box(g, 0, .055, .412, .2, .094, .12, sand, .012)
  }
  for (const k of [-1, 1]) ball(g, k * .117, .447, .279, .04, .053, .037, ink)
  ring(g, 0, .45, .31, .045, .012, ink, Math.PI).rotation.z = Math.PI
  cylinder(g, 0, .676, 0, .353, .079, red, .34, 22)
  // Clear lantern: open panes between brass uprights, with a bright inner lens.
  cylinder(g, 0, .747, 0, .122, .08, amber)
  ball(g, 0, .863, 0, .144, .16, .144, '#ffcd38')
  ball(g, 0, .869, .089, .079, .109, .066, '#fff7b1')
  for (const k of [-1, 1]) for (const l of [-1, 1])
    cylinder(g, k * .156, .862, l * .129, .019, .33, '#fca555', .019, 7)
  if (!mini) {
    ring(g, 0, .817, 0, .304, .018, milk).rotation.x = Math.PI / 2
    for (let i = 0; i < 8; i++)
      cylinder(g, .304 * Math.cos(i * .7854), .766, .304 * Math.sin(i * .7854), .015, .11, milk, .015, 6)
  }
  cylinder(g, 0, 1.036, 0, .252, .058, red, .269, 20)
  cylinder(g, 0, 1.111, 0, .061, .106, red, .24, 20)
  ball(g, 0, 1.178, 0, .065, .061, .065, amber)
}
