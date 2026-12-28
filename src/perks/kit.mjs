import * as T from '../../assets/vendor/three.mjs'
import { bake } from '../geometry.mjs'
import { shared } from '../still.mjs'

export const clamp = v => Math.min(1, Math.max(0, v))
export const mix = (a,b,t) => a + (b-a)*t
export const ramp = (a,b,t) => {
  const v = clamp((t-a)/(b-a))
  return v*v*(3-2*v)
}
export const pulse = (a,b,t) => Math.sin(Math.PI*clamp((t-a)/(b-a)))
export const role = a => a.p.motion || ''
export const working = a => !!(a.p.busy || a.p.asks || a.p.waitingHelpers || a.conversation || a.skill || a.signal || a.transfer || a.star || a.called)
export const present = a => a.mesh && a.at && !a.dead && !a.outside && !a.inside && !a.transfer && !a.leaving
export const hand = a => (a.mesh.trim?.anchor ?? a.mesh.emitter)?.getWorldPosition(new T.Vector3())
  ?? a.anchor.position.clone().add(new T.Vector3(.5,a.height*.57,.43))

// Each moving part gets one batch, regardless of the number of recipients.
// Source primitives belong to geometry.mjs. Only the baked buffers belong here.
export function workshop(scene) {
  const root = new T.Group(), pivot = new T.Group(), batches = []
  // Same shader variant as the instanced chairs, already linked by the room.
  const paint = shared(new T.MeshStandardMaterial({vertexColors:true,roughness:.62}))
  const flat = new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  scene.add(root)
  function batch(count, build, bright=false) {
    const g = new T.Group()
    build(g)
    const model = bake(g,false).children.find(m=>m.isMesh)
    const m = new T.InstancedMesh(model.geometry,bright?flat:paint,count)
    m.frustumCulled = false
    m.count = 0
    root.add(m)
    batches.push(m)
    return (x,y,z,s=1,yaw=0,roll=0,pitch=0,sy=s,sz=s,parent) => {
      pivot.position.set(x,y,z)
      pivot.rotation.set(pitch,yaw,roll,'YXZ')
      pivot.scale.set(s,sy,sz)
      pivot.updateMatrix()
      if(parent) pivot.matrix.premultiply(parent)
      m.setMatrixAt(m.count++,pivot.matrix)
    }
  }
  return {
    batch, root,
    reset(){ for(const m of batches) m.count=0 },
    flush(){
      for(const m of batches) {
        m.visible = m.count>0
        if(m.visible) m.instanceMatrix.needsUpdate=true
      }
    },
    dispose(){
      root.removeFromParent()
      for(const m of batches){ m.dispose(); m.geometry.dispose() }
      paint.dispose()
      flat.dispose()
    },
  }
}

// Rotate the foreground layers only. Transforming the full-screen background
// during the first impact used to stall Chromium's compositor for ~0.4 s.
export function cameraMove(canvas,pins) {
  const nodes=[canvas,pins],saved=nodes.map(n=>n.style.transform)
  const signs=[...canvas.parentElement.querySelectorAll('.wall-ink')]
  // Keep Chromium from rasterising all the names and signs at every
  // fractional scale during the roll. Release the compositor hints at rest.
  const moving=[...nodes,...signs]
  let active=false
  function clear(){
    if(!active)return
    active=false
    for(const n of moving)n.style.willChange=''
    nodes.forEach((n,i)=>n.style.transform=saved[i])
    for(const {style} of signs)style.translate=style.rotate=style.scale=''
  }
  function show(w,h,scale,angle=0,x=0,y=0){
    if(scale===1&&!angle&&!x&&!y)return clear()
    if(!active)for(const n of moving)n.style.willChange='transform'
    active=true
    const rotate=angle+'rad'
    const transform='translate3d('+x+'px,'+y+'px,0) rotate('+rotate+') scale('+scale+')'
    for(const n of nodes)n.style.transform=transform
    // Wall ink already has its own transform, with the origin at the top
    // left. Compose independent CSS transforms about the viewport centre.
    const a=scale*Math.cos(angle),b=scale*Math.sin(angle)
    const dx=x+((1-a)*w+b*h)/2,dy=y+((1-a)*h-b*w)/2
    const translate=dx+'px '+dy+'px'
    for(const {style} of signs){
      style.translate=translate
      style.rotate=rotate
      style.scale=scale
    }
  }
  return {show,clear}
}
