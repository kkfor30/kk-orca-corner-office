import { TOP } from './plan.mjs'
// One instanced sheet for sparks, trails and the broken ribbons reflected by the sea.
// CSS pixel coordinates keep a thin trail legible at the different quality settings.
// Depth is still tested against the cached town, the boat and the office.
import * as T from '../assets/vendor/three.mjs'
import { breach } from './bay-breach.mjs'
import { constellation } from './bay-constellation.mjs'
import { ease, sidebar } from './bay-eve.mjs'

const tau = Math.PI * 2,
  mix = (a, b, k) => a + (b - a) * k
const unit = (x) => Math.min(1, Math.max(0, x))
const noise = (i) => (((Math.sin(i * 543.17 + 6.1) * 12486.5) % 1) + 1) % 1
const pearl = [1, 0.98, 0.86],
  gold = [1, 0.77, 0.32],
  mint = [0.18, 1, 0.86],
  ice = [0.43, 0.74, 1],
  iris = [0.72, 0.64, 1]

function strokes(room) {
  const quad = new T.PlaneGeometry(2, 2),
    geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', quad.attributes.position)
  geo.setIndex(quad.index)
  const attr = (key) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(8192 * 4), 4)
    geo.setAttribute(key, a)
    return a
  }
  const ends = attr('ends'),
    ink = attr('ink'),
    light = attr('light')
  const size = { value: [1, 1] }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { size },
    vertexShader: `
      uniform vec2 size;
      attribute vec4 ends, ink, light;
      varying vec3 uvw, tint;
      varying vec3 energy;
      void main() {
        vec2 delta = ends.zw - ends.xy;
        float len = length(delta), width = ink.w;
        vec2 dir = len < .001 ? vec2(1.,0.) : delta / len;
        vec2 uv = vec2(.5*len,0.) + position.xy * vec2(.5*len+3.*width,-3.*width);
        vec2 coord = ends.xy + dir * uv.x + vec2(-dir.y,dir.x)*uv.y;
        uvw = vec3(uv,len) / width;
        tint = ink.rgb;
        energy = light.xyw;
        gl_Position = vec4(coord/size * vec2(2.,-2.) + vec2(-1.,1.),light.z,1.);
      }`,
    fragmentShader: `
      varying vec3 uvw, tint;
      varying vec3 energy;
      void main() {
        float x = clamp(uvw.x,0.,uvw.z);
        float a = mix(energy.x,energy.y,x/max(.001,uvw.z));
        vec2 v = vec2(uvw.x-x,uvw.y);
        float d = dot(v,v);
        float glow = .91*exp(-1.7*d)+.21*exp(-.38*d);
        // A negative shade marks the daytime sky. Fade before the ridge,
        // independent of the different cached depths of snow and water.
        if (energy.z < 0.) glow = 1. - smoothstep(.54,1.,abs(uvw.y));
        gl_FragColor = vec4(tint * a * glow,abs(energy.z) * glow);
      }`,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  room.world.add(mesh)
  room.townMaterials.push(material)
  let count = 0
  return {
    begin(w, h) {
      count = 0
      size.value[0] = w
      size.value[1] = h
    },
    line(x, y, u, v, width, color, a, b = a, z = 0, shade = 0) {
      if (count >= ends.count) return
      ends.setXYZW(count, x, y, u, v)
      ink.setXYZW(count, color[0], color[1], color[2], width)
      light.setXYZW(count++, a, b, z, shade)
    },
    end() {
      for (const a of [ends, ink, light]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, count * 4)
        a.needsUpdate = true
      }
      geo.instanceCount = Math.min(count, ends.count)
    },
    dispose() {
      mesh.removeFromParent()
      geo.dispose()
      material.dispose()
      room.townMaterials.splice(room.townMaterials.indexOf(material), 1)
    },
  }
}

// A shell is specified by its burst time, position and pattern. Its luminous
// head moves quickly at first. Older grains slow, fall, then go dark in place.
function shell(line, x, y, depth, radius, age, kind, base, lean) {
  const fan = kind === 'fan',
    willow = kind === 'willow' || fan,
    rings = kind === 'rings'
  const main = willow || kind === 'crown' ? gold : rings ? iris : mint
  const weight = Math.min(1.15, Math.max(0.62, radius / 74))
  const dot = (x, y, w, c, a) => line(x, y, x, y, w, c, a, a, depth)
  const rise = unit((age + 0.92) / 0.92)
  const drift = (1 - rise) ** 1.45
  const tipX = x + lean * drift,
    tipY = y + (base - y) * drift
  const fumes = unit(1 - age * 0.74)
  if (fumes) {
    for (let i = 0; i < 19; i++) {
      const f = ((1 - drift) * i) / 19
      const u = tipX + f * lean + Math.sin(f * 8) * 1.8
      const v = tipY + f * (base - y)
      dot(u, v, 1.1 * weight, gold, (1 - f) * fumes)
      dot(u + noise(i) * 5 - 2.5, v + 2, 0.74, pearl, noise(i + 5) * fumes)
    }
    if (age < 0) {
      line(tipX, tipY, tipX + 0.2 * lean, tipY + 0.2 * (base - y), 1.3, gold, 1.3, 0, depth)
      dot(tipX, tipY, 2, pearl, 1.2)
      dot(tipX, tipY, 8, gold, 0.48)
      return
    }
  }
  const life = willow ? 3.4 : 2.65
  const fade = unit((life - age) / 1.5)
  const scale = (1 - Math.exp(-3.1 * age)) * radius
  dot(x, y, scale * 0.83 + 0.1, main, fade * 0.12)
  dot(x, y, weight * (4 + scale * 0.14), gold, 0.23 * fade)
  dot(x, y, weight * 3, pearl, 0.8 * fade)
  const count = Math.round((willow ? 33 : rings ? 36 : 44) * Math.min(1, radius / 80 + 0.19))
  for (let j = 0; j < 2; j++) {
    const n = j ? Math.floor(count * 0.55) : count
    const color = j ? (willow ? ice : gold) : main
    for (let i = 0; i < n; i++) {
      const random = noise(74 * j + i + 5)
      const angle = (tau * (i + 0.32 * random)) / n + 0.31 * j
      const span = (j ? 0.46 : 1) * (rings ? 1 : willow ? 0.71 + 0.4 * random : 0.85 + 0.22 * random)
      const u = (2 * i) / (n - 1) - 1
      const dx = fan ? u * (j ? 0.65 : 1) : span * Math.cos(angle)
      const dy = fan ? -(2.72 - 1.29 * u * u) * (0.53 + 0.41 * random) * (j ? 0.74 : 1) : span * Math.sin(angle)
      const bend = willow && !fan ? 0.26 : 0
      const pull = (fan ? 1.76 : willow ? 0.52 : 0.156) * age * age * (0.77 + noise(i + 33) * 0.53)
      const a = fade * (0.68 + 0.32 * random) * unit((life - age - 0.78 * noise(i + 12)) / 0.53)
      const length = scale * (rings && !j ? 0.98 : 1)
      const px = (f) => x + length * (dx * (fan ? 1 - (1 - f) ** 1.8 : f) + (willow ? 0.08 * f * f : 0))
      const py = (f) => y + length * ((dy - bend) * f + pull * f * f)
      const tip = px(1),
        end = py(1)
      const tail = Math.min(
        0.9,
        (willow ? 0.035 : 0.16) + (rings && !j ? 0.7 : fan ? 0.03 : 0.18) * age + random * 0.14,
      )
      const steps = fan ? 7 : willow ? 5 : 3
      for (let l = 0; l < steps; l++) {
        const f = mix(tail, 1, l / steps),
          g = mix(tail, 1, (l + 1) / steps)
        line(
          px(f),
          py(f),
          px(g),
          py(g),
          weight * (0.4 + 0.98 * f) * (0.65 + 0.68 * random),
          color,
          (a * 0.58 * l) / steps,
          (a * 0.66 * (l + 1)) / steps,
          depth,
        )
      }
      const r = weight * (1.05 + 0.76 * random)
      dot(tip, end, 3.1 * r, color, a * 0.24)
      dot(tip, end, r, color, a * 1.18)
      dot(tip, end, 0.76 * r, pearl, a * 0.73)
      if (!j && i % 4 === 0) {
        line(tip - r * 3, end, tip + r * 3, end, 0.56, color, a * 0.48, a * 0.48, depth)
        line(tip, end - r * 3, tip, end + r * 3, 0.51, pearl, a * 0.48, a * 0.48, depth)
      }
      if (!j && !rings)
        for (let l = 0; l < 3; l++) {
          const f = 0.28 + 0.72 * noise(i * 7 + l)
          dot(
            px(f) + noise(l + 2 * i) * 4 - 2,
            py(f) + 3 * noise(i + l),
            weight * 0.98,
            pearl,
            a * noise(i + l + 1),
          )
        }
    }
  }
  if (rings) {
    for (let i = 0; i < 64; i++) {
      const t = (i * tau) / 64,
        u = Math.cos(t) * scale * 1.29,
        v = Math.sin(t) * scale * 0.25
      dot(x + 0.9 * u + 0.44 * v, y - 0.44 * u + 0.9 * v, weight * 1.35, i % 3 ? ice : pearl, fade * 1.2)
    }
  }
}

// Narrow, broken bands sit in the channels. Each stroke uses the local depth
// of the tide, so it disappears behind the quay or a passing hull.
function glimmer(line, project, x, y, z, color, level, width, height, t) {
  for (let i = 0; i < 29; i++) {
    const f = i / 29,
      seed = noise(i + 19)
    const [cx, v, depth] = project(x, y, z + height * f)
    const u = cx + width * (0.35 * Math.sin(t * 2 + i * 0.93) + 0.64 * (seed - 0.5))
    const k = Math.sin(Math.PI * f) ** 0.6
    const r = width * (0.11 + 0.35 * noise(i)) * (1 - 0.5 * f)
    line(u - r, v, u + r, v, 0.72 + 0.8 * seed, color, k * level * (0.2 + seed * 0.73), k * level * 0.36, depth)
    line(u, v, u, v, width * 0.28, color, 0.042 * k * level, 0.042 * k * level, depth)
  }
}

// Salutes share a clock, never a particle pool that has to catch up after a
// background tab resumes. Positions are fractions of the measured sky.
const opening = [
  [0.18, -0.235, 0.65, 0.34, 'peony'],
  [0.38, 0.292, 0.36, 0.22, 'rings'],
  [0.71, 0.021, 0.45, 1, 'crown'],
  [1.14, 0.171, 0.72, 0.295, 'peony'],
  [1.68, -0.341, 0.31, 0.185, 'rings'],
  [2.24, -0.143, 0.72, 0.28, 'fan'],
]
const sequence = [
  ...opening,
  [2.74, 0.257, 0.49, 0.25, 'rings'],
  [3.23, 0.033, 0.39, 0.32, 'peony'],
  [3.88, -0.135, 0.56, 0.21, 'willow'],
  [4.2, -0.31, 0.63, 0.31, 'fan'],
  [4.68, -0.17, 0.36, 0.39, 'peony'],
  [5.13, 0.26, 0.5, 0.43, 'willow'],
  [5.9, -0.091, 0.58, 0.26, 'peony'],
  [6.76, 0.06, 0.32, 0.37, 'rings'],
  [7.65, -0.25, 0.63, 0.29, 'peony'],
  [8.23, -0.045, 0.42, 0.25, 'willow'],
  [8.93, 0.21, 0.59, 0.41, 'fan'],
  [9.34, 0.105, 0.36, 0.32, 'willow'],
  [10.54, -0.13, 0.43, 0.47, 'rings'],
  [11.63, -0.3, 0.63, 0.27, 'fan'],
  [12.22, 0.31, 0.3, 0.23, 'peony'],
  [13.14, 0.18, 0.56, 0.39, 'peony'],
  [13.54, -0.012, 0.44, 0.85, 'crown'],
  [14.29, -0.227, 0.7, 0.28, 'fan'],
  [15.35, 0.221, 0.46, 0.25, 'rings'],
  [16.08, -0.054, 0.43, 0.32, 'peony'],
  [16.8, -0.3, 0.31, 0.31, 'rings'],
  [17.04, 0.061, 0.69, 0.21, 'fan'],
  [17.31, 0.24, 0.4, 0.39, 'willow'],
  [18.55, 0.07, 0.63, 0.33, 'peony'],
  [19.68, -0.13, 0.47, 0.43, 'fan'],
  [20.07, 0.1, 0.42, 0.42, 'fan'],
  [21.86, -0.246, 0.41, 0.5, 'peony'],
  [22.81, 0.233, 0.68, 0.27, 'peony'],
  [23.28, 0.3, 0.32, 0.28, 'rings'],
  [24.02, 0.13, 0.52, 0.46, 'willow'],
  [25.48, -0.195, 0.58, 0.41, 'fan'],
  [26.2, 0.05, 0.38, 0.44, 'peony'],
  [26.9, 0.228, 0.55, 0.35, 'rings'],
  [28.15, -0.275, 0.31, 0.24, 'peony'],
  [28.6, 0.28, 0.36, 0.27, 'willow'],
]
const strays = [
  [0.97, -0.26, 0.53, 0.32, 'peony'],
  [0.97, 0.29, 0.47, 0.34, 'rings'],
  [0.97, -0.16, 0.49, 0.37, 'willow'],
]

// A large, slow, double-break chrysanthemum. The tips diverge, turn down,
// then leave a translucent wake of smaller embers instead of fading as a disk.
function crown(line, x, y, z, rx, ry, t) {
  const weight = Math.max(0.72, Math.min(1.65, rx / 155))
  const dot = (u, v, w, c, a) => line(u, v, u, v, w, c, a, a, z)
  const flash = Math.exp(-3.5 * t)
  const fade = 1 - ease((t - 1.15) / 2.42)
  const grow = 1 - Math.exp(-3.24 * t)
  dot(x, y, ry * 0.82 + 1, gold, (0.13 + 0.26 * flash) * fade)
  dot(x, y, 23 * weight, pearl, (0.22 + flash) * fade)
  for (let i = 0; i < 11; i++) {
    const phase = (i * tau) / 11
    const haze = ease(t * 1.6) * fade * 0.028
    dot(
      x + rx * (Math.cos(phase) * 0.27 * grow + 0.084 * t),
      y + ry * (Math.sin(phase) * 0.38 * grow - 0.09 * t),
      ry * (0.21 + 0.16 * noise(i + 4)),
      [0.73, 0.69, 0.82],
      haze,
    )
  }
  const n = Math.round(Math.min(96, Math.max(46, rx * 0.33)))
  for (let i = 0; i < n; i++) {
    const seed = noise(i + 34),
      lane = i % 5,
      jitter = noise(i + 176)
    const angle = (tau * (i + 0.31 * seed)) / n
    const scale = (lane === 0 ? 0.54 : lane === 2 ? 0.79 : 1) * (0.86 + 0.2 * seed)
    const dx = rx * scale * Math.cos(angle),
      dy = ry * scale * Math.sin(angle)
    const pull = ry * (0.16 + jitter * 0.14) * t * t
    const length = grow * (1 + 0.042 * t)
    const color = lane === 0 ? pearl : lane === 2 ? [1, 0.63, 0.21] : gold
    const gain = (0.5 + 0.5 * seed) * (1 - ease((t - 1.1 - jitter * 0.84) / 1.45))
    const at = (f) => [
      x + dx * length * f + ry * 0.046 * f * f * t,
      y + dy * length * f + pull * f * f - ry * 0.152 * f,
    ]
    const tail = unit(0.035 + 0.22 * seed + 0.26 * t)
    let [u, v] = at(tail)
    for (let j = 1; j <= 7; j++) {
      const q = j / 7,
        [p, r] = at(mix(tail, 1, q))
      const head = (0.36 + 0.76 * q) * weight * (0.51 + 0.76 * seed)
      line(u, v, p, r, head * 3.65, color, gain * 0.068 * q, gain * 0.11 * q, z)
      line(u, v, p, r, head, color, gain * (q - 0.13) * 0.66, gain * q * 0.78, z)
      if (j % 2 === 0) dot(p + noise(i + j) * 3 - 1, r + 1, 0.8 * weight, pearl, gain * 0.82)
      u = p
      v = r
    }
    const size = weight * (0.84 + seed * 1.055)
    dot(u, v, size * 3.47, color, gain * 0.29)
    dot(u, v, size, pearl, gain * 1.36)
    if (i % 5 === 1) {
      line(u - size * 2.9, v, u + size * 2.9, v, 0.7, pearl, gain * 0.52, gain * 0.52, z)
      line(u, v - size * 3.7, u, v + size * 3.7, 0.64, pearl, gain * 0.58, gain * 0.58, z)
    }
    if (lane === 2 || seed < 0.18 || t < 0.17) continue
    const core = ry * (0.24 + 0.35 * jitter) * (1 - Math.exp(-4 * Math.max(0, t - 0.17)))
    const ax = x + core * Math.cos(angle) * 1.32,
      ay = y + core * Math.sin(angle)
    line(
      mix(x, ax, tail),
      mix(y, ay, tail),
      ax,
      ay,
      (0.46 + seed * 0.49) * weight,
      lane === 0 ? ice : pearl,
      0.025 * gain,
      gain * 0.51,
      z,
    )
    dot(ax, ay, weight * 0.98, gold, gain * (0.45 + 0.6 * seed))
  }
}

function wash(line, project, room, plan, crew, color, k, source, w, s, light, lit) {
  // The hills live in the cached layer. Place low-intensity bounced light on
  // their world positions instead of invalidating the shadow cache every frame.
  const pool = (x, y, r, a, z = -0.9) => line(x, y, x, y, r, color, a, a, z)
  const point = new T.Vector3()
  const { anchors, homes } = room.town
  for (let i = 0; i < homes.length; i += 2) {
    const [x, y, z] = project(...anchors['eave.' + i].getWorldPosition(point).toArray())
    const energy = k * Math.exp(-(((x - source) / (0.43 * w)) ** 2))
    pool(x, y - 1.1 * s, 2.3 * s, energy * 0.125, z - 0.053)
  }
  for (const sign of [-1, 1]) {
    const [x, y, z] = project(sign * (plan.width / 2 + 2.3), 1, -plan.depth / 2 - 7)
    pool(x, y, s * 5.1, k * 0.119, z - 0.04)
  }
  for (const [a, { spot }] of crew) {
    if (a.at !== spot) continue
    const { x, y, z } = a.anchor.position
    const [px, py] = project(x, y + a.mesh.height * 0.78, z)
    const l = k * (0.5 + 0.5 * Math.exp(-(((px - source) / w) ** 2)))
    pool(px, py, s * 0.93, l * 0.18)
    lit.add(a)
    a.mesh.warm({ glow: new T.Color(light.glow).lerp(new T.Color(...color), l), lamps: light.lamps + 35 * l })
  }
}

// Five bits per row. Both the pulse and the year use the existing spark batch.
const digits = [
  [14, 17, 17, 17, 17, 17, 14], [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 2, 4, 8, 31], [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2], [31, 16, 16, 30, 1, 1, 30],
  [14, 16, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8],
  [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 1, 14],
]
const spectrum = [[1, .31, .57], gold, mint, [.36, .72, 1], [.87, .48, 1]]
function salute(line, cue, t, w, h, top, space, z) {
  const counting = !!cue.digit
  const text = String(cue.digit || cue.year)
  const pulse = counting ? Math.exp(-5 * (t + cue.digit)) : 0
  const rise = counting ? 1 : 1 - Math.exp(-8 * t)
  const fade = counting ? 1 : 1 - ease((t - 3.1) / 1.6)
  const step = Math.min(w / 36, Math.max(8, space / 11), h / 42) * (1 + .14 * pulse)
  const cx = w / 2, cy = top + Math.max(step * 4.6, space * .46)
  if (!counting) {
    // Falling glints share the bursts' clock. Leave the decks visible between them.
    for (let i = 0; i < 156; i++) {
      const age = t - noise(i) * 1.9
      if (age < 0) continue
      const x = w * noise(i + 273) + 16 * Math.sin(age * 3 + i)
      const y = h * (.08 + .173 * age ** 2 * (.68 + noise(i + 519)))
      if (y > h) continue
      const a = fade * (.5 + .39 * Math.sin(i + age * 6))
      line(x, y, x + 4 * Math.cos(age * 5 + i), y + 4 + 9 * noise(i), 1.3,
        i % 3 ? gold : spectrum[i % 5], .16 * a, a, z)
    }
  }
  const half = step * (text.length - 1) * 3.5 * rise
  line(cx - half, cy, cx + half, cy, 4.3 * step, [.02, .034, .11], fade, fade, z, .86 * fade)
  for (let i = 0; i < text.length; i++) {
    const rows = digits[text[i]]
    for (let j = 0; j < 35; j++) {
      const row = Math.floor(j / 5), col = j % 5
      if (!(rows[row] & (16 >> col))) continue
      const seed = noise(35 * i + j)
      const dx = ((i - (text.length - 1) / 2) * 7 + col - 2) * step
      const dy = (row - 3) * step
      const x = cx + dx * rise + (1 - fade) * step * (seed - .5) * 5
      const y = cy + dy * rise + (1 - fade) ** 2 * step * (3 + seed * 6)
      const color = counting ? gold : spectrum[(i + Math.floor(row / 4)) % spectrum.length]
      const a = fade * (.92 + .14 * Math.sin(8 * t + seed * tau))
      if (rise < .99) line(x, y, x - dx * .35 * rise, y - dy * .35 * rise, 1.2, color, a, 0, z)
      line(x, y, x, y, step * .87, color, .25 * a, .25 * a, z)
      line(x, y, x, y, step * .39, color, a, a, z)
      line(x, y, x, y, step * .18, pearl, .83 * a, .83 * a, z)
    }
  }
}

export function festivalSky(room, plan) {
  const layer = strokes(room),
    { line } = layer
  const { anchors, homes } = room.town
  const roofs = homes.map((_, i) => anchors['eave.' + i].getWorldPosition(new T.Vector3()))
  const clock = anchors.clock.getWorldPosition(new T.Vector3())
  const point = new T.Vector3()
  const jump = breach(room, plan)
  const lit = new Set()
  const extras = []
  let ambient, sky, start
  function restore() {
    for (const a of lit) a.mesh?.warm(ambient)
    lit.clear()
  }
  const project = (camera, w, h) => (x, y, z) => {
    point.set(x, y, z).project(camera)
    return [(1 + point.x) * w * 0.5, (1 - point.y) * h * 0.5, point.z]
  }
  return {
    launch(x, y) {
      if (!sky || x < 0 || x >= sky.width || y < sky.top || y >= sky.bottom || extras.length >= 4) return false
      extras.push({ x, y: Math.max(sky.top, y - 18), at: sky.time, hue: Math.floor(Math.random() * 5) })
      return true
    },
    dispose() {
      sky = null
      extras.length = 0
      restore()
      layer.dispose()
    },
    paint(camera, w, h, zoom, t, cue, crew, light) {
      layer.begin(w, h)
      const screen = project(camera, w, h)
      const s = w / (camera.right - camera.left),
        sea = -2.06 + room.station.sea
      const [, tower, depth] = screen(clock.x, clock.y, clock.z)
      // Keep the fireworks above the studio sign even if there are several
      // tiers of houses. A manual view still uses the distant skyline.
      const horizon = cue.framed
        ? Math.min(...[-1, 1].map(side => screen(side * plan.width / 2, TOP + .5, -plan.depth / 2)[1]))
        : Math.min(tower, ...roofs.map((p) => screen(p.x, p.y + 0.73, p.z)[1]))
      const header = w < 700 ? 93 : 56
      const space = Math.max(0, horizon - header)
      const close = ease((115 - space) / 90)
      const ceiling = mix(header, 3, close),
        height = mix(space, Math.max(76, h * 0.123), close)
      const bottom = ceiling + height
      const cx = w / 2,
        z = cue.framed ? -.86 : depth - 0.073 * close
      // For a daytime replay, shade just the distant sky. Keep the chosen
      // season, daylight on the decks and the real time on the clock.
      const twilight = Math.max(cue.framed ? .78 : 0, ease((0.82 - light.windows) / 0.52))
      if (twilight > 0 && (cue.single || t < cue.length)) {
        const length = cue.single ? 4.5 : cue.length
        const dim = twilight * ease((t + (cue.single ? 0 : 0.74)) / 0.85) * ease((length - t) / 1.4)
        line(0, 0, w, 0, bottom * 1.025, [0.042, 0.085, 0.17], dim, dim, cue.framed ? z : depth, -dim * 0.95)
      }
      if (start !== cue.start || cue.still || !cue.watch) extras.length = 0
      start = cue.start
      sky = !cue.still && cue.watch ? { top: header, bottom: horizon, time: t, width: w } : null
      for (let i = extras.length - 1; i >= 0; i--) {
        const { x, y, at, hue } = extras[i]
        const age = t - at
        if (age >= 1.65) {
          extras.splice(i, 1)
          continue
        }
        const radius = Math.min(w * .13, height * .37, 76) * (1 - Math.exp(-5 * age))
        for (let j = 0; j < 36; j++) {
          const angle = tau * j / 36, r = radius * (.62 + .4 * noise(j))
          const dx = r * Math.cos(angle), dy = r * Math.sin(angle) + age * age * 19
          const a = 1 - ease((age - .42) / 1.23)
          const color = spectrum[(hue + j % 3) % spectrum.length]
          line(x + dx * .48, y + dy * .48, x + dx, y + dy, 1.3, color, 0, a, z)
          line(x + dx, y + dy, x + dx, y + dy, 3.3, color, .46 * a, .46 * a, z)
        }
      }
      const radius = Math.min(w * 0.226, height * 1.16)
      const panel = sidebar(w, h) * (1 - close)
      const crownRadius = Math.min(w * (.192 + .144 * panel), height * 1.24)
      const list = cue.single ? [strays[cue.single - 1]] : cue.length === 13 ? opening : sequence
      const occupied = new Set()
      let power = 0,
        source = cx,
        tint = gold
      for (const [at, u, v, r, kind] of list) {
        const age = t - at
        if (age < -0.92 || age > 3.65) continue
        const hero = kind === 'crown'
        let x = cx + u * w * (1 + panel * (hero ? -0.8 : 0.19)),
          y = ceiling + v * height
        if (close > 0) {
          // A camera held by the owner keeps the middle free for the selectors.
          const lane = hero ? 0 : u < 0 ? 1 : 2
          if (close > 0.65 && occupied.has(lane)) continue
          occupied.add(lane)
          const narrow = w < 700
          const left = Math.max(29, (w - 275) * 0.25)
          const slots = narrow
            ? [left, Math.max(122, (w - 122) * 0.46), w - left]
            : [Math.max(140, w * 0.16), w * 0.282, w * 0.713]
          x = mix(x, slots[lane], close)
          y = mix(y, narrow ? (lane === 1 ? 25 : 77) : 53, close)
        }
        const compact = w < 700
        const rx = hero
          ? mix(crownRadius, compact ? Math.min(0.08 * w, 39) : Math.min(0.099 * w, 64), close)
          : mix(Math.min(r * radius, height * 0.404, w * 0.149), compact ? 20 : 32, close)
        const ry = mix(height * 0.437, compact ? 25 : 43, close)
        const c = kind === 'peony' ? mint : kind === 'rings' ? iris : gold
        const gain = age < 0 ? 0 : (hero ? 1.36 : 0.88) * ease(age / 0.19) * (1 - ease((age - 0.19) / 1.85))
        if (gain > power) {
          power = gain
          source = x
          tint = c
        }
        if (close) line(x, y, x, y, rx * 1.46, [0.022, 0.043, 0.13], 0.52, 0.52, z, 0.57 * close)
        if (hero && age >= 0) crown(line, x, y, z, rx, ry, age)
        else shell(line, x, y, z, rx, age, kind, bottom + 12, -u * radius * 0.72 + 10)
      }
      const finale = cue.single ? -1 : t - (cue.length - 9.7)
      if (finale >= 0) {
        const width = Math.min(w * 0.52, height * 2.34)
        constellation(
          line,
          cx,
          ceiling + height * 0.51 + close * header,
          z,
          width,
          Math.min(height * 0.89, width * 0.53),
          finale,
          bottom + 20,
          (sign, seed) =>
            screen(
              sign * (plan.width / 2 + 2.35 + seed * 3.5),
              sea + 0.18,
              plan.depth * (0.05 + 0.31 * noise(seed * 14)),
            ),
        )
        power = ease(finale * 0.62) * (1 - ease((finale - 5.4) / 3.6)) * 0.77
        tint = finale < 4.9 ? mint : gold
      }
      if (cue.digit || (cue.watch && !cue.still && t >= 0 && t < 4.7))
        salute(line, cue, t, w, h, header, space, -.94)
      if (!cue.single) jump(t, s, sea, screen, line)
      ambient = light
      for (const a of lit)
        if (power <= 0.002 || !crew.has(a)) {
          a.mesh?.warm(ambient)
          lit.delete(a)
        }
      if (power > 0.002) {
        const k = Math.min(1, power)
        wash(line, screen, room, plan, crew, tint, k, source, w, s, light, lit)
        const { x, y, z } = anchors.float.getWorldPosition(point)
        const R = plan.width / 2,
          F = plan.depth / 2
        const band = (x, z, dx, dz, gain = 1) =>
          glimmer(line, screen, x, sea + 0.21, z, tint, k * gain, s * dx, dz, t)
        band(-R - 2.6, F * 0.11, 1.83, 7.1, 0.85)
        band(-R - 6.2, F * 0.12, 2.5, 9.8, 0.82)
        band(R + 3.4, F * 0.49, 1.94, 8.3, 0.8)
        band(R + 6.4, F * 0.36, 2.34, 9.7, 0.72)
        band(x * 0.27, z - 0.86, 2.3, 6.8, 0.83)
        band(R * 0.25, F + 1.7, 1.6, 5, 0.64)
      }
      layer.end()
    },
  }
}
