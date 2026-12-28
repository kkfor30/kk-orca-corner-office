import * as T from '../assets/vendor/three.mjs'
import { addLight, group, mesh, ball, lit } from './geometry.mjs'
// Pool and its broken reflection share a single pass. No per-frame water
// texture uploads, including when the user rotates the camera mid-show.
function lights(root) {
  const sources = []
  function pool(parent, x, y, z, w, h, color, opacity, water = false) {
    const o = {
      parent,
      p: new T.Vector3(x, y, z),
      w,
      h,
      color: new T.Color(color).convertLinearToSRGB(),
      opacity,
      water,
    }
    sources.push(o)
    return o
  }
  function finish() {
    const geo = new T.InstancedBufferGeometry(),
      quad = new T.PlaneGeometry(2, 2)
    geo.setAttribute('position', quad.attributes.position)
    geo.setIndex(quad.index)
    function attribute(name, n) {
      const a = new T.InstancedBufferAttribute(new Float32Array(sources.length * n), n)
      geo.setAttribute(name, a)
      return a
    }
    const origin = attribute('origin', 3),
      size = attribute('span', 3),
      tint = attribute('tint', 4)
    geo.instanceCount = sources.length
    const clock = { value: 0 }
    const mat = new T.ShaderMaterial({
      uniforms: { clock },
      ...addLight,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec3 origin,span; attribute vec4 tint;
        varying vec3 p; varying vec4 c;
        void main() {
          c=tint;
          p=vec3(position.xy,span.z);
          vec4 v=modelViewMatrix*vec4(origin,1.);
          if(span.z>.5){
            vec2 d=vec2(p.x,1.-p.y)*span.xy;
            v+=vec4(d.x,-d.y*.56,d.y*.828,0.);
          }else{
            v.xy+=p.xy*span.xy;v.z+=min(.34,span.x*.31);
          }
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader: `uniform float clock; varying vec3 p; varying vec4 c;
        void main() {
          float a;
          if(p.z>.5){
            float t=(1.-p.y)*.5;
            float j=t*(45.+19.*fract(p.z*.137))+clock*.81+p.z;
            float n=fract(sin(floor(j)*43.1+p.z)*3421.);
            float x=abs(p.x+(n-.5)*.91+.077*sin(26.*t+clock+p.z));
            float r=(1.-t)*(.27+.32*fract(n*38.1));
            float line=(1.-smoothstep(.0,.47,abs(fract(j)-.51)))*(1.-smoothstep(r,r+.04,x));
            a=(.29*pow(1.-abs(p.x),1.27)+line*(.16+.57*n))*(1.-t);
          }else{
            float f=max(0.,1.-length(p.xy));a=f*f+pow(f,8.);
          }
          gl_FragColor=vec4(c.rgb,c.a*a);
        }`,
    })
    const m = mesh(root, geo, mat, 0, 0, 0)
    m.frustumCulled = false
    m.renderOrder = 7
    const inverse = new T.Matrix4(),
      v = new T.Vector3()
    return (t) => {
      clock.value = t
      root.parent.updateWorldMatrix(true, true)
      inverse.copy(root.matrixWorld).invert()
      for (let i = 0; i < sources.length; i++) {
        const { parent, p, color, w, h, water, opacity } = sources[i]
        const k = v.setFromMatrixColumn(parent.matrixWorld, 0).length() * 0.5
        v.copy(p).applyMatrix4(parent.matrixWorld).applyMatrix4(inverse)
        origin.setXYZ(i, v.x, water ? 0.047 : v.y, v.z)
        size.setXYZ(i, k * w, k * h, water ? 1 + i * 0.718 : 0)
        tint.setXYZW(i, color.r, color.g, color.b, opacity)
      }
      origin.needsUpdate = size.needsUpdate = tint.needsUpdate = true
    }
  }
  return { pool, finish }
}

export function showKit(room, layout) {
  const root = group(room.world)
  const water = group(root, 0, layout.level, 0)
  const { pool, finish } = lights(water)
  const fx = {
    ...layout,
    pool,
    float(u, v, k) {
      const [x, , z] = layout.at(u, v)
      const p = group(water, x, 0, z)
      p.rotation.y = layout.view.yaw
      p.scale.setScalar(k / layout.scale)
      return p
    },
    root,
    water,
    room,
    light(p, x, y, z, r, c, alpha = 0.63) {
      ball(p, x, y, z, r, r, r, lit(c))
      return pool(p, x, y, z, 9 * r, 9 * r, c, alpha)
    },
    reflect: (p, x, z, w, h, color, opacity) => pool(p, x, 0, z, w, h, color, opacity, true),
  }

  fx.seal = (paint, retire) => {
    const shine = finish()
    // Every mesh here is a baked batch or a show-owned buffer. The shared
    // geometry palette and the house's materials must survive the curtain.
    const geometry = new Set(),
      own = new Set()
    const silk = new T.MeshBasicMaterial({ vertexColors: true })
    own.add(silk)
    root.traverse((o) => {
      if (!o.isMesh) return
      geometry.add(o.geometry)
      if (o.isInstancedMesh) own.add(o)
      if (o.material.isShaderMaterial || o.material.userData.show) own.add(o.material)
      else o.material = silk
    })
    return {
      root,
      paint(t, visitors) {
        water.position.y = -2.06 + room.station.sea

        paint(t, visitors)
        shine(t)
      },
      dispose() {
        retire?.()
        root.removeFromParent()
        for (const g of geometry) g.dispose()
        for (const m of own) m.dispose()
      },
    }
  }
  return fx
}
