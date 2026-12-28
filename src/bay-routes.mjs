/** A smooth way through the given points, walked by distance. */
export function voyage(points) {
  const mix = (a, b, k) => a + (b - a) * k
  const list = []
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [
      points[Math.max(0, i - 1)],
      points[i],
      points[i + 1],
      points[Math.min(points.length - 1, i + 2)],
    ]
    for (let j = 0; j < 14; j++) {
      const t = j / 14
      list.push(
        [0, 1].map(
          (n) =>
            0.5 *
            (2 * b[n] +
              (c[n] - a[n]) * t +
              (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
              (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
        ),
      )
    }
  }
  list.push(points.at(-1))
  const far = [0]
  for (let i = 1; i < list.length; i++)
    far.push(far[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]))
  const length = far.at(-1)
  const at = (d) => {
    d = Math.max(0, Math.min(d, length))
    let i = 1
    while (i < far.length - 1 && far[i] < d) i++
    const k = (d - far[i - 1]) / Math.max(1e-4, far[i] - far[i - 1])
    return [mix(list[i - 1][0], list[i][0], k), mix(list[i - 1][1], list[i][1], k)]
  }
  return { length, at }
}

// X,Z at mean water. The moored cutter clears the kayak rack to seaward;
// the post launch takes the inside channel between the market and the rack.
export function fishingRoute({ narrow, square, width, depth }, bx, bz) {
  const R = width / 2,
    F = depth / 2
  // The café hugs the west quay in the square plan. Turn east outside
  // the jetty, leaving the buoy and the keeper's landing to port.
  if (square) return [
    [bx, bz], [bx + 1.2, F + 3.48], [R - 4.2, F + 4.32], [R - 0.7, F + 3.96],
    [R + 0.7, F + 1.55], [R + 1.7, F - 2.5], [R + 3.45, F - 5.23],
    [R + 4.4, F - 3.67], [R + 4.26, F + 0.52], [R + 2.24, F + 3.83],
    [R - 1.2, F + 4.8], [bx + 0.8, F + 4.1], [bx - 0.46, F + 2.97], [bx, bz],
  ]
  return narrow
    ? [
        [bx, bz],
        [bx + 1.7, F + 3.05],
        [R - 3.6, F + 3.4],
        [R - 0.7, F + 3.1],
        [R + 1.45, F + 1.3],
        [R + 1.75, F - 4],
        [R + 1.7, F - 9],
        [R + 1.35, F - 10.3],
        [R + 1, F - 9],
        [R + 1.05, F - 4],
        [R + 1, F + 0.8],
        [R - 0.9, F + 3],
        [R - 3.8, F + 3.4],
        [bx + 0.3, F + 3.22],
        [bx - 0.26, F + 2.56],
        [bx, bz],
      ]
    : [
        [bx, bz],
        [bx - 1.4, bz + 0.75],
        [bx - 4.5, F + 2.56],
        [-R + 2, F + 2.39],
        [-R - 3.77, F + 2.7],
        [-R - 6.53, F + 1.1],
        [-R - 6.93, F - 2.77],
        [-R - 5.46, F - 6.41],
        [-R - 2.26, F - 6.21],
        [-R - 1.15, F - 3.8],
        [-R - 1.29, F + 0.33],
        [-R + 2, F + 1.74],
        [bx - 3, F + 1.92],
        [bx, bz],
      ]
}
export function mailRoute({ narrow, square, width, depth }) {
  const R = width / 2,
    F = depth / 2
  if (square) return [
    [-R - 2.64, -F + 8.43], [-R - 3.17, -F + 11.22],
    [-R - 2.5, F - 9.68], [-R - 2.83, F - 5.92],
  ]
  return narrow
    ? [
        [-R - 2.26, -F + 6.9],
        [-R - 1.88, -F + 11],
        [-R - 1.74, 0],
        [-R - 1.81, F - 9],
        [-R - 2.16, F - 6.92],
      ]
    : [
        [-R - 3.32, -F + 8.18],
        [-R - 3.89, -F + 10.77],
        [-R - 3.12, F - 9],
        [-R - 3.64, F - 5.92],
      ]
}
