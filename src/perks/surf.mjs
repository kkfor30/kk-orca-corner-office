import * as T from '../../assets/vendor/three.mjs'
import { mesh } from '../geometry.mjs'
import { clamp, mix, ramp } from './kit.mjs'
import { floorY } from '../plan.mjs'
import { spraySequence } from './spray-sequence.mjs'

const {sin,cos,PI}=Math
const noise=i=>{const x=sin(i*134.48+11.8)*3763.5;return x-Math.floor(x)}
export const impact=2.55

// One continuous surface per phase. V runs up the wave. Stretch the noise in
// the direction of travel so the skin breaks into streaks and thin torn edges.
const vertexShader=`
varying vec2 flow;
void main() {
  flow=vec2(uv.x,1.-uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec2 flow;
uniform float clock,opacity,span,night;
uniform int kind;
uniform sampler2D pattern;
void main() {
  float x=(flow.x-.5)*span,v=flow.y;
  // Broad ribbons of reflected sky run along the crest. Reserve the high
  // frequencies for the lace at the lip, never the whole back of the wave.
  float drift=.022*sin(x*1.8+clock*2.6)+.018*cos(2.85*x-clock*4.15);
  float y=v+drift;
  vec2 p=vec2(.0027*x,.042*y-.019*clock);
  float a=texture2D(pattern,p).r;
  float b=texture2D(pattern,p*vec2(4.6,6.1)+vec2(clock*.004,.07*a)).g;
  float grain=texture2D(pattern,p*vec2(22.,29.)).b;
  float field=.42*a+.36*b+.22*grain;
  float ridge=y+.26*(field-.49);
  float cap=smoothstep(.32,.55,ridge)*(1.-smoothstep(.73,.95,ridge));
  float lace=smoothstep(.51,.68,.61*b+.39*grain);
  float foam=cap*(.76+.36*lace)+.22*lace*smoothstep(.18,.48,ridge);
  float foot=(1.-smoothstep(.055,.23,ridge))*(.24+.4*b);
  float thin=smoothstep(.15,.6,v+.17*(a-.5));
  vec3 glass=vec3(.58,.927,.936);
  vec3 c=mix(vec3(.076,.442,.562),vec3(.08,.777,.747),thin);
  c=mix(c,glass,clamp(.09*a+.18*thin+.44*cap+.28*foot,0.,1.));
  c*=1.-.39*smoothstep(.685,.81,v);
  float coverage=smoothstep(.01,.27,v+.09*(b-.5))*(1.-smoothstep(.87,.99,v))*smoothstep(.01,.111,min(flow.x,1.-flow.x));
  float alpha=.68+.32*smoothstep(.04,.23,v);
  if(kind==2){
    c=mix(vec3(.16,.675,.76),glass,field);
    alpha=.49+.36*foam;
    coverage=smoothstep(.22,.51,v*1.45+field*.58)*(1.-smoothstep(.83,1.,v+.29*(field-.5)));
    foam=.74*smoothstep(.61,.98,v+.38*(field-.5))+.68*(1.-smoothstep(.15,.34,v));
  }
  c=mix(c,vec3(.945,1.,1.),clamp(foam*(.89+grain*.26)+foot*.71,0.,1.));
  c*=mix(vec3(1.),vec3(.34,.56,.75),night);
  gl_FragColor=vec4(c,coverage*opacity*alpha);
}`

function noiseMap(){
  const pad=document.createElement('canvas')
  pad.width=pad.height=128
  const c=pad.getContext('2d'),image=c.createImageData(128,128)
  for(let i=0;i<image.data.length;i++)image.data[i]=i%4===3?255:noise(i)*255
  c.putImageData(image,0,0)
  const map=new T.CanvasTexture(pad)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

const N=156,M=24
function ribbon(root,pattern,kind){
  const geo=new T.PlaneGeometry(1,1,N,M)
  const uniforms={night:{value:0},clock:{value:0},opacity:{value:1},span:{value:1},kind:{value:kind},pattern:{value:pattern}}
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,side:2})
  mat.forceSinglePass=true
  if(kind===0)mat.depthWrite=true
  const surface=new T.Mesh(geo,mat)
  surface.frustumCulled=false
  surface.renderOrder=[2,3,1][kind]
  root.add(surface)
  const pos=geo.attributes.position
  return {
    pos,
    show(t,span,opacity,night=0){
      uniforms.night.value=night
      surface.visible=opacity>.001
      uniforms.clock.value=t
      uniforms.span.value=span
      uniforms.opacity.value=opacity
      pos.needsUpdate=surface.visible
      return surface.visible
    },
    close(){geo.dispose();mat.dispose()},
  }
}

// The crest is projected onto the same screen as the DOM labels. The lowest
// deck disappears behind the opaque front, the upper deck stays legible.
function occlusion(cast,span,front){
  const previous=new Map(cast.map(a=>[a,a.pin.style.opacity]))
  return {
    paint(frame,sheets,age){
      const {project,scale}=frame
      const tops=sheets.map(({pos})=>{
        const row=Math.round(M*.56)*(N+1)
        const at=i=>project(pos.getX(row+i),pos.getY(row+i),pos.getZ(row+i))
        const left=at(0)[0],width=at(N)[0]-left
        return x=>at(Math.round(N*clamp((x-left)/width)))[1]
      })
      for(const a of cast){
        const [x,y]=project(a.x,a.y+floorY,a.z)
        let alpha=1
        for(const top of tops)alpha=Math.min(alpha,ramp(.55,-.8,(y-top(x))/scale))
        if(age>0&&age<1.82&&Math.abs(a.x)<.47*span){
          const intensity=ramp(.03,.49,age)*ramp(1.74,.74,age)
          const top=project(a.x,7.4*intensity,front+.85)[1]
          alpha=Math.min(alpha,1-.92*intensity*ramp(-.3,.8,(y-top)/scale))
        }
        if(alpha===1)a.pin.style.opacity=previous.get(a)
        else a.pin.style.opacity=alpha.toFixed(2)
      }
    },
    close(){for(const [a,value] of previous)a.pin.style.opacity=value},
  }
}

export function surf(kit,plan,reduced,cast,pins,layers){
  const front=plan.depth/2,span=plan.width+6
  const spray=color=>g=>mesh(g,new T.SphereGeometry(1,7,5),color,0,0,0)
  const drops=kit.batch(490+cast.length*5,spray('#f1ffff'),true)
  const splash=kit.batch(420+cast.length*5,spray('#80eeef'),true)
  const pattern=noiseMap(),sheets=[0,2].map(kind=>ribbon(kit.root,pattern,kind))
  const [swell,pool]=sheets
  const names=occlusion(cast,span,front)
  const sequence=spraySequence(kit,pins.clientWidth<pins.clientHeight?'swell-portrait':'swell-landscape',layers)
  // Sweep a breaking crest toward -Z. The shoulder rises off the sea first;
  // an overhanging lip folds back down ahead of the thick shoulder.
  function rise(t,width){
    const travel=ramp(.02,impact+.08,t)
    const force=ramp(.04,2.39,t)*ramp(3.06,2.51,t)
    const z=front+mix(7.65,1.34,travel)
    for(let i=0;i<=N;i++){
      const x=(i/N-.5)*width
      const bank=sin(x*.43+t*1.3)*.68+.32*sin(x*1.21-t*1.86)
      const energy=force*(.84+.119*bank)
      const height=(4.49+.12*cos(2.15*x-t*2.3))*energy
      const sweep=z+.43*sin(x*.40-t*1.67)+.12*cos(x*1.14+t)+.06*sin(3.1*x-.72*t)
      const curl=energy*(.86+.21*cos(x*.76+1.94*t))
      for(let j=0;j<=M;j++){
        const v=j/M
        const edge=ramp(.29,.60,v)
        const angle=(v-.515)*7.38
        const bump=.076*sin(3.28*x+v*4.1-t*2.35)+.047*sin(i*1.47+v*3.+t)
        const back=-2.1+height*ramp(.025,.544,v)
        const lip=-2.10+height-curl*(1.-cos(angle))
        const y=mix(back,lip,edge)-height*.79*ramp(.76,.98,v)+energy*bump
        const depth=mix(3.28*(1.-v/.58)**2,-curl*1.64*sin(angle),edge)
        swell.pos.setXYZ(j*(N+1)+i,x+.14*edge*bank,y,sweep+depth)
      }
      const q=(noise(i)+t*1.53)%1,r=(.03+.062*noise(i+9))*force*(1-q)
      drops(x+.21*q,-2.1+height+sin(q*PI)*.46,sweep-.28-q*.95,r,0,.64-q*1.34,0,r*1.77,r)
      const band=.33+.248*noise(i+31),size=force*(.037+.083*noise(i+29))
      const at=Math.round(band*M)*(N+1)+i
      drops(x,swell.pos.getY(at)+.045,swell.pos.getZ(at)+.12,size*1.84,0,bank*.13,0,size*.61,size)
    }
  }
  function arcs(age,quiet){
    for(let i=0;i<82;i++){
      const x=(noise(12*i)-.5)*span*.95
      const u=clamp((age-.06-.34*noise(i+5))/(1.04+.67*noise(i+7)))
      if(!u||u===1)continue
      const peak=(quiet?3.3:10.31)*(.43+.57*noise(i+17))
      const drift=(noise(i+31)-.5)*6.7
      for(let j=0;j<3;j++){
        const v=Math.max(0,u-.013*j)
        const r=(.023+.051*noise(i+9))*ramp(1,.76,u)*(1-j*.24)
        const paint=j===1?splash:drops
        const dy=peak*4*(1-2*v)
        paint(x+drift*v,peak*4*v*(1-v),front+.87-v*(2.42+noise(i+26)*4.01),
          r,0,-Math.atan2(drift,dy),-.21,r*(1.23+Math.abs(dy)*.078),r)
      }
    }
  }
  function drain(t){
    const level=ramp(2.73,3.97,t)*ramp(7.97,6.66,t)
    const fall=ramp(4.33,6.3,t)*ramp(8,7.43,t)
    for(let i=0;i<=N;i++){
      const x=(i/N-.5)*(plan.width-.14)
      const reach=level*(2.41+.48*sin(1.21*x+t*2)+.29*cos(2.33*x-t)+.27*noise(i))*(.29+.71*ramp(7.51,4.46,t))
      for(let j=0;j<=M;j++){
        const v=j/M,over=ramp(.34,0,v)
        pool.pos.setXYZ(j*(N+1)+i,x,floorY+.067-over*fall*(1.82+.48*sin(x*3+t)+.28*noise(i)),
          front+.16+.38*over-reach*clamp((v-.34)/.66))
      }
      if(i%2||fall<=0)continue
      const q=(noise(i)+1.53*t)%1,r=(.032+.052*noise(i+4))*fall
      drops(x,-1.65+(.26+.53*noise(i*2))*sin(q*PI),front+.41+q*.51,r,0,.73,0,r*1.48,r)
    }
  }
  return {
    get waiting(){return sequence.waiting},
    draw(t,frame){
      const age=t-impact,edges=[]
      const width=span*1.13
      if(swell.show(t,width,reduced?0:ramp(.04,.58,t)*ramp(3.12,2.71,t),frame.night)){
        rise(t,width)
        if(t>1.28)edges.push(swell)
      }
      if(age>=2.1)sequence.close()
      else if(!sequence.frame(age,frame,0,0,front+.85,span,0,reduced?.78:1)&&age>0)arcs(age,reduced)
      if(pool.show(t,plan.width,reduced?0:ramp(2.74,3.45,t)*ramp(8,7.52,t),frame.night))drain(t)
      names.paint(frame,edges,age)
    },
    drops,splash,
    close(){for(const sheet of sheets)sheet.close();pattern.dispose();sequence?.close();names.close()},
  }
}
