import * as T from '../../assets/vendor/three.mjs'
import { box, ball, cylinder } from '../geometry.mjs'
import { floorY, DESK, RISE } from '../plan.mjs'
import { stance } from '../skill-art.mjs'
import { clamp, mix, ramp, pulse, role, hand, present, working } from './kit.mjs'
import { couriers, snacks } from './courier.mjs'

const {sin,cos,PI}=Math
const pause = (a,b,t) => ramp(a,a+.24,t)*ramp(b,b-.24,t)
function desk(a) {
  const {x,y,z,yaw}=a.base??a.at
  return new T.Vector3(x+.79*cos(yaw)+.9*sin(yaw),floorY+y+DESK+.4,z+.9*cos(yaw)-.79*sin(yaw))
}
function catchTools(batch,n){
  const thread=batch(n*3,g=>cylinder(g,0,0,0,.023,1,'#edffff'),true)
  const tongue=batch(n,g=>ball(g,0,0,0,.082,.55,.083,'#fb5673'))
  const blade=batch(n,g=>{
    box(g,0,0,0,.095,1,.055,'#d5edff',.02)
    box(g,0,-.35,0,.35,.086,.12,'#efbf45')
  })
  const hammer=batch(n,g=>{
    cylinder(g,0,-.03,0,.066,.92,'#7d4121')
    box(g,0,.38,0,.64,.28,.32,'#607fa1')
    for(const d of [-1,1])box(g,d*.29,.38,0,.084,.31,.34,'#d8fbff')
  })
  return (key,from,to)=>{
    const d=to.clone().sub(from),len=d.length()
    if(len<.1)return
    const tool={paper:tongue,echo:blade,drum:hammer,sonar:hammer,thread:thread}[key]
    if(!tool)return
    const yaw=Math.atan2(d.x,d.z),tilt=Math.acos(clamp(d.y/len))
    for(let i=key==='thread'?-1:0;i<=(key==='thread'?1:0);i++)
      tool(from.x+d.x/2+i*.09,from.y+d.y/2,from.z+d.z/2,1,yaw,0,tilt,len,1)
  }
}

function voice(parent){
  const label=document.createElement('span')
  label.style.cssText='position:absolute;pointer-events:none;white-space:nowrap;color:#14364a;background:#fff8de;border:2px solid #14364a;box-shadow:0 3px 0 #14364a;border-radius:18px 18px 18px 3px;padding:5px 13px;font:bold clamp(14px,1.5vw,22px) system-ui;z-index:8'
  parent.append(label)
  return {
    say(cn,en,x,y,k){
      label.hidden=k<.01
      if(label.hidden)return
      const line=document.documentElement.lang.startsWith('zh')?cn:en
      if(label.textContent!==line)label.textContent=line
      label.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%) rotate(-6deg) scale('+k+')'
    },
    close:()=>label.remove(),
  }
}

export function delivery({kit,move,cast,plan,reduced,pins}){
  const n=cast.length
  const {bird,bag,chute}=couriers(kit.batch,Math.max(n,1))
  const eat=snacks(kit.batch,Math.max(n,1)),catchIt=catchTools(kit.batch,Math.max(n,1))
  const voiceover=voice(pins),rail=plan.edge-.1
  const free=a=>!working(a)&&a.phase==='settled'&&!a.p.paused&&!a.p.offline
  const near=a=>Math.abs(a.z-(a.y<2?plan.depth/2:rail))+(a.y<2?15:0)+Math.abs(a.x)*.06
  const victim=cast.filter(free).sort((a,b)=>near(a)-near(b))[0]
  // Deliver the stolen order last so there is just one courier in the punch line.
  const queue=cast.filter(a=>a!==victim).sort((a,b)=>a.x-b.x)
  const upstairs=queue.filter(a=>a.y>2),downstairs=queue.filter(a=>a.y<=2)
  const flight=[]
  while(downstairs.length||upstairs.length){
    if(downstairs.length)flight.push(downstairs.shift())
    if(upstairs.length)flight.push(upstairs.shift())
  }
  if(victim)flight.push(victim)
  const orders=flight.map((a,i)=>({
    a,key:role(a),food:eat[Math.floor(Math.random()*4)],i,
    release:n===1&&victim?5.6:2.64+3.46*i/Math.max(1,n-1),
  }))
  const perch=new T.Vector3()
  function before(t){
    for(const {a,key,release} of orders){
      if(!present(a)||working(a)){delete a.perk;continue}
      const age=t-release
      const pose=stance(key,'reply',clamp((age-.25)/1.38))
      const bite=pause(1.47,4.84,age)
      if(a===victim && age>1.1 && free(a)){
        const step=ramp(1.28,2.48,age)*ramp(5.62,4.52,age)
        const walk=step>0&&step<1?1:0
        a.perk={turn:1,arm:.72+.25*sin(10*t),pose:step>.02?'stand':'raise',walk,
          hop:.79*pulse(1.18,1.78,age)+.21*pulse(1.78,2.2,age)+.21*pulse(2.2,2.6,age),step}
      }else a.perk={turn:Math.max(pose.turn,bite*.75),arm:Math.max(pose.arm,bite*(.53+.16*sin(7*age))),
        nod:pose.nod+.13*bite*sin(7*age),lean:pose.lean,pose:bite>.1?(a.state==='seated'?'relax':'stand'):undefined}
    }
  }
  function draw(t,{view,w,h,scale,project,ground}){
    if(victim&&(!present(victim)||!free(victim)))move.clear()
    const yaw=view.yaw,small=w<h,ratio=Math.min(1.6,Math.max(1,32/scale))
    const size=Math.min(1.33,w*.147/scale,w*(small?.78:.55)/(Math.min(n,5)*4*scale))
    const ranks=Math.max(3,Math.ceil((n-1)/2))
    voiceover.say('嘎——！','Kraa!',Math.max(77,w*.125),h*.431,pause(.33,2.32,t))
    for(const {a,i,key,food,release} of orders){
      if(!present(a))continue
      const age=t-release, busy=working(a), stolen=a===victim&&free(a)
      const direction=a.x<Math.min(0,plan.stairs.x-4.7)?1:-1
      const step=a.perk?.step??0
      a.perkShift=!!step
      if(step){
        a.anchor.position.x+=direction*(small?1:1.28)*step
        a.anchor.position.z+=Math.min(2.3,Math.max(.5,rail-a.z-.78))*step
        a.anchor.rotation.y=mix(a.anchor.rotation.y,direction*.84,step)
      }
      const origin=busy?desk(a):hand(a)
      const side=a.base?.yaw<0?1:-1
      const reach=busy?0:({thread:1.56,echo:1.16,drum:.89,sonar:.89,paper:1.46,freight:.24}[key]??.18)
      const target=origin.clone()
      if(!busy){
        target.x+=side*reach*.69*cos(yaw)
        target.z-=side*reach*.69*sin(yaw)
        target.y+=.24+reach*.68
      }
      const fly=target.clone()
      fly.y+=3.42*ratio
      // Lay out the incoming flight in camera space. Intersect its rays with a
      // plane above the roof, then let each courier peel off towards a real desk.
      const rank=Math.ceil(i/2),wing=i%2?1:-1,depth=rank/ranks
      const enter=ramp(.27*depth,2.13+.28*depth,t)
      const lead=.573+.034*(t-2)
      const px=w*(lead+wing*.291*depth-(1-enter)*.73)
      const py=h*((small?.87:.86)-depth*(small?.32:.36)+wing*.047*depth-(1-enter)*.3+.019*sin(t*2+i))
      const high=10+1.7*sin(t*1.15)
      const [gx,gz]=ground(px,py+high*scale*cos(view.pitch),view)
      const turnAt=Math.max(2.12,release-1.46)
      const peel=ramp(turnAt,release,t)
      const away=ramp(.08,1.65,age)
      let x=mix(gx,fly.x,peel),z=mix(gz,fly.z,peel)
      let y=mix(high,fly.y,peel)+.23*sin(5*t+i*1.2)+pulse(turnAt,release,t)
      let k=mix(size*(.46+.54*enter)*(1-.39*depth),Math.min(.69*ratio,size*.83),peel)
      const inbound=yaw+(small?.61:1.03)+.1*wing*sin(t*2)
      const course=Math.atan2(fly.x-gx,fly.z-gz)
      const bend=Math.atan2(sin(course-inbound),cos(course-inbound))
      let bank=-.35*Math.sign(bend)*pulse(turnAt,release,t)-.14*(1-enter)
      let heading=inbound+bend*ramp(turnAt-.14,turnAt+.57,t)
      let fold=.54*pulse(release-.48,release+.45,t)
      const drop=ramp(0,1.17,age)
      const item=fly.clone().lerp(target,drop)
      item.y-=(1-drop)*1.03*k
      item.x+=.38*pulse(0,1.17,age)
      if(stolen&&age>=0){
        const swoop=ramp(.1,1.03,age),escape=ramp(1.09,2.72,age)
        const rx=Math.max(-plan.width/2+1.1,Math.min(plan.width/2-1.1,a.x+direction*(small?3.52:3.14)))
        perch.set(rx,(a.y>2?RISE+.96:0)+floorY,a.y>2?rail:plan.depth/2-.64)
        x=mix(fly.x+direction*2.32*pulse(0,1.1,age),perch.x,escape)
        z=mix(fly.z,perch.z,escape)
        k=mix(Math.min(.69*ratio,size*.83),size,escape)*(1+.23*ramp(2.32,2.83,age))
        y=mix(fly.y,target.y+1.24*k,swoop)+1.81*pulse(1.08,2.72,age)
        y=mix(y,perch.y+.57*k,escape)+.11*sin(9*age)*escape
        heading=yaw+direction*1.62*sin(5*age)*pulse(0,1.2,age)+direction*.87*pulse(1.12,2.75,age)-direction*.32*escape
        bank=.4*sin(6*age)*pulse(.02,1.84,age)
        fold=ramp(2.12,2.8,age)*(.87+.13*cos(6*age))
        const steal=ramp(.86,1.12,age)
        item.lerp(new T.Vector3(x+.73*k*direction*escape,y-(1.06-.87*escape)*k,z+.59*k*escape),steal)
        const [sx,sy]=project(x,y+1.04*k,z)
        voiceover.say(age<2.6?'我的外卖！':'嘎！归我了！',age<2.6?'My lunch!':'Mine!',Math.max(84,Math.min(w-84,sx+direction*(small?20:65))),Math.max(52,sy-(small?11:7)),pause(1.2,5.27,age))
        if(!reduced){
          const focus=ramp(6.56,8.62,t)*ramp(11.6,10.45,t)
          const zoom=focus*(small?.63:1.05)
          move.show(w,h,1+zoom,0,(w/2-sx)*zoom,(h/2-sy)*zoom)
        }
        k*=ramp(5.88,5.42,age)
      } else if(age>=0) {
        const sign=i%2?1:-1
        x+=sign*away*(w/scale+3)*cos(yaw)
        z-=sign*away*(w/scale+3)*sin(yaw)
        y+=away*4
        heading+=Math.atan2(sin(yaw+sign*1.48-heading),cos(yaw+sign*1.48-heading))*ramp(.04,.67,age)
        bank-=sign*.48*pulse(0,.99,age)
      }
      if((stolen||age<1.62)&&k>.01)bird(x,y,z,k,heading,bank,t*12+i,fold)
      if(age<0)bag(x,y-1.03*k,z+.12*k,k,heading,.13*sin(t*6+i))
      else if(stolen||age<1.69){
        const open=pause(.01,1.17,age)
        const s=stolen?k:mix(k,ratio,ramp(0,.22,age))*ramp(1.69,1.42,age)
        if(open>.01)chute(...item.toArray(),s*open,yaw,.095*sin(6*t+i))
        if(!busy&&age>.52&&age<1.61){
          if(key==='paper')origin.copy(a.anchor.position).add(new T.Vector3(0,a.height*.74,.31))
          if(!stolen)item.lerp(origin,ramp(1.18,1.62,age)*.87)
          catchIt(key,origin,item)
        }
        const squash=key==='freight'&&!busy?.75*ramp(1.13,1.32,age):0
        bag(...item.toArray(),s,yaw,.1*sin(t*6+i),0,s*(1-squash),s)
      }
      if(!stolen&&age>1.43&&age<5.15){
        const sip=busy?0:.5+.5*sin(7*age)
        const bite=origin.clone()
        if(!busy)bite.lerp(new T.Vector3(a.x+.36*sin(yaw),floorY+a.y+a.height*.74,a.z+.36*cos(yaw)),sip*.78)
        food(...bite.toArray(),1.26*ratio*pause(1.43,5.15,age),yaw,.31*sip)
      }
    }
  }
  return {seconds:12,before,draw,close:voiceover.close}
}
