// Shared by the actual desk and the plinth. The arm comes from the original
// summoning rig. Each object has its own rhythm, path and release point.
import * as T from '../assets/vendor/three.mjs'
import { gesture, smooth, clamp, poseAt, instrumentFX } from './bay-motion.mjs'
import { seconds } from './event-cues.mjs'

const pi=Math.PI, tau=2*pi, wave=t=>Math.sin(pi*clamp(t))
const pulse=(u,a,b)=>wave((u-a)/(b-a))
const beats={
  thread:[.28,.21,1.1,'#236cb1'],drum:[.43,.32,1,'#2f80cf'],orbit:[.36,.13,.62,'#d59732'],
  ember:[.32,.14,.9,'#00bcca'],claw:[.41,.09,.64,'#bd8242'],sonar:[.33,.18,.74,'#007fab'],
  freight:[.49,.27,.78,'#539453'],sail:[.36,.19,.92,'#2e5ca5'],cloud:[.34,.14,.68,'#589fd7'],
  ink:[.38,.12,.83,'#49448b'],echo:[.3,.15,.79,'#b72242'],bubble:[.39,.17,.59,'#139fb4'],
  paper:[.34,.14,.76,'#388556'],other:[.34,.1,.68,'#078576']
}
const profile=key=>beats[key]||beats.other
export const sideOf=key=>['thread','drum','sonar','ember','claw','echo','freight','cloud','ink'].includes(key)?-1:1
export function stance(key,kind,u) {
  const [hit,lift,reach]=profile(key)
  const catchIt=kind==='reply', pass=kind==='pass', ask=kind==='ask'
  const thrust=catchIt?.67:pass?.34:ask?.46:hit
  const body=smooth(u,0,.18)*(1-smooth(u,.79,1))
  const hitNow=pulse(u,thrust-.18,thrust+.18)
  const g=gesture(key,catchIt?4.8+2.24*u:Math.max(0,.83+(u-thrust)*3))
  const tap=pulse(u,.63,.85), bounce=pulse(u,hit,hit+.32)
  const arm=body*(.42*g.arm+reach*(ask?.84:pass?.4+.45*hitNow:catchIt?.83-.48*smooth(u,.56,.77):.42+.45*hitNow))
  return {turn:body,arm:Math.min(1.13,arm),smash:body*(g.smash||0)*(ask?.28:1),quip:Math.max(g.quip||0,key==='echo'?tap:0),
    nod:(g.nod||0)*body+(catchIt?.32*tap-.13*pulse(u,.47,.66):ask?-.17*body:pass?.13*hitNow:-.14*bounce),
    lean:body*(catchIt?-.12*hitNow:pass?.15*hitNow:ask?-.09:.13*Math.sin(tau*u)),
    hop:kind==='done'?lift*(bounce+(key==='drum'?.48*pulse(u,.75,.94):0)):0}
}
function stationery(kind){
  const pad=document.createElement('canvas')
  pad.width=320;pad.height=244
  const c=pad.getContext('2d'),ask=kind==='ask',reply=kind==='reply'
  c.lineJoin=c.lineCap='round'
  const ink=ask?'#954514':'#11536a'
  function outline(x,y,w,h,r,fill,stroke){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
    if(stroke){c.strokeStyle=stroke;c.lineWidth=10;c.stroke()}
  }
  outline(9,16,302,217,27,ask?'#fff8de':'#fafffc',ink)
  if(ask){
    outline(36,48,98,152,22,'#ffb550')
    c.fillStyle='#673615';c.font='bold 114px Arial';c.textAlign='center';c.fillText('?',85,165)
    for(const [i,w] of [118,89,106].entries())outline(157,69+i*49,w,16,8,'#a75a23')
  }else{
    c.strokeStyle=ink;c.lineWidth=10
    c.beginPath();c.moveTo(12,46);c.lineTo(160,151);c.lineTo(308,46);c.stroke()
    c.beginPath();c.moveTo(23,218);c.lineTo(114,126);c.moveTo(204,126);c.lineTo(297,218);c.stroke()
    c.fillStyle='#008974';c.beginPath();c.arc(160,137,reply?64:26,0,tau);c.fill()
    if(reply){
      c.strokeStyle='#fff';c.lineWidth=16;c.beginPath();c.moveTo(126,136);c.lineTo(152,162);c.lineTo(196,113);c.stroke()
    }
  }
  const map=new T.CanvasTexture(pad)
  map.colorSpace=T.SRGBColorSpace
  return map
}
const star=(n=5,cut=.43)=>Array.from({length:2*n},(_,i)=>{
  const a=i*pi/n,r=i%2?cut:1
  return [r*Math.sin(a),r*Math.cos(a)]
})
function polygon(points){
  const shape=new T.Shape()
  shape.moveTo(...points[0])
  for (const p of points.slice(1))shape.lineTo(...p)
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:false})
}
export function flourish(scene,key,kind,exhibit=false){
  const group=new T.Group(),icon=new T.Group(),parts=[]
  group.name='event-skill'
  group.add(icon);scene.add(group)
  const [,lift,,ink]=profile(key),milk='#fffded',gold='#ffe48c'
  const done=kind==='done',ask=kind==='ask',pass=kind==='pass',back=kind==='reply'
  function part(parent,geo,color,x=0,y=0,z=0,solid=false){
    const m=new T.Mesh(geo,solid?new T.MeshStandardMaterial({color,roughness:.34,metalness:.25}):
      new T.MeshBasicMaterial({color,side:2,toneMapped:false,transparent:true,depthWrite:false}))
    parent.add(m);parts.push(m);m.position.set(x,y,z)
    if(!solid){m.material.depthTest=exhibit;m.renderOrder=22+Math.round(z*20)}
    return m
  }
  const ring=(r,c,z=0,t=.024,a=tau)=>part(icon,new T.TorusGeometry(r,t,6,46,a),c,0,0,z)
  const ball=(x,y,r,c,z=0)=>part(icon,new T.SphereGeometry(r,15,11),c,x,y,z,true)
  const stamp=(shape,size,c,z=0,x=0,y=0)=>{
    const obj=part(icon,polygon(shape),c,x,y,z)
    obj.scale.set(size,size,1);return obj
  }
  const box=(x,y,z,w,h,d,c)=>part(icon,new T.BoxGeometry(w,h,d),c,x,y,z,true)
  let animate=()=>{}
  switch(key){
    case 'thread':{
      for(let i=0;i<8;i++){
        const spoke=part(icon,new T.BoxGeometry(.018,1.12,.014),milk)
        spoke.rotation.z=i*pi/8
      }
      for(const r of [.21,.36,.49])part(icon,new T.TorusGeometry(r,.016,4,8),milk)
      ring(.19,'#203669',.03,.047);ring(.136,'#e83d46',.065,.045)
      stamp(star(4,.28),.118,milk,.085)
      break
    }
    case 'drum':{
      const bolt=[[.07,.55],[-.32,-.07],[-.052,-.03],[-.2,-.56],[.36,.1],[.07,.064],[.26,.55]]
      stamp(bolt,1.1,'#2363af');stamp(bolt,.91,milk,.05)
      const arc=ring(.456,'#6fe5ff',-.04,.032,pi*1.46)
      animate=u=>arc.rotation.z=u*tau*1.4
      break
    }
    case 'orbit':{
      ring(.51,'#a5622a',0,.036);ring(.49,gold,.023);ring(.348,gold,.06,.018)
      const rims=[0,1].map(i=>ring(.453,i?milk:gold,.04,.013))
      for(let i=0;i<12;i++)stamp(star(4),i%3?.032:.069,milk,.06,.42*Math.sin(i*pi/6),.42*Math.cos(i*pi/6))
      animate=u=>rims.forEach((r,i)=>r.rotation.set(.75*Math.cos(u*tau),.92*i,u*5+i*1.9))
      break
    }
    case 'ember':{
      stamp(star(3,1),.48,'#174761').rotation.z=pi
      for(const [i,k] of [1,.68].entries())stamp([[0,-.39],[-.401,.266],[.401,.266]],k,i?milk:'#20dbeb',.044+i*.05)
      const halo=ring(.497,'#6afffc',.073,.024,pi*1.58)
      animate=u=>halo.rotation.z=u*8
      break
    }
    case 'claw':{
      for(let i=0;i<6;i++)box(0,0,0,.128,.91,.13,'#b77e49').rotation.z=i*pi/6
      ring(.288,'#ffe89b',.1,.109)
      stamp(star(3,.87),.203,'#2c5162',.12);stamp(star(3,.87),.11,'#dfffec',.17)
      break
    }
    case 'sonar':{
      const arcs=[]
      for(const s of [0,pi])for(let i=1;i<=3;i++) {
        const b=ring(i*.173,i%2?'#178dba':'#b0ffff',.02,.035,1.91)
        b.rotation.z=s-.95;arcs.push(b)
      }
      ball(0,0,.123,'#32cef2')
      animate=u=>arcs.forEach((p,i)=>p.scale.setScalar(.86+.18*Math.cos(13*u-i%3*1.2)))
      break
    }
    case 'freight':{
      box(0,0,0,.68,.57,.52,'#c59057');box(0,0,0,.13,.58,.539,'#fff3bc')
      box(0,.21,0,.71,.19,.54,'#e2c084')
      box(.17,-.09,.27,.19,.14,.014,'#effff0')
      animate=u=>icon.rotation.y=.68*Math.sin(tau*u)
      break
    }
    case 'sail':{
      for(const [i,c] of ['#b62742',milk,'#d83d47','#093e87'].entries())stamp(star(20,1),.485-.084*i,c,.064*i)
      stamp(star(),.216,milk,.26)
      break
    }
    case 'cloud':{
      for(const [x,y,r] of [[-.28,0,.224],[0,.11,.32],[.29,.03,.199],[.07,-.06,.234]])ball(x,y,r,'#effcff')
      stamp(star(4),.145,gold,.325,.16,-.08)
      break
    }
    case 'ink':{
      const marks=[]
      for(let i=0;i<11;i++){
        const a=i*.527
        marks.push(ball(.35*Math.cos(a),.34*Math.sin(a),.05+.013*i,i%2?'#5863cc':'#28427f'))
      }
      stamp(star(4,.25),.214,'#80ffce',.1)
      animate=u=>marks.forEach((o,i)=>o.scale.setScalar(.78+.32*Math.cos(i*.67+u*11)))
      break
    }
    case 'echo':{
      for(const dir of [-1,1]){
        const blade=new T.Group();icon.add(blade)
        const edge=box(0,.132,0,.102,.81,.048,'#eaf9ff')
        const grip=box(0,-.36,0,.099,.293,.062,'#491e35')
        const guard=box(0,-.22,0,.261,.061,.073,'#b12441')
        blade.add(edge,grip,guard);blade.rotation.z=dir*.78
      }
      stamp(star(4,.17),.172,milk,.09)
      break
    }
    case 'bubble':{
      for(const [x,y,r] of [[0,0,.299],[.328,.289,.163],[-.311,.195,.122],[-.25,-.31,.091]]){
        const b=ring(r,'#16c7cd',0,.028);b.position.set(x,y,0)
        const l=ring(r*.73,milk,.02,.025,1.25);l.position.set(x,y,.025);l.rotation.z=1.44
      }
      break
    }
    case 'paper':{
      stamp([[-.59,.27],[.24,.067],[-.103,-.23]],1,'#3c9c74')
      stamp([[-.15,-.129],[-.37,.492],[.17,.06]],1,milk,.05)
      stamp([[-.12,-.23],[.256,.104],[.413,.37],[.554,.268],[.395,.262],[.295,-.126]],1,'#a9d879',.08)
      const wing=stamp([[-.13,-.17],[.2,.07],[.03,.51]],1,'#edfdd6',.14)
      animate=u=>wing.rotation.x=1.04*Math.sin(16*u)
      break
    }
    default:stamp(star(),.38,'#3ac9a4')
  }
  const paper=done?null:part(group,new T.PlaneGeometry(.93,.71),'white')
  if(paper){
    paper.material.map=stationery(kind);paper.renderOrder=50
    paper.material.depthTest=false
  }
  const glints=Array.from({length:done?8:5},(_,i)=>{
    const m=part(group,polygon(star(4,.29)),[ink,milk,gold][i%3])
    m.renderOrder=41
    return m
  })
  // Existing silk, spray, smoke, ink, stars and hammer rings follow the new path.
  // The truck's rig-specific cargo socket has no equivalent on the owner.
  const fx=key==='freight'||!beats[key]?null:instrumentFX(scene,key)
  const end=new T.Vector3(),target=new T.Vector3(),point=new T.Vector3(),state={}
  const trail=pass?Array.from({length:8},()=>part(group,new T.SphereGeometry(.06,7,5),ink)):null
  function frame(u,origin,aim,yaw,sign,scale=1){
    const t=seconds*u,s=Math.sin(yaw),c=Math.cos(yaw)
    const fire=smooth(u,.09,.38),gone=smooth(u,.78,.977)
    const q=pass?smooth(u,.23,.79):back?1-smooth(u,.16,.72):fire
    const motion=poseAt(state,key,back,back?1-q:q,t,sign)
    const arc=pass?Math.min(2.5,.36*origin.distanceTo(aim)):.18+lift
    const progress=pass?q:clamp(q+.16*(motion.travel-q))
    end.copy(aim)
    const along=(p,f)=>{
      p.lerpVectors(origin,end,f)
      p.y+=wave(f)*arc+scale*motion.rise*.29
      return p
    }
    along(point,progress)
    if(pass&&exhibit){
      const w=wave(progress)**2
      point.x*=1-w
      point.y+=(1.27-point.y)*w
    }
    if(done||ask){
      point.y+=scale*((done?.2:.065)*Math.sin((u-.23)*tau)+.088*motion.side)
      point.x+=c*scale*sign*(done?.21:.065)*Math.sin(tau*u)
      point.z-=s*scale*sign*(done?.21:.065)*Math.sin(tau*u)
    }
    if(done){
      // Keep the weight of a hammer, the swing of a thread and the drift of a
      // bubble even when the actor is too small to read a facial expression.
      const phase=clamp((u-.19)/.73),sweep=wave(phase)
      const y={
        drum:.24*Math.abs(Math.sin(phase*pi*2))-.16, thread:-.24*Math.cos(phase*tau),
        orbit:.15*Math.sin(phase*4*pi), freight:-.53+.55*Math.abs(Math.cos(phase*2.5*pi)),
        sail:.29*Math.sin(phase*tau), cloud:.41*phase, sonar:.19*Math.cos(phase*3*pi),
        ink:.32*Math.sin(phase*tau), echo:.24*Math.abs(Math.sin(phase*tau)),
        ember:.48*phase-.26, claw:.08*Math.round(Math.sin(phase*4*pi)),
        bubble:.55*phase-.31,paper:.24*Math.cos(phase*3*pi)
      }[key]||0
      point.y+=scale*sweep*y
    }
    const open=smooth(u,.045,.25)*(1-gone)
    const size=scale*open
    icon.position.copy(point)
    icon.rotation.set(.09,yaw,sign*(motion.roll*.28+.13*Math.sin(t*4)),'YXZ')
    const fullTurn=['sail','claw','ink','orbit','thread'].includes(key)
    if(fullTurn)icon.rotation.z+=sign*(back?-1:1)*tau*(done?u:progress)*.91
    icon.scale.setScalar(Math.max(.001,size*(done?1.08:pass?.81:ask?1:.82)))
    animate(u)
    if(paper){
      const above=key==='orbit' || key==='thread'
      const k=(pass?smooth(u,.15,.31):ask?smooth(u,.18,.39):smooth(u,.03,.17))*(1-smooth(u,back?.67:.84,back?.85:.98))
      paper.scale.setScalar(Math.max(.001,k*scale*(ask?.86:pass?.65:.76)))
      paper.position.copy(point)
      paper.position.y+=size*(above?.015:pass?.16:ask?.34:.31)
      paper.position.x+=s*scale*.44;paper.position.z+=c*scale*.44
      paper.rotation.set(0,yaw,sign*(ask?-.12+.04*Math.sin(10*u):back?.23*q:.31*Math.sin(6.28*q)),'YXZ')
    }
    glints.forEach((star,i)=>{
      const phase=done?clamp((u-.21-i%3*.034)/.67):clamp((u-(back?.48:.18)-i*.024)/.46)
      const angle=i*tau/glints.length+u*.84
      const z=scale*(.39+phase*(done?.64:.42)),x=Math.cos(angle)*z
      star.position.set(point.x+c*x,point.y+Math.sin(angle)*z+.07,point.z-s*x+.09)
      star.rotation.set(0,yaw,angle*1.3,'YXZ')
      star.scale.setScalar(.001+size*wave(phase)*(i%2?.12:.079))
    })
    trail?.forEach((dot,i)=>{
      along(dot.position,Math.max(0,q-.038*(i+1)))
      dot.scale.setScalar(.001+size*(1-i*.1)*wave(q))
    })
    target.copy(point);target.y-=.39*scale
    motion.thread=key==='thread'?open:0
    fx?.draw(origin,point,motion,yaw,t,back,back?1-progress:progress,target,false,target)
  }
  return {frame,dispose(){
    fx?.dispose()
    group.removeFromParent()
    for(const p of parts){p.geometry.dispose();p.material.map?.dispose();p.material.dispose()}
  }}
}
