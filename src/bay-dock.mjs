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
        launch.title=tr('展台加载失败，请再试一次','Could not load the gallery. Try again.')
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
  shell.id='plinth'
  shell.hidden=true
  shell.innerHTML='<div class="plinth-title"><div><small></small><h2></h2></div><div class="actions"><button class="edition"></button><button class="back"> '+icon('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></div></div>'+
    '<div class="plinth-motion"></div>'+
    '<div class="plinth-controls"><div class="catalogs" role="group"><button data-kind="crews"></button><button data-kind="pets"></button></div><div class="cuebar"><button class="play">'+pause+'</button><b></b><input type="range" min="0" max="'+Math.round(duration*1000)+'" step="10" value="0"><button class="reset">'+spin+'</button></div>'+
    '<div class="cast-scroll"><button class="prev">'+icon('<path d="m15 5-7 7 7 7"/>')+'</button><div class="cast-tabs" role="group"></div><button class="next">'+icon('<path d="m9 5 7 7-7 7"/>')+'</button></div></div>'
  document.body.append(shell)
  const find=s=>shell.querySelector(s)
  const slider=find('input'),playback=find('.play'),action=find('.cuebar b')
  let hasPaused=null,current='',ticket=0,pressed=null
  function paint(key,time,phase,paused){
    if(hasPaused!==paused){
      playback.innerHTML=paused?play:pause
      playback.title=paused?tr('继续播放','Resume'):tr('暂停','Pause')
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
  find('.catalogs').after(events)
  let selection=''
  function choose(kind){
    selection=kind
    if(current)find('h2').textContent=casts[current].actor+(kind?' · '+casts[current].title:'　×　'+casts[current].name)
    for(const b of events.children)b.setAttribute('aria-pressed',String(b.dataset.event===kind))
    slider.max=String((kind?seconds:duration)*1000)
    return stand.action(kind)
  }
  for(const kind of ['',...Object.keys(kinds)]){
    const b=document.createElement('button')
    b.dataset.event=kind;b.onclick=()=>choose(kind)
    events.append(b)
  }
  const groups={
    crews:Object.keys(casts).filter(key=>!casts[key].solo),
    pets:Object.keys(casts).filter(key=>casts[key].solo&&manifest.models.some(m=>m.id===casts[key].solo))
  }
  let order=groups.crews
  const last={crews:groups.crews[0],pets:groups.pets[0]}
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
    if(!ok){launch.title=tr('模型加载失败，请再试一次','Could not load this figure. Try again.');return false}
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
    edition.setAttribute('aria-pressed',String(classic))
    canvas.dataset.edition=classic?'classic':'signature'
    const c=casts[key]
    shell.hidden=false
    document.body.classList.add('on-plinth')
    canvas.dataset.stand=key
    delete canvas.dataset.phase
    shell.style.setProperty('--hue',c.ink)
    caption()
    for(const b of shell.querySelectorAll('[data-cast]'))b.setAttribute('aria-pressed',String(b.dataset.cast===key))
    const tab=find('[data-cast="'+key+'"]')
    tabs.scrollLeft=tab.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-tab.offsetWidth)*.5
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
    b.append(photo,document.createTextNode(''))
    b.onclick=()=>show(key)
    find('.cast-tabs').append(b)
  }
  function caption(){
    if(!current)return
    const c=casts[current]
    find('h2').textContent=c.actor+(selection&&!c.solo?' · '+c.title:(c.solo?' · ':'　×　')+c.name)
    const heading=classic?tr('旧版','Classic'):tr('手办展台','Figures')
    find('small').textContent='Orca　/　'+heading+'　'+String(order.indexOf(current)+1).padStart(2,'0')+' / '+order.length
    edition.textContent=classic?tr('看新版','Show current'):tr('看旧版','Show classic')
  }
  const release=spokenBy(()=>{
    for(const [key,row] of Object.entries(lineup(manifest))){
      for(const field of ['actor','name','title','steps'])casts[key][field]=tr(row[field].zh,row[field].en)
    }
    const label=(el,cn,en)=>el.setAttribute('aria-label',tr(cn,en))
    label(shell,'手办展台 · 动作演示','Figures and moves')
    label(find('.plinth-motion'),'拖动旋转手办，滚轮缩放','Drag to rotate. Scroll to zoom.')
    label(find('.catalogs'),'手办分类','Collections')
    label(find('.prev'),'上一组','Previous pair')
    label(find('.next'),'下一组','Next pair')
    label(tabs,'切换搭档','Select a pair')
    label(slider,'动作进度','Playback position')
    label(events,'技能演示','Preview a move')
    label(find('.reset'),'恢复初始视角','Reset view')
    find('.reset').title=find('.reset').getAttribute('aria-label')
    find('.back').firstChild.textContent=tr('回'+house.place,'Back to office')+' '
    find('[data-kind=crews]').textContent=tr('成员搭档','Pairs')
    find('[data-kind=pets]').textContent=tr('模型伙伴','Model pets')
    const helpers=find('.catalogs button:not([data-kind])')
    if(helpers)helpers.textContent=tr('助手小人','Helper figures')
    for(const b of events.children)b.textContent=kinds[b.dataset.event]||tr('派助手','Dispatch')
    for(const b of tabs.children){
      const c=casts[b.dataset.cast]
      b.lastChild.textContent=c.actor
      b.title=c.title+' · '+c.name
    }
    caption()
    const phase=canvas.dataset.phase
    hasPaused=null
    delete canvas.dataset.phase
    if(current&&phase)paint(current,Number(slider.value)/1000,phase,stand.paused)
  })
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
    ++ticket;release();stand.close();shell.remove()
    window.removeEventListener('keydown',keydown)
  }})
}
