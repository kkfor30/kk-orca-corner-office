import * as T from '../assets/vendor/three.mjs'
import { addLight } from './geometry.mjs'

const tau = Math.PI * 2
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const shortest = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

// Angles are in the plane of the screen, with Y pointing upwards. Cross the
// new lens first, then carry the light along that ray to its new pivot.
export function course(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y
  // With a shared pivot, change the whole tower when the ray points down its shaft.
  const bearing = Math.hypot(dx, dy) < 1 ? -Math.PI/2 : Math.atan2(dy, dx)
  const crossing = shortest(bearing - from.angle)
  const direction = crossing < 0 ? -1 : 1
  const pass = Math.max(.23, Math.abs(crossing))
  return (fraction, restingAngle = from.angle) => {
    const u = smooth(fraction)
    const arc = tau * u
    const handover = smooth((arc - pass + .23) / .46)
    return {
      x: from.x + dx * handover,
      y: from.y + dy * handover,
      angle: from.angle + direction * arc + shortest(restingAngle - from.angle) * smooth((u - .75) * 4),
      arc, direction, handover,
    }
  }
}

export function mayTurn(from, to, { shown, quiet, resuming, busy }) {
  return !!from && from.festival !== to.festival && shown && !quiet && !resuming && !busy
}

function lens(beacon, camera, width, height) {
  const fan = beacon.getObjectByName('bay-beacon-fan')
  const p = beacon.getWorldPosition(new T.Vector3()).project(camera)
  const q = fan.localToWorld(new T.Vector3(1,0,0)).project(camera)
  const foot = beacon.localToWorld(new T.Vector3(0,beacon.userData.baseTop-beacon.position.y,0)).project(camera)
  const x=(1+p.x)*width/2, y=(1+p.y)*height/2, base=(1+foot.y)*height/2
  const radius = Math.max(8, (y-base)*(beacon.userData.radius>2 ? .42 : .24))
  return {x, y, tower:[x,y,base,radius],
    angle:fan.parent.visible ? Math.atan2((q.y-p.y)*height,(q.x-p.x)*width) : 2.68, fan}
}

const vertex = `
  varying vec2 vUv;
  void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`
const common = `
  varying vec2 vUv;
  uniform vec2 size, source;
  uniform float angle, arc, direction, gain;
`

// Only the old scenery is held. The depth written by this pass still hides
// moving residents behind the old furniture until the light reaches it.
const old = common + `
  uniform sampler2D picture;
  uniform highp sampler2D depthMap;
  uniform vec4 towerA, towerB;
  uniform float handover;
  float towerMask(vec4 tower){
    vec2 p=vUv*size;
    vec2 nearest=vec2(tower.x,clamp(p.y,tower.z,tower.y));
    return 1.-smoothstep(.76,1.14,length(p-nearest)/tower.w);
  }

  void main(){
    vec2 d=vUv*size-source;
    // Feather both edges of the swept sector, including its stationary
    // trailing edge. Use screen distance so the fade stays soft at the far wall.
    float mid=angle-direction*arc*.5;
    float delta=atan(d.y,d.x)-mid;
    float gap=abs(atan(sin(delta),cos(delta)))-arc*.5;
    float feather=clamp(36./max(length(d),1.),.045,.42);
    float keep=mix(1.,smoothstep(-feather,feather,gap),smoothstep(0.,feather,arc));
    keep*=smoothstep(0.,feather,6.2831853-arc);
    // The angular boundary must never cut a floating lantern off its base.
    keep=mix(keep,1.-handover,max(towerMask(towerA),towerMask(towerB)));
    if(keep<.002) discard;
    gl_FragDepth=texture(depthMap,vUv).r;
    gl_FragColor=texture(picture,vUv);
    gl_FragColor.a*=keep;
  }`

const beam = common + `
  uniform vec3 tint;
  void main(){
    vec2 d=vUv*size-source;
    vec2 axis=vec2(cos(angle),sin(angle));
    float along=dot(axis,d), across=abs(dot(vec2(-axis.y,axis.x),d));
    float span=length(size);
    float body=exp(-pow(across/(3.+max(0.,along)*.074),2.));
    float edge=exp(-across/(1.6+max(0.,along)*.005));
    float hot=exp(-length(d)/13.);
    float falloff=(1.-smoothstep(.03*span,span,along))*smoothstep(-2.,4.,along);
    float opacity=hot*.94+(.41*body+.28*edge)*falloff;
    gl_FragColor=vec4(tint,gain*opacity);
    #include <colorspace_fragment>
  }`

export function lanternTurn(layers, room, camera, canvas, width, height) {
  const from = lens(room.bayBeacon,camera,width,height)
  const snapshot = new T.WebGLRenderTarget(canvas.width,canvas.height,{colorSpace:T.SRGBColorSpace})
  // Three routes display targets through its XR flag. This selects the
  // same tone mapping and output shaders as the canvas. Store the encoded
  // bytes directly and sample them as-is.
  snapshot.isXRRenderTarget = true
  snapshot.texture.internalFormat = 'RGBA8'
  snapshot.depthTexture = new T.DepthTexture(canvas.width,canvas.height)
  const geometry = new T.PlaneGeometry(2,2)
  const uniforms = {
    picture:{value:snapshot.texture},depthMap:{value:snapshot.depthTexture},
    towerA:{value:from.tower},towerB:{value:from.tower},handover:{value:0},
    size:{value:[width,height]},source:{value:[from.x,from.y]},
    angle:{value:from.angle},direction:{value:1},arc:{value:0},
    gain:{value:0},tint:{value:new T.Color('#ffe4a0')},
  }
  const plane = (fragmentShader, settings) => {
    const m = new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms,vertexShader:vertex,fragmentShader,toneMapped:false,...settings,
    }))
    m.frustumCulled=false
    return m
  }
  const cover=plane(old,{depthFunc:1,transparent:true}) // AlwaysDepth, including transparent sign apertures
  const light=plane(beam,{transparent:true,depthWrite:false,depthTest:false,...addLight})
  let trajectory, fan, began, disposed=false
  function dispose(){
    if(disposed)return
    disposed=true
    if(fan)fan.visible=true
    geometry.dispose()
    cover.material.dispose()
    light.material.dispose()
    snapshot.dispose()
  }
  const visible=from.fan.visible
  from.fan.visible=false
  try{layers.capture(room.world,snapshot)}
  catch{dispose();return null}
  finally{from.fan.visible=visible}
  return {
    cover, light, dispose,
    advance(next, seconds, ready){
      const to=lens(next.bayBeacon,camera,width,height)
      fan=to.fan
      fan.visible=false
      if(!ready)return true
      if(!trajectory){
        uniforms.towerB.value=to.tower
        trajectory=course(from,to)
        began=seconds
      }
      const u=(seconds-began)/1.65
      if(u>=1)return false
      const p=trajectory(u,to.angle)
      uniforms.source.value[0]=p.x
      uniforms.source.value[1]=p.y
      uniforms.handover.value=p.handover
      uniforms.arc.value=p.arc
      uniforms.angle.value=p.angle
      uniforms.direction.value=p.direction
      uniforms.gain.value=smooth(u/.09)*smooth((1-u)/.1)
      uniforms.tint.value.set(next.station.festival==='halloween'?'#8bffca':'#ffe4a0')
      return true
    }
  }
}
