import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, box, cylinder, rod, lit, ball, ring, bake } from './geometry.mjs'
import { curl } from './bay-fest-sweep.mjs'
import { noise, tau } from './bay-fest.mjs'
import {
  pumpkinOrange,
  ember,
  candle,
  velvet,
  night,
  emerald,
  mint,
  bone,
  patch,
  pumpkin,
} from './bay-haunt.mjs'
import { ease } from './bay-eve.mjs'
import { showKit } from './bay-show-kit.mjs'
export const stillTime = 21.17
function fish(fx, x, y, k) {
  const g = fx.float(x, y, k)
  g.rotation.x = -0.462
  g.rotation.y += noise(x) * 0.44
  g.rotation.z = 0.083
  ball(g, 0.669, 0.173, 0, 0.355, 0.366, 0.197, bone)
  ball(g, 0.78, 0.268, 0.197, 0.088, 0.102, 0.039, night)
  rod(g, [-0.86, 0.074, 0], [0.61, 0.162, 0], 0.056, bone)
  for (let i = 0; i < 4; i++) {
    const x = 0.198 - i * 0.241,
      r = 0.236 - i * 0.029
    rod(g, [x - 0.094, 0.12 - r, 0], [x + 0.05, 0.12, 0], 0.038, bone)
    rod(g, [x + 0.05, 0.12, 0], [x - 0.149, 0.12 + r, 0], 0.038, bone)
  }
  patch(
    g,
    [
      [-0.42, -0.27],
      [0.072, 0],
      [-0.44, 0.36],
    ],
    -0.744,
    0.06,
    0,
    bone,
  )
  fx.pool(g, 0, 0.105, 0.21, 3.592, 1.563, '#41ffc5', 0.68)
  fx.reflect(g, 0, 0.21, 1.78, 1.729, '#52ffb8', 0.69)
  return bake(g, false)
}
function wisp(fx, u, v, k) {
  const g = fx.float(u, v, k)
  curl(
    g,
    [
      [0.74, 1.19, 0, 0.086],
      [0.66, 1.57, 0, 0.61],
      [0.319, 2.11, 0, 0.483],
      [0.276, 2.77, 0, 0.215],
      [-0.26, 3.353, 0, 0.001],
    ],
    mint,
    0.83,
    10,
  )
  ball(g, 0.643, 1.719, 0.417, 0.427, 0.563, 0.327, bone)
  for (const d of [-1, 1]) ball(g, 0.64 + d * 0.147, 1.811, 0.764, 0.051, 0.124, 0.031, emerald)
  fx.pool(g, 0.54, 1.633, 0.66, 4.45, 4.693, '#12ffc0', 0.99)
  fx.reflect(g, 0.531, 0, 2.79, 4.267, '#0dfcb1', 0.77)
  return bake(g, false)
}
function sail(g, x, y, z, w, h, color) {
  const nx = 26,
    ny = 9
  const sheet = new T.PlaneGeometry(1, 1, nx, ny)
  const rgb = new T.BufferAttribute(new Float32Array((nx + 1) * (ny + 1) * 3), 3)
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny,
        t = Math.sin(Math.PI * v),
        k = i + (nx + 1) * j
      const tear = i === 8 || i === 23 || i === 17 ? 0.33 : i % 5 === 0 ? 0.119 : noise(i) * 0.079
      const puff = Math.sin(tau * u * 0.5) * 0.43 + 0.18 + noise(i) * 0.042
      sheet.attributes.position.setXYZ(
        k,
        (u - 0.5) * w + t * 0.269 - 0.346 * v,
        (-v + tear * v ** 6) * h,
        t * puff,
      )
      const c = color.color
        .clone()
        .multiplyScalar(0.57 + 0.53 * Math.cos(v * 2.48 - 0.23) + 0.095 * Math.sin(24 * u))
      if (i < 1 || i > nx - 1 || j === 0) c.copy(ember.color)
      rgb.setXYZ(k, ...c.toArray())
    }
  sheet.setAttribute('color', rgb)
  sheet.computeVertexNormals()
  mesh(g, sheet, lit('#ffffff'), x, y, z)
  rod(g, [x - w * 0.56, y, z], [x + w * 0.56, y, z], 0.083, night)
  for (const d of [-1, 1]) ball(g, x + d * w * 0.56, y, z, 0.109, 0.11, 0.104, ember)
}
function sailor(fx, g, x, y, z, i) {
  const p = group(g, x, y, z)
  const color = [lit('#954ed4'), pumpkinOrange, emerald][i]
  p.rotation.y = 0.176
  cylinder(p, 0, 0.284, 0, 0.36, 0.568, color, 0.512, 9)
  for (const d of [-1, 1]) {
    rod(p, [d * 0.24, 0.38, 0], [d * 0.69, d > 0 ? 0.82 : 0.21, 0], 0.131, color)
    ball(p, d * 0.69, d > 0 ? 0.82 : 0.21, 0, 0.14, 0.14, 0.138, cream)
  }
  box(p, 0, 0.896, 0, 1.048, 0.891, 0.85, cream, 0.26)
  box(p, 0, 0.888, 0.369, 0.893, 0.611, 0.236, night, 0.117)
  for (const d of [-1, 1]) ball(p, d * 0.176, 0.914, 0.503, 0.063, 0.106, 0.056, mint)
  if (i === 0) {
    cylinder(p, 0, 1.311, 0, 0.624, 0.103, velvet, 0.704, 10)
    curl(
      p,
      [
        [0, 1.31, 0, 0.456],
        [0, 1.79, 0, 0.282],
        [-0.31, 2.17, 0, 0.151],
        [-0.686, 2.208, 0, 0.006],
      ],
      velvet,
    )
    cylinder(p, 0, 1.498, 0, 0.41, 0.149, ember, 0.472, 10)
  } else if (i === 1) pumpkin(fx, p, 0, 1.376, 0, 0.456)
  else {
    cylinder(p, 0, 1.318, 0, 0.597, 0.15, emerald, 0.578, 10)
    ball(p, 0, 1.376, 0, 0.465, 0.285, 0.44, emerald)
    ball(p, 0, 1.671, 0, 0.123, 0.126, 0.11, mint)
  }
  return bake(p, false)
}
const cream = lit('#f5eee6')

function vessel(fx, ship) {
  const k = group(ship, 0, 0.263, 0)
  k.rotation.set(-0.143, -0.131, 0.018, 'YXZ')
  function plank(top, bottom, y, d, tint) {
    const g = new T.CylinderGeometry(top, bottom, d, 26),
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      pos.setXYZ(i, x * 4.01, pos.getY(i) + 0.94 * x ** 4, pos.getZ(i) * 1.28)
    }
    g.computeVertexNormals()
    mesh(k, g, tint, 0, y, 0)
  }
  plank(0.848, 0.66, 0.037, 0.613, night)
  plank(0.881, 0.847, 0.34, 0.089, mint)
  plank(0.996, 0.87, 0.741, 0.751, lit('#174052'))
  plank(1, 0.996, 1.139, 0.086, ember)
  plank(1.014, 1.007, 1.268, 0.164, night)
  plank(0.991, 0.98, 1.363, 0.035, lit('#5a3c3c'))
  for (let i = -3; i < 4; i++) {
    const x = i * 0.204,
      z = 1.21 * Math.sqrt(1 - x * x)
    const g = group(k, x * 4, 0.756 + 0.896 * x ** 4, z)
    g.rotation.y = x * 0.52
    ring(g, 0, 0, 0.017, 0.212, 0.052, ember)
    ball(g, 0, 0, 0.042, 0.174, 0.174, 0.054, i % 3 ? mint : candle)
    fx.pool(g, 0, 0, 0.084, 1.415, 1.349, '#61ffc5', 0.661)
  }
  for (const [x, y] of [
    [-2.59, 5.883],
    [-0.419, 8.16],
    [1.815, 5.331],
  ]) {
    rod(k, [x, 1.3, 0], [x, y, 0], 0.088, night)
    ball(k, x, y, 0.03, 0.143, 0.169, 0.14, ember)
  }
  rod(k, [-3.858, 2.212, 0], [-0.419, 7.711, 0], 0.027, mint)
  rod(k, [3.873, 2.179, 0], [-0.419, 7.668, 0], 0.027, mint)
  rod(k, [3.341, 1.94, 0], [4.754, 2.946, 0], 0.059, ember)
  rod(k, [4.754, 2.946, 0], [1.815, 5.173, 0], 0.031, mint)
  sail(k, -2.567, 5.468, 0.061, 1.454, 2.693, emerald)
  sail(k, 1.891, 4.963, 0.076, 1.439, 2.091, emerald)
  sail(k, -0.351, 6.992, 0.08, 3.109, 3.438, lit('#69e7be'))
  const stamp = group(k, -0.297, 5.658, 0.799)
  ball(stamp, 0, 0.066, 0, 0.761, 0.826, 0.143, bone)
  patch(
    stamp,
    [
      [-0.745, 0],
      [-0.74, -0.977],
      [-0.43, -0.74],
      [-0.21, -1.04],
      [0.084, -0.78],
      [0.442, -0.931],
      [0.825, -0.598],
      [0.743, 0],
    ],
    0,
    0,
    0.017,
    bone,
  )
  for (const d of [-1, 1]) ball(stamp, d * 0.293, 0.161, 0.154, 0.107, 0.224, 0.022, night)
  ball(stamp, 0, -0.169, 0.152, 0.099, 0.128, 0.04, night)
  patch(
    k,
    [
      [0, 0],
      [-0.81, 0.18],
      [-1.65, 0.023],
      [-2.24, 0.138],
      [-1.81, -0.261],
      [-2.111, -0.596],
      [-1.323, -0.472],
      [-0.56, -0.67],
      [0, -0.568],
    ],
    -0.408,
    8.028,
    0.05,
    pumpkinOrange,
  )
  for (const d of [-1, 1]) {
    const g = group(k, d * 3.011, 1.716, 0)
    rod(g, [0, 0, 0], [0, 1.67, 0], 0.064, night)
    cylinder(g, 0, 1.446, 0, 0.286, 0.616, mint, 0.285, 8)
    cylinder(g, 0, 1.844, 0, 0.109, 0.286, night, 0.381, 8)
    cylinder(g, 0, 1.087, 0, 0.308, 0.096, ember, 0.248, 8)
    fx.pool(g, 0, 1.408, 0.364, 2.23, 2.17, '#21ffae', 0.97)
  }
  pumpkin(fx, k, 3.756, 2.656, 0, 0.566)
  pumpkin(fx, k, -3.578, 2.489, 0, 0.483)
  for (let i = -4; i < 4; i++) {
    const rim = (x) => [x * 4, 1.549 + 0.941 * x ** 4, 1.286 * Math.sqrt(1 - x * x)]
    const a = rim(i * 0.212),
      b = rim((i + 1) * 0.212)
    rod(k, a, b, 0.036, ember)
    rod(k, [a[0], a[1] - 0.382, a[2]], a, 0.056, night)
    fx.light(k, ...a, 0.061, '#fbdb98')
  }
  fx.reflect(ship, 0, 0.419, 8.647, 4.193, '#2bffc1', 0.87)
  fx.reflect(ship, 3.374, 0.021, 2.801, 4.28, '#ff8f22', 0.88)
  stamp.removeFromParent()
  bake(k, false)
  bake(stamp, false)
  k.add(stamp)
  return { k, stamp }
}

// The haze lives in the harbour, so a drag can look past it. Its clear
// centre keeps both boards legible even when the searchlight crosses them.
function mist(fx, u, v, scale) {
  const plane = new T.PlaneGeometry(1, 1)
  const tower = fx.room.town.anchors.lighthouse.position
  const [bx, by] = fx.project(...tower.toArray())
  for (let i = 0; i < 4; i++)
    plane.attributes.position.setXYZ(i, ...fx.at((i % 2) * 1.6 - 0.3, Math.floor(i / 2) * 1.6 - 0.3, 2.5))
  const fan = fx.room.town.anchors.lighthouse.getObjectByName('bay-beacon-fan')
  const clock = { value: 0 }
  const haze = new T.ShaderMaterial({
    // Keep the foreground alpha cutouts for the sharp wall lettering.
    ...addLight,
    blendDst: T.OneMinusSrcAlphaFactor,
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock,
      tower: { value: [bx / fx.w, by / fx.h] },
      sail: { value: [u - 0.017, v - (5.46 * scale) / fx.h] },
    },
    vertexShader: `varying vec2 p;
      void main() {
        p=vec2(uv.x,1.-uv.y)*1.6-.3;
        // Keep the bank by the mast in plan view. Moving the whole sea
        // up to clear the houses would run through the near clip plane.
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=-.95*gl_Position.w;
      }`,
    fragmentShader: `varying vec2 p;
      uniform float clock;
      uniform vec2 tower,sail;
      float hash(vec2 q) {
        vec3 a=fract(q.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise2(vec2 q) {
        vec2 i=floor(q),f=fract(q);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float tuft(vec2 pos,vec2 centre,vec2 radius){
        vec2 d=(pos-centre)/radius;
        return exp2(-dot(d,d)*1.8);
      }
      // The deep bank rolls in behind the bow. The lower, faster mist
      // overtakes it, with curls at several different length scales.
      float seaFog(vec2 pos,float time,out float tone) {
        vec2 drift=vec2(.014*time,0.);
        vec2 q=pos-drift;
        vec2 n=q*vec2(9.,14.)+vec2(7.,-2.);
        mat2 turn=mat2(.84,-.54,.54,.84);
        vec2 warp=vec2(noise2(n),noise2(turn*n+17.))-.5;
        vec2 a=turn*n*2.12+warp*1.67;
        float roll=noise2(a-vec2(.1*time,0.));
        float wisps=noise2(turn*a*2.17+warp*1.21);
        float lace=noise2(turn*n*9.42-2.8*drift+warp*2.4);
        float vapour=.53*roll+.32*wisps+.15*lace;
        q+=vec2(.082,.055)*warp+vec2(.018,.035)*(vapour-.5);
        float sea=1.32*tuft(q,vec2(.128,.495),vec2(.139,.114))
                 +.78*tuft(q,vec2(-.045,.541),vec2(.111,.133))
                 +.74*tuft(q,vec2(.258,.432),vec2(.11,.066));
        q-=.64*drift;
        float close=.89*tuft(q,vec2(.183,.641),vec2(.159,.074))
                   +.67*tuft(q,vec2(.008,.728),vec2(.132,.115))
                   +.59*tuft(q,vec2(.315,.757),vec2(.084,.038));
        tone=clamp(.15+.57*vapour+.3*close+.17*warp.y,0.,1.);
        float thick=sea*(.36+1.24*vapour)+close*(.14+1.39*wisps);
        return 1.-exp2(-2.16*max(0.,thick+.37*(vapour-.55)));
      }
      void main() {
        float t=clock;
        float sweep=smoothstep(1.+3.9*p.x,1.72+3.9*p.x,t)*(1.-smoothstep(19.55-2.*p.x,20.6-2.*p.x,t));
        float land=smoothstep(.11,.29,p.y)*(1.-smoothstep(.82,1.06,p.y));
        float safety=smoothstep(.22,.35,abs(.658-p.x)) + 1.-smoothstep(.28,.385,p.y);
        float lightsOut=smoothstep(.21,.405,p.y)*(1.-smoothstep(.29,.42,p.x));
        float shade=sweep*land*mix(.15,.59,min(safety,1.))*(1.-.78*lightsOut);
        float bank=smoothstep(.24,.39,p.y)*(1.-smoothstep(.77,.94,p.y))*(1.-smoothstep(.27,.416,p.x));
        float tide=smoothstep(1.,6.5,t)*(1.-smoothstep(7.,13.6,t))+smoothstep(22.9,27.7,t)*(1.-smoothstep(27.9,29.96,t));
        float fog=0.,tone=0.;
        if(bank*tide>.001)fog=bank*tide*seaFog(p,t-(t<20.?7.:27.),tone);
        float x=(p.x-tower.x)/(sail.x-tower.x);
        float y=mix(tower.y,sail.y+.37-.74*smoothstep(16.08,18.8,t),x);
        float spread=.004+max(0.,x)*.062;
        float beam=(1.-smoothstep(.00,spread,abs(p.y-y)))*step(.0,x)*(1.-smoothstep(1.,1.32,x));
        beam*=smoothstep(16.04,16.59,t)*(1.-smoothstep(18.39,18.95,t))*(.25+.08*min(1.,safety));
        vec3 fogLight=mix(vec3(.055,.181,.24),vec3(.41,.735,.686),tone);
        float a=shade*(1.-fog)+fog;
        vec3 rgb=vec3(.016,.042,.095)*shade*(1.-fog)+fogLight*fog;
        rgb=rgb*(1.-beam)+vec3(.68,1.,.77)*beam;
        vec2 feather=smoothstep(vec2(-.3),vec2(.005),min(p,1.-p));
        float alpha=a*(1.-beam)+beam;
        gl_FragColor=vec4(rgb/max(.001,alpha),min(1.,alpha)*feather.x*feather.y);
      }`,
  })
  const veil = mesh(fx.root, plane, haze, 0, 0, 0)
  veil.frustumCulled = false
  veil.renderOrder = 10
  return (t) => {
    fan.visible = t < 15.98 || t > 18.97
    clock.value = t
    veil.visible = t > 0.05 && t < 29.97
  }
}

// Cover each window only during the blackout. The live residents and the
// room's cached lights remain the source of truth on both sides of it.
function blackout(fx) {
  const homes = fx.room.town.homes.filter(h => h.form).sort((a, b) => a.window[0] - b.window[0])
  const mat = new T.MeshBasicMaterial()
  mat.userData.show = true
  const panes = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    mat,
    homes.reduce((n, h) => n + h.lights.length + 1, 0),
  )
  panes.frustumCulled = false
  fx.root.add(panes)
  const windows = homes.map((home) => {
    const [x, y, z] = home.window
    const seq = fx.project(x, y, z)[0] / fx.w
    const glow = fx.pool(fx.root, x, y, z + 0.15, 3.8, 3.54, '#ffac30', 0)
    const matrices = [...home.lights, home.door].map((source) => {
      const m = source.clone()
      m.elements[14] += 0.052
      return m
    })
    return { seq, matrices, glow }
  })
  const night = new T.Color('#0c2131'),
    color = new T.Color(),
    amber = new T.Color('#ffda70')
  return (t) => {
    let n = 0
    for (const { seq, matrices, glow } of windows) {
      const off = t - 1 - 3.9 * seq,
        on = t - 19.55 + 2 * seq
      const power = ease(on / 0.22)
      const k = power * (1 - ease((on - 0.25) / 1.25))
      glow.opacity = k
      if (off < 0 || on > 1.5) continue
      color.copy(night).lerp(amber, 1 - ease(off / 0.35) + power)
      for (const m of matrices) {
        panes.setMatrixAt(n, m)
        panes.setColorAt(n++, color)
      }
    }
    panes.count = n
    if (n) panes.instanceMatrix.needsUpdate = panes.instanceColor.needsUpdate = true
  }
}

// A cardboard monster inflates, stares into the beam, then flops down.
// It is the tiny ghost and three costumed deckhands doing the scaring.
function prank(fx, hull, stamp) {
  const face = group(hull, -0.3, 5.5, 1.02)
  patch(
    face,
    [
      [-1.67, 1.44],
      [-1.32, 0.41],
      [-1.52, -1.31],
      [-0.88, -1.04],
      [-0.4, -1.46],
      [0.04, -1.21],
      [0.7, -1.37],
      [1.47, -1.07],
      [1.31, 0.4],
      [1.66, 1.47],
      [0.67, 1.08],
      [0, 1.27],
      [-0.75, 1.03],
    ],
    0,
    0,
    0,
    night,
  )
  for (const d of [-1, 1]) {
    patch(
      face,
      [
        [0.011, 0.07],
        [0.69, 0.45],
        [0.61, 0.05],
        [0.43, -0.14],
        [0.11, -0.14],
      ].map(([x, y]) => [d * x, y]),
      d * 0.181,
      0.183,
      0.03,
      ember,
    )
    fx.pool(face, 0.51 * d, 0.26, 0.05, 1.58, 1.43, '#ff7922', 0.8)
  }
  patch(
    face,
    [
      [-1.06, -0.27],
      [-0.67, -0.39],
      [-0.52, -0.61],
      [-0.32, -0.43],
      [-0.11, -0.48],
      [0.069, -0.68],
      [0.18, -0.44],
      [0.54, -0.41],
      [0.68, -0.53],
      [0.78, -0.37],
      [1.04, -0.19],
      [0.76, -0.71],
      [0.54, -0.85],
      [0.36, -0.67],
      [0.18, -0.96],
      [-0.2, -0.94],
      [-0.42, -0.74],
      [-0.63, -0.82],
    ],
    0,
    0,
    0.026,
    candle,
  )
  bake(face, false)
  const crew = [-1.997, -0.318, 1.319].map((x, i) =>
    sailor(fx, hull, x, 1.38 + 0.93 * (x / 4) ** 4, 0.684, i),
  )
  const flash = fx.pool(hull, -0.26, 5.55, 1.15, 9, 8, '#a6ffcb', 0)
  return (t) => {
    const p = ease((t - 14.28) / 0.41),
      q = ease((t - 17.52) / 0.33)
    const yell = 1 + 0.13 * Math.sin((t - 14.57) * 9) * Math.exp(-Math.max(0, t - 14.68) * 2.8)
    const bounce = Math.sin(q * Math.PI)
    face.scale.set(
      (0.02 + 0.87 * p + 0.37 * ease((t - 15) / 1.3)) * yell * (1 + 0.23 * bounce),
      p * yell * (1 - q),
      1,
    )
    face.visible = p > 0 && q < 1
    face.rotation.z = 0.09 * Math.sin(t * 4) - q * 0.33
    face.position.y = 5.55 - q * 2.45
    const peek = ease((t - 17.65) / 0.35)
    stamp.visible = peek > 0
    stamp.scale.setScalar(
      peek * (1 + 0.26 * Math.sin(11 * (t - 17.65)) * Math.exp(-Math.max(t - 18, 0) * 3.3)),
    )
    stamp.rotation.z = -0.21 + 0.15 * Math.sin(t * 4.63)
    flash.opacity = 0.67 * ease((t - 17.41) / 0.22) * (1 - ease((t - 17.61) / 0.45))
    crew.forEach((bot, i) => {
      const up = t - [18.08, 19.12, 18.58][i],
        remaining = 1 - ease((t - 23.81 - i * 0.18) / 0.65)
      const k = ease(up / 0.48) * remaining
      bot.visible = k > 0
      bot.scale.setScalar(0.001 + k)
      const jump = Math.sin(Math.PI * ease((up - 0.26) / 0.67))
      bot.position.y = 1.08 + 0.33 * k + jump * (i === 1 ? 1.02 : 0.4) + 0.051 * Math.cos(t * 6 + i)
      bot.rotation.z = 0.109 * Math.sin(6.5 * up) + 0.19 * jump * (i - 1)
      bot.rotation.y = 0.24 * Math.sin(2.3 * up + i)
    })
  }
}

function sweets(hull) {
  const wrapper = group(hull)
  ball(wrapper, 0, 0, 0, 0.134, 0.143, 0.124, cream)
  for (const d of [-1, 1])
    cylinder(wrapper, d * 0.177, 0, 0, 0.107, 0.136, cream, 0.027, 6).rotation.z = (-d * Math.PI) / 2
  const batch = bake(wrapper, false).children.find((o) => o.isMesh)
  wrapper.removeFromParent()
  const n = 32,
    candies = new T.InstancedMesh(batch.geometry, batch.material, n)
  const colors = ['#ff588e', '#ffdc5b', '#3aefa3', '#bf91ff', '#fd8126']
  const piece = new T.Group()
  candies.frustumCulled = false
  hull.add(candies)
  for (let i = 0; i < n; i++) candies.setColorAt(i, new T.Color(colors[i % colors.length]))
  return (t) => {
    candies.visible = t > 19 && t < 25
    if (!candies.visible) return
    for (let i = 0; i < n; i++) {
      const dt = t - 19.34 - noise(i + 0.6) * 1.36
      const u = Math.min(1, Math.max(0, dt / (1.27 + noise(i) * 0.46)))
      const x = (noise(i + 0.2) - 0.5) * 6.44,
        h = 1.52 + 0.47 * (x / 3.1) ** 4
      const b = Math.max(0, dt - 1.27 - noise(i) * 0.46)
      piece.position.set(
        -0.28 +
          (x + 0.28) * u +
          (x > -0.28 ? 1 : -1) * Math.sin(Math.PI * u) * (1.04 + 0.46 * noise(i + 0.73)),
        h +
          (1 - u) * 0.96 +
          (1.92 + noise(i + 0.3) * 1.47) * 4 * u * (1 - u) +
          0.53 * Math.abs(Math.sin(b * 8)) * Math.exp(-4 * b),
        1.17 - 0.43 * u + 0.36 * noise(i + 1.1),
      )
      piece.rotation.z = u * (6 + noise(i + 0.4) * 8) + i
      piece.scale.setScalar(ease(dt / 0.18) * (1 - ease((t - 23.77 - noise(i) * 0.48) / 0.62)))
      piece.updateMatrix()
      candies.setMatrixAt(i, piece.matrix)
    }
    candies.instanceMatrix.needsUpdate = true
  }
}

// Follow the same channel back out to sea. The escorts appear ahead of
// the hull and drift apart once the vessel is alongside.
function escort(fx, r) {
  const shoal = [
    [0.093, 0.837],
    [0.197, 0.848],
    [0.306, 0.846],
    [fx.small ? 0.141 : 0.249, 0.889],
  ]
  const flame = [
    [0.034, 0.614],
    [0.295, 0.423],
    [0.064, 0.788],
    [0.076, 0.511],
    [0.385, 0.68],
    [fx.small ? 0.208 : 0.324, 0.918],
  ]
  const friends = [...shoal, ...flame].map(([x, y], i) => {
    const bones = i < shoal.length
    const g = bones
      ? fish(fx, x, y, r * (i % 2 ? 0.519 : 0.815))
      : wisp(fx, x, y, r * (i % 2 ? 0.279 : 0.411))
    const scale = g.scale.x
    const turn = g.rotation.y
    return (t) => {
      const phase = t * 2.29 + i * 2.35
      const travel = ease((t - 3.5 - i * 0.42) / 7.53) * (1 - ease((t - 23.52 - i * 0.13) / 4.49))
      const fade = ease((travel - 0.08) / 0.46)
      const u = 0.112 + (x - 0.112) * travel + 0.018 * Math.sin(0.76 * t + i)
      const v = 0.51 + (y - 0.51) * travel + 0.009 * Math.cos(phase * 0.79)
      const [a, , b] = fx.at(u, v)
      g.position.set(a, scale * (bones ? 0.15 : 0.51 + 0.35 * Math.sin(phase)), b)
      g.rotation.y =
        turn +
        (bones
          ? Math.PI * ease((t - 23.78 - i * 0.14) / 0.95) + 0.52 * Math.sin(phase * 1.5)
          : 0.19 * Math.sin(phase))
      g.rotation.z = (bones ? 0.18 : 0.128) * Math.cos(phase)
      g.scale.setScalar(scale * fade * (0.42 + 0.58 * travel))
      g.visible = fade > 0
    }
  })
  return (t) => {
    for (const move of friends) move(t)
  }
}

export function createShow(room, layout) {
  const fx = showKit(room, layout)
  const r = Math.min(fx.w * .033, fx.h * .054),
    u = fx.small ? .177 : .164,
    v = fx.small ? .822 : .786
  const ship = fx.float(u, v, r),
    size = ship.scale.x
  const fog = mist(fx, u, v, r),
    town = blackout(fx)
  const { k, stamp } = vessel(fx, ship)
  const paint = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    ...addLight,
    blendDst: T.OneMinusSrcAlphaFactor,
  })
  paint.userData.show = true
  for (const mesh of k.children) if (mesh.isMesh) mesh.material = paint
  const trick = prank(fx, k, stamp),
    treat = sweets(k),
    swim = escort(fx, r)
  return fx.seal(
    (t) => {
      town(t)
      fog(t)
      swim(t)
      const advance = ease((t - 5.16) / 8.95),
        retreat = ease((t - 23.77) / 4.84)
      const near = advance * (1 - retreat)
      const reveal = ease((t - 17.29) / 0.72)
      const [x, , z] = fx.at(
        0.085 + (u - 0.085) * near + 0.0028 * Math.sin(t * 1.21),
        0.506 + (v - 0.506) * near,
      )
      const fade = ease((t - 4.97) / 3.77) * (1 - ease((t - 26.11) / 2.33))
      ship.visible = fade > 0
      ship.position.set(x, 0, z)
      ship.rotation.y = fx.view.yaw - 0.89 * (1 - advance) + 1.01 * retreat + 0.036 * Math.sin(1.34 * t)
      ship.scale.setScalar(size * (0.31 + 0.69 * near) * fade)
      k.rotation.z =
        0.026 * Math.sin(1.85 * t) + 0.1 * Math.sin(11 * (t - 17.8)) * Math.exp(-Math.abs(t - 17.89) * 2.84)
      k.position.y = 0.26 + 0.071 * Math.sin(2.23 * t) + 0.35 * Math.sin(Math.PI * ease((t - 14.18) / 0.66))
      paint.opacity = fade
      paint.color.setScalar(0.058 + 0.39 * near + 0.572 * reveal)
      trick(t)
      treat(t)
    },
    () => fog(30),
  )
}
