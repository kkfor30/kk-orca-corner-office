// A preview borrows no desk and never writes to the Orca roster.
import * as T from '../assets/vendor/three.mjs'
import { model } from './models.mjs'
import { floorY } from './plan.mjs'
import { MOTIONS } from './templates.mjs'
import { clamp,smooth,cue,duration,gesture,transferCue as keyframe,poseAt,instrumentFX,setPose } from './bay-motion.mjs'
export { cue, gesture, duration }
// These hover beside the desk. Everything else must finish on the deck.
const airborne={has:key=>MOTIONS[key]?.at==='air'}
const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
function head(a){
  const m=a.mesh
  return m.trim?.anchor ?? (a.base?.yaw<0&&m.other?m.other:m.emitter)
}
export function theatre(scene,key,mesh){
  const fx=instrumentFX(scene,key,mesh)
  const k={},tip=new T.Vector3(),base=new T.Vector3()
  return {
    frame(time,dt,origin,target,sign,camera,scale=1,live=null,seated=false){
      const {stage,back,u}=live??cue(key,time)
      const work=stage==='work'
      poseAt(k,key,back,u,time,sign,work)
      const body=live?.anchor??mesh.body
      const travel=k.travel
      // From a chair the hull clears the desk first. The sail stays low until it
      // reaches the deck, so the mast never crosses his face.
      if(seated&&key==='sail'){
        k.fall=smooth(back?1-u:u,.52,.93)
        k.height*=.46+.54*k.fall
      }
      if(!live){
        const pace=work?(key==='thread'?.038:key==='drum'?.09:0):Math.sin(u*Math.PI)
        const salute=key==='thread'?(work?smooth(time,2.28,2.66)*(1-smooth(time,3.35,3.63)):0)
          :smooth(back?1-u:u,.534,.967)
        mesh.tick(time,dt,{signal:salute,pose:work&&key==='drum'?'cheer':'stand',
          look:sign*(-.23+.18*Math.sin(2.65*time)),nod:(key==='thread'?.073:.06)*Math.sin(5.7*time),
          distance:pace*dt*1.26,walk:pace})
      }
      const finalYaw=live?.yaw??camera-(key==='freight'?.346:.27)*sign
      const facing=camera+wrap(finalYaw-camera)*smooth(travel,.42,1)
      // During a live handover the helper has to finish feet down at its seat.
      if(live){
        const lock=1-smooth(back?1-u:u,.74,.998)
        k.side*=lock;k.depth*=lock;k.rise*=lock
        k.height=1+(k.height-1)*lock;k.width=1+(k.width-1)*lock;k.thick=1+(k.thick-1)*lock
        k.roll*=lock;k.pitch*=lock;k.yaw*=lock
      }
      if(live&&(back?1-u:u)>=.9999){k.side=k.pitch=k.yaw=k.depth=k.rise=0;k.roll=0;k.width=k.height=k.thick=1}
      setPose(body,mesh,k,origin,target,scale,facing,camera,mesh.foot)
      mesh.trim?.play(time,k.opening,k.impact,work?1:smooth(back?1-u:u,.64,.97),k.travel)
      if(mesh.trim?.thread&&k.thread>.005)mesh.trim.thread.getWorldPosition(tip)
      else{tip.set(0,mesh.height*.54+mesh.foot,0);body.localToWorld(tip)}
      base.lerpVectors(origin,target,travel)
      if(k.fall!==null)base.y=target.y
      fx.draw(origin,tip,k,camera,time,back,u,base,work,target)
      return k
    },
    dispose(){fx.dispose()}
  }
}

/**
 * The wake of a helper on its way, and a ring where it touches down. At overview size
 * the helper itself is a few pixels, so this is what tells the eye who sent whom where.
 */
function wake(scene,colour){
  const N=26,life=.95
  const geometry=new T.BufferGeometry(),index=[]
  const position=new T.Float32BufferAttribute(new Float32Array(N*6),3)
  for(let i=0;i<N-1;i++)index.push(i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3)
  geometry.setAttribute('position',position)
  geometry.setIndex(index)
  const paint=opacity=>new T.MeshBasicMaterial({color:colour,transparent:true,opacity,depthWrite:false,toneMapped:false,side:2})
  const ribbon=new T.Mesh(geometry,paint(.78)),ring=new T.Mesh(new T.TorusGeometry(1,.05,5,44),paint(.9))
  ring.rotation.x=-Math.PI/2
  ribbon.frustumCulled=ring.frustumCulled=false
  ribbon.visible=ring.visible=false
  scene.add(ribbon,ring)
  const past=[],eye=new T.Vector3(),along=new T.Vector3(),side=new T.Vector3()
  return {
    draw(t,at,moving,camera,landing,ground){
      if(moving){
        const last=past[0]
        if(!last||last.p.distanceToSquared(at)>.012)past.unshift({p:at.clone(),t})
      }
      while(past.length&&(past.length>N||t-past.at(-1).t>life))past.pop()
      ribbon.visible=past.length>2
      if(ribbon.visible){
        eye.set(Math.sin(camera),.85,Math.cos(camera))
        for(let i=0;i<N;i++){
          const k=Math.min(i,past.length-1),here=past[k].p
          along.subVectors(past[Math.max(0,k-1)].p,past[Math.min(past.length-1,k+1)].p)
          side.crossVectors(along,eye).normalize().multiplyScalar(.15*(1-k/(past.length-1))*(1-(t-past[k].t)/life))
          position.setXYZ(i*2,here.x-side.x,here.y-side.y,here.z-side.z)
          position.setXYZ(i*2+1,here.x+side.x,here.y+side.y,here.z+side.z)
        }
        position.needsUpdate=true
      }
      ring.visible=landing>0&&landing<1
      if(ring.visible){
        ring.position.copy(ground)
        ring.position.y+=.05
        ring.scale.setScalar(.35+1.05*landing)
        ring.material.opacity=.9*(1-landing)**1.4
      }
    },
    dispose(){
      for(const m of [ribbon,ring]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
    }
  }
}

/** Two hands meet: a ring and a few sparks, gone in half a second. */
function spark(scene,at,camera){
  const all=new T.Group(),paint=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false})
  const ring=new T.Mesh(new T.TorusGeometry(1,.07,5,30),paint('#fff3c4',.95)),dots=[]
  all.add(ring)
  for(let i=0;i<6;i++){const d=new T.Mesh(new T.IcosahedronGeometry(1,1),paint('#ffd76a',1));dots.push(d);all.add(d)}
  all.position.copy(at)
  all.rotation.set(0,camera,0)
  scene.add(all)
  return {
    draw(k){
      const out=1-(1-k)**2
      ring.scale.setScalar(.12+.5*out)
      ring.material.opacity=.9*(1-k)**1.3
      dots.forEach((d,i)=>{const a=i/6*Math.PI*2+.5;d.position.set(Math.cos(a)*.72*out,Math.sin(a)*.72*out,.05);d.scale.setScalar(.066*(1-k)+.001)})
    },
    dispose(){all.removeFromParent();for(const m of all.children){m.geometry.dispose();m.material.dispose()}}
  }
}

export function summoning(scene,manifest){
  const moving=new Map(),from=new T.Vector3(),to=new T.Vector3(),heart=new T.Vector3()
  const settling=new Set(),sparks=new Set()
  let demo=null,revision=0
  function finish(a){
    const f=moving.get(a)
    if(!f)return
    f.player?.dispose()
    f.wake?.dispose()
    moving.delete(a)
    a.transfer=null
    delete a.pin.dataset.transit
    a.anchor.rotation.set(0,a.yaw,0,'YXZ')
    a.anchor.position.set(a.x,floorY+a.y,a.z)
    a.anchor.scale.setScalar(1)
    a.anchor.visible=!a.leaving
    if(a.mesh)a.mesh.body.scale.setScalar(1)
  }
  function begin(a,parent,back=false){
    if(!parent?.p||parent.p.offline||parent.p.unknown||parent.p.paused||parent.dead||!parent.mesh||parent.leaving||a.p.offline||a.p.unknown||a.p.failed||a.p.paused)return false
    const skill=manifest.skills?.[parent.p.roleKey], key=parent.p.model.motion??skill?.motion
    if(!key||a.p.model.id!==(parent.p.model.partner??skill?.helper)||(!back&&!a.p.busy))return false
    finish(a)
    const already=[...moving.values()].filter(f=>f.parent===parent).length
    const data={parent,back,key,player:null,start:null,delay:Math.min(1.15,already*.31)}
    moving.set(a,data)
    a.transfer=data
    a.pin.dataset.transit=back?'return':'dispatch'
    return true
  }
  function cancel(){
    revision++
    for(const s of settling)s.wake.dispose()
    settling.clear()
    for(const s of sparks)s.mark.dispose()
    sparks.clear()
    if(!demo)return
    const old=demo
    demo=null
    old.mesh.dispose()
    old.player.dispose()
    old.parent.demonstrating=false
    old.done()
  }
  /** The room or the deck is about to change: everybody in the air is simply there. */
  function land(){
    cancel()
    for(const a of [...moving.keys()])finish(a)
  }
  async function preview(parent,spec,done){
    cancel()
    const token=revision
    const mesh=await model(spec,manifest)
    if(token!==revision||parent.dead){mesh.dispose();return false}
    const key=parent.p.model.motion??manifest.skills?.[parent.p.roleKey]?.motion
    mesh.detail(290);mesh.body.visible=false
    scene.add(mesh.body)
    parent.demonstrating=true
    demo={mesh,parent,key,player:theatre(scene,key,mesh),start:null,done}
    return true
  }
  function before(t,cast){
    const badges=new Map(),dispatched=new Set()
    for(const a of cast){
      a.signal=0;a.smash=0;a.nodCue=0;a.quip=0;a.armCue=null
      if(a.p.kind==='bot')badges.set(a.p.id,1)
    }
    for(const a of cast){
      if(!a.p.lead||a.leaving||!badges.has(a.p.lead)||moving.has(a))continue
      if(!a.p.offline&&!a.p.unknown&&!a.p.failed&&(a.p.busy||a.p.asks))badges.set(a.p.lead,0)
    }
    function show(parent,strength,taken){
      if(parent.signal<=strength.turn){
        parent.signal=strength.turn;parent.smash=strength.smash||0;parent.quip=strength.quip||0;parent.armCue=strength.arm;parent.nodCue=strength.nod
      }
      badges.set(parent.p.id,Math.min(badges.get(parent.p.id)??1,1-taken))
    }
    if(demo){
      if(demo.parent.dead||demo.parent.leaving||demo.parent.p.offline||demo.parent.p.unknown)cancel()
      else{
        demo.start??=t
        const at=t-demo.start, beat=cue(demo.key,at)
        show(demo.parent,gesture(demo.key,at),smooth(beat.back?1-beat.u:beat.u,0,.16))
      }
    }
    for(const [a,f] of moving){
      if(a.dead||f.parent.dead||f.parent.leaving||f.parent.p.offline||f.parent.p.unknown||f.parent.p.paused||
          a.p.offline||a.p.unknown||a.p.failed||a.p.paused||(!f.back&&(!a.p.busy||a.leaving))){finish(a);continue}
      if(!f.back)dispatched.add(f.parent.p.id)
      if(!a.mesh)continue
      f.start??=t+f.delay
      const elapsed=t-f.start
      const phase=keyframe(f.key,f.back,elapsed),key=gesture(f.key,phase.t)
      const wake=smooth(elapsed,0,.35)*(1-smooth(phase.u,.85,1))
      show(f.parent,{turn:wake,arm:wake*key.arm,smash:wake*(key.smash||0),nod:wake*key.nod,quip:wake*(key.quip||0)},smooth(phase.back?1-phase.u:phase.u,0,.18))
    }
    for(const a of cast)if(a.p.kind==='bot'&&a.mesh?.trim?.token){
      const current=badges.get(a.p.id)??1
      a.mesh.trim.badge(current)
      const state=current<.2||dispatched.has(a.p.id)?'away':'home'
      if(a.pin.dataset.badge!==state)a.pin.dataset.badge=state
    }
  }
  function after(t,dt,camera){
    for(const [a,f] of moving){
      if(!a.mesh||f.start===null)continue
      const phase=keyframe(f.key,f.back,t-f.start)
      if(phase.done){
        // The ring opens as the feet touch the seat and outlives the flight by a moment.
        if(f.wake)settling.add({wake:f.wake,at:t,ground:f.back?null:new T.Vector3(a.x,floorY+a.y,a.z)})
        f.wake=null
        finish(a)
        continue
      }
      f.player??=theatre(scene,f.key,a.mesh)
      f.parent.mesh.trim?.spin(phase.u*Math.PI*(f.back?-6:6))
      head(f.parent).getWorldPosition(from)
      to.set(a.x,floorY+a.y+a.mesh.foot,a.z)
      a.mesh.body.scale.setScalar(1)
      a.blob.visible=false
      const pose=f.player.frame(phase.t,dt,from,to,f.parent.base?.yaw<0?1:-1,camera,1+.5*Math.sin(Math.PI*clamp(phase.u,0,1)),
        {...phase,stage:f.back?'return':'dispatch',anchor:a.anchor,yaw:a.yaw})
      f.wake??=wake(scene,manifest.skills?.[f.parent.p.roleKey]?.wake??'#0fbf98')
      a.anchor.updateWorldMatrix(true,true)
      heart.set(0,a.mesh.height*.5+a.mesh.foot,0)
      a.anchor.localToWorld(heart)
      f.wake.draw(t,heart,pose.travel>.02&&pose.travel<.98,camera,0,to)
    }
    for(const s of settling){
      const k=(t-s.at)/.95
      if(k>=1||k<0){s.wake.dispose();settling.delete(s);continue}
      s.wake.draw(t,heart,false,camera,s.ground?Math.max(.001,k):0,s.ground??heart)
    }
    for(const s of sparks){
      const k=(t-s.at)/.55
      if(k>=1||k<0){s.mark.dispose();sparks.delete(s)}
      else s.mark.draw(k)
    }
    if(!demo)return
    const {parent,key,player}=demo
    const time=t-demo.start
    if(time>=duration){cancel();return}
    const sign=parent.base.yaw<0?1:-1
    const beat=cue(key,time)
    parent.mesh.trim?.spin(6*Math.PI*(beat.back?1-beat.u:beat.u))
    head(parent).getWorldPosition(from)
    const side=sign*(key==='drum'?1.42:1.33)
    const front=key==='thread'?.85:1.17
    to.set(parent.x+Math.cos(camera)*side+Math.sin(camera)*front,
      floorY+parent.y+(airborne.has(key)?1.05:.012),
      parent.z-Math.sin(camera)*side+Math.cos(camera)*front)
    player.frame(time,dt,from,to,sign,camera,.94,null,true)
  }
  function touch(at,t,camera){sparks.add({mark:spark(scene,at,camera),at:t})}
  return {begin,touch,before,after,preview,cancel,land,finish,get active(){return !!demo||!!moving.size||!!settling.size||!!sparks.size},
    get previewing(){return !!demo},close(){cancel();for(const a of moving.keys())finish(a)}}
}
