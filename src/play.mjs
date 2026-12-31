import { tidy } from './calendar.mjs'
import { change as tokenChange } from './tokens/preferences.mjs'
import { storageKey } from './storage-key.mjs'

const $ = s => document.querySelector(s)
const team = [
  ['polar','北辰','plan','策划展览'], ['breeze','云朵','',''], ['spark','雷鸣','code','调试灯光'],
  ['ink','蘸墨','',''], ['map','星罗','search','查航线'], ['focus','快门','',''],
  ['orca','浪花','art','画海报'], ['surf','电波','',''],
].map(([id,name,task,activity],i)=>({id, name, kind:'bot', host:'bay', computer:'bay',
  busy:!!task, task, activity, asks:0, canOpen:true, idleSince:task?null:Date.now()-90000, floor:i%2+1}))
const house = { title:'Corner Office', place:'海湾工作室', language:'zh', wall:'ORCA',
  computers:[{name:'bay',label:'海湾',floor:0}], members:team.map(p=>({id:p.id,figure:'wild-'+p.id})) }
const saved = { theme:'harbor', lang:'zh', scene:tidy({time:'day',festival:'off'}), layouts:{},
  memory:Object.fromEntries(team.map(p=>[p.id,['wild-'+p.id,p.floor]])) }
let api, worker, job, serial = 0, events = [], questions = [], letters = [], selected = 'breeze'
const listeners = new Set(), drafts = new Map()
const byId = id => team.find(p=>p.id===id)
const snapshot = () => structuredClone({...saved, people:worker?[...team,worker]:team,
  busy:team.filter(p=>p.busy).length+Number(!!worker?.busy), asks:questions.length, lost:[], partial:false,
  eventsAvailable:true, events})
const brief = $('#brief'), story = $('#story'), mission = $('#mission')
const doc = (tag,text) => {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
function changed() {
  for (const fn of listeners) fn(null)
  draw()
}
function toggle(open) {
  brief.hidden = !open
  mission.setAttribute('aria-expanded',String(open))
  if(open) draw()
}
function chooseFinish(){
  toggle(false)
  api.everyone()
  api.review(job.id)
}
function openTask({id}) {
  if (!job || job.done) selected = byId(id)?.id || job?.id || selected
  $('.pb-modal[open]')?.close()
  if(questions.length){chooseFinish();return true}
  api.everyone()
  toggle(true)
  return true
}
const sessionVersion = 'demo'
function sendLetter({id,host,requestId,text,desk = false}) {
  const draftVersion = (drafts.get(id)?.version ?? 0) + 1
  drafts.set(id,{text:'',version:draftVersion})
  const item = {id,host,desk,prompt:text,token:requestId,state:'waiting',at:Date.now()}
  letters.unshift(item)
  const p = byId(id)
  setTimeout(()=>{
    item.state = 'done'
    item.text = '「'+text.slice(0,56)+(text.length>56?'…':'')+'」\n'+p.name+' 收到了！给你捎来一张海湾的回执。\n这封回信只在本页模拟。'
    changed()

  },2300)
  return {state:'accepted',draftVersion,sessionVersion}
}
function dispatch(id) {
  const lead = byId(id)
  const peer = team.find(p=>!p.busy && p.id!==id) || team.find(p=>p.id!==id)
  const topic = 'card-'+(++serial)
  job = {id,topic,peer:peer.id,log:[]}
  worker = {kind:'agent',id:topic,owner:id,host:'bay',computer:'bay',name:lead.name+' 派的活',
    task:'art',activity:'绘制明信片',busy:true,asks:0,canOpen:true}
  const post = (from,to,kind,line) => {
    events.push({from,to,kind,topic,at:Date.now(),id:topic+'-'+events.length})
    job.log.push([byId(from)?.name || 'Worker',line])
    changed()
  }
  post(id,peer.id,'question','Worker 正在取景，你觉得海湾几点最美？')
  setTimeout(()=>post(peer.id,id,'reply','黄昏能拍到金色的海面。夜里灯塔亮起来，轮廓更清楚。'),2700)
  setTimeout(()=>{
    job.log.push(['Worker','两版都画好了，等你选一张。'])
    lead.asks=1
    questions=[{id:topic,eventId:topic,person:id,kind:'question',title:'海湾明信片',since:Date.now(),
      context:job.log.map(pair=>pair.join(' · ')).join('\n'),
      decisions:[{question:'选哪一张做海湾明信片？',replies:[
        {label:'金色黄昏',detail:'夕阳、暖光和一片橙色的海。'},
        {label:'灯塔之夜',detail:'静谧的蓝调海面，灯火照亮港口。'}]}]}]
    changed()
  },5500)
}
function decide({id,choices,notes}) {
  if (questions[0]?.id!==id) return 'changed'
  const index = choices[0][0]
  job.time = index===1?'night':index===0?'dusk':'day'
  job.title = ['金色黄昏','灯塔之夜'][index] || '海湾来信'
  job.note = notes[0]?.trim()
  job.done = true
  byId(job.id).asks=0
  questions=[]
  events=[]
  worker={...worker,busy:false,finished:true,activity:'明信片已交付',task:''}
  const done = worker
  setTimeout(()=>{ if(worker===done){worker=null;changed()} },2800)
  changed()
  setTimeout(()=>{
    api.closeReview()
    toggle(true)
  },320)
  return 'accepted'
}
function bottleContext({id, draft, version}) {
  const current = drafts.get(id) ?? {text:'', version:0}
  if (typeof draft === 'string') {
    if (version !== current.version) return {conflict:true}
    const next = {text:draft, version:version+1}
    drafts.set(id, next)
    return {version:next.version}
  }
  const turns = letters.filter(item => item.desk && item.id === id).slice(0,12)
    .map(({token,at,state,prompt,read}) => ({token,at,state,prompt,read}))
  return {draft:current, turns, previous:letters.find(item => item.id === id)?.token ?? null, sessionVersion}
}
function readLetter({token,peek,full,acknowledge}) {
  const index = letters.findIndex(item => item.token === token)
  const item = letters[index]
  if (item?.state !== 'done') return null
  if (acknowledge) {
    item.read = true
    return {read:true}
  }
  if (peek) return {text:item.text, full:!!full}
  item.read = true
  return item
}
const requests = {
  house:()=>house, get:snapshot, presence:()=>1, perf:()=>({remote:true}), take:()=>'', remember:data=>{saved.memory=data},
  layout:({shape,mode})=>{saved.layouts[shape]=mode;return true},
  power:({value}={})=>value || (matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'auto'), readout:({value}={})=>!!value,
  skin:({id,skin,pair})=>{Object.assign(byId(id),{skin,pair});changed();return snapshot()},
  lang:({lang})=>{saved.lang=lang;changed();return true},
  scene:patch=>{saved.scene=tidy({...saved.scene,...patch});changed();return true},
  tokens:input=>{saved.tokens=tokenChange(saved.tokens,input,team);changed();return saved.tokens},
  questions:()=>structuredClone({rows:questions}), answer:decide, imageCount:()=>0, history:()=>({notes:[]}),
  open:openTask, chat:()=>openTask({id:job?.id}), bottleOpen:openTask,
  bottles:()=>structuredClone(letters.filter(item=>!item.read)), bottleSend:sendLetter,
  bottleRead:readLetter, bottleContext,
  roll:()=>team.map(({id,computer})=>({id,computer})), assign:({id,text})=>{
    const p=byId(id), prev={busy:p.busy,task:p.task,activity:p.activity}
    Object.assign(p,{busy:true,task:'work',activity:text.slice(0,22)})
    changed()
    setTimeout(()=>{Object.assign(p,prev);changed()},8000)
    return 'accepted'
  }
}
window.cornerDemo = {
  browser:true, locale:'zh-CN', preview:false,
  actionLabel:()=>job?$('#mission strong').textContent:'派 Worker',
  connect(value){api=value;draw()},
  plugin:{
    async request(key,input) {
      const name=key.slice(7)
      if (!key.startsWith('office.') || !Object.hasOwn(requests,name)) throw Error('模拟版未提供 '+key)
      return requests[name](input)
    },
    on(key,fn){if(key==='office.changed') listeners.add(fn)}
  }
}
function action(label,fn,kind='primary') {
  const b=doc('button',label)
  b.className=kind
  b.onclick=fn
  return b
}
function draw() {
  const free=team.filter(p=>!p.busy && !p.asks && !(worker?.busy&&worker.owner===p.id)).length
  $('#sim-count').textContent=free+' 位空闲'
  const pending = !!questions.length
  mission.dataset.state=!job?'idle':job.done?'done':pending?'pending':'working'
  $('#mission strong').textContent=!job?'派 Worker':job.done?'查看成果':pending?'去拍板':'看讨论'
  mission.setAttribute('aria-controls',pending?'confirm':'brief')
  mission.setAttribute('aria-label',pending?'去拍板 · 海湾明信片':$('#mission strong').textContent)
  if(pending) mission.setAttribute('aria-haspopup','dialog')
  else mission.removeAttribute('aria-haspopup')
  if (brief.hidden) return
  story.replaceChildren()
  if (!job) {
    story.append(doc('p','选一位 Bot，派 Worker 设计明信片。'))
    const roster=doc('div','')
    roster.id='sim-team'
    for(const p of team) {
      const b=action(p.name,()=>{
        selected=p.id
        for(const other of roster.children) other.setAttribute('aria-pressed',String(other===b))
        $('#story .primary').textContent='让'+p.name+'派 Worker'
      },'pick-bot')
      b.setAttribute('aria-pressed',String(selected===p.id))
      const img=doc('img','')
      img.src=api?.avatar?.(p.id) || '../casts/wild/portraits/wild-'+p.id+'.webp'
      img.alt=''
      b.prepend(img)
      b.append(doc('small',p.busy?'忙碌':'空闲'))
      b.dataset.busy=String(p.busy)
      roster.append(b)
    }
    story.append(roster,action('让'+byId(selected).name+'派 Worker',()=>{
      api.everyone()
      dispatch(selected)
    }))
  } else if (!job.done) {
    for(const [name,line] of job.log) {
      const p=doc('p',line)
      p.className='talk-line'
      p.prepend(doc('b',name))
      story.append(p)
    }
    if(questions.length) story.append(action('我来拍板',chooseFinish))
    else story.append(doc('small','Worker 正在画两版草图…'))
  } else {
    const card=doc('div','')
    card.className='postcard '+job.time
    card.append(doc('small','CORNER OFFICE   /   海湾来信'),doc('strong',job.title),
      doc('span',job.note || (job.time==='night'?'愿灯塔的光，照亮你回家的航线。':'趁海面还是金色，来岸边坐坐吧。')))
    story.append(card,doc('p',byId(job.id).name+' 和 Worker 已完成明信片。'),
      action('到海湾看这个时刻',async()=>{
        toggle(false)
        await requests.scene({time:job.time,festival:'off'})
      }),action('再派一次',()=>{job=null;worker=null;changed()},'more'))
  }
  if(!job) story.append(doc('small','仅在本页模拟，不发送真实消息'))
}
mission.onclick=()=>{
  if(questions.length) return chooseFinish()
  toggle(brief.hidden)
  if(!brief.hidden && mission.matches(':focus-visible')) ($('#brief [aria-pressed=true]') || $('#brief .primary') || $('#brief .brief-top button')).focus()
}
$('#brief .brief-top button').onclick=()=>{toggle(false);mission.focus({preventScroll:true})}
const reset=$('#reset-play')
$('#restart').onclick=()=>{
  reset.returnValue='cancel'
  reset.showModal()
}
reset.onclose=()=>{
  if(reset.returnValue!=='reset')return
  const prefix=storageKey('')
  try { for(const key of Object.keys(localStorage)) if(prefix && key.startsWith(prefix)) localStorage.removeItem(key) } catch {}
  history.replaceState(null,'',location.pathname)
  location.reload()
}
const watch=$('#watch')
const again=$('#again'), status=$('#watch span'), bar=$('#watch progress')
let current='', phase='', timer=0, prior, attempt
function stop() {
  clearInterval(timer)
  const trigger=$('[data-show="'+current+'"]')
  current=''
  phase=''
  attempt=null
  api.office.stopFestival()
  document.body.classList.remove('watch-show')
  watch.hidden=true
  trigger?.removeAttribute('aria-current')
  trigger?.focus({preventScroll:true})
  if (prior) requests.scene(prior)
  prior=null
}
async function play(name) {
  if (!api?.office || !name || phase==='loading' || phase==='starting') return
  const request=attempt={}
  const stage=api.office
  prior ??= {...saved.scene}
  clearInterval(timer)
  $('[data-show][aria-current]')?.removeAttribute('aria-current')
  current=name
  phase='loading'
  stage.stopFestival()
  api.everyone()
  stage.resetShowView()
  toggle(false)
  document.body.classList.add('watch-show')
  watch.hidden=false
  const title=$('[data-show="'+name+'"]')
  title.setAttribute('aria-current','true')
  $('#watch strong').textContent=title.querySelector('strong').textContent
  $('#stop-show').focus({preventScroll:true})
  again.disabled=true
  status.textContent='准备中'
  bar.value=0
  const start=performance.now()
  let sceneRequested=false
  function fail() {
    clearInterval(timer)
    stage.stopFestival()
    phase='failed'
    again.disabled=false
    status.textContent='演出加载失败，可重播'
  }
  timer=setInterval(()=>{
    if ($('#load.offline')) return fail()
    if(phase==='loading' && sceneRequested && stage.showReady===name) {
      stage.resetShowView()
      stage.replayNewYear()
      phase='starting'
    }
    if (phase==='starting' && !stage.playingFestival) return fail()
    if (phase==='starting' && stage.playingFestival===name && stage.showCue?.length) {
      phase='running'
      again.disabled=false
    }
    if(phase==='running'){
      if(stage.playingFestival!==name) return stop()
      const cue=stage.showCue, lead=cue.lead||0
      const length=cue.length+lead+(name==='newyear'?3.6:0)
      bar.value=stage.showStatic?1:Math.min(1,((cue.at||0)+lead)/length)
      const label=stage.showStatic?'静态画面':'播放中 · '+Math.ceil(length*(1-bar.value))+' 秒'
      if(status.textContent!==label)status.textContent=label
    } else if(performance.now()-start>20000) {
      const label='仍在准备，可等待或退出'
      if(status.textContent!==label)status.textContent=label
    }
  },120)
  try {
    // Load the same module as the stage so import failure reaches this UI.
    if (name==='newyear') await import('./bay-newyear.mjs')
    else {
      // The scenery and the performance load separately. Wait for both.
      const [, {designers}] = await Promise.all([import('./bay-fest-play.mjs'), import('./bay-fest.mjs')])
      const designer = await designers[name]()
      await designer.show()
    }
    if (attempt!==request || phase!=='loading') return
    requests.scene({festival:name,time:'night'})
    sceneRequested=true
  } catch {
    if (attempt===request && phase==='loading') fail()
  }
}
for(const b of document.querySelectorAll('[data-show]')) b.onclick=()=>play(b.dataset.show)
$('#stop-show').onclick=stop
again.onclick=()=>play(current)
addEventListener('keydown',e=>{
  if(e.key!=='Escape'||reset.open)return
  if(current)stop()
  else if(!brief.hidden){toggle(false);mission.focus({preventScroll:true})}
})
addEventListener('pointerdown',e=>{
  if(!e.target.closest('#playground,#confirm,#reset-play') && !brief.hidden) toggle(false)
})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
draw()
await import('./view.mjs')


