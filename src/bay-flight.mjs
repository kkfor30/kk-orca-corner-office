import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, cylinder, rod, lit, ball, ring, bake } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'
import { noise, tau } from './bay-fest.mjs'
import { star, present, shade, gold, candy, cream, chimneyTops } from './bay-sleigh.mjs'
import { showKit } from './bay-show-kit.mjs'
import { ease } from './bay-eve.mjs'
export const stillTime = 19.21

function canopy(chute) {
  const colors = [lit('#e82f42'), cream, lit('#ee6061')]
  for (let i = 0; i < 8; i++) {
    const q = mesh(
      chute,
      new T.SphereGeometry(1.08, 6, 7, (i * tau) / 8, tau / 8, 0, Math.PI / 2),
      colors[i % 2 ? 1 : i % 4 ? 2 : 0],
      0,
      0.95,
      0,
    )
    q.scale.y = 0.845
    const a = (i * tau) / 8
    const x = Math.cos(a) * 1.08,
      z = Math.sin(a) * 1.08
    rod(chute, [x, 0.95, z], [x * 0.276, -0.17, z * 0.19], 0.018, cream)
  }
  bake(chute, false)
}
// A continuous tapered body, with a pale belly and a forked, raised fluke.
function orca(p, fx) {
  const body = group(p, -2.94, 0, 0)
  body.rotation.set(0.068, 0.224, -0.129, 'YXZ')
  const profile = [
    [-2.86, 0.016, 0.059, 0.09],
    [-2.81, 0.08, 0.29, 0.37],
    [-2.59, 0.122, 0.573, 0.584],
    [-2.25, 0.143, 0.774, 0.842],
    [-1.7, 0.153, 0.916, 0.977],
    [-0.95, 0.14, 0.985, 1.025],
    [-0.28, 0.118, 0.94, 0.955],
    [0.37, 0.06, 0.771, 0.795],
    [1, -0.08, 0.55, 0.59],
    [1.49, -0.19, 0.339, 0.42],
    [1.98, -0.21, 0.226, 0.261],
    [2.43, 0.057, 0.183, 0.261],
    [2.69, 0.214, 0.093, 0.265],
  ]
  const geo = new T.PlaneGeometry(1, 1, 32, profile.length - 1)
  const tint = []
  for (const [j, [x, y, a, b]] of profile.entries())
    for (let i = 0; i <= 32; i++) {
      const angle = (-i * tau) / 32,
        ny = Math.cos(angle),
        nz = Math.sin(angle)
      geo.attributes.position.setXYZ(j * 33 + i, x, y + ny * a, nz * b)
      const l = Math.max(0, 0.73 * ny + 0.46 * nz)
      const top = new T.Color('#122445').lerp(new T.Color('#567ca4'), 0.8 * l ** 3)
      const belly = new T.Color('#a1d2ef').lerp(new T.Color('#fffce4'), Math.max(0, nz) ** 2)
      const col = ny < -0.48 ? belly : top
      tint.push(...col.toArray())
    }
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  geo.computeVertexNormals()
  mesh(body, geo, lit('#ffffff'), 0, 0, 0)
  const deep = lit('#0b1936')
  for (const d of [-1, 1]) {
    const eye = group(body, -2.021, 0.15, d * 0.848)
    eye.rotation.y = -0.44 * d
    ball(eye, 0, 0.073, 0, 0.146, 0.16, 0.112, deep)
    ball(eye, -0.052, 0.129, 0.097 * d, 0.046, 0.049, 0.031, cream)
    const oval = ball(body, -1.39, 0.536, 0.909 * d, 0.37, 0.165, 0.103, lit('#f3fcff'))
    oval.rotation.set(-d * 0.41, -d * 0.11, 0.331)
    const fin = ball(body, -0.496, -0.595, d * 0.991, 0.696, 0.222, 0.249, lit('#18335b'))
    fin.rotation.set(0.23 * d, -0.532 * d, -0.658)
    const fluke = ball(body, 2.756, 0.191, d * 0.665, 0.416, 0.139, 1.021, lit('#355d88'))
    fluke.rotation.set(-0.63, 0.481 * d, -0.14)
  }
  const blade = new T.Shape()
  blade.moveTo(-0.42, 0.65)
  blade.bezierCurveTo(-0.05, 1.39, 0.11, 1.873, 0.74, 2.084)
  blade.bezierCurveTo(0.55, 1.67, 0.44, 1.06, 0.923, 0.389)
  blade.closePath()
  mesh(
    body,
    new T.ExtrudeGeometry(blade, { depth: 0.145, bevelSize: 0.056, bevelThickness: 0.06, bevelSegments: 2 }),
    lit('#163655'),
    0,
    0.048,
    -0.127,
  )
  const band = group(body, -0.917, 0.136, 0)
  band.rotation.z = -0.165
  for (const [x, r, color] of [
    [0, 0.107, candy],
    [-0.112, 0.029, gold],
    [0.112, 0.029, gold],
  ]) {
    ring(band, x, 0, 0, 1.007, r, color).rotation.y = Math.PI / 2
  }
  for (let j = 0; j < 5; j++) {
    const a = -1.25 + j * 0.567
    const bell = group(band, 0, 1.083 * Math.sin(a), 1.084 * Math.cos(a))
    ball(bell, 0, 0, 0, 0.136, 0.154, 0.134, gold)
    ball(bell, -0.035, 0.054, 0.108, 0.041, 0.043, 0.034, cream)
    cylinder(bell, 0, -0.065, 0, 0.148, 0.032, lit('#af5d24'))
    fx.pool(bell, 0, 0, 0.114, 0.81, 0.79, '#ffbc33', 0.72)
  }
  return { body, band }
}

function cable(p, points, r, tint) {
  curl(
    p,
    points.map((v) => [...v, r]),
    tint,
  )
}
function sleigh(p, fx) {
  const g = group(p, 3.65, -0.089, 0)
  g.rotation.set(0.196, -0.313, -0.047, 'YXZ')
  const wall = new T.Shape()
  wall.moveTo(-2.03, 0.19)
  wall.bezierCurveTo(-1.69, 0.18, -1.49, -0.67, -1.03, -0.68)
  wall.lineTo(1.54, -0.68)
  wall.quadraticCurveTo(1.88, 0.331, 2.08, 0.986)
  wall.bezierCurveTo(0.86, 1.17, 0.62, 0.026, 0.027, 0.048)
  wall.bezierCurveTo(-0.847, 0.04, -1.266, 0.531, -2.03, 0.19)
  const shell = new T.ExtrudeGeometry(wall, {
    depth: 1.84,
    bevelSegments: 2,
    bevelSize: 0.056,
    bevelThickness: 0.04,
  })
  shade(mesh(g, shell, lit('#de1a35'), 0, 0, -0.92))
  for (const d of [-1, 1]) {
    const z = d * 0.956
    cable(
      g,
      [
        [-2.08, 0.19, z],
        [-1.34, 0.243, z],
        [-0.18, 0.051, z],
        [0.52, 0.14, z],
        [1.457, 0.901, z],
        [2.093, 0.977, z],
      ],
      0.076,
      gold,
    )
    cable(
      g,
      [
        [-1.972, -0.451, z],
        [-2.21, -0.338, z],
        [-2.351, -0.701, z],
        [-1.72, -1.032, z],
        [0.59, -1.062, z],
        [1.938, -0.946, z],
      ],
      0.072,
      gold,
    )
    for (const x of [-1.211, 0.858]) rod(g, [x, -0.98, z], [x + 0.212, -0.51, z], 0.057, gold)
    for (const [i, x] of [-1.03, -0.58, -0.123, 0.332, 0.823, 1.275].entries())
      fx.light(g, x, -0.445, z, 0.053, '#ffdb76')
    star(g, 1.182, 0.072, z, 0.321, cream)
  }
  const gifts = [
    [-0.876, 0.596, -0.21, 1.116, 1],
    [0.058, 0.615, 0.49, 0.986, 0],
    [0.808, 1.184, -0.14, 1.45, 3],
    [1.3, 0.945, 0.677, 0.735, 0],
    [0.866, 2.155, -0.129, 0.67, 2],
    [-0.578, 1.374, -0.12, 0.683, 2],
  ]
  for (const [x, y, z, s, i] of gifts) present(g, x, y, z, s, i).rotation.set(0.04, i * 0.386, x * 0.211)
  return g
}

// The drape is on the horizon plane. It falls behind buildings and the team
// even when the user turns the camera. Fade both edges into the winter sky.
function curtain(fx) {
  const field = new T.PlaneGeometry(1, 1)
  for (let i = 0; i < 4; i++) {
    // Leave room outside the opening shot to fade into the fixed aurora
    // when the viewer swings the camera past either end of the curtain.
    const u = (i % 2) * 1.76 - 0.38,
      v = Math.floor(i / 2) * 1.28 - 0.28
    field.attributes.position.setXYZ(i, ...fx.at(u, v * 0.54, fx.level + 0.06))
    field.attributes.uv.setXY(i, u, 1 - v)
  }
  const clock = { value: 0 }
  const mat = new T.ShaderMaterial({
    // Keep the foreground alpha cutouts for the sharp wall lettering.
    ...addLight,
    blendDst: T.OneMinusSrcAlphaFactor,
    transparent: true,
    depthWrite: false,
    uniforms: { clock },
    vertexShader: `varying vec2 p;void main() {
    p=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
    fragmentShader: `uniform float clock;varying vec2 p;
  void main() {
    float u=p.x, y=p.y, t=clock*.28;
    vec3 c=mix(vec3(.017,.055,.165),vec3(.055,.204,.366),smoothstep(.04,.95,y));
    for (int j=0;j<3;j++){
      float k=float(j);
      float crest=.42+.087*k+.135*sin(8.6*u+1.65*k+.72*t)+.065*sin(u*16.3+1.5*t-2.1*k)+.026*cos(29.*u+2.*t);
      float f=crest - y;
      float fibre=.845+.035*sin(374.*u+t)+.026*sin(1045.*u+5.*k)+.048*sin(65.*u+t*2.);
      float amp=exp(-pow(abs(f)/(f<0.?.115:.292),2.))*(.39+.61*pow(abs(sin(u*7.5+t+k)),2.))*fibre;
      vec3 tone=j==0?vec3(.30,.20,.49):j==1?vec3(.119,.383,.52):vec3(.18,.441,.376);
      c+=tone*amp*.842*smoothstep(.025,.22,y);
    }
    vec2 cell=p*vec2(72.,30.);
    float seed=fract(sin(dot(floor(cell),vec2(37.226,19.81)))*324.323);
    if(seed>.885)c+=.52*exp(-dot(fract(cell)-.5,fract(cell)-.5)*138.)*(.72+.28*cos(t*8.+seed*41.));
    float show=smoothstep(1.,4.25,clock)*(1.-smoothstep(26.75,29.6,clock));
    float border=smoothstep(-.38,.015,u)*(1.-smoothstep(.985,1.38,u))*smoothstep(-.28,0.,y);
    gl_FragColor=vec4(c,show*border*(1.-smoothstep(.61,1.,y)));
  }`,
  })
  mesh(fx.root, field, mat, 0, 0, 0).renderOrder = 2
  return (t) => (clock.value = t)
}

const V = T.Vector3,
  pi = Math.PI
const blend = (x, y, k) => x + (y - x) * k
// Normalised composition on the screen. Height is world altitude; both the
// roofline and parcel targets come from this town, including raised lots.
function course(fx) {
  const { w, h, scale, view, at } = fx
  const roof = Math.max(...fx.room.town.homes.map((home) => home.ridge[1]))
  const size = Math.min(0.037 * w, 0.054 * h) / scale
  const knots = [
    [0, 0.86, 0.572, 0.006],
    [2.8, 0.858, 0.558, 0.012],
    [4.8, 0.777, 0.226, 0.261],
    [7.6, 0.459, 0.253, 0.401],
    [10, 0.186, 0.332, 0.497],
    [11.7, 0.218, 0.27, 0.442],
    [13.5, 0.487, 0.179, 0.367],
    [15.75, 0.8, 0.264, 0.41],
    [17, 0.761, 0.243, 0.65],
    [19.2, .463, w / h < .76 ? .139 : .184, 1],
    [21.5, 0.309, 0.215, 0.8],
    [23.5, 0.176, 0.259, 0.436],
    [25.2, 0.312, 0.166, 0.218],
    [26.7, 0.645, 0.123, 0.066],
    [28.3, 0.74, 0.084, 0],
    [30, 0.74, 0.084, 0],
  ]
  const pose = new T.Group()
  const e = new T.Quaternion().setFromEuler(pose.rotation.clone().set(-view.pitch, view.yaw, 0, 'YXZ'))
  const rotation = new T.Quaternion(),
    angles = pose.rotation.clone()
  function place(t, p = pose) {
    let i = 0
    while (i < knots.length - 2 && t > knots[i + 1][0]) i++
    const a = knots[Math.max(0, i - 1)],
      b = knots[i],
      c = knots[i + 1],
      d = knots[Math.min(i + 2, knots.length - 1)]
    const u = Math.max(0, (t - b[0]) / (c[0] - b[0]))
    const curve = (j) =>
      b[j] +
      0.5 *
        u *
        (c[j] - a[j] + u * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + u * (3 * (b[j] - c[j]) + d[j] - a[j])))
    const k = Math.max(0.00001, curve(3))
    const yaw = pi * (ease((t - 9.46) / 2.45) + ease((t - 15.05) / 1.84) + ease((t - 22.83) / 1.79))
    const rise = ease((t - 2.53) / 2.2)
    const altitude = blend(fx.level + 0.1, roof + 2.8 + k * 12, rise)
    p.position.fromArray(at(curve(1), curve(2) + 0.011 * Math.sin(t * 1.7), altitude))
    p.scale.setScalar(k * size)
    const bank = 0.097 * Math.cos(t * 1.43) - 0.44 * (1 - ease((t - 3.45) / 2.1))
    p.quaternion
      .copy(e)
      .multiply(rotation.setFromEuler(angles.set(0.085 * Math.sin(t * 1.7), yaw, bank, 'YXZ')))
    p.updateMatrix()
    return p
  }
  return { place, size, e }
}

function harness(parent, body, band, sled, side) {
  const g = new T.PlaneGeometry(1, 1, 24, 1),
    pos = g.attributes.position
  const m = mesh(parent, g, new T.MeshBasicMaterial({ color: '#ffbf56', side: 2 }), 0, 0, 0)
  m.material.userData.show = true
  m.frustumCulled = false
  const start = new V(),
    end = new V()
  band.updateMatrix()
  return (t) => {
    start
      .set(0.03, -0.18, side * 1.094)
      .applyMatrix4(band.matrix)
      .applyMatrix4(body.matrix)
    end.set(-2.07, 0.19, side * 0.954).applyMatrix4(sled.matrix)
    for (let i = 0; i <= 24; i++) {
      const f = i / 24
      const x = blend(start.x, end.x, f),
        y =
          blend(start.y, end.y, f) -
          (1.69 + 0.125 * Math.sin(t * 3 + side)) * Math.sin(pi * Math.pow(f, 0.76))
      const z = blend(start.z, end.z, f) + 0.71 * side * Math.sin(pi * f)
      pos.setXYZ(i, x, y + 0.038, z)
      pos.setXYZ(i + 25, x, y - 0.038, z)
    }
    pos.needsUpdate = true
  }
}

// The flukes follow a travelling bend through the rear half. The strap on
// the chest remains fixed to the unbent part of the body.
function team(fx, lane) {
  const p = group(fx.root)
  const { body, band } = orca(p, fx)
  const sled = sleigh(p, fx)
  const ropes = [-1, 1].map((s) => harness(p, body, band, sled, s))
  bake(body, false)
  bake(sled, false)
  const pos = body.children.find((q) => q.isMesh).geometry.attributes.position
  const rest = pos.array.slice(),
    tail = []
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) > 0.08) tail.push(i)
  return (t) => {
    lane.place(t, p)
    body.position.y = 0.104 * Math.sin(2.17 * t)
    body.rotation.z = -0.095 + 0.109 * Math.cos(t * 2.13)
    sled.position.y = -0.106 + 0.195 * Math.sin(2.17 * t - 1.25)
    sled.rotation.z = -0.021 + 0.107 * Math.cos(2.13 * t - 1.25)
    body.updateMatrix()
    sled.updateMatrix()
    for (const rope of ropes) rope(t)
    for (const i of tail) {
      const x = rest[i * 3],
        k = ease(x / 3.34)
      pos.setY(i, rest[i * 3 + 1] + k * 0.53 * Math.sin(2.66 * t - 0.81 * x))
      pos.setZ(i, rest[i * 3 + 2] + k * 0.245 * Math.cos(1.51 * t - 0.75 * x))
    }
    pos.needsUpdate = true
  }
}

function goldDust(fx, lane) {
  const n = 156
  const material = new T.MeshBasicMaterial({
    color: '#ffbd45',
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    ...addLight,
  })
  material.userData.show = true
  const sparks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material, n)
  sparks.frustumCulled = false
  fx.root.add(sparks)
  const dot = new T.Group()
  return (t) => {
    for (let i = 0; i < n; i++) {
      const age = (t * 0.61 + noise(i + 0.46)) % 1
      const pose = lane.place(t - age * 1.53)
      dot.position
        .set(5.21 + noise(i) * 0.59, -0.79 + age * (noise(i + 1.8) - 0.67) * 1.92, noise(i + 1) - 0.5)
        .applyMatrix4(pose.matrix)
      const r =
        (0.013 + 0.05 * noise(i - 0.2)) *
        (1 - age ** 1.5) *
        pose.scale.x *
        (0.72 + 0.28 * Math.sin(7 * t + i))
      dot.scale.set(r, r * (i % 8 === 0 ? 2.55 : 1), r)
      dot.updateMatrix()
      sparks.setMatrixAt(i, dot.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}

// Spawn at the runner, open the canopy, then settle onto the actual roof.
// Window overlays leave the office's live occupancy and visit state intact.
function deliveries(fx, lane) {
  const homes = fx.room.town.homes.filter(h => chimneyTops.has(h)).sort((a, b) => a.ridge[0] - b.ridge[0])
  const n = homes.length
  const cover = new T.Group()
  canopy(cover)
  const glass = new T.MeshBasicMaterial({ color: '#ffe09b' })
  glass.userData.show = true
  const windows = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    glass,
    homes.reduce((a, h) => a + h.lights.length, 0),
  )
  windows.frustumCulled = false
  fx.root.add(windows)
  const matrix = new T.Matrix4(),
    tint = new T.Color(),
    rim = new V(1.12, 1.12, 1)
  const entries = homes.map((home, i) => {
    const x = i / Math.max(1, n - 1)
    const last = i % 3 === 2
    const drop =
      i % 3 === 0 && x < 0.28 ? 21.05 - x * 3.24 : [9.17 - 3.2 * x, 11.84 + 2.35 * x, 15.98 + 0.91 * x][i % 3]
    const start = new V(3.9, 0.91, 0.35).applyMatrix4(lane.place(drop).matrix)
    const end = chimneyTops.get(home).clone()
    end.y += 0.25 // Half the wrapped parcel at its landing scale.
    const [x0, y0] = fx.project(...start.toArray()),
      [x1, y1] = fx.project(...end.toArray())
    const g = group(fx.root)
    const chute = group(g, 0, 0.47, 0)
    chute.add(cover.children.find((q) => q.isMesh).clone())
    const gift = present(g, 0, 0, 0, 0.765, i)
    gift.rotation.y = -0.36
    bake(gift, false)
    const wake = fx.pool(g, 0, 0, 0, 3.1, 2.44, '#ffc145', 0.28)
    const lamp = fx.pool(fx.root, ...home.window, 4.31, 3.48, '#ffba66', 0)
    const flash = fx.pool(fx.root, end.x, end.y - 0.18, end.z + 0.04, 5.7, 4.2, '#ffd977', 0)
    return {
      home,
      start,
      end,
      x0,
      y0,
      x1,
      y1,
      drop,
      span: last ? 4.41 - 0.37 * x + 0.4 * noise(i + 0.77) : 3.17 + 0.46 * noise(i + 0.77),
      g,
      chute,
      wake,
      lamp,
      flash,
      i,
    }
  })
  const full = Math.min(fx.w * 0.021, fx.h * 0.025) / fx.scale
  return (t) => {
    let count = 0
    for (const { home, start, end, x0, y0, x1, y1, drop, span, g, chute, wake, lamp, flash, i } of entries) {
      const dt = t - drop - span
      const f = Math.max(0, Math.min(1, (t - drop) / span)),
        u = ease(f)
      const land = ease((f - 0.61) / 0.39),
        open = ease(f * 6)
      const bob = dt > 0 ? 0.44 * Math.sin(Math.min(1, dt / 0.49) * pi) * Math.exp(-1.69 * dt) : 0
      const drift = Math.sin(f * 2 * pi + i * 1.61) * Math.sin(f * pi)
      const x = blend(x0, x1, ease(f * (i % 3 === 2 ? 1.8 : 1.25))) + drift * 23
      const y = blend(y0, y1, f) + Math.sin(f * pi) * (i % 3 === 2 ? 13 : 1) - bob * fx.scale
      const k = blend(full, 0.692, land) * (1 - ease((dt - 0.34) / 0.71)) * open
      g.position.fromArray(fx.at(x / fx.w, y / fx.h, blend(start.y, end.y, u) + bob))
      g.quaternion.copy(lane.e)
      g.rotateZ(0.247 * drift)
      g.scale.setScalar(k)
      g.visible = k > 0.001
      chute.scale.setScalar((1 - ease((f - 0.87) / 0.14)) * open)
      wake.opacity = 0.25 * open
      const pop = dt < 0 ? 0 : Math.exp(-dt * 3.36)
      flash.opacity = pop * 1.3
      const lit = ease((dt + 0.03) / 0.28) * (1 - ease((t - 27) / 2.36))
      lamp.opacity = lit * (0.476 + 0.41 * pop)
      if (lit <= 0) continue
      for (const m of home.lights) {
        matrix.copy(m)
        matrix.elements[14] += 0.037
        matrix.scale(rim)
        windows.setMatrixAt(count, matrix)
        windows.setColorAt(count++, tint.setScalar(lit * (1.17 + pop)))
      }
    }
    windows.count = count
    if (count) {
      windows.instanceMatrix.needsUpdate = true
      windows.instanceColor.needsUpdate = true
    }
  }
}

function tree(fx) {
  const p = fx.room.town.anchors.lighthouse.position
  const g = group(fx.root, p.x, p.y, p.z + 0.34)
  star(g, 0, 0, 0, 1.03, cream)
  bake(g, false)
  const glow = fx.pool(g, 0, 0, 0.43, 9.5, 9.5, '#ffdc66', 0.89)
  const rays = group(g)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      r = i % 2 ? 1.92 : 2.74
    rod(rays, [1.18 * Math.cos(a), 1.18 * Math.sin(a), 0], [r * Math.cos(a), r * Math.sin(a), 0], 0.033, gold)
  }
  bake(rays, false)
  return (t) => {
    const f = ease((t - 24.45) / 0.68) * (1 - ease((t - 28) / 2))
    const flash = Math.exp(-Math.abs(t - 25.23) * 2.04)
    g.scale.setScalar(f * (1.18 + 0.32 * flash))
    glow.opacity = 0.396 + 0.195 * flash
    rays.rotation.z = t * 0.3
  }
}

function breach(fx) {
  const g = fx.float(0.851, 0.554, fx.h * 0.095)
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18
    const drop = ball(g, 0, 0, 0, 0.021, 0.065, 0.021, i % 2 ? cream : lit('#a8edff'))
    drop.position.set(Math.cos(a) * 0.62, noise(i + 0.1) * 0.58, Math.sin(a) * 0.49)
    drop.rotation.z = -Math.cos(a) * 0.47
  }
  ring(g, 0, 0.04, 0, 0.83, 0.019, lit('#c7efff')).rotation.x = pi / 2
  bake(g, false)
  const shine = fx.pool(g, 0, 0.1, 0, 2.6, 1.66, '#6bdbff', 0.44)
  const k = g.scale.x
  return (t) => {
    const f = ease((t - 2.26) / 1.09) * (1 - ease((t - 3.82) / 0.91))
    g.scale.setScalar(k * f)
    shine.opacity = 0.57 * f
  }
}

export function createShow(room, layout) {
  const fx = showKit(room, layout)
  const lane = course(fx)
  const paint = [curtain(fx), breach(fx), team(fx, lane), goldDust(fx, lane), deliveries(fx, lane), tree(fx)]
  return fx.seal((t) => {
    for (const render of paint) render(t)
  })
}
