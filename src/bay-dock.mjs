import { house } from './house.mjs'
import { tr, spokenBy } from './language.mjs'
import { kinds, seconds } from './event-cues.mjs'
import { duration } from './summoning.mjs'
const icon = (d,w=18) => '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+d+'</svg>'
const cube=icon('<path d="M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',17)
const talk=icon('<path d="M5 4h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9l-5 4v-4a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3ZM21 10v7a2 2 0 0 1-2 2h-1v3l-4-3h-3"/><path d="M7 9.5h.1m3 0h.1m3 0h.1" stroke-width="2.4"/>',17)
const play=icon('<path d="m7 4 13 8-13 8z" fill="currentColor"/>')
const pause=icon('<path d="M8 5v14m8-14v14" stroke-width="3.2"/>')
const spin=icon('<path d="M2 12a10 5 0 1 0 5-4.3M2 4.5V12l7-1.3"/>',17)
export function bayDock(renderer,source,manifest,canvas,redraw,beforeOpen,discuss,still,ready){
  const dock=document.createElement('nav')
  dock.id='bay-dock'
  dock.innerHTML='<button id="bay-open">'+cube+'<span></span></button><i></i><button id="bay-talk">'+talk+'<span></span></button>'
  const localize=spokenBy(()=>{
    dock.setAttribute('aria-label',tr('Orca 展台和演示','Orca gallery and demo'))
    dock.querySelector('#bay-open').title=tr('旋转查看每组手办和召唤动作','Rotate figures and preview their moves')
    dock.querySelector('#bay-open span').textContent=tr('手办展台','Figures')
    dock.querySelector('#bay-talk').title=tr('演示递便笺、对话和围桌，不会派活','Preview handoffs, conversations and meetings without assigning work')
    dock.querySelector('#bay-talk span').textContent=tr('协作演示','Teamwork')
  })
  document.body.append(dock)
  const launch=dock.querySelector('#bay-open')
  dock.querySelector('#bay-talk').onclick=()=>{beforeOpen();discuss()}
  // The idle office needs two launch buttons, not the hidden catalogue,
  // all of its portraits, event controls and a second scene.
  let panel=null,closed=false
  async function open(key=house.opening||Object.keys(manifest.skills)[0],edition=false){
    if(!panel){
      launch.setAttribute('aria-busy','true')
      const module=await import('./bay-stand.mjs').catch(()=>null)
      if(closed)return false
      if(!module){
        launch.removeAttribute('aria-busy')
        launch.title='展台加载失败，请再试一次'
        return false
      }
      if(!panel){
        panel=mount(module,launch,renderer,source,manifest,canvas,redraw,beforeOpen,still)
        ready?.()
      }
    }
    return panel.show(key,edition)
  }
  launch.onclick=()=>open()
  return {
    show:open,
    get active(){return !!panel?.active},
    get paused(){return panel?.paused},
    get state(){return panel?.state},
    tick(...args){panel.tick(...args)},
    destroy(){closed=true;localize();panel?.destroy();dock.remove()}
  }
}

function mount({lineup,plinth},launch,renderer,source,manifest,canvas,redraw,beforeOpen,still){
  const shell=document.createElement('section')
  const casts=lineup(manifest)
  for(const row of Object.values(casts))for(const field of ['actor','name','title','steps'])row[field]=tr(row[field].zh,row[field].en)
  shell.id='plinth'
  shell.hidden=true
  shell.setAttribute('aria-label','手办展台 · 动作演示')
  shell.innerHTML='<div class="plinth-title"><div><small>Orca　/　手办展台</small><h2></h2></div><div class="actions"><button class="edition"></button><button class="back">回'+house.place+' '+icon('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></div></div>'+
    '<div class="plinth-motion" aria-label="拖动旋转手办，滚轮缩放"></div>'+
    '<div class="plinth-controls"><div class="catalogs" role="group" aria-label="手办分类"><button data-kind="crews">成员搭档</button><button data-kind="pets">模型伙伴</button></div><div class="cuebar"><button class="play">'+pause+'</button><b></b><input type="range" min="0" max="'+Math.round(duration*1000)+'" step="10" value="0" aria-label="动作进度"><button class="reset" title="恢复初始视角" aria-label="恢复初始视角">'+spin+'</button></div>'+
    '<div class="cast-scroll"><button class="prev" aria-label="上一组">'+icon('<path d="m15 5-7 7 7 7"/>')+'</button><div class="cast-tabs" role="group" aria-label="切换搭档"></div><button class="next" aria-label="下一组">'+icon('<path d="m9 5 7 7-7 7"/>')+'</button></div></div>'
  document.body.append(shell)
  const find=s=>shell.querySelector(s)
  const slider=find('input'),playback=find('.play'),action=find('.cuebar b')
  let hasPaused=null,current='',ticket=0,pressed=null
  function paint(key,time,phase,paused){
    if(hasPaused!==paused){
      playback.innerHTML=paused?play:pause
      playback.title=paused?'继续播放':'暂停'
      playback.setAttribute('aria-label',playback.title)
      hasPaused=paused
    }
    if(canvas.dataset.phase!==phase||current!==key){
      canvas.dataset.phase=phase
      action.textContent=kinds[phase]||casts[key].steps[['ready','dispatch','work','return','rest'].indexOf(phase)]
    }
    slider.value=String(Math.round(time*1000))
  }
  const stand=plinth(renderer,source,manifest,casts,redraw,paint,still)
  const events=document.createElement('div')
  events.className='event-switch'
  events.setAttribute('role','group')
  events.setAttribute('aria-label','技能演示')
  find('.catalogs').after(events)
  let selection=''
  function choose(kind){
    selection=kind
    if(current)find('h2').textContent=casts[current].actor+(kind?' · '+casts[current].title:'　×　'+casts[current].name)
    for(const b of events.children)b.setAttribute('aria-pressed',String(b.dataset.event===kind))
    slider.max=String((kind?seconds:duration)*1000)
    return stand.action(kind)
  }
  for(const [kind,title] of Object.entries({'':'派助手',...kinds})){
    const b=document.createElement('button')
    b.dataset.event=kind;b.textContent=title;b.onclick=()=>choose(kind)
    events.append(b)
  }
  const groups={
    crews:Object.keys(casts).filter(key=>!casts[key].solo),
    pets:Object.keys(casts).filter(key=>casts[key].solo&&manifest.models.some(m=>m.id===casts[key].solo))
  }
  let order=groups.crews
  const last={crews:'frame',pets:groups.pets[0]}
  for(const b of shell.querySelectorAll('[data-kind]')){
    const key=b.dataset.kind
    b.hidden=!groups[key].length
    b.onclick=()=>show(last[key],false)
  }
  const edition=find('.edition'),tabs=find('.cast-tabs')
  let classic=false
  function chooseOffset(index){
    return show(order[(order.indexOf(current)+order.length+index)%order.length])
  }
  find('.prev').onclick=()=>chooseOffset(-1)
  find('.next').onclick=()=>chooseOffset(1)
  edition.onclick=()=>show(current,!classic)
  tabs.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
    e.preventDefault()
    tabs.scrollLeft+=e.deltaY
  },{passive:false})
  async function show(key,editionFlag=classic){
    if(!casts[key])return false
    const mine=++ticket
    beforeOpen()
    launch.setAttribute('aria-busy','true')
    const ok=await stand.open(key,editionFlag)
    if(mine!==ticket)return true
    launch.removeAttribute('aria-busy')
    if(!ok){launch.title='模型加载失败，请再试一次';return false}
    current=key
    const group=casts[key].solo?'pets':'crews'
    events.hidden=!!casts[key].solo
    if(events.hidden)slider.max=String(duration*1000)
    else await choose(selection)
    if(mine!==ticket)return true
    last[group]=key
    order=groups[group]
    for(const b of shell.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===group))
    for(const b of shell.querySelectorAll('[data-cast]'))b.hidden=!order.includes(b.dataset.cast)
    classic=!!(editionFlag&&manifest.skills[key]?.classic)
    edition.hidden=!manifest.skills[key]?.classic
    edition.textContent=classic?'看新版':'看旧版'
    edition.setAttribute('aria-pressed',String(classic))
    canvas.dataset.edition=classic?'classic':'signature'
    const c=casts[key]
    shell.hidden=false
    document.body.classList.add('on-plinth')
    canvas.dataset.stand=key
    delete canvas.dataset.phase
    shell.style.setProperty('--hue',c.ink)
    find('h2').textContent=c.actor+(c.solo?' · ':'　×　')+c.name
    if(selection&&!events.hidden)find('h2').textContent=c.actor+' · '+c.title
    for(const b of shell.querySelectorAll('[data-cast]'))b.setAttribute('aria-pressed',String(b.dataset.cast===key))
    const tab=find('[data-cast="'+key+'"]')
    tabs.scrollLeft=tab.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-tab.offsetWidth)*.5
    find('small').textContent='Orca　/　'+(classic?'旧版':'手办展台')+'　'+String(order.indexOf(key)+1).padStart(2,'0')+' / '+order.length
    if(!shell.contains(document.activeElement))find('.back').focus({preventScroll:true})
    redraw()
    return true
  }
  function hide(){
    ++ticket
    shell.hidden=true;current=''
    document.body.classList.remove('on-plinth')
    delete canvas.dataset.stand;delete canvas.dataset.phase;delete canvas.dataset.edition
    stand.close()
    launch.focus({preventScroll:true})
  }
  for(const [key,c] of Object.entries(casts)){
    if(c.solo&&!groups.pets.includes(key))continue
    const b=document.createElement('button')
    b.dataset.cast=key
    const photo=document.createElement('img')
    photo.width=36;photo.height=36;photo.alt='';photo.loading='lazy'
    photo.src=new URL('../'+manifest.models.find(m=>m.id===(c.solo??manifest.skills[key].lead)).portrait,import.meta.url).href
    b.append(photo,document.createTextNode(c.actor))
    b.title=c.title+' · '+c.name
    b.onclick=()=>show(key)
    find('.cast-tabs').append(b)
  }
  launch.onclick=()=>show(last.crews,false)
  find('.back').onclick=hide
  find('.reset').onclick=()=>stand.home()
  playback.onclick=()=>stand.pause()
  slider.oninput=()=>stand.seek(Number(slider.value)/1000)
  function keydown(e){
    if(!stand.active)return
    if(e.target!==slider&&['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault()
      void chooseOffset(e.key==='ArrowRight'?1:-1)
    }
    if(e.key==='Escape'){e.preventDefault();hide()}
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();stand.pause()}
  }
  window.addEventListener('keydown',keydown)
  const glass=find('.plinth-motion')
  glass.onpointerdown=e=>{
    if(!e.isPrimary)return
    glass.setPointerCapture(e.pointerId)
    pressed=[e.clientX,e.clientY]
  }
  glass.onpointermove=e=>{
    if(!pressed||!e.isPrimary)return
    stand.spin(e.clientX-pressed[0],e.clientY-pressed[1])
    pressed=[e.clientX,e.clientY]
  }
  glass.onpointerup=glass.onpointercancel=()=>{pressed=null}
  glass.ondblclick=()=>stand.home()
  glass.addEventListener('wheel',e=>{e.preventDefault();stand.scale(e.deltaY)},{passive:false})
  return Object.assign(stand,{show,hide,destroy(){
    ++ticket;stand.close();shell.remove()
    window.removeEventListener('keydown',keydown)
  }})
}
