// Miniatures follow their own skeletons. A legged friend plants its feet,
// a whale swims and the spider moves alternating tripods plus its front pair.
import * as T from '../assets/vendor/three.mjs'
// Fitted to the height of the keycaps on each rig. Shoulder XYZ, elbow XY, wrist X.
const typing={
  caster:[-1.320,-0.284,-0.174,-0.432,0.003,0.465],
  mallet:[-1.119,-0.315,-0.070,-0.391,-0.406,0.473],
  rod:[-1.342,-0.400,0.034,-0.229,-0.360,0.761],
  mage:[-1.208,-0.236,-0.297,-0.343,-0.154,0.613],
  heavy:[-.312,.0258,-.272,-.6767,-1.1245,1.0925],
  disc:[-1.377,-0.496,-0.030,0.065,-0.259,0.634],
  guard:[-1.499,-0.432,0.009,0.049,-0.201,0.776],
  crown:[-1.079,-0.283,-0.120,-0.476,-0.292,0.564],
  twin:[-1.183,-0.302,0.002,-0.552,-0.649,0.699],
  gauntlet:[-1.259,-0.412,-0.235,-0.764,0.169,0.856],
  palm:[-1.035,-0.542,-0.075,-1.044,-0.021,0.739],
}
export function companion(root,spec){
  const bones=new Map()
  root.traverse(b=>{if(b.isBone)bones.set(b.name,{b,rest:b.quaternion.clone()})})
  const hull=bones.get('Hull')
  if(!hull||!bones.has('PawR')||!bones.has('PawL'))throw Error('Missing creature joints in '+spec.id)
  const e=hull.b.rotation.clone(), delta=new T.Quaternion()
  function pose(key,pitch=0,yaw=0,roll=0){
    const link=bones.get(key)
    if(link)link.b.quaternion.copy(link.rest).multiply(delta.setFromEuler(e.set(pitch,yaw,roll,'YXZ')))
  }
  const animal=spec.gait,swimmer=animal==='swim', spider=animal==='crawl', owl=animal==='wings'
  let sit=0,sleep=0,wave=0,active=0,hold=0,stretch=0
  const pet=spec.rig==='buddy'
  const floatPet=pet&&['flutter','glide','hover','soar','levitate'].includes(animal)
  const frog=animal==='hop', carrying=animal==='carry', trot=animal==='trot'
  const offset=swimmer?.896:frog?.371:spider?.5:trot?.386:animal==='levitate'?.44:pet?.58:.37
  const hand=bones.get('PawR').b
  const emitter=bones.get('Reel')?.b??hand
  if(spec.rig==='humanoid'){
    const role=spec.style, iron=role==='gauntlet'||role==='palm', heavy=role==='heavy'
    const web=role==='caster', comic=role==='twin', wizard=role==='mage', crown=role==='crown'
    const sea=role==='mallet'||role==='rod'
    const cape=bones.get('Cape')?.b
    const hammer=bones.get('Hammer')?.b, shield=bones.get('Shield')?.b
    const centre=shield?.position.clone()
    const drop=heavy?.33:role==='rod'?.122:role==='guard'?.119:.139
    // Wrist sockets, gauntlet thickness and forearm lengths come from the sculpt.
    const stroke=typing[role]
    const hinges=heavy?[-1,1].map(s=>({
      finger:new T.Vector3(-.251,-s*.241,-s*.937).normalize(),
      thumb:new T.Vector3(.968,-s*.062,-s*.243).normalize()
    })):null
    function angle(name,axis,turn){
      const k=bones.get(name)
      if(k)k.b.quaternion.copy(k.rest).multiply(delta.setFromAxisAngle(axis,turn))
    }
    let flick=0, joke=0, drive=0
    const mix=(a,b,k)=>a+(b-a)*k
    return {hand,emitter,joints:bones.size,seatDrop:drop,
      get seated(){return sit},
      tick(t,dt,first,kind,seated,walk,phase,look,nod,groove,carried,signal=0,mirror=false,quip=0,smash=0){
        const approach=(x,target,speed=10)=>x+(Number(target)-x)*(first?1:1-Math.exp(-speed*dt))
        const beat=phase*Math.PI*2, step=Math.sin(beat)*walk
        sit=approach(sit,seated)
        sleep=approach(sleep,kind==='doze')
        wave=approach(wave,['raise','point','talk','wave'].includes(kind))
        active=approach(active,['type','play','mouse','game'].includes(kind))
        hold=approach(hold,!!carried||kind==='sip'||kind==='standSip')
        stretch=approach(stretch,kind==='stretch'||kind==='cheer')
        flick=approach(flick,Math.min(1,signal),22)
        joke=approach(joke,comic?quip:0,18)
        drive=approach(drive,heavy?smash:0,35)
        const blow=drive*flick*(1-.623*sit), wind=heavy?(flick-drive*flick)*(1-.551*sit):0
        const breath=Math.sin(2.06*t)*.014, dance=Math.sin(t*3.81)*groove
        pose('Hull',0,.092*step,-.034*step)
        pose('Rib',.088*walk+(.08+(heavy?.063:0))*active+(comic?.044:-.032)*sit+.17*sleep+breath-.106*wind+.453*blow,
          -.186*step+(iron||wizard?-.04:-.195)*flick+.591*wind-.112*blow,.12*dance-.057*flick+.271*wind+.298*blow)
        pose('Face',nod+.072*active+.25*sleep-.049*wave-.073*flick+.108*joke+.031*Number(crown)*sit*flick,
          look+.072*step-.147*flick,.025*Math.sin(t*1.9)+.06*dance-.072*wave+.134*joke)
        pose('Ribbon',.143*Math.cos(t*2.5)+walk*.218,.23*Math.sin(t*3)+.422*walk,.131*Math.sin(t*4.23)+flick*.42)
        if(cape)cape.scale.set(1-(wizard?.42:crown?.36:sea?.372:.32)*sit,1-.423*sit,1-(wizard?.143:sea?.364:.327)*sit)
        const hem=bones.get('Hem')?.b
        if(hem)hem.scale.y=1-.577*sit
        pose('Cape',-.216*sit+.148*walk+(.05-.038*sit)*Math.cos(t*2.5)+.136*flick*(1-sit),
          .14*walk*Math.sin(t*3)+.125*flick*(1-sit),.05*step)
        // Reclaim desk space for the keyboard. The hammer grows back into the
        // palm when the arm has cleared the table, never below the wrist.
        if(hammer)hammer.scale.setScalar(Math.max(.0001,1-sit*(1-Math.min(1,Math.max(0,flick*2.48-.96)))))
        if(shield){
          const throwIt=role==='disc'?flick:.072*flick
          shield.position.copy(centre)
          shield.position.x+=.224*throwIt+.343*Math.sin(throwIt*Math.PI)
          shield.position.z+=.075*sit+.718*throwIt
          shield.position.y+=.115*sit+(.249+.07*sit)*throwIt
          pose('Shield',-.098*sit,.17*sit+(role==='disc'?2.91*throwIt+2.14*(1-sit)*(1-throwIt)+.129*Math.sin(3.13*t)*throwIt:.19*throwIt),.085*Math.sin(t*3)*throwIt)
        }
        for(const s of [-1,1]){
          const l=s<0?'R':'L',foot=Math.max(0,Math.sin(beat+(s>0?Math.PI:0)))*walk
          const lift=Math.min(1,(s<0?wave:0)+stretch)
          const reach=(s<0||wizard||heavy||role==='palm'||role==='disc'&&s>0)?flick:0
          const release=web?reach:0
          const key=active*(1-reach)*(1-lift)
          const curl=(s<0?hold:0)*(1-reach)
          const tap=Math.sin(t*12+s*1.7)
          const braced=heavy?(1-sit)*(1-walk):0
          pose('Hip'+l,-1.396*sit+s*.47*step-.16*foot-(.23+.236*blow)*braced,-s*(.086*sit+.151*braced),s*(.066+.185*braced))
          pose('Knee'+l,1.114*sit+.49*foot+.074*(1-sit)+(.35+.423*blow)*braced)
          pose('Foot'+l,.118*sit-.242*foot-(.205+.187*blow)*braced,-s*.092,-s*.181*braced)
          if(comic)pose('Scabbard'+l,-.218*sit,0,s*(.28*sit-.063*flick))
          // Poses blend in local joint space so a wave can grow directly out of a keystroke.
          let ux=(heavy?.087:-.1)-.395*s*step+(heavy?.226*sit:0)-.32*curl,
              uy=0,uz=(heavy?.101+.133*sit:-.097)*s
          let ex=-.213-.073*walk-1.53*curl,ey=-s*.47*curl,ez=0
          let px=.12,py=0,pz=0
          if(heavy&&key>.0005){
            // Four tangent pads strike adjacent keys. Keep the two wrists
            // outside the key bed and lift alternate hands from the elbow.
            const up=.5-.5*tap
            const [a,b,c,d,f,g]=stroke
            ux=mix(ux,a-.008-.021*up,key)
            uy=mix(uy,b*s,key)
            uz=mix(uz,c*s,key)
            ex=mix(ex,d-.024*up,key)
            ey=mix(ey,f*s,key)
            ez=mix(ez,-s*.2423,key)
            px=mix(px,g-.026*up,key)
            py=mix(py,-s*1.1224,key)
            pz=mix(pz,s*.5682,key)
          }else if(key>.0005){
            const [a,b,c,d,e,f]=stroke??[-1.254,-.31,-.041,-.247,-.142,.432]
            const strike=.5+.5*tap
            ux=mix(ux,a-.027+.015*strike,key)
            uy=mix(uy,(b+.032*Math.cos(5.1*t+s))*s,key)
            uz=mix(uz,c*s,key)
            ex=mix(ex,d-.044*(1-strike),key)
            ey=mix(ey,e*s,key)
            px=mix(px,f-.11*(1-strike),key)
          }
          if(lift>0){
            ux=mix(ux,heavy?-2.063:-2.336,lift);uy=mix(uy,s*.19,lift)
            uz=mix(uz,.446*s,lift)
            ex=mix(ex,heavy?-.622:-.438,lift);ey=mix(ey,-.065*s,lift)
            ez=mix(ez,s*(-.065+.147*Math.sin(t*6.72)),lift)
            px=mix(px,-.203,lift);pz=mix(pz,.29*wave*Math.sin(t*6.75),lift)
          }
          if(reach>0){
            let goal=[-.71,-.04*s,.742*s,-1.308,-.127*s,0,-.17]
            if(web)goal=[-1.366,0,.182*s,-.408,-.127*s,0,-1.314]
            if(iron)goal=role==='gauntlet'?[-1.458,-.274,.061,-.036,0,0,-1.563]
              :s<0?[-1.246,-.477,-.189,-.107,0,0,-.621]:[mix(-.59,.211,sit),.021,.179+.63*sit,mix(-.726,-.454,sit),.042,.073,-.212]
            if(sea)goal=role==='mallet'?[-1.259,s*.072,1.265*s,-.839,s*.036,0,.203]:[-.954,s*.241,.36*s,-.754,s*.164,-.392*s,-.315]
            if(heavy){
              // Counterbalance with the left hand, the right arcs down onto the pallet.
              goal=s<0?[mix(-2.636,-.633,drive),.084,mix(-.411,-.301,drive),mix(-.652,-.206,drive),.196,0,.051]
                :[-.357,-.087,.438,-.397,-.243,0,.088]
              if(sit>.001){
                const overDesk=s<0?[-2.34+1.11*drive,.082,-.456,-.57+.27*drive,.054,0,.027]
                  :[.352+.084*drive,-.081,.228,-.158,-.04,0,.141]
                for(let i=0;i<goal.length;i++)goal[i]=mix(goal[i],overDesk[i],sit)
              }
            }
            if(wizard)goal=s<0?[-1.243,.174,-.131,-.906,.406,.116,-.292]:[-1.039,-.42,.114,-1.395,-.397,.183,.066]
            if(crown)goal=[-.821,-.71,-.726,-1.492,.236,-.267,-.215]
            if(shield&&role==='disc')goal=s>0?[-1.319,.18,.054,-.372,.033,.056,.1]:[-.933,.039,-.452,-.913,.49,.146,.026]
            if(comic)goal=[-1.72,-.487,-1.24,-1.766,-.209,.337,-.107]
            ux=mix(ux,goal[0],reach);uy=mix(uy,goal[1],reach);uz=mix(uz,goal[2],reach)
            ex=mix(ex,goal[3],reach);ey=mix(ey,goal[4],reach);ez=mix(ez,goal[5],reach);px=mix(px,goal[6],reach)
          }
          if(joke>0&&s<0){
            ux=mix(ux,-1.286,joke);uy=mix(uy,.305,joke);uz=mix(uz,.146,joke)
            ex=mix(ex,-.985,joke);ey=mix(ey,.226,joke);ez=mix(ez,-.025,joke)
            px=mix(px,-.184,joke);pz=mix(pz,.312*s,joke)
          }
          pose('Sleeve'+l,ux,uy,uz)
          pose('Elbow'+l,ex,ey,ez)
          pose('Paw'+l,px,py,pz)
          if(iron){
            bones.get('Paw'+l).b.rotateY(-s*(.73*reach+(role==='palm'&&s>0?-.55*reach:0)))
            const fist=Math.max(0,1-.83*key-reach*(role==='palm'&&s>0?.12:1)-.81*wave)
            pose('Grip'+l,1.25*fist)
            pose('GripTip'+l,1.35*fist)
          }
          if(heavy){
            const grasp=Math.max(0,(.757+(s<0?.241:-.353)*reach+.19*walk)*(1-key-.914*lift))
            const hinge=hinges[+(s>0)]
            angle('Thumb'+l,hinge.thumb,(.824+.153*reach)*grasp)
            bones.get('Thumb'+l)?.b.rotateOnAxis(hinge.finger,-.992*key-.293*lift)
            angle('Curl'+l,hinge.finger,(1.348+.132*reach)*grasp)
            angle('CurlTip'+l,hinge.finger,(1.26+.144*reach)*grasp)
            bones.get('Paw'+l).b.rotateY(-s*(-.092*(1-key)-1.384*lift))
          }
          if(web){
            pose('Index'+l,(1-release)*(1.54-.126*key),0,-s*.147*release)
            pose('Little'+l,(1-release)*(1.56-.126*key),0,s*.213*release)
            pose('Thumb'+l,.69*(1-release),-.51*s*release,-.27*s*release)
          }
        }
        return -drop*sit+.033*Math.abs(step)-.086*blow*(1-sit)
      }}
  }
  if(animal==='tripod'){
    // A jumping spider alternates two sets of four. Its front leg is also
    // an arm: after landing it copies its owner's salute.
    return {hand,emitter,joints:bones.size,seatDrop:-.549,
      tick(t,dt,first,kind,seated,walk,phase,look,nod,groove,carried,signal=0){
        const k=first?1:1-Math.exp(-13*dt)
        sit+=(Number(seated)-sit)*k
        active+=(Number(['type','play','game','mouse'].includes(kind))-active)*k
        wave+=(Number(['wave','talk','raise','cheer'].includes(kind))-wave)*k
        sleep+=(Number(kind==='doze')-sleep)*k
        const tap=Math.max(signal,wave),breath=Math.sin(t*2.75),beat=phase*2*Math.PI
        pose('Hull',.028*walk,.027*walk*Math.sin(beat),.02*groove)
        pose('Face',nod+.182*sleep-.09*tap-.024*breath,look*.8,.083*Math.sin(t*2.5)-.119*tap)
        pose('Bobbin',-.064*breath-.171*tap,.076*Math.sin(beat)*walk)
        for(const s of [-1,1]){
          const l=s<0?'R':'L'
          const sign=s===-1?tap:0
          const key=active*(.47+.45*Math.sin(t*11+s*1.71))
          pose('Paw'+l,-.237*sign-.24*key,s*.13*sign,s*(.603*sign+.16*key))
          for(let j=0;j<4;j++){
            const ph=beat+Math.PI*((j+(s>0?1:0))%2)
            const up=Math.max(0,Math.sin(ph))*walk
            pose(l+j,0,s*.36*walk*Math.cos(ph),s*.306*up)
            pose(l+j+'Tip',-.115*up,0,s*(j===0?.29*key+.33*sign:0))
          }
        }
        return .55*sit+.042*Math.abs(Math.sin(beat))*walk+.021*tap
      }}
  }
  if(spec.rig==='helper'){
    const flies=['cloud','ray','jelly','bat','paper'].includes(animal)
    const perch=flies?.695:.525
    return {hand,emitter,joints:bones.size,seatDrop:-perch,
      tick(t,dt,first,kind,seated,walk,phase,look,nod,groove,carried,signal=0){
        const k=first?1:1-Math.exp(-10*dt)
        sit+=(Number(seated)-sit)*k
        sleep+=(Number(kind==='doze')-sleep)*k
        wave+=(Number(kind==='raise'||kind==='cheer')-wave)*k
        active+=(Number(['type','mouse','game','play'].includes(kind))-active)*k
        const a=2*Math.PI*phase,cycle=Math.sin(t*3.1), foot=Math.sin(a)*walk
        const beat=(1-sleep)*(.45+.38*active+.35*walk)
        const working=Math.max(active,signal)*(1-sleep)
        if(animal==='tracks'){
          // The tracks rest on the floor. Only their suspension, mast and forks move.
          const lift=.046+(.12+.386*working)*(.5+.5*Math.sin(t*2.91-.7))+.267*wave
          pose('Hull',.014*walk,0,.011*walk*Math.sin(2*a))
          pose('Face',.08*sleep-.021*lift,.53*look,.019*cycle)
          pose('Crest',0,2.32*t,0)
          for(const s of [-1,1]){
            const suffix=s>0?'L':'R'
            pose('Paw'+suffix,0,0,s*lift)
            pose('Track'+suffix,.014*walk*Math.sin(a*4+s*.68),0,-.014*s*foot)
          }
          return sit*perch
        }
        const water=['sail','ray','jelly'].includes(animal)
        pose('Hull',.07*walk+.065*active+.04*cycle,look*.17+(water?.085*Math.sin(t*1.29):0),
          .1*foot+.104*groove*Math.sin(t*4)+.081*beat*Math.sin(t*2.4))
        pose('Face',nod+.18*sleep+.044*Math.sin(t*3.71),look*.86,.059*cycle-.07*wave)
        if(animal==='cloud')pose('Crown',0,t*(5+4*active+walk*7),0)
        if(animal==='orbit')pose('Crown',0,t*1.7,.17*cycle)
        pose('Crest',.066+.06*cycle,0,.061*cycle)
        pose('Pennant',0,.28*Math.sin(t*2.91),.074*cycle)
        pose('Tail',.123*Math.cos(t*3.196),.27*Math.sin(t*2.112),.1*foot)
        pose('Fire',.093*Math.cos(t*4.26),0,.143*Math.sin(t*5.72))
        if(animal==='jelly'){
          for(let j=0;j<6;j++){
            const sin=Math.sin(4.32*t-.47*j),cos=Math.cos(t*3.25-j*.78)
            pose('Veil'+j,.19*sin+.08*walk,.071*cos,.137*cos+.067*working*sin)
          }
          pose('Bubble',.2*cycle,.165*foot,.264*Math.sin(4.31*t-.57))
        }
        if(animal==='tentacles'){
          for(let j=0;j<6;j++){
            const slope=(j+.5)*Math.PI/3
            const kick=.122*Math.sin(4.58*t+j*1.582)*(.49+working)+.17*walk*Math.cos(a+j)
            pose('Tentacle'+j,-kick*Math.sin(slope),.117*cycle,kick*Math.cos(slope))
          }
          pose('Brush',.176*cycle,.193*working*Math.sin(5.8*t),.486*working*Math.sin(t*3.15))
        }
        for(const s of [-1,1]){
          const l=s<0?'R':'L'
          const pulse=Math.sin(t*9.74+s*1.737)
          let pitch=-.598*active-.142*active*pulse
          let lift=.033*cycle+.142*foot
          if(animal==='drum')pitch=-.63*beat*(1+.74*pulse)
          if(animal==='crab'){
            const squeeze=.5+.5*Math.cos(t*7.26+.486*s)
            lift=.172*beat*Math.sin(t*6.4+s)+working*(.116-.29*squeeze)
            pose('Jaw'+l,0,0,-s*(.033+.41*working)*squeeze)
            pose('Sensor'+l,-.062+.068*squeeze,.137*Math.sin(3.83*t+s*.18),s*.064*cycle)
          }
          if(animal==='bat')pose('Ear'+l,-.175*cycle,.09*cycle,s*(.07+.297*working*Math.sin(7.341*t+s)))
          if(animal==='flame'){pitch=-.194*cycle;lift=.188+.199*Math.cos(5.514*t)}
          if(animal==='sail')pitch=.367*Math.sin(t*3.3+s*.36)
          if(animal==='tentacles'||animal==='jelly'){pitch=.17*Math.sin(t*3.5+s);lift=.16*cycle}
          if(['paper','bat','ray'].includes(animal)){
            const beatSpeed=animal==='bat'?10.5:animal==='ray'?3.9:6.4
            lift=(animal==='bat'?.78*(1-.894*working):animal==='paper'?.982:.735)*beat*Math.sin(t*beatSpeed)
            if(animal==='bat')lift-=.65*working
            if(animal==='paper')lift+=.189*working
            pitch=0
          }
          if(animal==='cloud')lift=.117+.276*working*Math.cos(t*4.3+s*.09)
          if(animal==='tentacles'&&s<0){lift=.134+.389*Math.sin(t*3.15)*working; pitch-=.26*working}
          pose('Paw'+l,pitch,.083*Math.cos(t*3+s),s*(lift+(s<0?wave*.88:0)))
          pose('Foot'+l,-.4*foot*s,0,.07*s*cycle)
        }
        const hover=flies?.299+.062*cycle:(animal==='sail'?.049+.033*cycle:.061*Math.abs(foot))
        // Keep the low crab feet and the sail's oars clear during a stride.
        const clearance=animal==='crab' ? .085 : animal==='sail' ? .065 : 0
        return (hover+clearance*walk)*(1-sit)+sit*(perch+.031*cycle)-sleep*.06
      }}
  }
  return {hand,emitter,other:bones.get('PawL').b,joints:bones.size,seatDrop:-offset,
    get seated(){return sit},
    tick(t,dt,first,kind,seated,walk,phase,look,nod,groove,carried,signal=0,mirror=false){
      const approach=(x,b)=>x+((b?1:0)-x)*(first?1:1-Math.exp(-10*dt))
      sit=approach(sit,seated)
      sleep=approach(sleep,kind==='doze')
      wave=approach(wave,kind==='raise'||kind==='point'||kind==='talk')
      active=approach(active,['type','game','play','mouse'].includes(kind))
      hold=approach(hold,carried||kind==='sip'||kind==='standSip')
      stretch=approach(stretch,kind==='stretch'||kind==='cheer')
      const a=phase*Math.PI*2, pace=Math.sin(a)*walk
      const yaw=look*(1-walk)
      const breathe=Math.sin(t*2.73)*.024
      const lift=swimmer ? .262+.064*Math.sin(2.48*t) : floatPet?.22+.086*Math.cos(3.37*t): (.063+.028*Number(spider))*Math.abs(pace)
      const focus=active*.036*Math.sin(t*4.19)
      const tilt=groove*.111*Math.sin(t*4.83)+pace*.042
      pose('Hull',swimmer?.07*Math.sin(t*2.53)+nod+.1*sleep-.143*sit:focus+.083*walk,
        swimmer?yaw*.547+.067*Math.sin(2.5*t)+(mirror?1:-1)*.279*sit:yaw*.147,tilt+breathe*.4)
      // Keep the head clear of shoulder-mounted instruments.
      if(carrying)pose('Face',nod*.32+breathe+.07*sleep,yaw*.27,.025*Math.sin(t*1.62)-wave*.03)
      else pose('Face',nod+breathe+.221*sleep-.105*wave,yaw*.88,.065*Math.sin(t*1.62)-wave*.14+tilt*.8)
      pose('Tail',swimmer?.33*Math.sin(3*t+1)+.768*sit:.128*Math.cos(3*t),swimmer?.08*Math.cos(2*t)+.373*sit:.244*Math.sin(2.4*t),pace*.15)
      pose('Bulb',.08*Math.sin(3*t)+.099*pace)
      if(pet){
        pose('Prop',0,0,t*(active*5.72+1.2+walk*6.11))
        const cursor=bones.get('Cursor')?.b
        if(cursor)cursor.scale.setScalar(active||t%1.84<1.3?1:.28)
        pose('Crest',.056*Math.sin(t*2.84),0,.123*Math.cos(t*2.44))
      }
      pose('Steam',.08*Math.sin(t*2.4),0,.165*Math.sin(t*3.21))
      pose('Lens',0,0,.063*Math.sin(t*3.04)+wave*.142)
      pose('Crest',.118*Math.sin(t*2.9))
      pose('Pennant',-.09*Math.sin(t*2.1),.154*Math.sin(t*2.7))
      pose('Shutter',0,0,(.06+.196*active)*Math.max(0,Math.sin(t*4.6)))
      for(const side of [-1,1]){
        const l=side===1?'L':'R', reach=Math.max(side<0?wave:0,(mirror?side>0:side<0)?signal:0)+stretch*.65
        if(trot){
          // Opposite fore and hind legs move together, with a short forepaw salute.
          pose('Foot'+l,-.31*pace*side-.16*sit)
          pose('Paw'+l,.31*pace*side-.24*sit-.44*reach,0,.19*reach*side)
          continue
        }
        if(carrying){
          pose('Foot'+l,-.44*pace*side-.48*sit,.05*side)
          pose('Paw'+l,-.09*side*pace-.09*reach-.042*active*Math.sin(t*6+side),0,.065*side*reach)
          continue
        }
        if(frog)pose('Foot'+l,-.358*pace*side-.062*sit,side*(.064+.208*sit),0)
        else pose('Foot'+l,-.562*pace*side-.519*sit,.056*side,0)
        let open=owl?.17+.099*Math.sin(2.83*t)+walk*.54:swimmer?.18*Math.sin(3.45*t):0
        const work=active*(.52+.196*Math.sin(t*9.11+side*1.53))
        if(pet){
          if(animal==='soar')pose('Foot'+l,.238*Math.sin(6*t+.41*side),.086*side*Math.sin(2.97*t),side*.25*Math.cos(4.9*t))
          pose('Wing'+l,0,-side*(.31+.17*active)*Math.sin(9.12*t),side*.14*Math.cos(6.23*t))
          if(animal==='soar'||animal==='glide')open=(.25+.18*walk)*Math.sin(4.56*t)
          if(animal==='scuttle')open=.114*Math.sin(5.2*t+side*2)
        }
        if(owl)open+=work*.38+stretch*.45+signal*(.88+.114*Math.cos(t*4.15))
        // The claw and glove already point up at rest. A full shoulder
        // swing sends them through the face during a summon.
        const raised=pet&&(animal==='scuttle'||animal==='hover'||animal==='levitate')
        const swing=raised ? (animal==='scuttle'?-.21:.24) : 1.67
        const pitch=raised ? .37*reach-.19*work : frog ? -.552*sit-.032*active*Math.sin(t*7.21+side*1.57) : -work
        pose('Paw'+l,pitch-.252*side*pace-(side<0?hold*(raised?-.35:.94):0)+(frog?-.015:.182)*sleep,
          -side*active*.16,side*(open+(owl?wave:reach)*(swing+(raised?.05:.18)*Math.sin(t*5.95))+.095*groove))
        if(spider)for(let j=0;j<4;j++){
          const clock=a+Math.PI*(j%2)+(side<0?Math.PI:0)
          const up=Math.max(0,Math.sin(clock))*walk
          pose(l+j,.147*Math.cos(clock)*walk,side*.32*Math.cos(clock)*walk,
            side*(.465*up+(j===0?work*.52+reach*.866:.016*Math.sin(3*t+j))))
        }
      }
      return lift+(offset-(swimmer?.262:floatPet?.22:0))*sit-(frog?.003:.052)*sleep
    }}
}
