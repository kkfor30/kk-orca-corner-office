// Dress a theme for the moment: light by the hour, planting by the season.
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export function mix(a, b, k) {
  const y = parts(b)
  return (
    '#' +
    parts(a)
      .map((v, i) =>
        Math.round(v + (y[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
/** Blend two lights. Numbers, colours and directions all travel together. */
export function blend(a, b, k) {
  if (k <= 0) return a
  if (k >= 1) return b
  return Object.fromEntries(
    Object.entries(b).map(([key, v]) => {
      const u = a[key] ?? v
      if (Array.isArray(v)) return [key, v.map((n, i) => u[i] + (n - u[i]) * k)]
      return [key, typeof v === 'string' ? mix(u, v, k) : u + (v - u) * k]
    }),
  )
}

const airs = {
  spring: ['#f6e6ea', 0.3],
  summer: ['#dcefee', 0.25],
  autumn: ['#efd3a6', 0.35],
  winter: ['#dfe8f0', 0.55],
}
function lightAt(theme, phase, season) {
  const base = theme.light
  const [air, amount] = airs[season]
  const fog = mix(theme.world.fog, air, amount)
  const cold = season === 'winter'
  if (phase === 'morning')
    return {
      ...base,
      sky: mix(base.sky, '#dcecff', 0.5),
      key: mix(base.key, '#fff6e4', 0.65),
      power: base.power * 0.86,
      hemi: base.hemi + 0.1,
      rim: mix(base.rim, '#d5e6ff', 0.4),
      exposure: base.exposure * (cold ? 0.92 : 1),
      sun: [-15, 11, 11],
      fog: mix(fog, '#f7f1e6', 0.35),
      windows: 0.14,
    }
  if (phase === 'dusk')
    return {
      ...base,
      sky: '#d9a9b4',
      ground: mix(base.ground, '#6b3f34', 0.5),
      hemi: 0.42,
      key: '#ff9148',
      power: 3.5,
      rim: '#a58bff',
      rimPower: 1.5,
      fill: 0.2,
      env: 0.17,
      exposure: 1,
      lamps: 36,
      glow: '#ffa552',
      pool: 0.46,
      ao: 1,
      sun: [-22, 7.6, 8],
      fog: mix(fog, '#e79a6c', 0.62),
      windows: 0.5,
    }
  if (phase === 'night')
    return {
      ...base,
      sky: '#6478b4',
      ground: '#2a2224',
      hemi: 0.36,
      key: '#86a2ee',
      power: cold ? 0.62 : 0.8,
      rim: '#7c98ff',
      rimPower: cold ? 0.8 : 1.1,
      fill: 0.16,
      env: 0.1,
      exposure: 1.08,
      lamps: 58,
      glow: '#ff9d42',
      pool: 0.6,
      ao: 1,
      sun: [-12, 17, 9],
      fog: cold ? '#222c44' : '#1a2138',
      windows: 0.85,
    }
  return {
    ...base,
    key: cold
      ? mix(base.key, '#ffe8cc', 0.5)
      : season === 'autumn'
        ? mix(base.key, '#ffc27a', 0.3)
        : base.key,
    sky: cold ? mix(base.sky, '#c9dcf5', 0.6) : base.sky,
    // Snow throws a lot of light back.
    exposure: base.exposure * (cold ? 0.88 : 1),
    sun: [-17, 15, 8],
    fog,
    windows: 0.12,
  }
}
export function lightFor(theme, { from, to, k, season }) {
  return blend(lightAt(theme, from, season), lightAt(theme, to, season), k)
}

/** A complete finish for one moment, ready to build. */
export function dressed(theme, now) {
  const phase = now.phase
  return {
    ...theme,
    phase,
    season: now.season,
    festival: now.festival,
    year: now.year,
    dark: phase === 'night',
    evening: phase === 'night' || phase === 'dusk',
    sky:
      phase === 'night' ? 'night' : phase === 'dusk' ? 'dusk' : theme.sky === 'coast' ? 'coast' : 'day',
    light: lightFor(theme, now),
  }
}
