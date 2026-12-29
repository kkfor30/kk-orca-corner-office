import { matchesFigure } from './registry.mjs'
import { portraitURL } from './personal.mjs'
import { defaultStyle } from './tokens/catalog.mjs'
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
        panel=mount(module,launch,renderer,source,manifest,canvas,redraw,beforeOpen,still,ready?.())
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

function mount({lineup,plinth},launch,renderer,source,manifest,canvas,redraw,beforeOpen,still,settings){
  const shell=document.createElement('section')
  const casts=lineup(manifest)
  shell.id='plinth'
  shell.hidden=true
  shell.innerHTML='<div class="plinth-title"><div><small></small><h2></h2></div><div class="actions"><button class="edition"></button><button class="back"> '+icon('<path d="m6 6 12 12M18 6 6 18"/>')+'</button></div></div>'+
    '<div class="plinth-motion"></div>'+
    '<div class="plinth-controls"><div class="catalogs" role="group"></div><div class="cuebar"><button class="play">'+pause+'</button><b></b><input type="range" min="0" max="'+Math.round(duration*1000)+'" step="10" value="0"><button class="reset">'+spin+'</button></div>'+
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
  find('.cuebar').before(events)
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
  const edition=find('.edition'),tabs=find('.cast-tabs')
  const labels={crews:['原创成员','Originals'],pets:['模型宠物','Pets'],roles:['通用岗位','Roles'],moe:['模型萌娘','Moe'],
    partners:['召唤搭档','Partners'],tokens:['助手小人','Helpers']}
  const groups={crews:[],pets:[],roles:[],moe:[],partners:[],tokens:[]}
  const figure=(key,partner=false)=>{
    const skill=manifest.skills[key]
    const id=partner?skill.helper:casts[key].solo??skill.lead
    return manifest.models.find(m=>m.id===id)
  }
  const companions=new Set()
  for(const [key,c] of Object.entries(casts)){
    if(c.token){groups.tokens.push(key);continue}
    const m=figure(key)
    if(!m||manifest.hiddenSkins?.includes(m.id))continue
    const category=m.collection==='moe'?'moe':m.pack==='roles'?'roles':m.collection==='buddy'?'pets':'crews'
    groups[category].push(key)
    const helper=manifest.skills[key]?.helper
    if(helper&&!companions.has(helper)){
      companions.add(helper)
      groups.partners.push(key)
    }
  }
  let classic=false,group='crews',order=groups.crews
  const last={}
  const bar=document.createElement('div')
  bar.className='figure-tools'
  bar.innerHTML='<input type="search"><select></select><button class="apply"></button><button class="undo" hidden></button><span role="status"></span>'
  find('.catalogs').after(bar)
  const search=bar.querySelector('input'),owner=find('select'),apply=find('.apply'),undo=find('.undo'),notice=bar.querySelector('span')
  const camera=document.createElement('div')
  camera.className='camera-tools'
  camera.innerHTML='<button>−</button><button>＋</button><button>↻</button><button>☀</button>'
  find('.plinth-motion').after(camera)
  const [less,more,turn,light]=camera.children
  less.onclick=()=>stand.scale(180)
  more.onclick=()=>stand.scale(-180)
  turn.onclick=()=>stand.spin(90,0)
  light.onclick=()=>{
    const on=light.getAttribute('aria-pressed')!=='true'
    light.setAttribute('aria-pressed',String(on))
    stand.light(on?1.28:.89)
  }
  function targets(){
    const tokens=group==='tokens',preview=group==='partners'||!settings
    const previous=owner.value
    const bots=settings?.bots()??[]
    owner.replaceChildren(...(tokens?[new Option(tr('全局默认','Global default'),'')]:[]),
      ...bots.map((p,i)=>new Option(p.name+(bots.some(q=>q!==p&&q.name===p.name)?' · '+(i+1):''),p.id)))
    if([...owner.options].some(o=>o.value===previous))owner.value=previous
    owner.hidden=apply.hidden=preview
    apply.disabled=!owner.options.length
    apply.textContent=tokens?(owner.value?tr('设为专属','Set override'):tr('设为全局','Set default')):tr('应用外观','Apply')
    notice.textContent=preview?tr('召唤搭档跟随主角技能','Companions follow the lead'):apply.disabled?tr('暂无 Bot','No Bots'):''
    undo.hidden=true
  }
  owner.onchange=targets
  async function commit(write,reverse){
    const request=ticket
    bar.inert=true
    try{
      await write()
      if(request!==ticket)return
      notice.textContent=reverse?tr('已应用','Applied'):tr('已撤销','Undone')
      undo.hidden=!reverse
      undo.onclick=()=>commit(reverse)
    }catch{
      notice.textContent=tr('保存失败','Save failed')
    }finally{bar.inert=false}
  }
  apply.onclick=()=>{
    const id=owner.value,token=casts[current].token
    if(token){
      const prefs=settings.tokens()
      const previous=id?(prefs?.byBot?.[id]??''):(prefs?.all??defaultStyle)
      const save=style=>settings.save({owner:id,style})
      return commit(()=>save(token),()=>save(previous))
    }
    const person=settings.bots().find(p=>p.id===id)
    if(!person)return targets()
    const skin=figure(current).id
    const save=async(value,pair)=>{if(!await settings.choose(id,value,pair))throw Error('Outfit')}
    return commit(()=>save(skin),()=>save(person.skin??'',person.pair??''))
  }
  function filter(){
    const partner=group==='partners'
    order=groups[group].filter(key=>{
      const c=casts[key]
      return matchesFigure(c.token?{name:c.actor,en:c.token}:figure(key,partner),search.value)
    })
    for(const b of tabs.children){
      const key=b.dataset.cast,c=casts[key]
      b.hidden=!order.includes(key)
      if(b.hidden)continue
      b.firstChild.src=c.token?new URL('./tokens/'+c.token+'.webp',import.meta.url).href:portraitURL(figure(key,partner))
      const moe=group==='moe'
      b.lastChild.textContent=partner?c.name:moe?c.actor.split(' · ')[0]:c.actor
      b.title=moe?c.actor:c.title+' · '+(partner?c.actor:c.name)
      b.setAttribute('aria-pressed',String(key===current))
    }
    tabs.dataset.empty=order.length?'':tr('没有匹配的形象','No matches')
    find('.prev').disabled=find('.next').disabled=!order.length
  }
  search.oninput=()=>{
    filter()
    if(order.length&&!order.includes(current))void show(order[0],false,group)
    else tabs.querySelector('[aria-pressed=true]:not([hidden])')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  for(const key of Object.keys(groups)){
    const b=document.createElement('button')
    b.dataset.kind=key
    b.hidden=!groups[key].length
    b.onclick=()=>{search.value='';show(last[key]??groups[key][0],false,key)}
    find('.catalogs').append(b)
  }
  function chooseOffset(index){
    if(order.length)return show(order[(order.indexOf(current)+order.length+index)%order.length],false,group)
  }
  find('.prev').onclick=()=>chooseOffset(-1)
  find('.next').onclick=()=>chooseOffset(1)
  edition.onclick=()=>show(current,!classic)
  tabs.addEventListener('wheel',e=>{
    if(tabs.scrollHeight>tabs.clientHeight||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
    e.preventDefault()
    tabs.scrollLeft+=e.deltaY
  },{passive:false})
  async function show(key,editionFlag=classic,category){
    if(!casts[key])return false
    const mine=++ticket
    beforeOpen()
    launch.setAttribute('aria-busy','true')
    const ok=await stand.open(key,editionFlag)
    if(mine!==ticket)return true
    launch.removeAttribute('aria-busy')
    if(!ok){launch.title=tr('模型加载失败，请再试一次','Could not load this figure. Try again.');return false}
    current=key
    if(!category)search.value=''
    group=category??Object.keys(groups).find(k=>groups[k].includes(key))
    targets()
    events.hidden=!!casts[key].solo
    if(events.hidden)slider.max=String(duration*1000)
    else await choose(selection)
    if(mine!==ticket)return true
    last[group]=key
    filter()
    for(const b of shell.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===group))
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
    const tab=find('[data-cast="'+key+'"]')
    if(tabs.scrollHeight>tabs.clientHeight)tab.scrollIntoView({block:'nearest'})
    else tabs.scrollLeft=tab.offsetLeft-tabs.offsetLeft-(tabs.clientWidth-tab.offsetWidth)*.5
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
    if(!c.token&&!figure(key))continue
    const b=document.createElement('button')
    b.dataset.cast=key
    const photo=document.createElement('img')
    photo.width=36;photo.height=36;photo.alt='';photo.loading='lazy'
    b.append(photo,document.createTextNode(''))
    b.onclick=()=>show(key,false,group)
    find('.cast-tabs').append(b)
  }
  function caption(){
    if(!current)return
    const c=casts[current]
    find('h2').textContent=c.actor+(selection&&!c.solo?' · '+c.title:(c.solo?' · ':'　×　')+c.name)
    const heading=tr(...labels[group])+(c.solo?'':' · '+c.title)
    find('small').textContent='Orca　/　'+heading+'　'+String(groups[group].indexOf(current)+1).padStart(2,'0')+' / '+groups[group].length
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
    for(const b of find('.catalogs').children)b.textContent=tr(...labels[b.dataset.kind])
    for(const b of events.children)b.textContent=kinds[b.dataset.event]||tr('召唤','Summon')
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
  launch.onclick=()=>show(last.crews??groups.crews[0],false)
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
