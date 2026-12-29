import { ball, box, group, ink } from './kit.mjs'

export default function build(g, mini) {
  const white = '#fffdfa', slate = '#202637', yellow = '#ffad16'
  ball(g, 0, .4, -.048, .365, .311, .42, white)
  ball(g, 0, .662, .079, .295, .29, .286, white)
  for (const k of [-1, 1]) {
    box(g, .14 * k, .118, .066, .09, .136, .091, yellow, 0)
    ball(g, .14 * k, .066, .092, .106, .066, .148, yellow)
    ball(g, .318 * k, .421, -.075, .114, .172, .288, '#bac6d6').rotation.x = .34
    if (!mini) ball(g, .313 * k, .481, -.273, .089, .109, .15, '#637089')
    ball(g, .126 * k, .703, .332, .044, .055, .043, ink)
  }
  ball(g, 0, .622, .396, .114, .075, .14, yellow)
  if (!mini) ball(g, 0, .589, .385, .098, .044, .108, '#ef7321')
  const board = group(g, 0, .99, .07)
  box(board, 0, 0, 0, .513, .193, .087, slate, .017)
  if (!mini) box(board, 0, -.035, .044, .418, .013, .007, white, 0)
  const arm = group(board, -.218, .122, 0)
  arm.rotation.z = .206
  box(arm, .219, 0, 0, .52, .074, .091, slate, .01)
  for (const x of [-.163, -.016, .131]) {
    box(board, x, .054, .045, .063, .085, .007, white, 0).rotation.z = -.51
    box(arm, x + .22, 0, .046, .063, .085, .007, white, 0).rotation.z = .51
  }
}
