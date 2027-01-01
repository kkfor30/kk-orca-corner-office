import { floorY } from '../plan.mjs'
import { escapeKey, panelOpen } from '../topbar.mjs'
import { clamp, mix, present, ramp } from './kit.mjs'

// One moving view of the real crew. Only the brass frame and the readout
// overlay the live stage. No second WebGL pass or snapshot of the canvas.
export function periscope({cast,move,pins,reduced,stop,locate,notify}){
  const zh=document.documentElement.lang.startsWith('zh')
  const eligible=a=>present(a)&&!a.p.unknown&&!a.p.paused&&!a.p.offline
  const list=cast.filter(eligible).sort((a,b)=>b.y-a.y||(a.y>2?a.x-b.x:b.x-a.x))
  const rank=a=>a.p.asks>0?2:a.p.busy?1:0
  const choose=()=>list.filter(eligible).sort((a,b)=>rank(b)-rank(a)||(b.p.asks||0)-(a.p.asks||0))[0]
  let target=choose()
  if(!target){
    notify(zh?'暂时没有可查看的成员':'Nobody is available right now')
    return {seconds:0,before(){},draw(){},close(){}}
  }
  const route=list.filter(a=>a!==target).concat(target)
  const step=Math.min(.98,Math.max(.32,5.6/route.length))
  const duration=reduced?0:.42+step*(route.length-1)
  const shell=document.createElement('div')
  shell.className='spyglass'
  shell.innerHTML=`
    <div class="spy-frame">
      <div class="spy-top">
        <span>${zh?'潜望镜':'PERISCOPE'}</span><small></small>
        <button class="spy-close" type="button" aria-label="${zh?'关闭潜望镜':'Close periscope'}">×</button>
      </div>
      <button class="spy-window" type="button">
        <svg viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="190" fill="none" stroke="#153544" stroke-width="13"/>
          <circle cx="200" cy="200" r="196" fill="none" stroke="#fce2a6" stroke-width="2"/>
          <circle cx="200" cy="200" r="185" fill="none" stroke="#ce9857" stroke-width="2"/>
          <circle cx="200" cy="200" r="177" fill="none" stroke="#eeffff" opacity=".84" stroke-width="6" stroke-dasharray="1 4" pathLength="360"/>
          <circle cx="200" cy="200" r="174" fill="none" stroke="#fff4cd" stroke-width="12" stroke-dasharray="2 28" pathLength="360"/>
          <g stroke="#113948" stroke-width="4" opacity=".44"><path d="M38 200H109M291 200H362M200 38V83M200 317V362"/></g>
          <path d="M38 200H109M291 200H362M200 38V83M200 317V362" stroke="#f1ffff" stroke-width="2"/>
          <path d="M192 24H208L200 35Z" fill="#ffcf73"/>
          <path d="M130 124H115V139 M270 124H285V139 M130 276H115V261 M270 276H285V261" fill="none" stroke="#fffbe4" stroke-width="2" opacity=".84"/>
        </svg>
      </button>
      <button class="spy-label" type="button">
        <span class="spy-state"></span><strong></strong><span class="spy-go">→</span>
      </button>
    </div>`
  const glass=shell.querySelector('.spy-window'),label=shell.querySelector('.spy-label')
  const state=label.querySelector('.spy-state'),name=label.querySelector('strong')
  const count=shell.querySelector('small'),close=shell.querySelector('.spy-close')
  const surface=pins.parentElement
  surface.append(shell)
  surface.classList.add('looking')
  let current,word='',locked=false,lens
  const visit=()=>{
    const id=current?.p.id
    stop()
    if(id)locate(id,lens)
  }
  glass.onclick=label.onclick=visit
  close.onclick=stop
  shell.onpointerdown=e=>{e.stopPropagation();if(e.target===shell)stop()}
  shell.onwheel=e=>{e.stopPropagation();e.preventDefault()}
  shell.ondblclick=e=>e.stopPropagation()
  const outside=e=>{if(!shell.contains(e.target))stop()}
  const escape=e=>{
    if(!escapeKey(e)||panelOpen()||document.querySelector('dialog[open],#plinth:not([hidden])'))return
    e.preventDefault()
    stop()
  }
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('keydown',escape)
  function draw(t,{view,project,scale,w,h}){
    locked=t>=duration
    if(locked||!eligible(target)){
      target=choose()
      if(!target)return stop()
    }
    const pos=locked?route.length-1:Math.max(0,(t-.42)/step)
    const i=Math.floor(pos),blend=ramp(.32,1,pos-i)
    const pick=i=>eligible(route[i])?route[i]:target
    const a=locked?target:pick(i),b=i+1>=route.length-1?target:pick(i+1)
    current=blend<.5?a:b
    const d=Math.min(456,w-36,Math.max(135,h-248))
    const zoom=clamp((d/(scale*8.2)-1)/3.5)*3.5+1
    const enter=reduced?1:ramp(0,.42,t)
    const k=mix(1,zoom,enter)
    // Pan the kept picture during the sweep. Once centred, resolve the
    // identical framing at native resolution without a second camera pass.
    const height=o=>floorY+o.y+Math.max(.8,o.height*.61)
    const frameIsZoomed=!!lens
    if(locked){
      const lift=height(current)/Math.tan(view.pitch)
      lens={...view,zoom:view.zoom*k,x:current.x-Math.sin(view.yaw)*lift,z:current.z-Math.cos(view.yaw)*lift}
      if(frameIsZoomed)move.clear()
    }
    if(!frameIsZoomed){
      const [ax,ay]=project(a.x,height(a),a.z),[bx,by]=project(b.x,height(b),b.z)
      move.show(w,h,k,0,(w/2-mix(ax,bx,blend))*k*enter,(h/2-mix(ay,by,blend))*k*enter)
    }
    const p=current.p,r=rank(current)
    const text=r===2?(zh?'待确认':'Review'):r===1?(zh?'工作中':'Busy'):(zh?'空闲':'Free')
    const next=[p.id,p.name,text,locked,d].join('|')
    if(word!==next){
      word=next
      shell.style.setProperty('--diameter',d+'px')
      shell.dataset.mode=r===2?'ask':r===1?'busy':'idle'
      shell.dataset.locked=String(locked)
      shell.dataset.member=p.id
      name.textContent=p.display||p.name
      state.textContent=text
      count.textContent=locked?(zh?'已定位':'Found'):(1+route.indexOf(current))+' / '+route.length
      const hint=(zh?'前往工位 · ':'Go to desk · ')+name.textContent+' · '+text
      glass.setAttribute('aria-label',hint)
      label.setAttribute('aria-label',hint)
      glass.title=label.title=hint
    }
  }
  return {seconds:Infinity,motion:duration,before(){},draw,get lens(){return lens},get parked(){return locked},close(){
    document.removeEventListener('pointerdown',outside,true)
    document.removeEventListener('keydown',escape)
    surface.classList.remove('looking')
    shell.remove()
  }}
}
