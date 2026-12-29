import { floorY, DESK } from '../plan.mjs'
import { box, cylinder, ring } from '../geometry.mjs'
import { ramp, pulse, role, hand, working, present } from './kit.mjs'
import { surf, impact } from './surf.mjs'

const {sin,cos,PI}=Math
// Hold the non-typing wrist at the desk while the regular typing clip keeps
// driving the other side. These joints are reset by the rig on each tick.
function brace(a,amount){
  if(!a.p.busy||a.state!=='seated'||!amount||!a.mesh.customRig)return
  const arm=a.mesh.body.getObjectByName('SleeveL')
  const elbow=a.mesh.body.getObjectByName('ElbowL')
  const palm=a.mesh.body.getObjectByName('PawL')
  if(!arm||!elbow||!palm)return
  arm.rotateZ(.28*amount-a.anchor.rotation.z)
  elbow.rotateX(.17*amount)
  palm.rotateX(-.34*amount)
}

function gear(batch,n){
  const disc=batch(n,g=>{
    cylinder(g,0,0,0,.96,.12,'#ec443d',1,32).rotation.x=PI/2
    for(const [r,c] of [[.82,'#fff5da'],[.63,'#e63836'],[.46,'#094c8b']]){
      cylinder(g,0,0,.14-.08*r,r,.06,c,r,32).rotation.x=PI/2
    }
    for(let i=0;i<5;i++){
      const theta=i*2*PI/5
      box(g,.145*sin(theta),.145*cos(theta),.151,.106,.37,.045,'#fff9cb').rotation.z=-theta
    }
  })
  const cloud=batch(n,g=>{
    for(const [r,c] of [[.96,'#14395d'],[.84,'#ffce65'],[.72,'#168799']])
      cylinder(g,0,0,.18-r*.18,r,.072,c,r,10).rotation.x=PI/2
    ring(g,0,0,.113,.53,.046,'#ffde95')
    for(let i=0;i<4;i++){
      const theta=i*PI/2
      box(g,.22*sin(theta),.22*cos(theta),.161,.113,.49,.057,'#fff6da').rotation.z=-theta
    }
  })
  const ward=batch(n,g=>{
    for(const r of [1.1,.94,.65,.31])ring(g,0,0,0,r,.039,'#ffac28')
    for(let i=0;i<12;i++){
      const theta=i*PI/6
      box(g,.8*sin(theta),.8*cos(theta),0,.056,.29,.063,'#fff5a2').rotation.z=-theta
      box(g,.45*sin(theta),.45*cos(theta),0,.73,.033,.062,'#ffd259').rotation.z=-theta
    }
  },true)
  const page=batch(n,g=>{
    box(g,0,0,0,.54,.027,.72,'#fff5db',.01)
    for(let i=0;i<3;i++)box(g,0,.018,-.18+.11*i,.34,.01,.031,'#6a96a4',.004)
  })
  return {disc,cloud,ward,page}
}

export function swell({kit,move,cast,visible,plan,room,reduced,layers,pins}){
  const wave=surf(kit,plan,reduced,visible,pins,layers)
  const props=reduced?null:gear(kit.batch,Math.max(cast.length,plan.desks.length,1))
  const rig=reduced?null:room.rig.swing(kit,layers)
  const crew=cast.map((a,i)=>({a,key:role(a),delay:.03*(i%5)+.25*(a.y>2),sleepy:a.pose==='doze'||a.pose==='game'}))
  const roll=u=>u<=0?0:sin(u*PI)*Math.exp(-.49*u)*ramp(4,3.43,u)
  function before(t){
    if(reduced)return
    for(const {a,key,delay,sleepy} of crew){
      const age=t-impact-delay
      if(age<0||age>4.72||!present(a)||a.skill){delete a.perk;continue}
      const splash=ramp(0,.41,age)*ramp(3.32,1.42,age)
      const shake=pulse(.75,3.5,age)
      if(working(a)){
        a.perk={pose:a.p.busy?'type':undefined,arm:0,lean:-.23*roll(age),nod:.08*splash}
      }else if(key==='paper'){
        a.perk={pose:'cheer',turn:splash,arm:.96*splash,hop:.71*Math.abs(sin(age*5))*splash,nod:.24*sin(7*age)*splash}
      }else if(['orbit','sail','cloud'].includes(key)){
        const hold=ramp(0,.28,age)*ramp(2.11,1.5,age)
        a.perk={turn:hold,arm:.93*hold,lean:-.24*hold,nod:-.15*hold}
      }else{
        a.perk={pose:age<3.5?(a.state==='seated'?'raise':'cheer'):undefined,turn:.71*splash,arm:.86*splash,
          lean:shake*.26*sin(19*age),nod:shake*sin(21*age)*.25,hop:(sleepy?.91:.42)*pulse(.1,.83,age)}
      }
    }
  }
  function draw(t,frame){
    const {view,w,h,scale}=frame
    if(reduced)return wave.draw(t+impact-.15,frame)
    const age=t-impact,angle=.092*roll(age)
    const scaleUp=1+.097*ramp(0,.29,age)*Math.exp(-.49*Math.max(0,age-.18))*ramp(4,3.43,age)*Math.max(w/h,h/w)
    move.show(w,h,scaleUp,angle)
    wave.draw(t,frame)
    const inertia=roll(age-.2)
    rig.draw(inertia)
    if(age<0)return
    const occupied=new Set()
    for(const a of visible)if(present(a))occupied.add(a.at)
    room.slide(-1.21*inertia,occupied)
    for(const [i,s] of plan.desks.entries()){
      const fly=pulse(.08+i%3*.1,2.21+i%3*.2,age)
      const side=-.49+.58*inertia
      const k=ramp(0,.28,age)*ramp(4.88,4.25,age)
      props.page(s.x+.8*sin(s.yaw)+side*cos(s.yaw),s.y+floorY+DESK+.046+1.84*fly,
        s.z+.8*cos(s.yaw)-side*sin(s.yaw),k,s.yaw+2.7*fly,-1.7*inertia,.84*fly)
    }
    for(const {a,key,delay} of crew){
      if(!present(a))continue
      const u=age-delay
      brace(a,ramp(0,.33,u)*ramp(3.71,2.21,u))
      const k=ramp(-.02,.26,u)*ramp(2.03,1.53,u)
      if(!working(a)&&k>.01&&['orbit','sail','cloud'].includes(key)){
        const point=hand(a)
        const ward=key==='orbit'
        const guard=ward?props.ward:key==='cloud'?props.cloud:props.disc
        const side=a.base?.yaw<0?1:-1
        const reach=ward?.97:1.18
        guard(a.x+side*reach*cos(view.yaw),point.y+.37,a.z+.7-side*reach*sin(view.yaw),k*Math.max(.75,22/scale),view.yaw-.13,ward?u*2.15:.24,-.54)
      }
      if(u<.38||u>3.2||working(a))continue
      for(let j=0;j<10;j++){
        const q=(u*1.59+j*.2)%1,phi=j*2.4
        const r=.084*(1-q)*pulse(.37,3.22,u)
        const put=j%2?wave.drops:wave.splash
        put(a.x+(q*1.84+.37)*cos(phi),floorY+a.y+a.height*.7+sin(q*PI)*1.36-q*.91,
          a.z+(q*1.62+.43)*sin(phi),r,0,phi,0,r*2,r)
      }
    }
  }
  return {seconds:reduced?2.35:8,get waiting(){return reduced&&wave.waiting},before,draw,close(){
    if(rig){room.slide(0);rig.close()}
    wave.close()
  }}
}
