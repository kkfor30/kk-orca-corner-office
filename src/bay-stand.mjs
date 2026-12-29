import { catalog } from './tokens/catalog.mjs'
import { geometry } from './tokens/models.mjs'
// A second camera on the same WebGL context. No screen capture or sprite layers.
import * as T from '../assets/vendor/three.mjs'
import { model } from './models.mjs'
import { theatre,cue,gesture,duration } from './summoning.mjs'
import { flourish,stance } from './skill-art.mjs'
import { seconds } from './event-cues.mjs'
import { smooth,clamp } from './bay-motion.mjs'

// Every pair on show comes from the figure packs: names, captions, colors and the motion.
export function lineup(manifest){
  const casts={},find=id=>manifest.models.find(m=>m.id===id)
  for(const [key,s] of Object.entries(manifest.skills)){
    const helper=find(s.helper)
    casts[key]={...s.stage,motion:s.motion,actor:{zh:s.actor,en:s.actorEn},name:{zh:helper.name,en:helper.en},title:{zh:s.action,en:s.actionEn},steps:s.steps}
  }
  for(const s of manifest.solos??[]){
    casts[s.key]={...s.stage,motion:'',solo:s.lead,actor:s.actor,name:s.name,title:{zh:'模型伙伴',en:'Model pet'},
      steps:{zh:['醒来','走一走','专注','打招呼','休息'],en:['Wakes up','A short walk','Focused','Says hello','Rests']}}
  }
  const stage=Object.values(manifest.skills)[0].stage
  function single(id,actor,name,token){
    casts[id]={...stage,solo:id,token,actor,name,motion:'',title:name,
      steps:{zh:['亮相','出发','工作','返回','休息'],en:['Ready','Go','Work','Return','Rest']}}
  }
  for(const m of manifest.models){
    if(m.junior || casts[m.id])continue
    const category=m.collection==='moe' ? {zh:'模型萌娘',en:'Moe'}
      : m.personal ? {zh:'我的形象',en:'Custom'}
      : m.pack==='roles' ? {zh:'通用岗位',en:'Role'} : null
    if(category)single(m.id,{zh:m.name,en:m.en??m.name},category)
  }
  for(const [id,item] of catalog)single('token-'+id,{zh:item.name,en:item.en},{zh:'助手小人',en:'Helper figure'},id)
  return casts
}
const tau=Math.PI*2
function environment(source,c){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.05,35)
  const role=c.motion,textures=[],mats=[],geom=[]
  scene.environment=source.environment
  scene.environmentIntensity=.61
  const texture=(size,paint)=>{
    const el=document.createElement('canvas');el.width=el.height=size
    paint(el.getContext('2d'),size)
    const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace
    textures.push(t);return t
  }
  // Soft cyclorama with a single illuminated pool. No images of the room are baked into this view.
  scene.background=texture(1024,(g,n)=>{
    const wash=g.createRadialGradient(n*.5,n*.42,n*.04,n*.5,n*.43,n*.75)
    wash.addColorStop(0,c.glow);wash.addColorStop(.46,c.floor);wash.addColorStop(1,c.paper)
    g.fillStyle=wash;g.fillRect(0,0,n,n)
    const gradient=g.createLinearGradient(0,.34*n,0,.85*n)
    gradient.addColorStop(0,'#ffffff00');gradient.addColorStop(.72,'#fffdf446');gradient.addColorStop(1,'#ffffff00')
    g.fillStyle=gradient;g.fillRect(0,0,n,n)
  })
  const light=(color,power,x,y,z)=>{
    const l=new T.DirectionalLight(color,power);scene.add(l);l.position.set(x,y,z);return l
  }
  scene.add(new T.HemisphereLight(0xfff6e7,0xc0d3e9,.71))
  const key=light(0xffefd8,2.24,-4,7,4)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-3.55,right:3.55,top:3.6,bottom:-3.6,near:.4,far:17})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.014;key.shadow.bias=-.00032;key.shadow.radius=4
  light(0xffefd3,1.61,1.3,3,-5)
  light(0xc8e7ff,.66,4,1.68,2.5)
  const item=(geometry,material,x,y,z)=>{
    geom.push(geometry);mats.push(material)
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);scene.add(m);return m
  }
  const layer=(top,bottom,depth,y,color,metal=.08)=>{
    const g=new T.CylinderGeometry(top,bottom,depth,112,1)
    const m=item(g,new T.MeshStandardMaterial({color,metalness:metal,roughness:.48}),0,y,0)
    m.receiveShadow=true
    return m
  }
  // Enamel lozenge with turned metal trim, silicone feet and a family-specific inlay.
  const puck=(a,b,d,y,color,metal)=>{const m=layer(a,b,d,y,color,metal);m.scale.z=.736;return m}
  puck(1.98,1.92,.079,-.212,c.ink)
  puck(2.04,1.98,.12,-.139,c.ink,.19)
  puck(2.033,2.051,.02,-.071,c.rim,.61)
  puck(2.027,2.033,.039,-.044,c.ink)
  puck(1.99,2.027,.026,-.014,c.floor)
  const faceMap=texture(1024,(g,n)=>{
    g.fillStyle=c.floor;g.fillRect(0,0,n,n)
    g.translate(512,512)
    g.strokeStyle=c.ink;g.globalAlpha=.21
    g.lineWidth=2
    for(const size of [470,463]){
      g.beginPath();g.arc(0,0,size,0,tau);g.stroke()
    }
    for(let i=0;i<64;i++){
      g.rotate(tau/64)
      g.fillStyle=c.ink;g.fillRect(-1.35,448,2.7,i%4?6:13)
    }
    g.globalAlpha=.12;g.lineWidth=2.7
    if(role==='thread'){
      for(const side of [-1,1])for(const front of [-1,1]){
        g.beginPath();g.moveTo(side*290,front*114);g.lineTo(side*290,front*196);g.lineTo(side*225,front*196);g.stroke()
      }
    }else if(role==='drum'){
      for(let k=1;k<=3;k++){
        g.beginPath();g.ellipse(215,0,k*61,k*76,0,0,tau);g.stroke()
      }
    }else{
      for(let i=0;i<3;i++){
        g.beginPath();g.ellipse(0,0,373,168,i*.7-.7,0,tau);g.stroke()
      }
    }
  })
  const face=layer(1.991,1.992,.007,-.003,'#ffffff')
  face.material.map=faceMap;face.scale.z=.736
  const shade=texture(128,(g,n)=>{
    const radial=g.createRadialGradient(64,64,4,64,64,63)
    radial.addColorStop(0,'#ffffff');radial.addColorStop(.55,'#ffffff9f');radial.addColorStop(1,'#ffffff00')
    g.fillStyle=radial;g.fillRect(0,0,n,n)
  })
  const shadow=(w,d,k,y=.006)=>{
    const s=item(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shade,transparent:true,opacity:k,depthWrite:false,color:0x192738,toneMapped:false}),0,y,0)
    s.rotation.x=-Math.PI/2;return s
  }
  shadow(5.15,3.83,.42,-.258).position.x=.11
  shadow(4.63,3.33,.38,-.257)
  const lead=shadow(1.79,1.38,.36),pet=shadow(1.18,.89,.29)
  const offset=c.solo?0:['thread','drum','sonar','ember','claw','echo','freight','cloud','ink'].includes(role)?-1:1
  lead.position.set(-offset*.68,.008,0)
  const mark=item(new T.TorusGeometry(.061,.014,6,28),new T.MeshStandardMaterial({color:c.rim,metalness:.61,roughness:.36}),0,-.138,1.49)
  mark.rotation.x=-.28
  const cameraAt=(w,h,angle,tilt,zoom,open)=>{
    const short=h<525,wide=w>=960&&h>=680
    const pageScale=Math.min((w-(w<550?12:64))/(w<550?4.16:4.36),(h-(short?190:330))/3.21)*zoom
    const px=Math.max(28,pageScale)
    const high=role==='ink'?1.224:role==='bubble'?.889:1.091
    const centreX=-offset*.23*(1-open)
    const centreY=high-Math.min(1.14,(wide?14:short?46:108)/px)
    camera.position.set(centreX+Math.sin(angle)*Math.cos(tilt)*12,centreY+Math.sin(tilt)*12,Math.cos(angle)*Math.cos(tilt)*12)
    camera.lookAt(centreX,centreY,0)
    Object.assign(camera,{left:-w/2/px,right:w/2/px,top:h/2/px,bottom:-h/2/px})
    if(wide){camera.left-=175/px;camera.right-=175/px}
    camera.updateProjectionMatrix()
  }
  return {scene,camera,offset,pet,cameraAt,dispose(){
    for(const m of mats)m.dispose()
    for(const g of geom)g.dispose()
    for(const map of textures)map.dispose()
    key.shadow.dispose()
    scene.environment=null;scene.background=null
  }}
}

function tokenFigure(id){
  const mesh=new T.Mesh(geometry(id,false),new T.MeshStandardMaterial({vertexColors:true,roughness:.32}))
  mesh.castShadow=mesh.receiveShadow=true
  const body=new T.Group()
  body.add(mesh)
  const box=new T.Box3().setFromObject(mesh)
  mesh.position.y=-box.min.y
  return {body,file:true,detail(){},tick(){},dispose(){mesh.geometry.dispose();mesh.material.dispose()}}
}

export function plinth(renderer,source,manifest,casts,invalidate,describe,still=()=>false){
  let exposure=.89
  let cast=null,id=0,time=0,angle=0,tilt=.184,zoom=1,paused=false,dirty=false
  function drop(){
    if(!cast)return
    cast.effect?.dispose()
    cast.partner?.dispose()
    const {main,helper,player,env}=cast
    cast=null
    main.dispose();helper?.dispose();player?.dispose();env.dispose()
    renderer.shadowMap.needsUpdate=true
  }
  const origin=new T.Vector3(),target=new T.Vector3()
  function close(){++id;drop();paused=false;invalidate()}
  function change(){dirty=true;invalidate()}
  async function open(role,classic=false){
    const ticket=++id
    const solo=casts[role]?.solo
    const skill=manifest.skills[role]
    if(!casts[role]||(!solo&&!skill))return false
    const keys=solo?[solo]:[classic?skill.classic??skill.lead:skill.lead,classic?skill.legacyHelper??skill.helper:skill.helper]
    const token=casts[role].token
    const specs=token?[{token}]:keys.map(key=>manifest.models.find(m=>m.id===key))
    if(specs.some(o=>!o))return false
    const parts=await Promise.allSettled(specs.map(spec=>token?tokenFigure(token):model(spec,manifest)))
    if(ticket!==id||parts.some(p=>p.status!=='fulfilled'||!p.value?.file)){
      for(const p of parts)p.value?.dispose()
      return false
    }
    const [main,helper]=parts.map(p=>p.value)
    drop()
    const env=environment(source,casts[role])
    for(const m of [main,helper].filter(Boolean)){m.detail(800);env.scene.add(m.body)}
    main.body.position.set(-env.offset*.68,.002,0)
    const player=helper?theatre(env.scene,casts[role].motion,helper):null
    if(solo){env.pet.visible=false;main.body.scale.setScalar(token?1.12:specs[0].pack==='roles'?.84:specs[0].gait==='soar'?1.16:1.354)}
    cast={key:role,role:casts[role].motion,main,helper,player,env,classic}
    time=0;angle=0;tilt=.184;zoom=1;paused=false
    change();return true
  }
  function length(){return cast?.action?seconds:duration}
  async function action(kind){
    const current=cast
    if(!current?.helper)return
    current.action=kind
    current.effect?.dispose();current.effect=null
    current.helper.body.visible=!kind
    current.env.pet.visible=!kind
    if(current.partner)current.partner.body.visible=kind==='pass'
    current.main.body.position.y=.002
    time=kind&&still()?seconds*.49:0
    paused=!!kind&&still()
    if(kind){
      // Hide any trails left by the original pair, including a paused silk line.
      current.player?.dispose();current.player=null
      if(!still())current.effect=flourish(current.env.scene,current.role,kind,true)
      if(kind==='pass'&&!current.partner&&!current.loading){
        const pair=Object.values(manifest.skills)
        const peerSpec=pair.find(s=>s.motion===(current.role==='orbit'?'thread':'orbit'))??pair.find(s=>s.motion!==current.role)??pair[0]
        const id=peerSpec.lead
        current.peerMotion=peerSpec.motion
        current.loading=true
        const peer=await model(manifest.models.find(s=>s.id===id),manifest).catch(()=>null)
        if(cast!==current){peer?.dispose();return}
        current.loading=false
        if(peer){
          current.partner=peer
          peer.detail(800)
          current.env.scene.add(peer.body)
          peer.body.visible=current.action==='pass'
        }
      }
    }else current.player??=theatre(current.env.scene,current.role,current.helper)
    change()
  }
  function demonstration({role,main,partner,peerMotion,env,effect,action},dt,w,h){
    const u=time/seconds,sign=env.offset,a=stance(role,action,u)
    const pose=(mesh,k,dir,move,side)=>{
      mesh.body.rotation.set(move.lean*.36,dir*(.093+.22*move.turn),-dir*move.lean,'YXZ')
      mesh.body.position.set(side,.002+move.hop,0)
      mesh.tick(time,dirty?.22:dt,{pose:'stand',mirror:k==='bud',signal:move.arm,quip:move.quip,smash:move.smash,look:dir*.19*move.turn,nod:move.nod})
      mesh.trim?.badge(1)
      mesh.trim?.spin(4*Math.PI*u)
    }
    const pair=action==='pass'
    pose(main,role,sign,a,-sign*(pair?1.06:.68))
    ;(main.trim?.anchor??main.emitter).getWorldPosition(origin)
    target.set(sign*.79,role==='bubble'?1.19:1.46,.14)
    if(pair&&partner){
      const buddy=peerMotion
      pose(partner,buddy,-sign,stance(buddy,'reply',u),sign*1.06)
      ;(partner.trim?.anchor??partner.emitter).getWorldPosition(target)
    }
    if(!still())effect?.frame(u,origin,target,0,sign)
    env.cameraAt(w,h,angle,tilt,zoom*(pair?.94:1),1)
  }
  function tick(dt,w,h){
    if(!cast)return
    const {key,role,main,helper,player,env}=cast
    env.scene.environment=source.environment
    const sign=env.offset
    if(!paused)time=(time+dt)%length()
    const beat=cue(role,time),fraction=beat.back?1-beat.u:beat.u
    if(cast.action)demonstration(cast,dt,w,h)
    else if(helper)couple(cast,sign,beat,fraction,dt,w,h)
    else{
      const d=smooth(time,.4,1.17)*(1-smooth(time,1.94,2.52))
      const phase=beat.stage
      main.body.rotation.y=.33*Math.sin(time*tau/duration)+.29*d
      main.body.rotation.z=.037*Math.sin(time*2.6)
      main.body.position.x=.18*Math.sin(time*2.39)*d
      main.tick(time,dirty?.19:dt,{pose:phase==='work'?'type':phase==='rest'?'doze':phase==='return'?'talk':'stand',walk:d,distance:d*dt*1.3,look:.24*Math.sin(time*2.5),nod:.048*Math.cos(time*3.3)})
      env.cameraAt(w,h,angle,tilt,zoom*1.025,1)
    }
    const previous=renderer.toneMappingExposure
    renderer.toneMappingExposure=exposure
    renderer.shadowMap.needsUpdate=true
    try{renderer.render(env.scene,env.camera)}finally{renderer.toneMappingExposure=previous}
    dirty=false
    describe(key,time,cast.action||beat.stage,paused)
  }
  function couple({role,main,helper,player,env},sign,beat,fraction,dt,w,h){
    const sig=gesture(role,time)
    const away=smooth(fraction,0,.165)
    const spiral=role==='drum'?.106*bounce(time):0
    main.body.rotation.set(spiral,sign*(.08+.14*sig.turn+.05*Math.sin(time*2.4)),sign*(.035*Math.cos(time*1.85)+.027*sig.arm),'YXZ')
    main.tick(time,dirty?.19:dt,{pose:'stand',mirror:role==='paper',signal:sig.arm,quip:sig.quip,smash:sig.smash,look:sign*(.095+.123*sig.turn),nod:sig.nod+(role==='thread'?.013:.086)*sig.turn})
    main.trim?.badge(1-away)
    main.trim?.spin(6*Math.PI*fraction)
    const shoulder=main.trim?.anchor??main.emitter
    shoulder.getWorldPosition(origin)
    target.set(sign*(role==='thread'?1.03:role==='freight'?1.124:1.0),role==='thread'?.01:.006,role==='thread'?.287:.18)
    const motion=player.frame(time,dirty?.15:dt,origin,target,sign,0,1.05)
    env.pet.position.set(helper.body.position.x,.008,helper.body.position.z)
    env.pet.material.opacity=.32*motion.size*clamp(1-motion.rise*.94)*clamp((motion.fall??motion.travel)*1.5)
    env.pet.scale.setScalar(1+.33*motion.rise)
    const reveal=smooth(time,.28,1.69)*(1-smooth(time,duration-1.69,duration-.21))
    env.cameraAt(w,h,angle+.026*Math.sin(tau*time/duration),tilt,zoom,reveal)
  }
  function bounce(t){return Math.max(0,Math.sin((t-.71)*12))*(1-smooth(t,.84,1.36))*smooth(t,.65,.84)}
  return {open,close,tick,action,
    get state(){return cast},get time(){return time},get active(){return !!cast},
    get paused(){return paused},
    seek(v){time=Math.max(.0001,Math.min(length()-.0001,v));paused=true;change()},
    pause(){paused=!paused;change()},
    spin(dx,dy){angle-=dx*.008;tilt=Math.max(.045,Math.min(.76,tilt+dy*.005));change()},
    scale(delta){zoom=Math.max(.75,Math.min(2,zoom*Math.exp(-delta*.001)));change()},
    light(v){exposure=v;change()},
    home(){zoom=1;angle=0;tilt=.184;change()}
  }
}
