// Cue times are measured in seconds. The office and the inspection stand use the same keys.
import * as T from '../assets/vendor/three.mjs'
import {accents} from './bay-accents.mjs'
export const clamp = x => Math.max(0,Math.min(1,x))
const mix = (a,b,t) => a + (b-a)*t
export const smooth = (x,a=0,b=1) => { const k=clamp((x-a)/(b-a));return k*k*(3-2*k) }
const bump = (x,a,b) => { const k=clamp((x-a)/(b-a));return 4*k*(1-k) }
const tau=2*Math.PI
export const duration=7.2
const timings={
  thread:[.73,1.98,4.99,6.38],
  drum:[.82,2.6,4.81,6.52],
  orbit:[.66,2.7,4.89,6.49],
  freight:[1.04,2.58,4.68,6.24],
  sail:[.89,2.48,4.73,6.53],
  cloud:[.76,2.36,4.92,6.42],
  sonar:[.91,2.44,4.61,6.24],
  ember:[.66,2.17,5.12,6.46],
  claw:[.92,2.59,4.91,6.32],
  echo:[.71,2.41,4.69,6.21],
  ink:[.78,2.31,4.94,6.57],
  paper:[.72,2.68,4.88,6.58],
  bubble:[.84,2.53,4.78,6.45]
}
export function cue(key,time){
  const [a,b,c,d]=timings[key]??[.81,2.17,4.92,6.36]
  const back=time>=c
  const u=clamp(back?(time-c)/(d-c):(time-a)/(b-a))
  const stage=time<a?'ready':time<b?'dispatch':time<c?'work':time<d?'return':'rest'
  return {stage,back,u,age:time-b}
}
// Use the same take on stage and at the desk. Skip the work hold when a
// real worker is dispatched. A return starts at the last instant of the hold.
export function transferCue(key,back,elapsed){
  const [,b,c,d]=timings[key]??[.81,2.17,4.92,6.36]
  const t=back?c+Math.max(0,elapsed-.095):Math.max(0,elapsed)
  return {back,u:cue(key,t).u,t,done:t>=(back?d+.094:b+.065)}
}
export function gesture(key,t){
  const [a,b,c,d]=timings[key]??[.81,2.17,4.92,6.36]
  const wake=smooth(t,.1,a-.12)*(1-smooth(t,d,d+.39))
  if(key==='drum'){
    const tap=1-smooth(t,a-.16,a+.04)+smooth(t,a+.17,a+.56)*.36
    return {turn:wake,arm:wake*(tap+.73*smooth(t,d-.52,d-.2)),nod:.28*bump(t,a-.1,a+.25)-.16*bump(t,d-.34,d+.18)}
  }
  if(key==='orbit'){
    const wings=smooth(t,a-.48,a+.9)*(1-smooth(t,d-.85,d+.22))
    return {turn:wake,arm:.607*wings,nod:.17*Math.sin(2.8*(t-a))*wings}
  }
  if(key==='freight'){
    // An overhead wind-up leads the fist. The load is ejected at the bottom of the stroke.
    const lift=smooth(t,.082,a-.31)*(1-smooth(t,a+.202,a+.928))
    const drive=smooth(t,a-.266,a+.018)*(1-smooth(t,a+.58,a+1.04))
    const call=smooth(t,c+.18,d-.45)*(1-smooth(t,d-.14,d+.452))
    return {turn:wake,arm:lift+.438*call,smash:drive+.771*call,
      nod:-.13*lift+.22*drive+.104*bump(t,d-.264,d+.343)}
  }
  if(key==='thread')return {turn:wake,arm:wake*(1-.104*smooth(t,b-.09,b+.37)+.104*smooth(t,c-.2,c+.35)),nod:.108*smooth(t,a,b)*(1-smooth(t,c,d))-.067*bump(t,a,a+.386)}
  if(key==='echo')return {turn:wake,arm:wake*(1-smooth(t,a+.21,b-.36)+.774*bump(t,d-.932,d+.072)),quip:smooth(t,d-.096,d+.247)*(1-smooth(t,d+.493,d+.914)),nod:-.088*bump(t,a,b)}
  const offer=bump(t,a-.43,a+.41),beckon=bump(t,d-.63,d+.11)
  const maintain=smooth(t,a+.02,b-.16)*(1-smooth(t,c,d-.24))
  if(key==='sail')return {turn:wake,arm:wake*(.715+.279*offer+.265*beckon),nod:.132*maintain}
  if(key==='cloud')return {turn:wake,arm:wake*(.56+.31*Math.sin(11*t)*offer+.33*beckon),nod:-.126*offer+.103*beckon}
  if(key==='ember')return {turn:wake,arm:wake*(.54+.46*offer+.26*maintain+.37*beckon),nod:.167*bump(t,a-.43,a-.01)-.135*bump(t,a,a+.52)}
  if(key==='claw')return {turn:wake,arm:wake*(.59+.126*offer-.313*maintain+.075*beckon),nod:.15*maintain}
  if(key==='sonar')return {turn:wake,arm:wake*(.42+.58*offer+.38*beckon),nod:-.12*bump(t,a-.35,b)+.076*maintain*Math.sin(3*t)}
  if(key==='ink')return {turn:wake,arm:wake*(.48+.49*offer+.156*maintain*(1+Math.cos(5.1*t))+.28*beckon),nod:.268*offer-.066*maintain}
  if(key==='paper')return {turn:wake,arm:wake*(.52+.45*bump(t,a-.26,a+.89)+.36*beckon),nod:-.146*bump(t,a-.24,b+.25)+.08*beckon}
  if(key==='bubble')return {turn:wake,arm:wake*(.27+.64*offer+.49*beckon),nod:-.141*offer+.051*maintain*Math.sin(4.4*t)}
  const wrist=wake*(1-.24*smooth(t,b-.09,b+.37)+.24*smooth(t,c-.2,c+.35))
  return {turn:wake,arm:wrist,nod:-.105*bump(t,a,a+.53)+.135*bump(t,d-.25,d+.18)}
}

// Controls only the accessory bones. They have independent bind transforms in every clone.
export function fittings(root,spec={}){
  const get=name=>root.getObjectByName(name)
  const token=get('Token'),reel=get('Reel'),face=get('DrumFace')
  const ring=[get('RingA'),get('RingB'),get('Needle')]
  const wheel=get('Wheel'),stand=get('Stand')
  // Where a helper leaves from. A humanoid's style has its own spot, `emitter` in the
  // figure file names any other bone, and everybody else falls through to the list below.
  const first=spec.emitter??({guard:'PawR',crown:'PawR',mage:'Token',gauntlet:'Core',palm:'PalmR',disc:'Shield',mallet:'Strike',rod:'Strike',twin:'ScabbardR'})[spec.style]
  let hilt
  if(spec.style==='twin'&&get('ScabbardR')){
    hilt=new T.Group()
    hilt.position.set(-.361,.499,-.013)
    get('ScabbardR').add(hilt)
  }
  const legs=get('Bobbin')?[]:Array.from({length:8},(_,i)=>get((i<4?'L':'R')+(i%4)+'Tip')).filter(Boolean)
  const cords=face?['FootL','FootR','Tail','Crest'].map(get).filter(Boolean):[]
  const rig=[...ring,stand,face,token,reel,wheel,...legs,...cords].filter(Boolean).map(b=>({b,q:b.quaternion.clone(),s:b.scale.clone()}))
  const initial=new Map(rig.map(b=>[b.b,b]))
  const e=root.rotation.clone(),r=new T.Quaternion()
  function turn(b,x,y,z){
    if(b)b.quaternion.copy(initial.get(b).q).multiply(r.setFromEuler(e.set(x,y,z,'YXZ')))
  }
  return {
    /** Instruments that keep moving while their owner is idle. */
    lively:!!(ring[0]||face||legs.length),
    token, reel, thread:get('Thread'), anchor:hilt??(first&&get(first))??get('Strike')??get('Emitter')??get('Web')??get('Arc')??get('Hinge')??token??reel,
    badge(k=1){if(token)token.scale.copy(initial.get(token).s).multiplyScalar(spec.style==='mage'?.57+.43*k:Math.max(.0001,k))},
    spin(angle){turn(reel,angle,0,0)},
    play(time,open=1,hit=0,unroll=1,travel=0){
      if(stand)stand.scale.copy(initial.get(stand).s).multiplyScalar(Math.max(.001,smooth(open,.41,.95)))
      if(wheel)turn(wheel,-travel*8,0,0)
      for(const b of legs)turn(b,0,0,(b.name.startsWith('L')?1:-1)*(-.93*(1-unroll)+.13*Math.sin(time*7.4+Number(b.name[1])*1.9)))
      for(const b of cords)b.scale.copy(initial.get(b).s).multiplyScalar(Math.max(.001,unroll))
      if(face){
        face.scale.copy(initial.get(face).s)
        face.scale.z*=1+.14*hit
        face.scale.x*=1-.03*hit
        face.scale.y*=1-.03*hit
      }
      if(!ring.some(Boolean))return
      const a=smooth(open,0,.59),b=smooth(open,.26,.93)
      if(ring[0])ring[0].quaternion.identity().slerp(initial.get(ring[0]).q,a)
        .multiply(r.setFromEuler(e.set(0,a*.35*Math.sin(time*2.34),.31*a*Math.cos(time*1.68))))
      if(ring[1])ring[1].quaternion.identity().slerp(initial.get(ring[1]).q,b)
        .multiply(r.setFromEuler(e.set(b*.36*Math.cos(time*2.74),0,.22*b*Math.sin(time*2.2))))
      const quant=time*2.2
      const lock=smooth(open,.52,1)
      if(ring[2])ring[2].quaternion.identity().slerp(initial.get(ring[2]).q,lock)
        .multiply(r.setFromEuler(e.set(0,0,-(Math.floor(quant)+smooth(quant%1,.06,.32))*Math.PI/6*lock)))
    }
  }
}

// World-space trajectory about the centre of mass, not the feet. Rolling and folding then
// stay in place. Flight and return deliberately describe different gestures.
export function poseAt(state,key,back,u,time,sign,performing=false){
  const f=back?1-u:u,work=Number(performing),a=smooth(f)
  const arc=bump(f,0,1)
  let travel=a,size=smooth(f,0,.38),rise=0,side=0,depth=0,pitch=0,yaw=0,roll=0
  let width=1,height=1,thick=1,opening=1,impact=0,thread=0,fall=null
  if(key==='thread'){
    // A quick cast, a crouch and a much shorter corrective hop. The spider
    // releases its safety line once its toes grip the deck.
    const plant=.666,settle=.916
    const launch=back?1-smooth(u,.22,.981):smooth(u,.014,plant)
    travel=back?launch+.063*bump(u,0,.22):.917*launch+.083*smooth(u,plant,settle)
    size=smooth(f,0,.259)
    const hold=back?1-smooth(u,.08,.4):smooth(u,plant+.02,settle)
    impact=back?bump(u,0,.23):bump(u,plant-.04,plant+.095)+.355*bump(u,settle-.017,settle+.076)
    const step=back?bump(u,.206,.936):bump(u,.03,plant)
    rise=back?.384*step:.249*step+.113*bump(u,plant,settle)
    height=1-.17*impact+.052*step
    width=1+.124*impact-.048*step
    thick=1+.076*impact
    side=sign*.082*step
    depth=(back?.205:.09)*step
    const sight=Math.sin(3.73*time)
    roll=sign*(-.149*step+.085*hold*Math.sin(3.19*time))
    pitch=(back?-.384:.294)*step-.09*hold+.044*hold*sight
    yaw=sign*(.229*step+.125*hold*Math.cos(time*2.64))
    thread=back?smooth(u,.067,.214)*(1-smooth(u,.88,.99)):smooth(u,.012,.142)*(1-smooth(u,plant-.083,plant+.09))
  }else if(key==='drum'){
    // The landing intervals and their apex heights have the same acceleration.
    const first=.42,second=.747,third=.936
    if(!back){
      travel=.56*(1-(1-clamp(u/first))**1.4)+.44*smooth(u,first,1)
      rise=.49*bump(u,0,first)+.34*bump(u,first,second)+.114*bump(u,second,third)
      impact=Math.max(...[first,second,third].map((k,i)=>bump(u,k-.027,k+.079)*[1,.71,.38][i]))
      roll=-sign*tau*(.71*smooth(u,0,first)+.29*smooth(u,first,.97))
      size=smooth(u,0,.23)
    }else{
      // Wind up, roll back along the floor, spring up into the saddle.
      travel=1+.065*bump(u,0,.2)-.32*smooth(u,.13,.51)-.68*smooth(u,.5,1)
      rise=.88*bump(u,.47,.98)
      roll=sign*tau*(.57*smooth(u,.09,.49)+.43*smooth(u,.48,.98))
      impact=bump(u,.36,.54)
      size=1-smooth(u,.75,1)
    }
    const beat=Math.max(0,Math.cos(time*7.1))**7*work
    impact+=.45*beat
    height=1-.232*impact
    width=1+.133*impact
    thick=1+.061*impact
    yaw=sign*.12*Math.sin(time*4.28)*work
    rise+=.042*beat
    roll+=.058*Math.cos(time*3.55)*work
    depth=.15*arc
  }else if(key==='orbit'){
    // A flat brooch becomes a freestanding instrument, then locks one axis at a time.
    travel=back?1-smooth(u,.368,.878):smooth(u,.152,.596)
    size=.327*smooth(f,.003,.161)+.673*smooth(f,.256,.573)
    opening=back?1-smooth(u,.015,.57):smooth(u,.29,.96)
    thick=.09+.91*opening
    height=.498+.502*opening
    width=.72+.28*size
    rise=(back?.16:.09)*arc
    pitch=-1.182*bump(f,.234,.79)+.047*Math.cos(time*1.84)*opening
    yaw=sign*(.19*Math.sin(time*1.86)*opening+.87*arc)
    roll=sign*(back?-.23:.16)*arc
    depth=.418*bump(travel,0,1)+.132*bump(f,.033,.45)
  }else if(key==='freight'){
    const drop=clamp(u/.282)
    if(!back){
      // A short heavy drop, rubber dampers, then an independent run on the tracks.
      fall=drop*drop
      travel=.262*smooth(u,0,.307)+.796*smooth(u,.287,.882)-.058*smooth(u,.882,1)
      impact=bump(u,.253,.389)+.32*bump(u,.398,.503)
      height=1-.189*impact
      width=1+.087*impact
      size=smooth(u,0,.218)
      pitch=-.199*bump(u,.047,.289)+.096*impact-.053*bump(u,.38,.54)
      yaw=sign*(.721*bump(u,.22,.945)-.043*bump(u,.86,1))
      rise=.047*bump(u,.287,.392)
      depth=.32*bump(u,0,.801)
    }else{
      travel=1+.047*bump(u,0,.126)-.714*smooth(u,.085,.784)-.286*smooth(u,.77,1)
      yaw=sign*(-.53*bump(u,.036,.752)+.168*bump(u,.73,.99))
      depth=.218*bump(u,.182,.842)
      size=1-smooth(u,.688,.932)
      fall=1-smooth(u,.708,.981)
      impact=bump(u,.595,.797)
      height=1-.196*impact
      pitch=.126*impact
    }
    if(work){fall=1;travel=1;impact=0}
  }else if(key==='ember'){
    // A coal spits from the reactor, swells and flickers, drawn back as a spark.
    travel=back?1-smooth(u,.24,.98):smooth(u,.05,.763)
    size=back?1-smooth(u,.19,.91):smooth(u,.083,.648)
    const fire=smooth(f,.48,.772)
    const spark=back?bump(u,.08,.897):bump(u,.026,.722)
    rise=(back?.379:.685)*spark+.072*fire*(1+Math.sin(time*5.6))
    pitch=-.21*spark
    width=1-.273*spark
    height=1+.445*spark+.077*fire*Math.sin(11*time)
    depth=.31*spark
    roll=sign*(-.401*spark+.104*fire*Math.sin(5.6*time))
  }else if(key==='claw'){
    // Spanner crab unfolds on contact, then scuttles sideways in three steps.
    const p=back?1-u:u
    const landing=smooth(p,.043,.28)
    fall=landing
    const skitter=smooth(p,.209,.89)
    const step=Math.abs(Math.sin(skitter*Math.PI*3))
    travel=.292*landing+.708*skitter
    size=.476*smooth(p,.005,.063)+.524*smooth(p,.048,.213)
    height=.38+.62*smooth(p,.17,.324)-.09*step
    width=.44+.56*smooth(p,.18,.385)
    rise=.038*step
    impact=bump(p,.18,.34)
    yaw=sign*(back?-.429:.6)*bump(p,.22,.891)
    side=sign*.15*bump(p,.435,.883)*(back?-1:1)
    roll=sign*.051*Math.sin(skitter*tau*3)
    depth=(back?.327:.17)*arc
  }else if(key==='sail'){
    // A hull unrolls low, cuts a bow wake and turns stern-first for the trip home.
    size=smooth(f,0,.224)
    fall=smooth(f,.02,.307)
    travel=back?1-.724*smooth(u,.015,.741)-.276*smooth(u,.706,.993):.19*smooth(u,0,.255)+.81*smooth(u,.214,.981)
    height=.122+.878*smooth(f,.163,.65)
    const water=smooth(f,.114,.425)
    side=sign*(back?.116:-.08)*Math.sin(tau*f)
    yaw=sign*((back?-1.25:1.14)*bump(f,.131,.932)+.18*Math.sin(time*2.1)*water)
    pitch=.076*Math.sin(time*4.7)*water
    rise=water*(.026+.022*Math.sin(4.72*time))
    roll=.104*water*Math.sin(time*3.76)
    depth=(back?.326:.178)*arc
  }else if(key==='cloud'){
    // Gather puffs around the letter. Leave in a staggered spiral.
    const turn=back?smooth(u,.181,.939):smooth(u,.043,.746)
    const open=smooth(f,.103,.61)
    travel=back?1-smooth(u,.317,1):smooth(u,.016,.725)
    size=smooth(f,.047,.47)
    rise=.231*open+.089*open*Math.cos(time*3.3)+.312*arc
    side=sign*(back?.183:-.135)*Math.sin(tau*turn)*arc
    depth=.221*arc
    width=.349+.651*open
    height=.45+.55*open+.103*arc
    yaw=sign*(.583*Math.sin(tau*turn)+.127*open*Math.sin(time*2.42))
    roll=-.104*Math.sin(time*2.46)*open
  }else if(key==='sonar'){
    const surf=smooth(f,.34,.835)
    const flight=back?1-smooth(u,.097,.98):smooth(u,.018,.934)
    travel=flight
    size=smooth(f,.02,.266)
    const bank=(back?-1:1)*Math.sin(flight*tau)*arc
    rise=.577*arc+.239*Math.abs(bank)+surf*(.493+.119*Math.sin(3.58*time))
    depth=.503*arc
    side=sign*.261*bank
    yaw=sign*(.667*arc*(back?-1:1)+.187*surf*Math.sin(2.16*time))
    pitch=-.282*bank+.138*surf*Math.cos(3.58*time)
    roll=.739*bank+.049*surf*Math.sin(3.58*time)
    width=.321+.679*smooth(f,.097,.457)
  }else if(key==='ink'){
    // Ink lands before the painter wells up, then drains under its own brush.
    const pool=back?1-smooth(u,.693,.98):smooth(u,0,.32)
    travel=pool
    fall=pool
    size=back?1-smooth(u,.49,.729):smooth(u,.244,.373)
    opening=back?1-smooth(u,.118,.703):smooth(u,.315,.81)
    impact=back?bump(u,.468,.913):bump(u,.262,.565)
    height=.029+.971*opening+.102*bump(f,.722,.948)
    width=1+.25*impact
    yaw=sign*(1-opening)*tau+.127*opening*Math.sin(time*4.02)
    pitch=.072*opening*Math.cos(time*5.2)
    roll=sign*.064*Math.cos(time*3.35)*opening
  }else if(key==='echo'){
    // One inversion into the listening perch. Finish the loop to fly home.
    travel=back?1-smooth(u,.229,.973):smooth(u,.028,.719)
    size=smooth(f,.043,.443)
    const turn=back?1+smooth(u,.023,.406):smooth(u,.516,.939)
    const spread=smooth(f,.144,.442)
    rise=spread*(.64+.035*Math.sin(4*time))+.431*arc
    side=sign*(back?.36:.274)*arc
    depth=.242*arc
    roll=sign*(Math.PI*turn+.051*spread*Math.cos(time*2.9))
    yaw=sign*(back?-.679:.477)*arc
    pitch=.17*arc
    width=.266+.734*spread
  }else if(key==='paper'){
    const fold=back?1-smooth(u,.29,.612):smooth(u,.455,.718)
    const glide=back?1-smooth(u,.274,.939):smooth(u,.013,.653)
    travel=glide
    size=smooth(f,.01,.212)
    height=.037+.963*fold
    width=.224+.776*fold
    thick=.121+.879*smooth(f,.21,.559)
    opening=fold
    roll=sign*((1-fold)*(-.731)+.239*arc*(back?-1:1))
    pitch=-.235*Math.sin(tau*glide)*arc+.092*fold*Math.cos(4*time)
    side=sign*.262*arc
    rise=.318*arc+.157*bump(f,.356,.834)+.026*fold*(1+Math.sin(4.91*time))
    depth=(back?.091:.363)*arc
  }else if(key==='bubble'){
    // The bell opens under a bubble. Soft down-stroke followed by a long drift.
    const fill=back?1-smooth(u,.25,.784):smooth(u,.26,.713)
    const fwd=back?1-smooth(u,.34,.974):smooth(u,.02,.923)
    travel=fwd
    size=.81*smooth(f,.024,.482)+.19*fill
    const stroke=Math.max(0,Math.sin(4.311*time))**3*fill
    rise=.687*arc+fill*(.233+.17*Math.sin(4.311*time-.613))
    height=.519+.481*fill+.138*stroke
    width=.631+.369*fill-.153*stroke
    side=.126*Math.sin(tau*fwd)*sign
    depth=.246*arc
    roll=.082*fill*Math.sin(3.11*time)+sign*.227*arc
  }
  return Object.assign(state,{travel,size,rise,side,depth,pitch,yaw,roll,width,height,thick,opening,impact,thread,fall})
}

// A single fine line for the jumping spider. No other family creates this geometry.
export function instrumentFX(scene,key,mesh){
  const group=new T.Group()
  scene.add(group)
  const pieces=[]
  function part(geometry,color){
    const material=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false,side:2})
    const m=new T.Mesh(geometry,material)
    m.frustumCulled=false
    group.add(m);pieces.push(m);return m
  }
  const mid=new T.Vector3()
  const vertex=new T.Vector3(),tangent=new T.Vector3(),right=new T.Vector3(),eye=new T.Vector3()
  let silk
  let skid
  if(key==='freight'){
    const cargo=new T.Group(),holder=new T.Group()
    holder.matrixAutoUpdate=false
    group.add(holder);holder.add(cargo)
    const skin=mesh.body.getObjectByProperty('isSkinnedMesh',true)
    const ix=skin.skeleton.bones.findIndex(b=>b.name==='PawR')
    const bone=skin.skeleton.bones[ix],bind=skin.skeleton.boneInverses[ix]
    function packet(x,y,z,a,b,c,tint){
      const m=part(new T.BoxGeometry(a,b,c),tint)
      m.material.dispose()
      m.material=new T.MeshStandardMaterial({color:tint,roughness:.72})
      m.position.set(x,y,z);cargo.add(m)
    }
    cargo.position.set(0,.054,.548)
    packet(0,.119,0,.464,.238,.24,'#d18b49')
    packet(0,.119,0,.079,.243,.244,'#ffd891')
    packet(.117,.121,.121,.117,.078,.007,'#fff8da')
    packet(.108,.137,.126,.072,.017,.005,'#215060')
    packet(.096,.109,.126,.048,.012,.005,'#215060')
    const gravel=Array.from({length:7},(_,i)=>part(new T.IcosahedronGeometry(.047,0),['#edb867','#d59b48','#f6dcab'][i%3]))
    skid=(base,time,back,u,k,work)=>{
      const loading=work?smooth(time,2.67,3.07):back?1-smooth(u,.693,.809):0
      holder.visible=loading>.001
      if(holder.visible){
        bone.updateWorldMatrix(true,false)
        holder.matrix.multiplyMatrices(bone.matrixWorld,bind)
        holder.matrixWorldNeedsUpdate=true
        cargo.scale.set(.65+.35*loading,loading,1)
        cargo.position.y=.056+.18*bump(loading,.025,1)
      }
      const phase=(u-.264)/.364
      for(let i=0;i<gravel.length;i++){
        const chip=gravel[i]
        chip.visible=!work&&!back&&phase>=0&&phase<1
        if(!chip.visible)continue
        const r=.286+phase*(.57+.069*(i%3)),angle=i*2.401
        chip.position.set(base.x+r*Math.sin(angle),base.y+.025+4*phase*(1-phase)*(.118+.066*(i%3)),base.z+r*Math.cos(angle))
        chip.rotation.set(7*phase,angle,11*phase)
        chip.material.opacity=.95*(1-phase*phase)
        chip.scale.set(1-phase,1.67-phase,.92-phase*.5)
      }
    }
  }
  if(key==='thread'){
    const geometry=new T.BufferGeometry(),indices=[]
    const position=new T.Float32BufferAttribute(new Float32Array(3*2*25),3)
    for(let i=0;i<48;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3)
    geometry.setAttribute('position',position);geometry.setIndex(indices)
    silk=part(geometry,'#d7ffff')
  }
  const prop=accents(key,part)
  const ripples=key==='drum'?[0,1].map(()=>part(new T.TorusGeometry(.96,.021,5,48),'#ffca74')):[]
  return {
    draw(from,to,k,camera,time,back,u,base,work,target){
      prop?.(to,k,camera,time,back,u,base,work,from,target)
      if(skid)skid(base,time,back,u,k,work)
      if(silk){
        const alpha=k.thread
        silk.visible=alpha>.005
        if(!silk.visible)return
        silk.material.opacity=alpha*.92
        mid.lerpVectors(from,to,.43)
        mid.y+=Math.min(.73,.25*from.distanceTo(to))+.078*Math.sin(4*time)
        const b=silk.geometry.attributes.position
        eye.set(Math.sin(camera),.33,Math.cos(camera))
        for(let i=0;i<=24;i++){
          const f=i/24
          vertex.copy(from).multiplyScalar((1-f)**2).addScaledVector(mid,2*f*(1-f)).addScaledVector(to,f*f)
          tangent.copy(mid).multiplyScalar(1-2*f).addScaledVector(from,f-1).addScaledVector(to,f)
          right.crossVectors(tangent,eye).normalize().multiplyScalar(.0085+.003*Math.sin(f*Math.PI))
          b.setXYZ(i*2,vertex.x-right.x,vertex.y-right.y,vertex.z-right.z)
          b.setXYZ(i*2+1,vertex.x+right.x,vertex.y+right.y,vertex.z+right.z)
        }
        b.needsUpdate=true
      }
      if(ripples.length)for(let i=0;i<2;i++){
        const v=ripples[i],phase=work?((time*7.1/tau+.045)%1)*2.1-i*.4:(u-(back?.47:i?.747:.42))/.24
        v.visible=phase>=0&&phase<1
        if(!v.visible)continue
        v.position.copy(base);v.position.y+=.016+i*.012
        v.rotation.x=-Math.PI/2
        v.scale.setScalar((work?.29:.39)+phase*(work?.43:.73))
        v.material.opacity=.62*(1-phase)**2
      }
    },
    dispose(){
      group.removeFromParent()
      for(const m of pieces){m.geometry.dispose();m.material.dispose()}
    }
  }
}

export function setPose(body,mesh,k,origin,land,scale,facing,camera,foot=0){
  const cs=Math.cos(camera),sn=Math.sin(camera),r=scale*Math.max(.0001,k.size)
  const m=mesh.height*.49
  body.visible=k.size>.001
  body.rotation.set(k.pitch,facing+k.yaw,k.roll,'YXZ')
  body.scale.set(r*k.width,r*k.height,r*k.thick)
  // pivot used by the imported mesh is on its sole. Rotate about the mass centre.
  const centre=mesh.poseCentre??(mesh.poseCentre=new T.Vector3())
  centre.set(0,(m+foot)*r*k.height,0).applyQuaternion(body.quaternion)
  body.position.lerpVectors(origin,land,k.travel)
  const settled=k.fall??k.travel
  body.position.y=mix(origin.y,land.y,settled)+k.rise+settled*m*r*k.height
  body.position.x+=k.side*cs+k.depth*sn
  body.position.z+=-k.side*sn+k.depth*cs
  body.position.sub(centre)
}
