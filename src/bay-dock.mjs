import { mountPrint } from './tokens/standees.mjs'
import { automaticStyle, savedStyle } from './tokens/preferences.mjs'
import { tokenLabels, partners, tokenURL } from './tokens/catalog.mjs'
import { deskLabels, deskGroup, slots, figureCaption, matchesFigure } from './registry.mjs'
import { portraitURL } from './personal.mjs'
import { house } from './house.mjs'
import { tr, spokenBy } from './language.mjs'
import { escapeKey } from './topbar.mjs'
const icon = (d,w=18) => '<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+d+'</svg>'
const cube=icon('<path d="M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',17)
const talk=icon('<path d="M5 4h10a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9l-5 4v-4a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3ZM21 10v7a2 2 0 0 1-2 2h-1v3l-4-3h-3"/><path d="M7 9.5h.1m3 0h.1m3 0h.1" stroke-width="2.4"/>',17)
const play=icon('<path d="m7 4 13 8-13 8z" fill="currentColor"/>')
const pause=icon('<path d="M8 5v14m8-14v14" stroke-width="3.2"/>')
const spin=icon('<path d="M2 12a10 5 0 1 0 5-4.3M2 4.5V12l7-1.3"/>',17)
export function bindSlot(button, helper, groups, select) {
  const key=helper?'auto':Object.keys(deskLabels).find(k=>groups[k].length)
  button.disabled=!key
  button.onclick=()=>{
    if(!key)return
    select(key)
  }
}

export function bayDock(renderer,source,manifest,canvas,redraw,beforeOpen,discuss,still,ready){
  const dock=document.createElement('nav')
  dock.id='bay-dock'
  dock.innerHTML='<button id="bay-open">'+cube+'<span></span></button><i></i><button id="bay-talk">'+talk+'<span></span></button>'
  const localize=spokenBy(()=>{
    dock.setAttribute('aria-label',tr('Orca 展台和演示','Orca gallery and demo'))
    dock.querySelector('#bay-open span').textContent=tr('手办展台','Figures')
    dock.querySelector('#bay-talk span').textContent=tr('协作演示','Team demo')
  })
  document.body.append(dock)
  const launch=dock.querySelector('#bay-open')
  dock.querySelector('#bay-talk').onclick=()=>{
    if(canvas.dataset.conversation)return
    discuss(beforeOpen)
  }
  // The idle office needs two launch buttons, not the hidden catalogue,
  // all of its portraits, event controls and a second scene.
  let panel=null,closed=false,models
  async function open(key=house.opening||Object.keys(manifest.skills)[0]||manifest.models.find(m=>!m.junior)?.id){
    const settings=ready?.()
    await settings?.refresh?.()?.catch(()=>false)
    if(closed)return false
    if(panel&&!panel.active&&models!==manifest.models){
      panel.destroy()
      panel=null
    }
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
        models=manifest.models
        panel=mount(module,launch,renderer,source,manifest,canvas,redraw,beforeOpen,still,settings)
      }
    }
    return panel.show(key)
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

function mount({lineup,plinth,standActions,standDuration,standAction},launch,renderer,source,manifest,canvas,redraw,beforeOpen,still,settings){
  const shell=document.createElement('section')
  function collection(){
    const list=lineup(manifest)
    const single=(id,style,actor,name)=>{
      list['helper-'+id]={...list['token-bottle'],solo:id,
        style,actor,name,title:name,portrait:id}
    }
    for(const [id,p] of partners)single(id,id,{zh:p.name,en:p.en},{zh:'海湾小搭档',en:'Bay pal'})
    single('buddy-coral','auto',{zh:'自动按引擎',en:'Auto by engine'},{zh:'智能匹配',en:'Smart match'})
    return list
  }
  const casts=collection()
  shell.id='plinth'
  shell.hidden=true
  shell.innerHTML='<div class="plinth-title"><h2></h2><div class="actions"><button class="back"> '+icon('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></div></div>'+
    '<div class="plinth-motion"></div>'+
    '<div class="plinth-controls"><div class="catalogs" role="group"></div><div class="cuebar"><button class="play">'+pause+'</button><b></b><input type="range" min="0" max="'+Math.round(standDuration*1000)+'" step="10" value="0"><button class="reset">'+spin+'</button></div>'+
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
      action.textContent=tr(...moves[standAction(phase)])
    }
    slider.value=String(Math.round(time*1000))
  }
  let frame
  const stand=plinth(renderer,source,manifest,casts,redraw,paint,still,()=>frame)
  const events=document.createElement('div')
  events.className='event-switch'
  events.setAttribute('role','group')
  find('.cuebar').before(events)
  let selection=standAction('emote')
  function choose(kind){
    selection=standAction(kind)
    for(const b of events.children)b.setAttribute('aria-pressed',String(b.dataset.event===selection))
    stand.action(selection)
  }
  const moves={
    emote:['招牌动作','Signature'],work:['工作中','Working'],dispatch:['派发','Dispatch'],
    ask:['待确认','Review'],celebrate:['庆祝','Celebrate'],
  }
  for(const kind of standActions){
    const b=document.createElement('button')
    b.dataset.event=kind;b.onclick=()=>choose(kind)
    events.append(b)
  }
  const tabs=find('.cast-tabs'), controls=find('.plinth-controls')
  const scrollable=()=>controls.scrollHeight>controls.clientHeight
  const labels={...deskLabels,...tokenLabels}
  const groups=Object.fromEntries(Object.keys(labels).map(key=>[key,[]]))
  const figure=key=>manifest.models.find(m=>m.id===(casts[key].solo??manifest.skills[key]?.lead))
  for(const [key,c] of Object.entries(casts)){
    if(c.style){groups[c.style==='auto'?'auto':'partners'].push(key);continue}
    if(c.token){groups.tokens.push(key);continue}
    const m=figure(key)
    if(m&&!manifest.hiddenSkins?.includes(m.id)){
      const category=deskGroup(m)
      if(category==='pets')c.style=m.id
      groups[category].push(key)
    }
  }
  let group='crews',order=groups.crews
  const helperSlot=()=>Object.hasOwn(tokenLabels,group)
  const switcher=document.createElement('div')
  switcher.className='slot-switch'
  switcher.innerHTML='<button></button><button></button>'
  find('.catalogs').before(switcher)
  for(const [i,b] of [...switcher.querySelectorAll('button')].entries()){
    bindSlot(b,i,groups,key=>{
      search.value=''
      show(last[key]??groups[key][0],key)
    })
  }
  const last={}
  const bar=document.createElement('div')
  bar.className='figure-tools'
  bar.innerHTML='<input type="search"><select></select><button class="apply"></button><button class="undo" hidden></button><span role="status"></span>'
  find('.catalogs').after(bar)
  const search=bar.querySelector('input'),owner=find('select'),apply=find('.apply'),undo=find('.undo'),notice=bar.querySelector('span')
  const restore=document.createElement('button')
  restore.className='restore-auto'
  apply.after(restore)
  restore.onclick=()=>{
    // Inherit automatic defaults, but override a fixed or rotating global choice.
    return saveToken(automaticStyle(settings.tokens(),owner.value),tr('已按引擎自动匹配','Auto by engine enabled'))
  }
  const rotation=document.createElement('button')
  rotation.hidden=true
  rotation.className='rotation'
  owner.before(rotation)
  rotation.onclick=()=>saveToken('each')
  function saveToken(next,success){
    const id=owner.value,prefs=settings.tokens()
    const previous=savedStyle(prefs,id)
    const save=(style,undo)=>settings.save({owner:id,style,...(undo && {undo})})
    return commit(()=>save(next),undo=>save(previous,undo),success)
  }
  const camera=document.createElement('div')
  camera.className='camera-tools'
  camera.innerHTML='<button>−</button><button>＋</button><button>↻</button><button>☀</button>'
  find('.plinth-motion').after(camera)
  const [less,more,turn,light]=camera.children
  // Leave the complete visible area to the figure. The caption and controls
  // can wrap on a narrow screen, especially after a save or language change.
  function frameFigure(){
    if(shell.hidden)return
    const panel=controls.getBoundingClientRect()
    const top=find('.plinth-title').getBoundingClientRect().bottom
    const left=panel.width?0:switcher.getBoundingClientRect().right
    const bottom=scrollable()?panel.top:(events.hidden?find('.cuebar'):events).getBoundingClientRect().top
    if(frame&&top===frame.top&&left===frame.left&&bottom===frame.bottom)return
    frame={top,left,bottom}
    redraw()
  }
  const sizing=new ResizeObserver(frameFigure)
  for(const n of [shell,controls,find('.plinth-title'),switcher,events,find('.cuebar')])sizing.observe(n)
  less.onclick=()=>stand.scale(180)
  more.onclick=()=>stand.scale(-180)
  turn.onclick=()=>stand.spin(90,0)
  light.onclick=()=>{
    const on=light.getAttribute('aria-pressed')!=='true'
    light.setAttribute('aria-pressed',String(on))
    stand.light(on?1.28:.89)
  }
  function targets(){
    const tokens=helperSlot(),preview=!settings
    const previous=owner.value
    const bots=settings?.bots()??[]
    owner.replaceChildren(...(tokens?[new Option(tr('全局默认','Global default'),'')]:[]),
      ...bots.map((p,i)=>new Option(p.name+(bots.some(q=>q!==p&&q.name===p.name)?' · '+(i+1):''),p.id)))
    if([...owner.options].some(o=>o.value===previous))owner.value=previous
    owner.hidden=preview
    apply.hidden=preview||group==='auto'
    restore.hidden=preview||!tokens
    restore.textContent=tr('自动按引擎','Auto by engine')
    rotation.hidden=preview||group!=='tokens'||!!owner.value
    rotation.textContent=tr('按 Bot 分配','One per Bot')
    updateApply()
    apply.textContent=tokens?(owner.value?tr('设为专属','Set override'):tr('设为全局','Set default')):tr('应用外观','Apply')
    notice.textContent=preview?tr('仅预览','Preview only'):!owner.options.length?tr('暂无 Bot','No Bots'):''
    undo.hidden=true
  }
  owner.onchange=targets
  function updateApply(){
    apply.disabled=launch.hasAttribute('aria-busy')||!owner.options.length||!order.includes(current)
  }
  async function commit(write,reverse,success){
    const request=ticket
    bar.inert=true
    try{
      const receipt=await write()
      if(request!==ticket)return
      notice.textContent=reverse?(success??tr('已应用','Applied')):tr('已撤销','Undone')
      undo.hidden=!reverse
      undo.onclick=reverse ? ()=>commit(()=>reverse(receipt)) : null
    }catch{
      if(request===ticket)notice.textContent=tr('保存失败','Save failed')
    }finally{bar.inert=false}
  }
  apply.onclick=()=>{
    const id=owner.value,token=casts[current].style??casts[current].token
    if(token)return saveToken(token)
    const person=settings.bots().find(p=>p.id===id)
    if(!person)return targets()
    const skin=figure(current).id
    if(skin===person.skin)return
    const save=async(value,pair,undo)=>{
      const result=await settings.choose(id,value,pair,undo)
      if(!result)throw Error('Outfit')
      return result===true?undefined:result
    }
    const prior=manifest.models.some(m=>m.id===person.skin||m.aliases?.includes(person.skin))?person.skin:''
    return commit(()=>save(skin),undo=>save(prior,person.pair??'',undo))
  }
  function labelFigure(node,model,name){
    const {title,engine,full}=figureCaption(model,name)
    node.textContent=title
    if(engine){
      const sub=document.createElement('b')
      sub.className='engine-label'
      sub.textContent=engine
      node.append(sub)
    }
    return engine?full:''
  }
  function filter(){
    order=groups[group].filter(key=>{
      const c=casts[key]
      return matchesFigure(helperSlot()&&group!=='pets'?{name:c.actor,en:c.style??c.token}:figure(key),search.value)
    })
    for(const b of tabs.children){
      const key=b.dataset.cast,c=casts[key]
      b.hidden=!order.includes(key)
      if(b.hidden)continue
      b.firstChild.src=helperSlot()?tokenURL(c.portrait??c.token??c.style):portraitURL(figure(key))
      const full=labelFigure(b.lastChild,helperSlot()&&group!=='pets'?{}:figure(key),c.actor)
      b.title=full||c.actor
      b.setAttribute('aria-pressed',String(key===current))
    }
    tabs.dataset.empty=order.length?'':tr('没有匹配的形象','No matches')
    find('.prev').disabled=find('.next').disabled=!order.length
    updateApply()
  }
  // Keep the selected option in its strip without scrolling the search field out of view.
  function reveal(option){
    if(!option)return
    const top=controls.scrollTop
    option.scrollIntoView({inline:'nearest',block:'nearest'})
    controls.scrollTop=top
  }
  search.oninput=()=>{
    filter()
    if(order.length&&!order.includes(current))void show(order[0],group)
    else reveal(tabs.querySelector('[aria-pressed=true]:not([hidden])'))
  }
  for(const key of Object.keys(groups)){
    const b=document.createElement('button')
    b.dataset.kind=key
    b.hidden=!groups[key].length
    b.onclick=()=>{search.value='';show(last[key]??groups[key][0],key)}
    find('.catalogs').append(b)
  }
  function chooseOffset(index){
    if(order.length)return show(order[(order.indexOf(current)+order.length+index)%order.length],group)
  }
  find('.prev').onclick=()=>chooseOffset(-1)
  find('.next').onclick=()=>chooseOffset(1)
  tabs.addEventListener('wheel',e=>{
    if(scrollable()||tabs.scrollHeight>tabs.clientHeight||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
    e.preventDefault()
    tabs.scrollLeft+=e.deltaY
  },{passive:false})
  async function show(key,category){
    if(!casts[key])return false
    const mine=++ticket
    beforeOpen()
    launch.setAttribute('aria-busy','true')
    updateApply()
    const ok=await stand.open(key)
    if(mine!==ticket)return true
    launch.removeAttribute('aria-busy')
    if(!ok){
      updateApply()
      notice.textContent=launch.title=tr('模型加载失败，请再试一次','Could not load this figure. Try again.')
      return false
    }
    launch.removeAttribute('title')
    if(casts[key].portrait)mountPrint(stand.state.main,casts[key].portrait,redraw)
    current=key
    if(!category)search.value=''
    group=category??Object.keys(groups).find(k=>groups[k].includes(key))??'crews'
    targets()
    events.hidden=helperSlot()&&group!=='pets'
    if(!events.hidden)choose(selection)
    last[group]=key
    filter()
    for(const b of shell.querySelectorAll('[data-kind]')){
      const k=b.dataset.kind
      b.hidden=Object.hasOwn(tokenLabels,k)!==helperSlot()||(!groups[k].length&&k!=='custom')
      b.disabled=!groups[k].length
      b.setAttribute('aria-pressed',String(k===group))
    }
    const c=casts[key]
    shell.hidden=false
    document.body.classList.add('on-plinth')
    reveal(find('.catalogs [aria-pressed=true]'))
    canvas.dataset.stand=key
    delete canvas.dataset.phase
    shell.style.setProperty('--hue',c.ink)
    caption()
    frameFigure()
    const tab=find('[data-cast="'+key+'"]')
    if(tabs.scrollHeight>tabs.clientHeight)reveal(tab)
    else tabs.scrollLeft=tab.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-tab.offsetWidth)*.5
    if(!shell.contains(document.activeElement)){
      controls.scrollTop=0
      find('.back').focus({preventScroll:true})
    }
    redraw()
    return true
  }
  function hide(){
    ++ticket
    launch.removeAttribute('aria-busy')
    shell.hidden=true;current=''
    document.body.classList.remove('on-plinth')
    delete canvas.dataset.stand;delete canvas.dataset.phase
    stand.close()
    launch.focus({preventScroll:true})
  }
  for(const [key,c] of Object.entries(casts)){
    if(!c.token&&!figure(key))continue
    const b=document.createElement('button')
    b.dataset.cast=key
    const photo=document.createElement('img')
    photo.width=36;photo.height=36;photo.alt='';photo.loading='lazy'
    b.append(photo,document.createElement('span'))
    b.onclick=()=>show(key,group)
    find('.cast-tabs').append(b)
  }
  function caption(){
    if(!current)return
    const c=casts[current]
    const title=find('h2')
    for(const [i,b] of [...switcher.querySelectorAll('button')].entries())
      b.setAttribute('aria-pressed',String(!!i===helperSlot()))
    labelFigure(title,helperSlot()&&group!=='pets'?{}:figure(current),c.actor)
  }
  const release=spokenBy(()=>{
    for(const [key,row] of Object.entries(collection())){
      if(!casts[key])continue
      for(const field of ['actor','name','title','steps'])casts[key][field]=tr(row[field].zh,row[field].en)
    }
    const label=(el,cn,en)=>el.setAttribute('aria-label',tr(cn,en))
    label(shell,'手办展台 · 动作演示','Figures and moves')
    label(find('.plinth-motion'),'手办预览','Figure preview')
    label(find('.catalogs'),'手办分类','Collections')
    label(find('.prev'),'上一个形象','Previous figure')
    label(find('.next'),'下一个形象','Next figure')
    label(tabs,'选择形象','Choose a figure')
    label(slider,'动作进度','Playback position')
    label(events,'技能演示','Preview a move')
    label(find('.reset'),'恢复初始视角','Reset view')
    find('.reset').title=find('.reset').getAttribute('aria-label')
    find('.back').firstChild.textContent=tr('回'+house.place,'Back to office')+' '
    for(const b of find('.catalogs').children)b.textContent=tr(...labels[b.dataset.kind])
    for(const [i,b] of [...switcher.querySelectorAll('button')].entries())b.textContent=tr(...slots[i])
    for(const b of events.children)b.textContent=tr(...moves[b.dataset.event])
    find('[data-event=dispatch]').title=tr('派发子 Worker','Dispatch a worker')
    find('[data-event=ask]').title=tr('等待确认','Awaiting approval')
    search.placeholder=tr('搜索形象','Search')
    label(search,'搜索角色或岗位','Search figures')
    label(owner,'应用给','Apply to')
    undo.textContent=tr('撤销','Undo')
    ;[tr('缩小','Zoom out'),tr('放大','Zoom in'),tr('旋转','Rotate'),tr('补光','Fill light')].forEach((name,i)=>{
      camera.children[i].title=name
      camera.children[i].setAttribute('aria-label',name)
    })
    filter()
    if(current)targets()
    caption()
    const phase=canvas.dataset.phase
    hasPaused=null
    delete canvas.dataset.phase
    if(current&&phase)paint(current,Number(slider.value)/1000,phase,stand.paused)
  })
  find('.back').onclick=hide
  find('.reset').onclick=()=>stand.home()
  playback.onclick=()=>stand.pause()
  slider.oninput=()=>stand.seek(Number(slider.value)/1000)
  function keydown(e){
    if(!stand.active)return
    if(!e.target.matches?.('input,select')&&['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault()
      void chooseOffset(e.key==='ArrowRight'?1:-1)
    }
    if(escapeKey(e)&&!document.querySelector('dialog[open]')){e.preventDefault();hide()}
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
    ++ticket;sizing.disconnect();release();stand.close();shell.remove()
    window.removeEventListener('keydown',keydown)
  }})
}
