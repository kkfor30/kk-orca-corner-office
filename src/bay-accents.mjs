// Small props exist only during a summon. Every object is owned by the calling theatre.
import * as T from '../assets/vendor/three.mjs'
const tau=Math.PI*2
const unit=n=>Math.min(1,Math.max(0,n))
function smooth(x,a,b){const p=unit((x-a)/(b-a));return p*p*(3-2*p)}
function point(v,o,x,y,z,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  v.position.set(o.x+c*x+s*z,o.y+y,o.z+c*z-s*x)
}
function show(v,alpha,scale=1){
  v.visible=alpha>.005&&scale>.001
  if(v.visible){v.material.opacity=unit(alpha);v.scale.setScalar(scale)}
}
const pulse=(t,speed,delay)=>(t*speed+delay)%1
function scatter(n,fn){return Array.from({length:n},(_,i)=>fn(i))}
function flat(inner,r,n,start=0,angle=tau,diamond=false){
  const geometry=new T.BufferGeometry(),positions=[],tri=[]
  if(!inner)positions.push(0,0,0)
  for(let j=0;j<=n;j++){
    const a=start+j*angle/n,c=Math.cos(a),s=Math.sin(a),d=diamond&&j%2?.265:r
    positions.push(c*d*(diamond?.76:1),s*d,0)
    if(inner)positions.push(c*inner,s*inner,0)
    if(!j)continue
    if(inner){const ix=(j-1)*2;tri.push(ix,ix+2,ix+1,ix+1,ix+2,ix+3)}
    else tri.push(0,j,j+1)
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(tri)
  return geometry
}
const star=()=>flat(0,1,8,0,tau,true)
export function accents(key,part){
  const puff=(color,r=1)=>part(new T.SphereGeometry(r,10,8),color)
  const oval=(color,segments=42)=>part(flat(0,1,segments),color)
  const arc=(color,radius,thickness,length)=>part(new T.TorusGeometry(radius,thickness,5,36,length),color)
  // A drop falls, the octopus rises through a pool, the spot contracts around the brush.
  if(key==='ink'){
    const ink=oval('#283065'),edge=oval('#7198b4'),drop=puff('#292450')
    const flecks=scatter(4,i=>puff(i%2?'#786adc':'#2e467c',.043))
    return (to,k,yaw,t,back,u,base,work,from,land)=>{
      const f=back?1-u:u
      const open=smooth(f,.184,.338)
      const splash=(f-.246)/.244
      const stretch=.476+.067*k.impact+.031*Math.sin(3*t)
      for(const [i,o] of [edge,ink].entries()){
        show(o,open*(i?.88:.74))
        if(!o.visible)continue
        point(o,land,0,.014+i*.004,0,yaw)
        o.rotation.set(-Math.PI/2,0,yaw)
        o.scale.set((stretch-.039*i)*open*1.23,(stretch-.027*i)*open*.943,1)
      }
      show(drop,1,smooth(f,.012,.069)*(1-smooth(f,.231,.31)))
      drop.position.lerpVectors(from,land,smooth(f,.012,.279))
      drop.position.y+=.08+.22*Math.sin(Math.PI*unit(f/.279))
      if(drop.visible)drop.scale.set(drop.scale.x*.081,drop.scale.x*.124,drop.scale.x*.081)
      for(let i=0;i<flecks.length;i++){
        const m=flecks[i],v=splash-i*.047
        show(m,1,v>0&&v<1?Math.sin(Math.PI*v):0)
        if(!m.visible)continue
        const r=.25+.47*v,a=i*2.4
        point(m,land,r*Math.cos(a),.027+(.27+.069*i)*4*v*(1-v),r*Math.sin(a),yaw)
      }
    }
  }
  // The bell sheds air bubbles. The reflections stay camera-facing as the view turns.
  if(key==='bubble'){
    const air=scatter(5,()=>[arc('#69c6d6',1,.084,tau),arc('#ffffff',.788,.143,.97)])
    return (to,k,yaw,t,back,u)=>{
      for(let i=0;i<air.length;i++){
        const q=pulse(t,.613,i*.2),side=i%2?1:-1
        const r=(.047+i*.014)*Math.sin(Math.PI*q)**.59*k.size
        const x=side*(.241+.194*q+.062*Math.sin(t*4.1+i)),y=q*.973-.33
        const [bubble,shine]=air[i]
        for(const o of air[i]){
          show(o,o===bubble?.84:1,r)
          if(!o.visible)continue
          point(o,to,x,y,-.086+.123*Math.cos(i),yaw)
          o.rotation.set(-.082,yaw,o===shine?1.42:0,'YXZ')
        }
      }
    }
  }
  // The ray sweeps the deck, leaving concentric sound fronts directly beneath its wings.
  if(key==='sonar'){
    const sonar=scatter(3,i=>arc(i?'#4bb4ce':'#3e8ab5',1,.024,tau))
    return (to,k,yaw,t,back,u,base,work,from,land)=>{
      for(let i=0;i<sonar.length;i++){
        const wave=sonar[i],q=pulse(t,.82,i/3)
        const s=smooth(back?1-u:u,.191,.532)
        show(wave,.85*s*(1-q)**.61,.076+.669*q)
        if(!wave.visible)continue
        wave.rotation.x=-Math.PI*.5
        wave.position.set(to.x,land.y+.023,to.z)
      }
    }
  }
  // Two swept, broken foam crests. Their centre stays on the hull through its turn.
  if(key==='sail'){
    const wake=scatter(4,i=>arc(i<2?'#66acc9':'#97ccda',1,.032,1.54))
    return (to,k,yaw,t,back,u,base,work,from,land)=>{
      const s=smooth(back?1-u:u,.169,.427)*smooth(k.fall??1,.82,1)
      for(let i=0;i<wake.length;i++){
        const side=i%2?1:-1, q=pulse(t,1.19,i<2?0:.5),m=wake[i]
        show(m,(1-q)**.6*s)
        if(!m.visible)continue
        point(m,to,0,0,-.032-.081*q,yaw+k.yaw)
        m.position.y=land.y+.015
        m.rotation.set(-Math.PI/2,0,yaw+k.yaw+(side>0?-.33:Math.PI-1.21))
        m.scale.set(.392+.35*q,.323+.27*q,1)
      }
    }
  }
  if(key==='orbit'){
    const markers=scatter(3,i=>part(star(),i===1?'#db9043':'#edb452'))
    return (to,k,yaw,t)=>{
      for(let i=0;i<markers.length;i++){
        const s=markers[i],phi=[.19,.82,2.23][i]+.105*Math.sin(t*1.6+i)
        show(s,1,smooth(k.opening,.63,1)*(.053+.023*Math.cos(4*t+.76*i)))
        if(!s.visible)continue
        point(s,to,.5*Math.cos(phi),.483*Math.sin(phi)+.046,0,yaw)
        s.rotation.set(0,yaw,.11*Math.sin(i+4*t),'YXZ')
      }
    }
  }
  if(key==='cloud'){
    const billows=scatter(3,i=>puff(i%2?'#e8f6ff':'#cee4f3'))
    return (to,k,yaw,t,back,u)=>{
      const f=back?1-u:u
      for(let i=0;i<billows.length;i++){
        const p=billows[i],q=unit((f-.057-.026*i)/.567),a=i*tau/3
        const r=.086+.254*q
        show(p,.86,Math.sin(q*Math.PI)*(.071+.033*Math.cos(7*i)))
        point(p,to,r*Math.cos(a),r*Math.sin(a),.041*Math.sin(2*a),yaw)
      }
    }
  }
  if(key==='paper'){
    const pad=part(flat(0,1,44,.271,tau-.531),'#78ac61')
    const crease=part(new T.BoxGeometry(.269,.003,.015),'#bcd57c')
    return (to,k,yaw,t,back,u,base,work,from,land)=>{
      const s=smooth(back?1-u:u,.333,.752)
      show(pad,.91,s*.476)
      show(crease,.93,s)
      if(!pad.visible)return
      point(pad,land,0,.014,0,yaw);pad.scale.y*=.88
      pad.rotation.set(-Math.PI/2,0,yaw-.79)
      point(crease,land,-.142,.018,-.069,yaw);crease.rotation.y=yaw-.481
    }
  }
  if(key==='claw'){
    const nut=part(flat(.494,1,6),'#93623f')
    const brass=part(flat(.449,.918,6),'#eab546')
    const flash=part(star(),'#fff7be')
    return (to,k,yaw,t,back,u)=>{
      const f=back?1-u:u,g=smooth(f,.653,.949),turn=t*1.7
      const q=turn%1,step=Math.floor(turn)+smooth(q,.074,.34)
      const y=.32+.05*Math.sin(6*t)
      for(const [i,o] of [nut,brass].entries()){
        show(o,1,g*.108)
        if(!o.visible)continue
        point(o,to,.36,y+i*.014,.195+i*.01,yaw)
        o.rotation.set(.242,yaw,step*Math.PI/3,'YXZ')
      }
      show(flash,1,g*.085*Math.max(0,Math.sin(Math.PI*(q-.32)*5))*Number(q>.32&&q<.52))
      point(flash,to,.45,y+.062,.212,yaw);flash.rotation.y=yaw
    }
  }
  return null
}
