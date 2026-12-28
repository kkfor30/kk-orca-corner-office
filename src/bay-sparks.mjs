// A blow flings a broad sheet of sparks. Each thread breaks into a trail,
// a bright tip and a point of light on the water at the end of its arc.
import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, box, cylinder, rod, lit, ball, bake } from './geometry.mjs'
import { noise } from './bay-fest.mjs'
import { ease } from './bay-eve.mjs'

const blows = [6.3, 12.8, 19.3]
export const stillTime = blows[2] + 2.06
function ironRain(parent, span, rise) {
  const quad = new T.PlaneGeometry(2, 2)
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', quad.attributes.position)
  g.setIndex(quad.index)
  const jets = [],
    trails = []
  for (let i = 0; i < 2130; i++) {
    const side = noise(i + 0.17) * 2 - 1
    const fine = i > 503
    const k = noise(i + 1.52)
    const crest = (fine ? 0.05 + 0.93 * k : 0.42 + 0.58 * k) * (1 - 0.27 * side * side)
    const lag = noise(i - 4.023) * (fine ? 2.22 : 1.58)
    const salt = noise(i + 0.9)
    function piece(part, offset, weight) {
      jets.push(side, crest, lag, salt)
      trails.push(part, offset, weight, noise(i + part * 17 + offset * 7))
    }
    if (!fine) {
      for (let j = 1; j <= 16; j++) piece(0, j / 16, 1 - j / 17)
      piece(1, 0, 0.49)
    }
    piece(2, 0, fine ? 0.43 : 1)
    piece(3, 0, fine ? 0.23 : 1)
    if (!fine || i % 4 === 0) piece(4, 0, 1)
  }
  g.instanceCount = jets.length / 4
  g.setAttribute('jet', new T.InstancedBufferAttribute(new Float32Array(jets), 4))
  g.setAttribute('streak', new T.InstancedBufferAttribute(new Float32Array(trails), 4))
  const uniforms = { age: { value: 0 }, strength: { value: 0 }, span: { value: span }, rise: { value: rise } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    ...addLight,
    vertexShader: `
      uniform float age, strength, span, rise;
      attribute vec4 jet,streak;
      varying vec2 pos; varying vec4 ink;
      void main() {
        pos=position.xy;
        float kind=streak.x, rand=streak.w;
        float apex=rise*strength*jet.y;
        float duration=3.47*sqrt(jet.y*strength)+.20;
        float t=(age-jet.z*.86)/duration;
        float f=t-streak.y*.302;
        float dx=span*strength*jet.x;
        float z=(jet.w-.36)*6.;
        bool impact=kind>2.5;
        float dt=(t-1.)*duration;
        if(impact ? (dt<0.||dt>.65) : (f<0.||f>1.)) {
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        if(impact)f=1.;
        float wave=sin(f*17.+jet.w*50.);
        vec3 pt = vec3(dx*f*(1.84-.84*f)+.075*f*wave, (1.-f)*(1.29+4.*apex*f), z*f);
        vec3 dir=vec3(dx*(1.84-1.68*f),4.*apex*(1.-2.*f)-1.29,z);
        vec2 tangent=normalize((modelViewMatrix*vec4(dir,0.)).xy+vec2(.0001));
        vec2 size=vec2(.032+.041*rand, .055+length(dir)*(.0016+.0064*rand));
        ink=vec4(mix(vec3(1.,.96,.61),vec3(1.,.47,.027),f),streak.z*(.42+rand*.46));
        if(kind==1.){
          ink=vec4(1.,.48,.03,.42);size*=vec2(4.,1.98);
        }else if(kind==2.){
          size=vec2(.056+.069*rand,.073+.158*rand)*sqrt(streak.z);
          ink=vec4(1.,.87,.45,.79+.20*wave);
        }else if(impact){
          tangent=vec2(0.,1.);
          float a=1.-dt/.65;
          ink=vec4(1.,.76,.19,streak.z*a*a);
          size=vec2(.17+dt*.68,.071+rand*.089);
          pt.y=.044;
          if(kind==4.){
            size=vec2(.21+rand*.68,.053);
            pt.z+=.32+6.*rand+dt*.3;
            ink=vec4(1.,.47,.12,a*.71);
          }
        }
        vec4 q=modelViewMatrix*vec4(pt,1.);
        q.xy+=mat2(tangent.y,-tangent.x,tangent.x,tangent.y)*(pos*size)*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader: `varying vec2 pos; varying vec4 ink;
      void main() {
        gl_FragColor=vec4(ink.rgb,ink.a*max(0.,1.-dot(pos,pos)*.89));
      }`,
  })
  const sparks = mesh(parent, g, mat, -0.86, 0, 0.03)
  sparks.frustumCulled = false
  sparks.renderOrder = 6
  return (time, k) => {
    sparks.visible = time >= 0 && time < 6.6
    uniforms.age.value = time
    uniforms.strength.value = k
  }
}

export function forge(fx) {
  const { w, h, small } = fx
  const width = Math.min(w * .026, h * .021)
  const base = fx.float(small ? .156 : .16, w / h < .76 ? .847 : .772, width)
  const ink = lit('#371537'),
    gold = lit('#ffb543'),
    red = lit('#ed3717')
  cylinder(base, 0, 0.23, 0, 1.79, 0.48, lit('#68283b'), 1.58, 10)
  cylinder(base, 0, 0.5, 0, 1.74, 0.084, gold, 1.75, 10)
  cylinder(base, -0.86, 0.848, 0, 0.48, 0.73, ink, 0.32, 10)
  cylinder(base, -0.86, 1.23, 0, 0.466, 0.093, lit('#fff5a3'))
  for (const d of [-1, 1]) rod(base, [0.55 + d * 0.26, 0.55, 0], [0.55, 1.2, 0], 0.13, ink)
  bake(base, false)
  const torso = group(base, 0.55, 1.19, 0)
  cylinder(torso, 0, 0.225, 0, 0.36, 0.87, lit('#165163'), 0.428, 8)
  cylinder(torso, 0, 0.33, 0, 0.38, 0.09, red, 0.421, 8)
  ball(torso, -0.068, 0.918, 0, 0.357, 0.387, 0.339, lit('#ffb178'))
  cylinder(torso, 0, 1.39, 0, 0.047, 0.38, gold, 0.631, 9)
  ball(torso, -0.371, 1.02, 0.18, 0.052, 0.061, 0.054, ink)
  rod(torso, [0, 0.48, -0.16], [-0.53, 0.22, -0.12], 0.13, red)
  bake(torso, false)
  // In the down pose the face of the hammer meets the lip of the ladle.
  const arm = group(torso, 0, 0.51, 0.16)
  rod(arm, [0, 0, 0], [-0.687, -0.128, 0], 0.139, red)
  rod(arm, [-0.416, -0.079, 0], [-1.41, -0.242, -0.13], 0.069, gold)
  box(arm, -1.396, -0.24, -0.13, 0.38, 0.39, 0.52, lit('#694558'), 0)
  box(arm, -1.396, -0.417, -0.13, 0.41, 0.094, 0.54, lit('#ffeea7'), 0)
  bake(arm, false)
  const fire = fx.pool(base, -0.86, 1.38, 0.03, 4.5, 4.5, '#ff8111', 0.86)
  const flash = fx.pool(base, -0.86, 2.54, 0.73, 9, 10, '#ff9023', 0)
  const curtain = fx.pool(base, -0.86, 10, 0.43, 18, 32, '#ff5117', 0)
  const water = fx.reflect(base, -0.86, 0.41, 7, 9, '#ff7f17', 0.56)
  const glints = Array.from({ length: 7 }, (_, i) =>
    fx.reflect(
      base,
      ((i - 3) * w * 0.042) / width - 0.86,
      0.3 + noise(i) * 1.7,
      5.2 + 3 * noise(i + 0.5),
      21 + 6 * noise(i + 0.73),
      i % 2 ? '#ff6e10' : '#ffc04b',
      0,
    ),
  )
  const shower = ironRain(base, (.134 * w) / width, (.458 * h) / width / Math.cos(fx.view.pitch))
  return (time) => {
    const i = time < blows[0] + 5 ? 0 : time < blows[1] + 5 ? 1 : 2
    const age = time - blows[i],
      k = [0.62, 0.8, 1][i]
    const raise = ease((age + 1.49) / 1.01) * (1 - ease((age + 0.27) / 0.27))
    const hit = Math.exp(-Math.abs(age) * 10)
    torso.rotation.z = -raise * 0.21 + 0.16 * ease((age + 0.22) / 0.28) * (1 - ease(age / 0.58))
    arm.rotation.z = -0.39 * (1 - ease((age + 1.53) / 0.53)) - 1.91 * raise - 0.39 * ease(age / 0.64)
    const bloom = ease(age / 0.41) * (1 - ease((age - 2.13) / 2.58))
    fire.opacity = 0.63 + hit * 1.5
    flash.opacity = hit * 0.97 + bloom * 0.32
    curtain.opacity = bloom * k * 0.267
    water.opacity = 0.31 + 0.64 * bloom
    glints.forEach((light, j) => {
      const rain = ease((age - 0.22) / 1.27) * (1 - ease((age - 3.11) / 2.36))
      light.opacity =
        (0.084 + rain * k * (0.37 - 0.039 * Math.abs(3 - j))) * (1 + 0.09 * Math.sin(time * 3 + j))
    })
    shower(age, k)
    base.scale.setScalar((width / fx.scale) * ease((time - 0.86) / 1.57) * (1 - ease((time - 26.18) / 1.53)))
  }
}
