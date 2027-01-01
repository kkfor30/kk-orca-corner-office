import { memberKey } from '../src/presence.mjs'
import { memberPreferences } from '../src/tokens/preferences.mjs'
// Local desktop integration. No hooks, no terminal access or workspace writes.
import {wardrobe} from './wardrobe.mjs'
import {paired,seatingDesk} from './devices.mjs'
import {makeReader,orca as runOrca,invalidate,forgetHost,itemsFor,reviewDue,reminderRefs,workingChat} from './team.mjs'
import {browserService} from './browser.mjs'
import {webLease} from './web-lease.mjs'
import {bottleDesk} from './bottle.mjs'
import {destinations,contactMode,modeFor} from './jump.mjs'
import {rollDesk,assignmentDelivery} from './roll.mjs'
import {confirmations,createDelivery} from './confirm.mjs'
import {publicFields} from './snapshot.mjs'
import {headersFor} from './headers.mjs'
import {loadHouse,publicHouse,unpairedSettings} from './house.mjs'
import {orca as call} from './cli.mjs'
import {meter} from './gpu.mjs'
import {LANGS, spoken} from '../src/language.mjs'
import {themeOf} from '../src/themes.mjs'
import {valid,tidy,savedScene,SHAPES} from '../src/calendar.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {join} from 'node:path'
const run=promisify(execFile)
import {fileURLToPath} from 'node:url'
const house=loadHouse()
let cleanup=()=>{}
export function deactivate(){return cleanup()}
export function desktopSources(){
  const permissions=[],gpu=meter(),cache=new Map()
  let reader,previous
  async function read(force,active,enabled,onFirst,recheck,priority) {
    const key=JSON.stringify([active.map(c=>c.env),enabled])
    if(previous!==key){
      previous=key
      reader=headersFor({...house,computers:active,messageHeaders:enabled}).then(headers=>makeReader(active,headers,permissions,cache))
    }
    return (await reader)(force,onFirst,recheck,priority)
  }
  return {permissions,read,gpu,command:runOrca,discover:paired}
}
export default function activate(orca){
  const lifecycle=webLease(orca.storage)
  start({storage:lifecycle.storage,panels:orca.panels},{...desktopSources(),approvePrivate,lifecycle})
}
// The frame bridge authenticates the caller, not a user's press. Only the
// trusted desktop worker can see the result of this OS prompt. No item data,
// address or frame-supplied text goes to PowerShell. Default No, fail closed.
async function approvePrivate(signal,english){
  if (!house.reviewHost || process.platform !== 'win32') return false
  const [title,text]=house.reviewPrompt[english?'en':'zh'].map(s=>s.replaceAll("'","''"))
  const script=`$shell=New-Object -ComObject WScript.Shell; $shell.Popup('${text}',20,'${title}',65828)`
  const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const {stdout}=await run(exe,['-NoLogo','-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',script],
    {windowsHide:true,timeout:25000,signal})
  return stdout.trim()==='6'
}
// Only the worker supplies these data sources. Panel requests cannot choose a transport.
export function start(orca,{permissions,read,gpu,command,openLink,launch,approvePrivate,lifecycle,webOnly=false,discover,check}){
  const seating=seatingDesk(house,orca.storage,discover,check)
  const hosts=seating.sources()
  let seatView, seatQueue=Promise.resolve()
  const profiles=memberPreferences()
  const settings={layouts:{},skins:{},lang:house.language,theme:'harbor',scene:tidy(null)}
  const handlers=new Map()
  const browser=browserService(orca.storage,(name,input)=>handlers.get(name)(input),launch,lifecycle)
  function changed(){browser.changed();orca.panels.post('office.changed',null)}
  let previous='',live,closed=false,queue=Promise.resolve(),reading,resuming=false
  // Panel IDs are unique across the sidebar and editors. Their existing heartbeat
  // runs every 60 s. An abandoned frame must not keep the collector alive forever.
  const panels=new Map()
  function visible(){
    const now=Date.now()
    for(const [id,expires] of panels)if(expires<=now)panels.delete(id)
    return panels.size>0
  }
  const ready=orca.storage.get('preferences').then(value=>{
    if(value&&typeof value==='object')Object.assign(settings,value)
    settings.scene=savedScene(settings.scene)
    settings.theme=themeOf(settings.theme).id
  }).catch(()=>{})
  const firstRoster=Promise.withResolvers()
  // Coalesce foreground reads. If the current poll has already taken its
  // cache snapshot, keep one follow-up for a force or a newly handled item.
  const dirty=new Set(),queuedReviews=new Map()
  let forced=false
  function refresh(force=false,recheck,priority){
    resuming||=force
    if(reading){
      if(force&&!forced)forced=true
      if(recheck instanceof Map){
        for(const [env,ids] of recheck){
          if(!queuedReviews.has(env))queuedReviews.set(env,new Set())
          for(const id of ids)queuedReviews.get(env).add(id)
        }
      }else for(const env of recheck??[])dirty.add(env)
      return reading
    }
    forced=force
    reading=(async()=>{
      let data
      do{
        const bypass=forced, targets=recheck instanceof Map ? recheck : new Set([...(recheck??[]),...dirty])
        dirty.clear()
        recheck=null
        data=await collect(bypass,targets,priority)
        priority=undefined
        if(bypass)forced=false
        // A poll may have reused the 15 s cache. Recheck only requested
        // bots that are still due after any forced or invalidated reads.
        if(!forced&&!dirty.size&&queuedReviews.size){
          if(visible())recheck=reviewTargets(null,queuedReviews)
          queuedReviews.clear()
        }
      }while(!closed&&(forced||dirty.size||recheck?.size))
      return data
    })().finally(()=>{reading=null;resuming=forced=false})
    return reading
  }
  async function collect(force,recheck,priority){
    await Promise.all([ready,seating.ready,inbox.ready])
    const active=seating.sources()
    const partial=active.length>1||priority?data=>{
      if(closed)return
      publish(data,active)
      firstRoster.resolve()
    }:undefined
    const data=await read(force,active,seating.headers(),partial,recheck,priority)
    if(recheck instanceof Map)servedAt=Date.now()
    publish(data,active)
    await seating.save()
    return data
  }
  function publish(data,active){
    for(const h of hosts)if(!active.some(a=>a.env===h.env))forgetHost(h.env)
    hosts.splice(0,hosts.length,...active)
    seatView=seating.view(data,settings.cast)
    for(const p of data.people){
      const refs=reminderRefs(hosts.find(h=>h.name===p.host)?.env,p.id)
      p.snoozed=inbox.countLater(p,refs)
    }
    const key=JSON.stringify(data)
    profiles.observe(data)
    live=data
    if(!data.pendingSources)inbox.prune()
    if(!closed&&(resuming&&visible()||previous&&previous!==key))changed()
    previous=key
    return data
  }
  let timer
  function stopPolling(){
    queuedReviews.clear()
    clearInterval(timer)
    timer=undefined
    bottles.pause()
    gpu.stop()
  }
  function poll(){
    if(closed||!visible())return stopPolling()
    void refresh().catch(()=>{})
  }
  cleanup=()=>{
    closed=true;browser.close();stopPolling();inbox.dispose()
    for(const h of hosts)forgetHost(h.env)
    return lifecycle?.close?.()
  }
  const snapshot=()=>({
    seating:seatView,
    eventsAvailable:seating.headers()&&live.eventsAvailable===true,events:seating.headers()?live.events??[]:[],
    pendingSources:live.pendingSources,unknownHosts:live.unknownHosts,lastSync:live.lastSync,
    people:live.people.map(p=>({...desktopPerson(p,'',hosts),...profiles.look(p,settings)})),
    busy:live.people.filter(p=>p.busy).length,asks:live.people.reduce((n,p)=>n+p.asks,0),
    memory:settings.cast,why:live.why,...unpairedSettings(house,live),
    layouts:settings.layouts,tokens:profiles.tokens(settings.tokens,live.people),theme:settings.theme,lang:settings.lang,scene:settings.scene,partial:!!live.pendingSources||live.lost.length>0,lost:live.lost
  })
  // Orca refuses a whole reply that carries undefined, so every answer leaves as plain JSON.
  // The paired web page only ever sees what is in handlers. Private access
  // needs a panel's own context, so it is never listed there.
  const handle=(name,func)=>{
    const call=async (input,context)=>plain(await func(input,context))
    if(!name.startsWith('private'))handlers.set(name,call)
    if(!webOnly)orca.panels.handle('office.'+name,call)
  }
  handle('browser',()=>browser.open())
  const deliver=createDelivery({cli:command,storage:orca.storage})
  const people=()=>closed?[]:live?.people??[]
  const settledDesks=new Map()
  let reconciling
  function reconcileDeskActivity(){
    reconciling??=Promise.resolve().then(async()=>{
      await reading?.catch(()=>{})
      const settled=[...settledDesks.values()]
      settledDesks.clear()
      if(closed||!visible())return
      const recheck=new Set()
      for(const {row,working} of settled){
        const person=people().find(p=>p.id===row.id&&p.host===row.host)
        const host=hosts.find(h=>h.name===row.host)
        const current=person?.[workingChat]
        if(host?.env===row.env && person?.busy && !person.unknown &&
            current?.chat===working.chat && current.since===working.since)recheck.add(row.env)
      }
      if(recheck.size)await refresh(false,recheck)
    }).catch(()=>{}).finally(()=>{
      reconciling=null
      if(settledDesks.size)reconcileDeskActivity()
    })
  }
  function deskDone(row,working){
    if(closed||!visible())return
    // Share the collector and publish its authoritative result. A receipt
    // for one chat cannot clear a newer turn or work elsewhere.
    settledDesks.set(row.env+'\0'+row.id,{row,working})
    reconcileDeskActivity()
  }
  let locale = 'zh'
  const inbox=confirmations({english:()=>spoken(settings.lang,locale)==='en',cli:command,storage:orca.storage,deliver,people,hosts,permissions,approvePrivate,itemsFor,
    invalidate(env,id){
      invalidate(env,id)
      if(!closed)void refresh(false,new Set([env])).catch(()=>{})
    },
    changed})
  const desk={cli:command,deliver:assignmentDelivery(deliver),people,hosts}
  const jump=destinations({...desk,openLink,reminderRefs})
  const roll=rollDesk(desk)
  const bottles=bottleDesk({...desk,storage:orca.storage,onDeskDone:deskDone})
  handle('bottleSend',bottles.send)
  handle('bottles',bottles.list)
  handle('bottleRead',bottles.read)
  handle('bottleContext',bottles.context)
  handle('bottleOpen',input=>bottles.open(input,jump.navigate))
  handle('roll',roll.list)
  handle('assign',roll.assign)
  function reviewTargets(input,queued){
    const targets=new Map()
    for(const p of people()){
      if(p.kind!=='bot'||p.private||p.offline||p.unknown||input?.person&&
        (p.id!==input.person||input.computer&&input.computer!==p.host))continue
      const env=hosts.find(h=>h.name===p.host)?.env
      if(!env||queued&&!queued.get(env)?.has(p.id)||!reviewDue(env,p.id))continue
      if(!targets.has(env))targets.set(env,new Set())
      targets.get(env).add(p.id)
    }
    return targets
  }
  handle('questions',async input=>{
    const person=typeof input?.person==='string'?input.person:undefined
    if(!live)await Promise.race([refresh(false,undefined,person),firstRoster.promise])
    // Only an explicit open requests calibration. A revision push reads the
    // updated cache without starting another round. Resolve routes here.
    if(!closed&&!input?.cached){
      const targets=reviewTargets(input)
      if(targets.size)void refresh(false,targets).catch(()=>{})
    }
    return inbox.list()
  })
  if(!webOnly){
    handle('privateAccess',inbox.privateAccess)
    handle('privateAnswer',inbox.privateAnswer)
  }
  handle('answer',inbox.send)
  handle('schedule',inbox.schedule)
  handle('withdraw',inbox.withdraw)
  handle('actionStatus',inbox.actionStatus)
  handle('imageCount',inbox.imageCount)
  handle('comment',inbox.comment)
  handle('history',inbox.history)
  handle('picture',inbox.picture)
  handle('chat',input=>inbox.open(input,jump.navigate))
  handle('seating',async input=>{
    if(input.discover===true){
      await seating.ready
      if(!live)await refresh()
      await seating.change(input,live)
      seatView=seating.view(live,settings.cast)
      return seatView
    }
    const next=seatQueue.then(async()=>{
      await seating.ready
      if(!live)await refresh()
      const sources=()=>JSON.stringify([seating.sources().map(d=>d.env),seating.headers()])
      const before=sources()
      if(input.reset||'enabled' in input||'headers' in input)await reading
      await seating.change(input,live)
      if(sources()!==before)await refresh(true)
      seatView=seating.view(live,settings.cast)
      await seating.save()
      servedAt=Date.now()
      changed()
      return seatView
    })
    seatQueue=next.catch(()=>{})
    return next
  })
  let servedAt=0
  handle('get',async()=>{
    if(live?.pendingSources || live && Date.now()-servedAt<1000)return snapshot()
    const all=refresh()
    await (live?all:Promise.race([all,firstRoster.promise]))
    return snapshot()
  })
  handle('presence',async({id,state,locale:language})=>{
    if (typeof language === 'string' && language) locale=language
    if(state==='hidden'){
      panels.delete(id)
      if(!visible())stopPolling()
      return true
    }
    const back=!panels.has(id)
    panels.set(id,Date.now()+75000)
    if(!closed)timer??=setInterval(poll,6200)
    // Make even an unchanged roster settle a returning panel's pending view.
    if(back&&live)await refresh(true)
    return true
  })
  handle('take',()=>'')
  const outfits=wardrobe()
  handle('house',()=>({...publicHouse(house),personalOutfits:true}))
  handle('outfits',outfits.list)
  handle('figurePart',outfits.part)
  // Which figure and storey every bot got. Kept, so a restart changes nobody.
  handle('remember',async input=>{
    await ready
    const cast=Object.fromEntries(Object.entries(input??{}).filter(([id,v])=>(id.length<=100||id.length<=300&&live?.people.some(p=>memberKey(p)===id))&&Array.isArray(v)&&/^[a-z0-9-]{0,80}$/.test(v[0])&&(v[1]===1||v[1]===2)).slice(-300).map(([id,v])=>[id,[v[0],v[1]]]))
    const next=queue.then(async()=>{
      await orca.storage.set('preferences',{...settings,cast})
      settings.cast=cast
      return true
    })
    queue=next.catch(()=>{})
    return next
  })
  handle('perf',()=>visible()?gpu.read():null)
  handle('readout',async({value}={})=>{
    if(typeof value==='boolean')await orca.storage.set('show-performance',value)
    return (await orca.storage.get('show-performance'))===true
  })
  handle('power',async({value}={})=>{
    if(value===undefined)return await orca.storage.get('render-mode')
    if(!['live','auto','eco','still'].includes(value))throw Error('无效的功耗模式')
    await orca.storage.set('render-mode',value)
    return value
  })
  handle('open',jump.member)
  handle('wide',async()=>{
    const record=(await call(['plugin','list'],{timeout:5000})).plugins?.find(x=>x.pluginKey.endsWith('.'+house.plugin.id)&&x.status!=='disabled')
    if(!record)return false
    const file=fileURLToPath(new URL('../assets/view/'+house.plugin.documents[0]+house.plugin.extension,import.meta.url))
    await call(['plugin','open',record.pluginKey,'--editor',file],{timeout:8000})
    return true
  })
  for(const kind of ['theme','skin','lang','scene','tokens','layout'])handle(kind,async input=>{
    await ready
    const next=queue.then(async()=>{
      const draft={...settings}
      let edit
      if(kind==='theme'&&themeOf(input.theme).id===input.theme)draft.theme=input.theme
      else if(kind==='layout'&&SHAPES.slice(1).includes(input.shape)&&SHAPES.includes(input.mode))
        draft.layouts=input.seed&&Object.hasOwn(draft.layouts,input.shape)?draft.layouts:{...draft.layouts,[input.shape]:input.mode}
      else if(kind==='tokens')edit=profiles.edit(settings,kind,input,live?.people)
      else if(kind==='lang'&&LANGS.includes(input.lang))draft.lang=input.lang
      else if(kind==='skin'&&typeof input.skin==='string'&&/^[a-z0-9_-]{0,55}$/.test(input.skin)){
        const pair=typeof input.pair==='string' && /^[a-z0-9_-]{1,55}$/.test(input.pair) ? input.pair : ''
        edit=profiles.edit(settings,kind,{...input,pair},live?.people)
      }else if(kind==='scene'&&valid(input))draft.scene=tidy({...settings.scene,...input})
      else throw Error('无效的办公室选项')
      if(edit)Object.assign(draft,edit.patch)
      await orca.storage.set('preferences',draft)
      Object.assign(settings,draft)
      const undo=edit?.commit?.()
      changed()
      if(!edit)return true
      const result=kind==='tokens'?profiles.tokens(draft.tokens,live?.people??[]):snapshot()
      return undo?{...result,undo}:result
    })
    queue=next.catch(()=>{})
    return next
  })
  return browser
}

export function desktopPerson(p,skin='',sources){
  return {...publicFields(p,p.host,id=>id),computer:p.computer??p.host,idleSince:p.idleSince??null,asks:Math.max(0,p.asks-(p.snoozed||0)),
    ...(Number.isInteger(p.sourceAt) && {sourceAt:p.sourceAt}),
    ...(p.askStale && {askStale:true}),
    ...(!p.private && p.askRevision && {askRevision:p.askRevision}),
    private:!!p.private,snoozed:p.snoozed||0,contact:sources?modeFor(p,sources):contactMode(p),canOpen:!!p.canOpen,offline:!!p.offline,unknown:!!p.unknown,skin}
}

export const plain=value=>value===undefined?null:JSON.parse(JSON.stringify(value))
