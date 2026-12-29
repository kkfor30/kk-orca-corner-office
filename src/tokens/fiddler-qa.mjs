import { ball, group, rod, ink, milk } from './kit.mjs'

export default function build(g, mini) {
  const orange = '#fc6031', red = '#d43521'
  ball(g, -.096, .342, 0, .406, .241, .326, '#ffab69')
  ball(g, -.096, .423, 0, .434, .185, .339, orange)
  for (const k of [-1, 1]) {
    const x = -.096 + k * .179
    rod(g, [x, .49, .13], [x, .657, .18], .047, red)
    ball(g, x, .67, .18, .075, .09, .075, ink)
    if (!mini) ball(g, x + .012, .703, .243, .02, .02, .02, milk)
    for (const z of mini ? [-.19, .17] : [-.24, -.03, .18]) {
      const foot = -.063 + k * (.546 - Math.abs(z) * .23)
      rod(g, [x, .29, z * .65], [foot, .228, z], .067, red)
      ball(g, foot, .136, z, .064, .12, .068, orange)
        .scale.set(.064, .136, .068)
    }
  }
  rod(g, [-.31, .31, .2], [-.34, .22, .42], .078, red)
  ball(g, -.31, .2, .434, .125, .114, .125, orange)
  if (!mini) for (const k of [-1, 1])
    ball(g, -.21, .2 + .051 * k, .495, .085, .04, .052, milk)
  rod(g, [.207, .365, .11], [.466, .706, .092], .091, orange)
  const claw = group(g, .45, .76, .1)
  claw.rotation.z = .34
  ball(claw, 0, 0, 0, .214, .19, .185, '#ffe3b6')
  ball(claw, .158, .143, 0, .097, .249, .14, milk).rotation.z = .13
  ball(claw, -.123, .153, 0, .068, .174, .11, milk).rotation.z = .08
}
