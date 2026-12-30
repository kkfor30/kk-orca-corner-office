import * as T from '../assets/vendor/three.mjs'
import { smooth } from './bay-motion.mjs'

export const duration=3.6, peak=[2.15,2.67]
const tau=2*Math.PI
export { signature } from './signature-styles.mjs'

// Seconds, radians and fractions of standing height. A held clock stops the
// skeleton at the apex while light can continue to move independently.
export function beat(time,routine){
  const t=Math.min(time,peak[0])+Math.max(0,time-peak[1])
  const s=(a,b)=>smooth(t,a,b),window=(a,b,c,d)=>s(a,b)-s(c,d)
  const arc=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return 4*u*(1-u)}
  let rise=0,step=0,pitch=0,turn=0,roll=0,stretch=1,arms=0,spread=0,
    split=0,legs=0,kick=0,look=0,nod=0,flip=0
  switch(routine){
    case 'backflip-star':{
      const load=window(.05,.5,.5,.77),air=arc(.58,2.01),land=window(1.94,2.1,2.15,2.54)
      flip=-tau*s(.69,1.91)
      rise=.69*air
      stretch+=-.37*load+.19*arc(.52,.96)-.18*air-.24*land
      pitch=.39*load+.28*land
      arms=-.9*load+2.3*air+.76*land
      spread=1.26*land;legs=1.14*air+.53*(load+land);nod=.46*air-.22*land
      break
    }
    case 'levitate-halo':{
      const lift=window(.16,1.45,2.18,3.07)
      rise=lift*(.46+.038*Math.sin(5*t));pitch=-.24*lift
      roll=.1*lift*Math.sin(4*t);stretch+=.09*lift
      spread=1.82*lift;arms=.34*lift;kick=.47*lift;nod=-.18*lift
      break
    }
    case 'holo-strike':{
      const type=window(.09,.5,1.47,1.74),slam=window(1.71,1.89,2.25,2.94)
      pitch=.49*type+.58*slam;step=.08*slam;stretch-=.15*type+.29*slam
      split=.59*Math.sin(t*32)*type;roll=.12*split
      arms=1.36*type+2.65*arc(1.4,1.87)+1.04*slam
      legs=.54*type+.81*slam;nod=-pitch*.7;look=.24*slam
      break
    }
    case 'radar-crouch':{
      const low=window(.04,.48,1.65,1.91),lock=window(1.71,2.02,2.31,2.99)
      look=.95*low*Math.sin(t*8)-.39*lock;turn=.46*look+.69*lock
      rise=.31*arc(1.75,2.55);stretch+=-.42*low+.12*lock
      pitch=.32*low+.14*lock;arms=.52*low+.67*lock;split=1.23*lock
      legs=.85*low;kick=1.01*lock;roll=-.16*lock
      break
    }
    case 'whirlwind-spark':{
      const spin=window(.19,.63,1.77,2.13),stop=window(1.78,2.11,2.22,3)
      turn=tau*2*s(.33,2.06)
      rise=.24*spin+.06*stop;stretch+=.14*spin-.12*stop
      pitch=-.16*spin;roll=.23*stop
      arms=1.7*spin;spread=1.88*stop;legs=.39*spin;kick=-.48*stop;look=-.49*stop
      break
    }
    case 'flag-charge':{
      const wind=window(.04,1.21,1.21,1.87),cut=window(1.21,1.87,2.24,3.04)
      turn=1.22*(cut-wind);pitch=-.43*wind+.19*cut;roll=-.24*cut
      step=.36*window(.86,1.68,2.28,3.06);rise=.13*arc(.86,1.68)
      stretch+=.14*wind-.09*cut;arms=1.32*(wind+cut);split=-1.54*cut
      spread=.42*cut;kick=.86*arc(.86,1.68)+.38*cut;look=-turn*.57
      break
    }
    case 'spotlight-pose':{
      const first=window(.22,.72,1.31,1.93),last=window(1.31,1.93,2.32,2.97)
      turn=(40*first-35*last)*tau/360;roll=.23*first-.17*last
      step=.14*last;stretch+=.09*last-.11*first
      arms=.42*first+1.03*last;split=-1.3*last;spread=.77*first+.49*last
      kick=-.64*last+.46*first;look=-turn*.73;nod=-.19*last
      break
    }
    case 'bounce-juggle':{
      const a=arc(.19,.77),b=arc(.85,1.53),c=arc(1.62,2.68)
      const squash=arc(0,.31)+arc(.66,.95)+arc(1.43,1.78)+arc(2.56,2.82)
      rise=.28*a+.44*b+.6*c;stretch+=.16*(a+b+c)-.34*squash
      roll=.32*(a-b)+.27*c;arms=1.1*(a+b+c);split=.86*(a-b-c)
      spread=.95*c;kick=.89*(a-b+c);legs=.51*squash;nod=.26*squash-.23*c
      break
    }
    case 'hammer-shock':{
      const wind=window(.04,1.42,1.49,1.93),hit=window(1.49,1.93,2.21,3.04)
      pitch=-.51*wind+.98*hit;stretch+=.19*wind-.32*hit
      step=.19*hit;rise=.12*arc(1.23,1.87)+.12*hit+.085*wind
      arms=2.96*wind+.57*hit;legs=.86*hit;kick=.28*wind;nod=-.41*hit+.14*wind
      break
    }
    case 'zen-orbit':{
      const gather=window(.02,1.55,1.55,1.94),push=window(1.55,1.94,2.27,3.05)
      pitch=.19*gather-.15*push;turn=-.39*gather+.21*push
      stretch+=-.26*gather+.07*push;rise=.14*push
      arms=1.46*gather+.92*push;spread=-.63*gather+1.27*push
      legs=.69*gather+.25*push;nod=.45*gather-.26*push
      break
    }
  }
  return {rise,step,pitch,turn,roll,stretch,arms,spread,split,legs,kick,look,nod,flip}
}

// Batch strips, fans and glints into a few moving layers. Vertex alpha gives
// the bands a bright edge and translucent falloff without bloom or textures.
const cache=new Map()
function layers(style){
  const key=style.routine+style.color+style.accent
  let entry=cache.get(key)
  if(!entry){
    const material=new T.MeshBasicMaterial({side:2,transparent:true,
      vertexColors:true,depthWrite:false,toneMapped:false})
    material.forceSinglePass=true
    const geometries=new Map()
    entry={material,geometries,refs:0}
    cache.set(key,entry)
  }
  entry.refs++
  const root=new T.Group(),draw=[]
  function layer(name,build,animate){
    let g=entry.geometries.get(name)
    if(!g){
      g=build()
      entry.geometries.set(name,g)
    }
    const m=new T.Mesh(g,entry.material)
    root.add(m)
    draw.push((t,s)=>animate(m,t,s))
  }
  const ink=new T.Color(style.color),rim=new T.Color(style.accent)
  const tint=ink.clone()
  const hsl=tint.getHSL({})
  tint.setHSL(hsl.h,Math.max(.78,hsl.s),.46)
  const light=rim.clone().lerp(new T.Color(0xffffff),.58)
  function batch(paint){
    const xyz=[],rgba=[],indices=[]
    function point([x,y,z=0],color,alpha){
      xyz.push(x,y,z);rgba.push(color.r,color.g,color.b,alpha)
    }
    function strip(n,outer,inner,c=tint,d=light,a=.93,b=.8){
      for(let i=0;i<=n;i++){
        const j=xyz.length/3
        point(outer(i/n),c,a);point(inner(i/n),d,b)
        if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
      }
    }
    const polar=(a,r)=>[r*Math.cos(a),r*Math.sin(a)]
    function ring(r,w,n=52,c=tint,d=light,a=1,b=.88){
      strip(n,u=>polar(u*tau,r),u=>polar(u*tau,r-w),c,d,a,b)
    }
    function star(x,y,r,c=light){
      for(let i=0;i<4;i++){
        const a=i*tau/4
        const ray=(angle,size)=>[x+Math.cos(angle)*size,y+Math.sin(angle)*size]
        strip(1,u=>u?ray(a,r):ray(a-tau/8,r*.23),u=>u?ray(a+tau/8,r*.23):[x,y],c,tint)
      }
    }
    paint({strip,ring,star,polar})
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
    g.setIndex(indices)
    return g
  }
  function place(m,x,y,z,size,rx=0,ry=0,rz=0){
    m.visible=size>.001
    m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ')
    m.scale.setScalar(Math.max(.001,size))
  }
  const flat=-tau/4
  const ripple=()=>batch(({ring})=>{
    ring(1,.035);ring(.965,.16,56,light,tint,.68,0)
  })
  function spray(start,high){
    layer('spray',()=>batch(({star})=>{
      for(let i=0;i<12;i++){
        const a=i*tau/12
        star(.81*Math.cos(a),.11+high*Math.abs(Math.sin(a))*(i%2?.65:1),i%2?.069:.12)
      }
    }),(m,t,s)=>place(m,0,.17*Math.sin(Math.PI*s(start,3.22)),.09,s(start,start+.34)*(1-s(2.74,3.34))))
  }
  switch(style.routine){
    case 'backflip-star':
    case 'hammer-shock':{
      const flip=style.routine==='backflip-star',start=flip?1.94:1.83
      for(const delay of flip?[0]:[0,.17])layer('wave',ripple,(m,t,s)=>{
        const k=s(start+delay,start+delay+.8)
        place(m,0,.02+delay*.2,0,(.44+.59*k)*s(start+delay,start+delay+.15)*(1-s(2.8,3.38)),flat)
      })
      spray(start,flip?1.04:.49)
      break
    }
    case 'levitate-halo':
      for(const back of [false,true])layer('seal',()=>batch(({ring,star,polar})=>{
        ring(.79,.036);ring(.72,.012);ring(.67,.026,6);ring(.58,.018,3)
        for(let i=0;i<6;i++)star(...polar(i*tau/6,.67),.093)
      }),(m,t,s)=>place(m,0,back?.9:.025,back?-.34:0,s(.17,1.22)*(1-s(2.74,3.49)),
        back?0:flat,0,(back?1:-1)*t*1.31))
      break
    case 'holo-strike':
      layer('screen',()=>batch(({strip})=>{
        const bar=(x,y,w,h,c,d,a,b)=>strip(1,u=>[x+u*w,y+h],u=>[x+u*w,y],c,d,a,b)
        bar(-.8,0,1.6,.91,tint,ink,.17,.47)
        for(let i=0;i<=5;i++)bar(-.8,i*.18,1.6,.009,light,tint,.83,.54)
        for(let i=0;i<11;i++){
          const h=[.17,.32,.27,.44,.37,.13,.22,.38,.56,.48,.75][i]
          bar(-.75+i*.14,0,.095,h,light,tint,1,.76)
        }
      }),(m,t,s)=>{
        const k=s(1.78,2.14)*(1-s(2.75,3.31))
        place(m,0,.23,-.54,k,-.11);m.scale.y=k*k
      })
      break
    case 'radar-crouch':
      layer('scan',()=>batch(({ring,strip,polar})=>{
        for(const r of [.35,.66,.98])ring(r,.023)
        strip(24,u=>polar(u*1.25,.98),()=>[0,0],tint,light,.77,.12)
        strip(1,u=>polar(1.25+u*.052,.99),()=>[0,0],light,light)
        for(let i=0;i<32;i++)strip(1,u=>polar(i*tau/32+u*.018,.98),u=>polar(i*tau/32+u*.018,i%4?.92:.84))
      }),(m,t,s)=>place(m,0,.034,0,s(.1,.48)*(1-s(2.79,3.33)),flat,0,tau*s(.32,1.97)-1.9))
      break
    case 'whirlwind-spark':
      layer('coil',()=>batch(({strip})=>{
        const spiral=(u,w)=>[Math.cos(u*tau*2.35)*(.51+.28*u),u*1.21+w,Math.sin(u*tau*2.35)*(.51+.28*u)]
        strip(108,u=>spiral(u,.1),u=>spiral(u,0),light,tint,.97,.32)
        strip(108,u=>spiral(u,.13),u=>spiral(u,.117))
      }),(m,t,s)=>{
        const k=s(.27,1.22)*(1-s(2.68,3.22))
        place(m,0,.04,0,k,0,tau*2*s(.33,2.06));m.scale.y=k*s(.34,1.85)
      })
      break
    case 'flag-charge':
      layer('blade',()=>batch(({strip})=>{
        const arc=(u,w)=>[Math.sin(2.44*u-1.22)*(.89+w),.07+.89*u*u+w,Math.cos(2.44*u-1.22)*(.83+w)]
        strip(58,u=>arc(u,.23*u),u=>arc(u,0),light,tint,.99,.25)
        strip(58,u=>arc(u,.27*u),u=>arc(u,.24*u))
      }),(m,t,s)=>{
        const swing=s(1.21,1.87)
        place(m,0,0,.11,s(1.2,1.57)*(1-s(2.68,3.14)),0,2.44*(swing-1))
      })
      break
    case 'spotlight-pose':
      layer('beam',()=>batch(({strip,ring,polar})=>{
        strip(52,u=>[...polar(u*tau,.74),0],u=>[...polar(u*tau,.13),1.89],tint,light,.09,.38)
        ring(.74,.03)
      }),(m,t,s)=>place(m,0,.018,0,s(.05,.43)*(1-s(2.82,3.38)),flat))
      for(const [side,start] of [[-1,.68],[1,1.91]])layer('flash',()=>batch(({star})=>{
        star(0,0,.29);star(.19,.2,.075)
      }),(m,t,s)=>place(m,side*.58,.93,.21,s(start,start+.17)*(1-s(start+.37,start+.72))))
      break
    case 'bounce-juggle':
    case 'zen-orbit':{
      const axis=new T.Vector3(0,0,1)
      const juggle=style.routine==='bounce-juggle'
      for(let i=0;i<(juggle?4:2);i++){
        const angle=i?-.51:.59
        const open=s=>s(juggle?.07:1.53,juggle?.59:1.97)*(1-s(2.94,3.42))
        if(!juggle)layer('orbit',()=>batch(({ring,star})=>{
          ring(.86,.031);ring(.91,.01);star(.86,0,.09);star(-.86,0,.09)
        }),(m,t,s)=>{
          place(m,0,.65,0,open(s),flat+.27,0,t*2*(i?1:-1))
          m.rotateOnWorldAxis(axis,angle)
        })
        layer('orb',()=>new T.SphereGeometry(1,10,7).setAttribute('color',orbColors()),
          (m,t,s)=>{
            const a=juggle?t*4+i*tau/4:t*2*(i?1:-1)+1.2,r=juggle?.72:.86,k=open(s)
            const x=r*Math.cos(a),z=r*Math.sin(a)
            if(juggle)place(m,x*k,.54+.54*s(1.53,2.17)+.34*Math.sin(2*a+i)+.66*s(2.5,3.14),z*k,k*.128)
            else{
              place(m,x*k,z*Math.sin(.27)*k,-z*Math.cos(.27)*k,k*.076)
              m.position.applyAxisAngle(axis,angle);m.position.y+=.65
            }
          })
      }
      if(juggle)spray(2.35,1.45)
      break
    }
  }
  function orbColors(){
    const colors=[]
    for(let i=0;i<=7;i++){
      const c=light.clone().lerp(tint,smooth(i,1,5))
      for(let j=0;j<=10;j++)colors.push(c.r,c.g,c.b,1)
    }
    return new T.Float32BufferAttribute(colors,4)
  }
  return {root,animate(t){
    const s=(a,b)=>smooth(t,a,b)
    for(const fn of draw)fn(t,s)
  },release(){
    root.removeFromParent()
    if(--entry.refs===0){
      for(const g of entry.geometries.values())g.dispose()
      entry.material.dispose()
      cache.delete(key)
    }
  }}
}

// A tilted hull, a paw or the tail can be lower than either foot. Project just
// the height row of the skinning matrices, only for the featured figure.
function support(body) {
  const skins=[]
  body.traverse(mesh=>{
    if(mesh.isSkinnedMesh)skins.push({mesh,rows:new Float64Array(mesh.skeleton.bones.length*4)})
  })
  const local=new T.Matrix4(),basis=new T.Matrix4(),joint=new T.Matrix4()
  return (floor,weight=1)=>{
    if(!skins.length||!weight)return
    body.updateMatrixWorld(true)
    if(body.parent)local.copy(body.parent.matrixWorld).invert()
    let low=floor
    for(const {mesh,rows} of skins){
      const {bones,boneInverses}=mesh.skeleton
      const {position,skinIndex,skinWeight}=mesh.geometry.attributes
      basis.multiplyMatrices(local,mesh.matrixWorld).multiply(mesh.bindMatrixInverse)
      for(let i=0;i<bones.length;i++){
        const e=joint.multiplyMatrices(basis,bones[i].matrixWorld).multiply(boneInverses[i]).multiply(mesh.bindMatrix).elements
        const j=i*4
        rows[j]=e[1];rows[j+1]=e[5];rows[j+2]=e[9];rows[j+3]=e[13]
      }
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
        const j=skinIndex.getX(i)*4
        let h=rows[j]*x+rows[j+1]*y+rows[j+2]*z+rows[j+3]
        const first=skinWeight.getX(i)
        if(first!==1){
          h*=first
          for(let k=1;k<4;k++){
            const w=skinWeight.getComponent(i,k)
            if(!w)continue
            const b=skinIndex.getComponent(i,k)*4
            h+=w*(rows[b]*x+rows[b+1]*y+rows[b+2]*z+rows[b+3])
          }
        }
        if(h<low)low=h
      }
    }
    body.position.y+=(floor-low)*weight
  }
}

// A mixer may author quaternions, while an accessory uses Euler angles. Keep
// both so a preview cannot unwind an existing rotation on its way out.
function rotationsOf(joints){
  const saved=joints.filter(Boolean).map(j=>({j,q:j.quaternion.clone(),r:j.rotation.clone()}))
  return {
    capture(){
      for(const {j,q,r} of saved){q.copy(j.quaternion);r.copy(j.rotation)}
    },
    restore(){
      for(const {j,q,r} of saved){
        j.quaternion.copy(q)
        if(!j.rotation.equals(r))j.rotation.copy(r)
      }
    },
  }
}

// Restore the exact pre-mixer snapshot, including Euler winding and nonuniform
// scale. The next frame may have a different seated pose or growth factor.
export function performance(scene,body,style,office=false){
  if(!style.routine)return standCue(scene,body,style)
  const plant=support(body)
  const fx=layers(style),root=fx.root
  scene.add(root);root.visible=false
  const get=name=>body.getObjectByName(name)
  const head=get('Face')??get('Crest')??get('Hull')
  const limbs=['L','R'].map(side=>({
    paw:get('Paw'+side),foot:get('Foot'+side)??get('Wing'+side)??get(side+'0')
  }))
  const tail=get('Tail')
  // The floating, full-width buddy has no feet under its hull to absorb a dive.
  const floatingHammer=style.routine==='hammer-shock'&&!limbs[0].foot
  const saved=rotationsOf([body,head,tail,...limbs.flatMap(l=>[l.paw,l.foot])])
  const position=body.position.clone(),scale=body.scale.clone()
  let posed=false,closed=false
  function restore(){
    if(!posed)return
    body.position.copy(position);body.scale.copy(scale)
    saved.restore()
    posed=false
  }
  function dispose(){
    if(closed)return
    closed=true;restore();fx.release()
  }
  return {restore,dispose,frame(t,base,height,yaw,foot=0){
    restore()
    if(closed)return
    if(t>=duration)return dispose()
    root.visible=t>0
    if(!root.visible)return
    position.copy(body.position);scale.copy(body.scale)
    saved.capture()
    posed=true
    // Delay the first squash until the figure is clear of the desktop.
    // The move still reaches its original apex and ends at the same time.
    const cue=office && t<.45 ? t*smooth(t,.14,.45) : t
    const p=beat(cue,style.routine)
    if(floatingHammer)p.rise+=.39*Math.max(0,p.pitch)
    const active=smooth(t,.105,.41)-smooth(t,3.12,3.46)
    const seatYaw=body.parent?.rotation.y??0
    const facing=office?yaw-seatYaw:0
    const angle=Math.atan2(Math.sin(facing),Math.cos(facing))*active
    // Pull away from the keyboard before rising and turning. On the way
    // back settle behind the edge first, then slide into the chair.
    const back=office?.46*(smooth(t,0,.145)-smooth(t,3.425,duration)):0
    const lift=office?1.29*active:0
    const depth=height*p.step*(office?.22:1)
    root.position.copy(base);root.position.y+=lift
    root.position.x-=back*Math.sin(seatYaw)
    root.position.z-=back*Math.cos(seatYaw)
    root.rotation.y=office?yaw:0
    root.scale.setScalar(height)
    fx.animate(cue)
    body.position.y+=lift+height*p.rise-(office?foot*active:0)
    body.position.x+=Math.sin(angle)*depth
    body.position.z+=Math.cos(angle)*depth-back
    body.rotateY(angle+p.turn)
    if(p.flip){
      const center=height*.48*p.stretch
      body.position.y+=center*(1-Math.cos(p.flip))
      body.position.z-=center*Math.sin(p.flip)*Math.cos(angle)
      body.position.x-=center*Math.sin(p.flip)*Math.sin(angle)
    }
    body.rotateX(p.pitch+p.flip);body.rotateZ(p.roll)
    const width=1/Math.sqrt(p.stretch)
    body.scale.multiplyScalar(width);body.scale.y=scale.y*p.stretch
    limbs.forEach(({paw,foot},i)=>{
      const d=i?-1:1
      paw?.rotateZ(d*p.spread);paw?.rotateX(-p.arms-d*p.split)
      foot?.rotateX(-p.legs+d*p.kick);foot?.rotateZ(d*(p.legs*.36+p.spread*.09))
    })
    head?.rotateY(p.look);head?.rotateX(p.nod-.17*p.pitch);head?.rotateZ(-.31*p.roll)
    tail?.rotateX(p.legs+p.kick+p.rise)
    plant(position.y+lift,office?active:1)
  }}
}

// The other four stand controls retain their existing pictograms.
// A single vertex-coloured relief, drawn back to front. Each layer sits a
// little nearer the camera. Rings are strips, stars are triangle fans.
function relief({prop,color:c}){
  const ink='#192e4b',white='#fff8e6',gold='#ffc33d',mint='#62efe4'
  const xyz=[],rgb=[]
  let z=0
  function poly(col,...points){
    const tint=new T.Color(col)
    z+=.002
    for(let j=2;j<points.length;j++)for(const [x,y] of [points[0],points[j-1],points[j]]){
      xyz.push(x,y,z);rgb.push(tint.r,tint.g,tint.b)
    }
  }
  function rect(x,y,w,h,col=ink,a=0){
    const u=Math.cos(a)*w/2,v=Math.sin(a)*w/2,s=-Math.sin(a)*h/2,t=Math.cos(a)*h/2
    poly(col,[x-u-s,y-v-t],[x+u-s,y+v-t],[x+u+s,y+v+t],[x-u+s,y-v+t])
  }
  const polar=(x,y,r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)]
  const disc=(x,y,r,k)=>poly(k,...Array.from({length:20},(_,i)=>polar(x,y,r,i*tau/20)))
  function ring(x,y,r,w,k,a=0,len=tau){
    for(let i=0;i<24;i++){
      const p=a+i*len/24,q=p+len/24
      poly(k,polar(x,y,r,p),polar(x,y,r,q),polar(x,y,r-w,q),polar(x,y,r-w,p))
    }
  }
  function star(x,y,r,k=gold,n=4){
    for(let i=0;i<n;i++)poly(k,[x,y],polar(x,y,r*.32,(i-.5)*tau/n),polar(x,y,r,i*tau/n),polar(x,y,r*.32,(i+.5)*tau/n))
  }
  switch(prop){
    case 'work':
      rect(0,.04,.94,.66);rect(0,.04,.82,.54,c)
      for(let i=0;i<3;i++)rect(-.09+i*.05,.18-i*.13,.5-i*.1,.05,white)
      rect(0,-.34,1.1,.09);break
    case 'dispatch':
      rect(-.14,0,.77,.57);rect(-.14,0,.67,.47,white)
      for(const s of [-1,1])rect(-.14+s*.175,.1,.45,.055,ink,s*.675)
      rect(.29,-.15,.52,.105,c);poly(c,[.44,.065],[.7,-.15],[.44,-.37]);break
    case 'ask':
      disc(0,0,.48,c);ring(0,.14,.21,.09,white,-1.57,4.74)
      rect(0,-.09,.09,.16,white);disc(0,-.29,.06,white);break
    case 'celebrate':star(0,0,.55,c,5);star(0,0,.32,white,5);break
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return g
}
const cueCache=new Map()
function acquire(style){
  const key=style.prop+style.color
  let resource=cueCache.get(key)
  if(!resource){
    const geometry=relief(style)
    const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:2})
    resource={geometry,material,refs:0}
    cueCache.set(key,resource)
  }
  resource.refs++
  const mesh=new T.Mesh(resource.geometry,resource.material)
  return {mesh,release(){
    mesh.removeFromParent()
    if(--resource.refs===0){
      resource.geometry.dispose();resource.material.dispose()
      cueCache.delete(key)
    }
  }}
}

function cueBeat(t,move){
  const up=smooth(t,.28,peak[0]),down=smooth(t,peak[1],3.32)
  const hold=up-down,wind=Math.sin(Math.PI*smooth(t,0,.65))
  const phase=up+down,swish=Math.sin(phase*Math.PI)
  let turn=.16*hold,lean=.08*hold,hop=0,arm=hold,roll=0
  switch(move){
    case 'sweep':turn+=.42*swish;roll=.56*swish;break
    case 'lift':hop=.07*hold;arm=1.24*hold;lean=-.1*hold;break
    case 'shake':roll=.34*Math.sin(phase*tau*2);lean+=roll*.32;break
    case 'bounce':hop=.31*hold+.18*Math.abs(swish);lean=.28*swish;break
  }
  return {hold,turn,lean:lean-.09*wind,hop,arm:arm-.24*wind,roll}
}

// Applied after the ordinary animation mixer, undone before its next tick.
// Never feed the temporary pose back into the rig's smoothing state.
function standCue(scene,body,style){
  const {mesh,release}=acquire(style)
  const plant=support(body)
  scene.add(mesh);mesh.visible=false
  const joints=[body,...['PawL','PawR','Face'].map(name=>body.getObjectByName(name))]
  const saved=rotationsOf(joints),position=body.position.clone()
  let posed=false,closed=false
  function restore(){
    if(!posed)return
    body.position.copy(position)
    saved.restore()
    posed=false
  }
  return {restore,frame(t,base,height,yaw,sign=1,tilt=.4){
    restore()
    if(closed)return
    mesh.visible=t>0&&t<duration
    if(!mesh.visible)return
    const {hold,turn,lean,hop,arm,roll}=cueBeat(t,style.move)
    const dispatch=style.prop==='dispatch'
    const side=sign*(.5+.82*hold+(dispatch?.38*smooth(t,.8,1.45):0))
    const front=.32
    mesh.position.set(base.x+Math.cos(yaw)*side+Math.sin(yaw)*front,
      base.y+height*(.56+.35*hold)+hop,base.z-Math.sin(yaw)*side+Math.cos(yaw)*front)
    mesh.rotation.set(-tilt,yaw,roll,'YXZ')
    mesh.scale.setScalar(Math.max(.001,hold*1.06))
    mesh.visible=hold>.001
    position.copy(body.position)
    saved.capture()
    posed=true
    body.position.y+=hop
    body.rotateY(sign*turn);body.rotateZ(-sign*lean)
    if(style.move==='bounce')body.rotateX(-.13*hold)
    joints[sign>0?1:2]?.rotateX(-1.16*arm)
    const other=joints[sign>0?2:1]
    other?.rotateX((style.move==='lift'?-1.04:-.53)*arm)
    joints[3]?.rotateY(sign*.23*hold)
    joints[3]?.rotateX(-.13*hold)
    plant(position.y)
  },dispose(){
    if(closed)return
    closed=true;restore();release()
  }}
}
