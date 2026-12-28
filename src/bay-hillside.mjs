// Streets follow the curve of the ridge. Numbering goes from the quay up,
// with the spare lots on the two ends of the highest inhabited street.
export function hillside(plan, count = 15, streets) {
  const { narrow, square } = plan
  const line = narrow ? 13.65 : square ? 16.1 : 15.46
  const stride = narrow ? 3.95 : square ? 3.74 : 4.66
  const rise = narrow ? 1.97 : square ? 2.41 : 2.06
  const run = 4.1
  const middle = narrow ? -0.43 : square ? -1.04 : -1.42
  const cols = narrow ? 5 : 8
  const rows = (narrow ? 3 : 2) + Math.ceil(Math.max(0, count - 15) / cols)
  const street = (tier, x) => {
    const u = (x - middle) / stride
    return (
      -run * tier -
      1.48 * Math.exp(-(((x - middle) / (narrow ? 4 : 6)) ** 2)) +
      (narrow ? 0.38 : 0.61) * Math.sin(u * 1.22 + tier * 0.32)
    )
  }
  const level = (tier) =>
    (narrow ? 3.3 : square ? 4.53 : 3.52) + rise * tier + (narrow ? 0 : Math.max(0, tier - 1) * 0.54)
  const east = middle + (stride * cols) / 2 + 1.18
  const sites = []
  const layout =
    streets ??
    (narrow
      ? [
          [0, 1, 2, 3, 4],
          [5, 6, 7, 8, 9],
          [13, 10, 11, 12, 14],
        ]
      : [
          [0, 1, 2, 3, 4, 5, 6],
          [13, 7, 8, 9, 10, 11, 12, 14],
        ])
  for (let tier = 0; tier < rows; tier++) {
    const ids =
      layout[tier] ??
      Array.from(
        { length: Math.min(cols, count - 15 - (tier - layout.length) * cols) },
        (_, i) => 15 + (tier - layout.length) * cols + i,
      )
    const offset = narrow ? (tier % 2 ? 1.02 : -0.85) : tier >= 2 ? -0.28 * stride : square && tier === 1 ? 0.055 : 0
    ids.forEach((id, k) => {
      const column =
        streets || id < 15
          ? k - (ids.length - 1) / 2
          : (k % 2 ? -1 : 1) * (Math.floor(k / 2) + (cols % 2 ? k % 2 : 0.5))
      const greenhouse = tier === 0 && Math.abs(column) <= 0.5
      const dense = square && ids.length > cols
      // Leave a sightline to the rear windows between the foreground crests.
      const clearance = dense ? 0 : square && tier === 0 && column > 2 ? 0.66 : square
        ? ([0, -0.24, 0, 0.21, 0.17, 0, 0, 0, -0.22, -0.16, 0, 0.26][id] ?? 0)
        : narrow && id === 6
          ? 0.23
          : 0
      const compact = narrow && ids.length === 6
      const spacing = compact ? (stride * 5) / 6 : stride * Math.min(1, cols / ids.length)
      const x =
        middle +
        (compact ? 0.12 : offset) +
        column * spacing +
        (compact || dense ? 0.04 : 0.13) * Math.sin(id * 1.48) +
        clearance
      const setback = square && greenhouse ? 1.62 : square && tier === 0 && column > 2 ? 1.45 : 0
      const z = street(tier, x) + (narrow ? 0.23 : 0.34) * Math.cos(id * 2.18) - setback
      const yaw = (dense ? 0.07 : compact ? 0.12 : 0.22) * Math.sin(id * 1.76) - x * 0.006
      sites[id] = { x, y: level(tier), z, tier, yaw, scale: dense ? 1.19 : undefined }
    })
  }
  return { line, middle, east, rows, sites, street, level, stride, scale: narrow ? 1.26 : 1.3 }
}
