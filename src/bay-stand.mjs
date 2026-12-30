import { catalog } from './tokens/catalog.mjs'
import { geometry } from './tokens/models.mjs'
// A second camera on the same WebGL context. No screen capture or sprite layers.
import * as T from '../assets/vendor/three.mjs'
import { model } from './models.mjs'
import { performance, signature, duration, peak } from './signature-emotes.mjs'

export const standActions=['emote','work','dispatch','ask','celebrate']
export const standDuration=duration
export function standAction(key){
  if(standActions.includes(key))return key
  if(key==='pass')return 'dispatch'
  if(key==='reply')return 'work'
  if(key==='done')return 'celebrate'
  return 'emote'
}

export function lineup(manifest){
  const casts={},find=id=>manifest.models.find(m=>m.id===id)
  for(const [key,s] of Object.entries(manifest.skills)){
    const helper=find(s.helper)
    if(!helper)continue
    casts[key]={...s.stage,motion:s.motion,actor:{zh:s.actor,en:s.actorEn},name:{zh:helper.name,en:helper.en},title:{zh:s.action,en:s.actionEn},steps:s.steps}
  }
  for(const s of manifest.solos??[]){
    casts[s.key]={...s.stage,motion:'',solo:s.lead,actor:s.actor,name:s.name,title:{zh:'模型宠物',en:'Model pets'},
      steps:{zh:['醒来','走一走','专注','打招呼','休息'],en:['Wakes up','A short walk','Focused','Says hello','Rests']}}
  }
  const stage=Object.values(manifest.skills)[0]?.stage??{ink:'#243453',floor:'#dce8ea',glow:'#fff5df',paper:'#bbd7dd',rim:'#fcba51'}
  function single(id,actor,name,token){
    casts[id]={...stage,solo:id,token,actor,name,motion:'',title:name,
      steps:{zh:['亮相','出发','工作','返回','休息'],en:['Ready','Go','Work','Return','Rest']}}
  }
  for(const m of manifest.models){
    if(m.junior || casts[m.id])continue
    const category=m.collection==='moe' ? {zh:'模型萌娘',en:'AI heroines'}
      : m.pack==='roles' ? {zh:'岗位角色',en:'Job roles'} : {zh:'我的形象',en:'My figures'}
    single(m.id,{zh:m.name,en:m.en??m.name},category)
  }
  for(const [id,item] of catalog)single('token-'+id,{zh:item.name,en:item.en},{zh:'通用信物',en:'Token'},id)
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
  shadow(1.79,1.38,.36).position.x=-.32
  const mark=item(new T.TorusGeometry(.061,.014,6,28),new T.MeshStandardMaterial({color:c.rim,metalness:.61,roughness:.36}),0,-.138,1.49)
  mark.rotation.x=-.28
  const cameraAt=(w,h,angle,tilt,zoom,show,frame)=>{
    const short=h<525,wide=w>=960&&h>=680
    const pageScale=Math.min((w-(w<550?12:64))/(w<550?4.16:4.36),(h-(short?190:330))/3.21)*zoom
    const compact=frame&&!wide
    const available=compact?Math.min((w-frame.left-48)/4.45,(frame.bottom-frame.top)/(show?4.1:4.32))*zoom:pageScale
    const px=Math.max(18,available)
    const high=show?1.56:role==='ink'?1.224:role==='bubble'?.889:1.091
    const centreX=0
    const centreY=high+(compact?(frame.top+frame.bottom-h)*.5/px:-Math.min(1.14,(wide?14:short?46:108)/px))
    camera.position.set(centreX+Math.sin(angle)*Math.cos(tilt)*12,centreY+Math.sin(tilt)*12,Math.cos(angle)*Math.cos(tilt)*12)
    camera.lookAt(centreX,centreY,0)
    Object.assign(camera,{left:-w/2/px,right:w/2/px,top:h/2/px,bottom:-h/2/px})
    const shift=wide?175:compact?frame.left*.5-8:0
    camera.left-=shift/px;camera.right-=shift/px
    camera.updateProjectionMatrix()
  }
  return {scene,camera,cameraAt,dispose(){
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

export function plinth(renderer,source,manifest,casts,invalidate,describe,still=()=>false,frame=()=>null){
  let exposure=.89
  let cast=null,id=0,time=0,angle=0,tilt=.184,zoom=1,paused=false,dirty=false
  function drop(){
    if(!cast)return
    cast.effect?.dispose()
    cast.main.dispose();cast.env.dispose()
    cast=null
    renderer.shadowMap.needsUpdate=true
  }
  function close(){++id;drop();paused=false;invalidate()}
  function change(){dirty=true;invalidate()}
  async function open(role){
    const ticket=++id
    const solo=casts[role]?.solo
    const skill=manifest.skills[role]
    if(!casts[role]||(!solo&&!skill))return false
    const token=casts[role].token
    const spec=token?{token}:manifest.models.find(m=>m.id===(solo??skill.lead))
    if(!spec)return false
    const main=token?tokenFigure(token):await model(spec,manifest).catch(()=>null)
    if(ticket!==id||!main?.file){main?.dispose();return false}
    drop()
    const env=environment(source,casts[role])
    main.detail(800);env.scene.add(main.body)
    main.body.position.set(-.32,.002,0)
    main.body.scale.setScalar(token?1.12:Math.min(1.24,2.14/(main.height||2)))
    cast={key:role,main,env,style:signature(spec,skill)}
    angle=0;tilt=.32;zoom=1
    action('emote')
    return true
  }
  function action(kind){
    if(!cast)return
    cast.effect?.dispose()
    cast.action=standAction(kind)
    const {action,env,main,style}=cast
    const special={
      work:{prop:'work',color:'#087896',move:'lift'},
      dispatch:{prop:'dispatch',color:'#00ad87',move:'sweep'},
      ask:{prop:'ask',color:'#d97715',move:'shake'},
      celebrate:{prop:'celebrate',color:'#ffae16',move:'bounce'}
    }
    cast.cue=special[action]??style
    cast.effect=performance(env.scene,main.body,cast.cue)
    paused=cast.still=still()
    time=paused?peak[0]:0
    change()
  }
  function tick(dt,w,h,finishCycle=false){
    if(!cast)return
    const {key,main,env,action}=cast
    const effect=cast.effect??=performance(env.scene,main.body,cast.cue)
    env.scene.environment=source.environment
    const freeze=still()
    if(freeze&&!cast.still){paused=true;time=peak[0]}
    cast.still=freeze
    if(!paused){
      if(finishCycle && time+dt>=duration){
        paused=true
        time=0
      }else time=(time+dt)%duration
    }
    effect?.restore()
    main.tick(time,dirty?.22:dt,{pose:action==='work'?'type':'stand',rush:action==='work'})
    const show=action==='emote'
    env.cameraAt(w,h,angle,tilt,zoom*(show?.81:1),show,frame())
    effect?.frame(time,main.body.position,(main.height||1.6)*main.body.scale.y,angle,1,tilt)
    const previous=renderer.toneMappingExposure
    renderer.toneMappingExposure=exposure
    renderer.shadowMap.needsUpdate=true
    try{renderer.render(env.scene,env.camera)}finally{
      renderer.toneMappingExposure=previous
      if(paused&&(freeze||time===0)){
        effect.dispose()
        cast.effect=null
      }
    }
    dirty=false
    describe(key,time,action,paused)
  }
  return {open,close,tick,action,
    get state(){return cast},get time(){return time},get active(){return !!cast},
    get paused(){return paused},
    seek(v){time=Math.max(.0001,Math.min(duration-.0001,v));paused=true;change()},
    pause(){paused=!paused;change()},
    spin(dx,dy){angle-=dx*.008;tilt=Math.max(.045,Math.min(.76,tilt+dy*.005));change()},
    scale(delta){zoom=Math.max(.75,Math.min(2,zoom*Math.exp(-delta*.001)));change()},
    light(v){exposure=v;change()},
    home(){zoom=1;angle=0;tilt=.32;change()}
  }
}
