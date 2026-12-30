import * as T from '../assets/vendor/three.mjs'
import { cueQueue, observeEvents, seconds } from './event-cues.mjs'
import { flourish, stance } from './skill-art.mjs'

const online=a=>a && !a.dead && !a.leaving && !a.p.unknown && !a.p.offline && !a.p.paused
const occupied=a=>a.p.busy || a.p.waitingHelpers || a.star || a.held || a.conversation || a.demonstrating || a.signal || a.transfer || a.five
const hand=a=>a.mesh.trim?.anchor ?? a.mesh.emitter
const from=new T.Vector3(),to=new T.Vector3()

export function performances(scene,crew,blocked,still,request,flash){
  const observe=observeEvents(),queue=cueQueue(),runs=new Set()
  let timer=0
  function finish(run){
    run.fx?.dispose()
    for(const a of run.actors){
      delete a.pin.dataset.skill
      delete a.skill
      delete a.leanCue
      delete a.leapCue
    }
    runs.delete(run)
  }
  function clear(){
    for(const run of runs)finish(run)
    for(const a of crew.values())delete a.skillReturn
    clearTimeout(timer)
    timer=0
    queue.clear()
  }
  function before(){
    if(!runs.size&&!queue.pending)return
    const now=Date.now(),silent=blocked(),staticPose=still()
    let slots=2
    for(const run of runs){
      if(run.until<=now || run.actors.some(a=>!online(a)||crew.get(a.p.id)!==a||!a.mesh))finish(run)
      else slots-=run.actors.length
    }
    const batch=queue.take(now,slots,e=>{
      const actors=e.ids.map(id=>crew.get(id))
      if(!actors.every(online) || e.kind==='ask'&&!actors[0].p.asks)return 'drop'
      if(actors.some(a=>!a.at||!a.mesh))return 'wait'
      if(e.kind==='done'&&actors[0].inside){
        flash(actors[0],!staticPose&&!silent)
        return 'drop'
      }
      if(!silent && actors.some(a=>a.outside||a.road)) {
        for(const a of actors)a.skillReturn=now+4300
        return 'wait'
      }
      return 'go'
    })
    for(const e of batch){
      const actors=e.ids.map(id=>crew.get(id))
      const quiet=silent||actors.some(occupied)
      const key=actors[0].p.motion
      const span=quiet?570:seconds*1000
      const run={actors,key,kind:e.kind,quiet,at:now,until:now+span}
      if(!quiet&&!staticPose)run.fx=flourish(scene,key,e.kind)
      runs.add(run)
      for(const a of actors){
        a.skill=!quiet
        a.pin.dataset.skill=quiet?'nod':e.kind
      }
    }
    for(const run of runs){
      if(!run.quiet&&(silent||run.actors.some(occupied))){
        run.quiet=true
        run.until=Math.min(run.until,now+570)
        run.at=now
        for(const a of run.actors){a.pin.dataset.skill='nod';a.skill=false;delete a.leanCue;delete a.leapCue}
      }
      if((run.quiet||staticPose)&&run.fx){run.fx.dispose();run.fx=null}
      run.u=staticPose?.52:(now-run.at)/(run.quiet?570:seconds*1000)
      for(const [i,a] of run.actors.entries()){
        if(run.quiet){
          a.nodCue+=.25*Math.sin(Math.PI*run.u)
          continue
        }
        const pose=stance(a.p.motion,i?'reply':run.kind,run.u)
        a.signal=pose.turn
        a.armCue=pose.arm
        a.smash=pose.smash
        a.quip=pose.quip
        a.nodCue+=pose.nod
        a.leanCue=pose.lean
        a.leapCue=pose.hop
      }
    }
    // Static mode draws one pose and one restoration. Never start an animation loop.
    if(staticPose&&(runs.size||queue.pending)){
      clearTimeout(timer)
      timer=setTimeout(request,Math.max(20,Math.min(...Array.from(runs,r=>r.until-now+5),queue.pending?90:Infinity)))
    }
  }
  function after(yaw,scale){
    for(const {actors:[a,peer],fx,u} of runs){
      if(!fx)continue
      hand(a).getWorldPosition(from)
      const sign=a.base.yaw<0?1:-1
      const size=Math.min(1.49,Math.max(.83,37/scale))
      if(peer)hand(peer).getWorldPosition(to)
      else {
        const side=sign*size*1.17
        to.set(a.anchor.position.x+Math.cos(yaw)*side,a.anchor.position.y+a.height*.86+.23,a.anchor.position.z-Math.sin(yaw)*side)
      }
      fx.frame(u,from,to,yaw,sign,size)
    }
  }
  return {
    before,after,clear,
    yieldToShow(){if(runs.size||queue.pending)clear()},
    feed(people,events,reset){
      const now=Date.now()
      if(reset)clear()
      for(const e of observe(people,events,now,reset))queue.add(e,now)
    },
    reply(id){
      const now=Date.now()
      queue.add({kind:'reply',id,at:now},now)
    },
    get playing(){return runs.size>0 || queue.pending>0},
  }
}
