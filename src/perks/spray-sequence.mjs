import * as T from '../../assets/vendor/three.mjs'

// One atlas per action. The two crowns at takeoff and landing share the same
// texture. Their billboards are anchored in the water, ahead of the pier.
export function spraySequence(kit,track,layers){
  const controller=new AbortController(),{signal}=controller
  const crown=track==='crown-landscape'
  let meta,film,image,geometry,waiting=true,closed=false
  const sprays=[]
  const url=new URL('./spray/'+track+'/',import.meta.url)
  async function get(file){
    const res=await fetch(new URL(file,url),{signal})
    if(!res.ok)throw Error('水花素材加载失败')
    return res
  }
  async function read(){
    meta=await (await get('atlas.json')).json()
    image=await createImageBitmap(await (await get(meta.src)).blob(),{premultiplyAlpha:'none',imageOrientation:'none'})
    if(closed){image.close();return}
    if(image.width!==meta.size[0]||image.height!==meta.size[1]||image.width*image.height*4>8000000){
      image.close();throw Error('水花图集尺寸不匹配')
    }
    film=new T.CanvasTexture(image)
    film.flipY=false
    film.colorSpace=T.SRGBColorSpace
    film.generateMipmaps=false
    film.minFilter=film.magFilter=T.LinearFilter??1006
    geometry=new T.PlaneGeometry(1,1,1,crown?48:1)
    for(let i=0;i<(crown?2:1);i++){
      const uniforms={
        film:{value:film},cell:{value:new Float32Array(meta.frame)},size:{value:new Float32Array(meta.size)},
        cols:{value:meta.cols},padding:{value:meta.padding},at:{value:0},night:{value:0},
        span:{value:new Float32Array(2)},anchor:{value:crown?.704:0},slope:{value:0},
        opacity:{value:1},depth:{value:0},landing:{value:i}
      }
      const material=new T.ShaderMaterial({
        transparent:true,depthTest:crown,depthWrite:false,uniforms,
        vertexShader:`
          uniform vec2 span;
          uniform float anchor,slope,depth;
          varying vec2 p;
          void main() {
            p=vec2(uv.x,1.-uv.y);
            vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
            vec2 offset=vec2(p.x-.5,anchor-p.y-slope*(p.x-.5))*span;
            center.xy+=offset;
            // Put the near rim ahead of the belly, but keep the spray on
            // the far side behind the breaching body, using its real depth.
            center.z+=depth*span.x*(.3*smoothstep(.49,.74,p.y)-.073);
            gl_Position=projectionMatrix*center;
          }`,
        fragmentShader:`
          uniform sampler2D film;
          uniform vec2 cell,size;
          uniform float padding,cols,at,night,opacity,landing;
          varying vec2 p;
          vec4 texel(float frame,vec2 uv){
            vec2 origin=vec2(mod(frame,cols),floor(frame/cols))*(cell+padding*2.)+padding;
            vec4 k=texture2D(film,(origin+uv*cell)/size);
            return vec4(k.rgb*k.a,k.a);
          }
          void main() {
            vec4 k=mix(texel(floor(at),p),texel(ceil(at),p),fract(at));
            ${track==='swell-landscape'?`
            // Fill recurring gaps in the wide splash with another crest, 3
            // frames early, reflected around the sloping contact line.
            float t=min(51.,at+3.2);
            vec2 q=vec2(.53-(p.x-.5)/1.20,.91+(p.y-.91-.34*(p.x-.5))/1.11);
            vec4 echo=mix(texel(floor(t),clamp(q,0.,1.)),texel(ceil(t),clamp(q,0.,1.)),fract(t));
            float mask=smoothstep(.015,.12,min(p.x,1.-p.x))*smoothstep(.0,.10,p.y)
               *(1.-smoothstep(.9,1.,q.y))*smoothstep(1.,7.,at)*(1.-smoothstep(19.,29.,at));
            k+=echo*(1.-k.a)*mask*.78;
            `:''}
            k.rgb/=max(k.a,0.0001);
            float gold=smoothstep(.07,.42,k.r-k.b);
            ${crown?'k.a=min(1.,k.a*1.13)*opacity*(1.-mix(.91,1.,landing)*gold);':'k.a=min(1.,k.a*mix(1.13,1.85,gold))*opacity;'}
            k.rgb=mix(k.rgb,vec3(.28,.87,1.),.25*(1.-gold));
            k.rgb*=mix(vec3(1.),mix(vec3(.3,.54,.77),vec3(1.,.85,.72),gold),night);
            gl_FragColor=k;
            #include <colorspace_fragment>
          }`
      })
      const m=new T.Mesh(geometry,material)
      m.frustumCulled=false;m.visible=false;m.renderOrder=6+i
      kit.root.add(m)
      sprays.push(m)
      layers.prepare(m)
    }
  }
  read().catch(error=>{if(!closed)console.warn('道具将保留现场飞溅',error.message)}).finally(()=>{waiting=false})
  function frame(age,frame,x,y,z,width,index=0,opacity=1){
    const m=sprays[index]
    if(!m)return false
    m.visible=age>0&&age<meta.duration&&opacity>0
    if(!m.visible)return true
    const u=m.material.uniforms,last=meta.count-2
    u.at.value=Math.min(meta.count-1,age*meta.fps<=last?age*meta.fps:last+(age-last/meta.fps)/(meta.duration-last/meta.fps))
    u.night.value=frame.night;u.opacity.value=opacity
    m.position.set(x,y,z)
    const {pitch,yaw}=frame.view
    if(crown){
      u.span.value.set([width,width*.76])
      u.depth.value=1
    }else{
      const narrow=track==='swell-portrait'
      const dy=10*Math.cos(pitch),delta=width*Math.sin(yaw)*Math.sin(pitch)
      const height=dy/(narrow?.961:.824)
      u.span.value.set([Math.max(.05,Math.cos(yaw))*width,height])
      u.anchor.value=narrow?.977:.91
      u.slope.value=delta/height-(narrow?.039:.17)
    }
    return true
  }
  function close(){
    if(closed)return
    closed=true;controller.abort()
    for(const m of sprays){m.removeFromParent();m.material.dispose()}
    sprays.length=0
    geometry?.dispose();film?.dispose();image?.close()
    geometry=film=image=null
  }
  return {frame,close,get waiting(){return waiting},get loaded(){return sprays.length>0}}
}
