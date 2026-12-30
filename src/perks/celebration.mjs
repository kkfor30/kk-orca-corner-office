import * as T from '../../assets/vendor/three.mjs'
import { mesh, box } from '../geometry.mjs'
import { spraySequence } from './spray-sequence.mjs'
import { clamp, mix, ramp, pulse, present, working } from './kit.mjs'

const {sin,cos,PI}=Math
const random=n=>Math.abs(sin(17.197*n+65.73)*6837.296)%1

// Keep the whole arc in open water beyond the keeper's walk. The office
// camera crops both sides of the bay on small screens.
export function leapSite(plan) {
  const k=plan.narrow?1.12:plan.square?1.22:1.36
  const x=plan.width/2+(plan.narrow?6.55:plan.square?7.15:8.05)
  const z=plan.narrow?16.4-plan.depth/2:plan.edge+2.88
  return {x,z,k}
}

// At a close desk or in a side view the whale can be many screens below
// the camera. Frame the water and decks together for the jump, keeping the
// user's pan, orbit and zoom untouched for the return.
const lead=.42
export function leapView({x,z,k},{view,scale,w,h},t){
  const amount=ramp(0,lead+.15,t)*ramp(4.95,3.75,t)
  if(!amount)return
  const yaw=Math.min(.1,Math.max(-.16,view.yaw))
  const pitch=Math.min(.64,Math.max(.48,view.pitch))
  const s=Math.min(w/(1.66*x+3.6*k),Math.max(h*.55,h-110)/(14*k))
  const right=Math.min(x,(w/2-10)/s-3.45*k), front=2.68*k/sin(pitch)
  return {
    yaw:mix(view.yaw,yaw,amount), pitch:mix(view.pitch,pitch,amount),
    x:mix(view.x,x-right*cos(yaw)-front*sin(yaw),amount),
    z:mix(view.z,z+right*sin(yaw)-front*cos(yaw),amount),
    zoom:view.zoom/mix(1,scale/s,amount),
  }
}

// The bay's resident orca supplies the geometry. Only the transform and the
// tail pivot are local, so a real completion can never take over the jump.
export function celebration({kit,cast,visible,room,plan,reduced,layers}){
  const shore=room.station.shore
  const body=shore.whale.body.clone(true)
  const tail=body.children[shore.whale.body.children.indexOf(shore.whale.tail)]
  kit.root.add(body)
  const crown=spraySequence(kit,'crown-landscape',layers)
  const drops=kit.batch(420,g=>mesh(g,new T.SphereGeometry(1,6,4),'#e4ffff',0,0,0),true)
  const count=920,stars=count/5
  const glitter=kit.batch(stars,g=>{
    box(g,0,0,0,.34,2,.08,'#fff9c7',0)
    box(g,0,0,0,1.52,.34,.085,'#ffdb74',0)
  },true)
  const flecks=kit.batch(count-stars,g=>box(g,0,0,0,.62,1.72,.24,'#ffb115',0),true)
  const signs=room.spots.filter(s=>s.act==='board'||s.act==='review')
  // Scatter the shower over both decks, including vacant desks. Each streak
  // has a fixed landing point even if a recipient gets up during the leap.
  const decks=[plan.desks.filter(d=>d.y<2),plan.desks.filter(d=>d.y>=2)].filter(list=>list.length)
  const plates=new WeakMap()
  const rain=Array.from({length:count},(_,i)=>{
    const row=decks[i%decks.length]??[plan.table]
    const desk=row[Math.floor(row.length*random(i+133))]
    const start=1.26+.71*random(i+71)
    const x=i%4<2?(random(i+31)-.5)*plan.width*.9:desk.x+4.2*(random(i+31)-.5)
    return {x,y:(desk.y??0)+.48+.67*random(i+116),
      z:desk.z+4.3*(random(i+87)-.5),start,life:1.34+.81*random(i+19),bend:random(i+93),
      size:.132+.12*random(i+11),star:i%5===0}
  })
  const first=.32,landing=2.66,seconds=4.68+lead
  function before(t){
    for(const [i,a] of cast.entries()){
      const age=t-lead-.48-.093*(i%5)
      if(reduced||age<0||!present(a)||working(a)){delete a.perk;continue}
      const cheer=ramp(.1,.64,age)*ramp(3.57,2.58,age)
      if(!cheer){delete a.perk;continue}
      a.perk={turn:cheer,pose:a.state==='seated'?'raise':'cheer',arm:cheer,
        hop:cheer*(.21+.16*random(i))*Math.max(0,sin(age*7.5)),nod:cheer*(-.34+.065*sin(age*8.12))}
    }
  }
  let lens
  const compact=plan.narrow||plan.square
  const site=leapSite(plan),{x,z,k}=site
  const step=k*(compact?.67:.16), from=x-.366*step, to=x+.365*step
  function draw(t,frame){
    lens=leapView(site,frame,t)
    t-=lead
    const view=lens??frame.view,scale=frame.scale*view.zoom/frame.view.zoom
    frame.view=view
    const sea=shore.reach.y+room.station.water.position.y
    const u=clamp((t-.19)/3.08)
    const arc=4*u*(1-u)
    const peak=reduced?2.58:compact?5.87:5.65
    body.visible=u>0&&u<1
    body.position.set(x+step*(u-.5),sea+k*(peak*arc-2.26),z+1.86*(u-.5))
    body.scale.setScalar(k)
    body.rotation.set(-1.39+u*2.7-.32*arc,(compact?.63:.36)-.16*cos(PI*u),.14-.32*sin(2*PI*u),'YXZ')
    tail.rotation.x=-.18+.58*sin(PI*2.51*u)
    const age=t-first
    crown.frame(age,frame,from,sea+.1,z-.68,7.7*k)
    const impact=t-landing
    crown.frame(1.29*impact,frame,to,sea+.1,z+.68,7.9*k,1,ramp(1.68,.77,impact))
    for(const [at,cx,force,dz] of [[age,from,.84,-.68],[impact,to,1.09,.68]]){
      if(at<0||at>1.78)continue
      for(let j=0;j<70;j++){
        const theta=j*.08976,reach=k*(.58+at*.94+.14*random(j+7))
        const s=k*(.036+.04*random(j+73))*ramp(0,.27,at)*ramp(1.68,.57,at)
        drops(cx+cos(theta)*reach,sea+.11,z+dz+sin(theta)*reach*.61,s*1.86,-theta-1.57,0,0,s*.3,s*.68)
      }
      for(let i=0;i<113;i++){
        const a=at-random(i+17)*.24
        if(a<=0)continue
        const v=a/(.68+.8*random(i+13)),theta=i*2.4
        if(v>=1)continue
        const s=k*(.011+.028*random(i+23))*pulse(0,1,v)**.48
        const r=k*(.55+v*(1.29+.87*random(i)))
        drops(cx+cos(theta)*r,sea+.09+4*v*(1-v)*k*(.09+random(i+53)**4*1.31)*force,
          z+dz+sin(theta)*r*.66,s,view.yaw,.69*sin(theta)*(v-.5),0,s*2.1,s)
      }
    }
    if(reduced||t<1.26||t>4.12)return
    const masks=signs.map(s=>{
      const [cx,cy]=frame.project(s.x,s.y,s.z)
      return {cx,cy,rx:(s.w/2+.38)*scale,ry:(s.h/2+.48)*scale}
    })
    // Label packing can shift a pending name above or beside its desk.
    // Read the final box only when its position or measured size changed.
    for(const a of visible){
      if(!a.p.asks||!a.dom?.visible||!a.plate)continue
      let p=plates.get(a)
      if(!p||p.x!==a.tagX||p.y!==a.tagY||p.spot!==a.spot||p.plate!==a.plate){
        const r=a.name.getBoundingClientRect()
        p={x:a.tagX,y:a.tagY,spot:a.spot,plate:a.plate,
          cx:r.x+r.width/2,cy:r.y+r.height/2,rx:r.width/2+10,ry:r.height/2+10}
        plates.set(a,p)
      }
      masks.push(p)
    }
    const originY=sea+k*3.62
    for(let i=0;i<rain.length;i++){
      const d=rain[i],v=(t-d.start)/d.life
      if(v<=0||v>=1)continue
      const spread=1-(1-Math.min(1,v*1.54))**2.7
      const rx=x+(d.x-x)*spread+sin(i+7*v)*.29
      const rz=z+(d.z-z)*spread+cos(i+4*v)*.27
      // Half the stream takes a lower arc into the building so the gold
      // falls between the desks, instead of gathering along the roofline.
      const arcHeight=i%4<2?.48+2.18*d.bend:2.87+3.11*d.bend
      const y=originY+(d.y-originY)*v+arcHeight*4*v*(1-v)
      const [sx,sy]=frame.project(rx,y,rz)
      if(masks.some(m=>Math.abs(sx-m.cx)<m.rx&&Math.abs(sy-m.cy)<m.ry))continue
      const size=d.size*ramp(0,.15,v)*ramp(1,.87,v)*Math.min(1.19,Math.max(.8,25/scale))
      if(d.star)glitter(rx,y,rz,size*(1.16+.55*sin(17*v+i)),view.yaw,1.9*v+i,-view.pitch)
      else flecks(rx,y,rz,size,view.yaw,.25+.8*(1-spread)+.34*sin(5*v+i),-view.pitch)
    }
  }
  return {seconds,before,draw,get lens(){return lens},get waiting(){return crown.waiting},close(){crown.close();body.removeFromParent()}}
}
