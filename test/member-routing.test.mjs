import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { confirmations } from '../local/confirm.mjs'
import { seatingDesk } from '../local/devices.mjs'
import { makeReader } from '../local/team.mjs'
import { start, deactivate } from '../local/plugin.mjs'
import { memberRoutes, memberKey, offline } from '../src/presence.mjs'
import { bottleBox } from '../src/bottles.mjs'
import { applySeating, settle, named } from '../src/house.mjs'
import { seats, arrangeSeats } from '../src/seat-plan.mjs'
import { learn, memory, identity, familyOf } from '../src/identity.mjs'
import { arrive, castStorage } from '../src/roster.mjs'
import { interactions } from '../src/bay-dialogue.mjs'
import { styleOf, change, dress, memberPreferences } from '../src/tokens/preferences.mjs'

const bot = (host, id = 'fern') => ({ kind:'bot', id, name:id, host, computer:host, asks:0 })
const home = bot('local'), peer = bot('Peer')
const devices = [home, peer].map(p => ({ id:p.host, name:p.host, enabled:true, local:p===home }))

test('a draft stays with the first computer through a partial reading, namesake arrival, loss and recovery', async t => {
  const calls = []
  const routes = memberRoutes(async (name, input) => { calls.push([name,input]); return {state:'unavailable'} })
  let people = routes.roster([peer])
  globalThis.document = {documentElement:{dataset:{}}}
  t.after(() => { delete globalThis.document })
  const box = bottleBox({ person:id => people.find(p=>p.id===id), button:()=>({}), request:routes.request, shown:()=>true })
  const target = box.target(people[0].id)
  box.draftFor(target).text = 'Only on Peer'
  for (const rows of [[home,peer], [peer,home], [home,...offline([peer])], [home], [peer], [home,peer]]) {
    people = routes.roster(rows)
    for (const p of people) {
      const who = box.target(p.id)
      assert.equal(box.draftFor(who).text, p.computer==='Peer' ? 'Only on Peer' : '')
      if (p.computer==='Peer') assert.deepEqual(who,target)
    }
    if (!rows.includes(peer)) await box.send(target,true)
  }
  assert.deepEqual(calls,[])
  await box.send(target,true)
  assert.equal(calls.length,1)
  const [name,input] = calls[0]
  assert.deepEqual([name,input.id,input.host,input.text],['bottleSend','fern','Peer','Only on Peer'])
})

test('an ambiguous old ID cannot follow the remaining computer or a stale route', async () => {
  const calls=[]
  const routes=memberRoutes(async (name,data)=>calls.push([name,data]))
  const [first]=routes.roster([home])
  routes.roster([home,peer])
  routes.roster([peer])
  for(const id of ['fern',first.id]) {
    await assert.rejects(routes.request('open',{id}))
    await assert.rejects(routes.request('assign',{id,text:'Later'}))
  }
  assert.deepEqual(calls,[])
})

test('review list, failed reads and transfers share one source even with duplicate recipient IDs', async t => {
  const people = [home,peer].flatMap(p=>[{...p,asks:1},bot(p.host,'pine')])
  const hosts=devices.map(d=>({name:d.name,env:d.name}))
  let fail=false
  const inbox=confirmations({people:()=>people,hosts,permissions:[],storage:{get:async()=>null},invalidate(){},
    async cli(env,kind,cmd,verb) {
      assert.equal(verb,'list')
      if(fail && env==='Peer')throw Error('Read failed')
      return {items:[{number:7,uid:env,owner:{botId:'fern'},status:'needs_you',
        question:{eventId:'same',text:'When?'},chat:{kind:'home',id:'desk'}}]}
    }})
  t.after(()=>inbox.dispose())
  const routes=memberRoutes((name,data)=>name==='questions'?inbox.list():inbox[name](data))
  const [a,b,c,d]=routes.roster(people)
  const list=await routes.request('questions')
  const row=list.rows.find(r=>r.person===a.id)
  assert.deepEqual(list.bots.filter(p=>p.host===row.computer&&p.id!==row.person).map(p=>p.id),[b.id])
  fail=true
  const next=await routes.request('questions')
  assert.deepEqual(next.failed,[c.id])
  assert.deepEqual(next.rows.map(r=>r.person),[a.id])
  const action={id:row.id,eventId:row.eventId,action:'transfer'}
  for(const to of [d.id,a.id,'pine'])assert.equal((await routes.request('schedule',{...action,to})).state,'invalid')
  assert.equal((await routes.request('schedule',{...action,to:b.id})).state,'queued')
  assert.equal(inbox.withdraw(action).state,'withdrawn')
  assert.equal((await routes.request('schedule',{...action,to:'owner'})).state,'queued')
  inbox.withdraw(action)
})

test('mixed seats and roles follow both computers and their helpers through shuffle and undo', () => {
  const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
  const lead=Object.values(manifest.skills)[0].lead
  settle({members:[{computer:'Peer',id:'fern',figure:lead}],fixedRoles:false})
  learn(manifest)
  const people=[home,peer].flatMap(p=>[p,{...p,id:'helper',owner:p.id,kind:'agent'}])
  const prefs={mode:'mix'},routes=memberRoutes()
  const check = () => {
    applySeating(seats(devices,prefs,people))
    const rows=routes.roster(people.map(p=>({...p})))
    arrive(rows)
    const bots=rows.filter(p=>p.kind==='bot')
    assert.equal(new Set(bots.map(b=>b.host)).size,2)
    for(const b of bots){
      const helper=rows.find(p=>p.owner===b.id)
      assert.equal(helper.host,b.host)
      assert.equal(named(b),b.computer==='Peer'?lead:'')
      assert.ok(identity(b))
      assert.equal(familyOf(helper,rows,manifest.models)?.id,manifest.skills[identity(b)].lead)
    }
    assert.ok(memory.has(bots.find(b=>b.computer==='local').id))
    return bots.find(b=>b.computer==='Peer').host
  }
  const before=check()
  assert.ok(arrangeSeats(devices,prefs,people,{shuffle:true}))
  assert.notEqual(check(),before)
  assert.ok(arrangeSeats(devices,prefs,people,{undo:true}))
  assert.equal(check(),before)
})

test('local activity only pairs the local members after a namesake joins or leaves', () => {
  const routes=memberRoutes()
  const now=Date.now(), events=[{id:'one',from:'fern',to:'pine',kind:'handoff',at:now}]
  for(const rows of [[home],[peer,home],[peer],[home]]){
    const people=routes.roster([...rows,bot('local','pine')])
    const notes=interactions(routes.events(events,devices),people,now)
    assert.deepEqual(notes.map(n=>n.ids.sort()),rows.includes(home)?[[people.find(p=>p.computer==='local').id,people.at(-1).id].sort()]:[])
  }
})

test('legacy wardrobe and Worker overrides stay with a known single owner and can be reset independently', async t=>{
  const handlers={}
  let people=[home],saved={skins:{fern:'wild-ink'},pairs:{fern:'qa'},tokens:{all:'boat',byBot:{fern:'shell'}}}
  const storage={get:async key=>key==='preferences'?structuredClone(saved):null,
    set:async(key,value)=>{if(key==='preferences')saved=structuredClone(value)}}
  start({storage,panels:{post(){},handle(name,fn){handlers[name]=fn}}},{
    permissions:[],gpu:{stop(){}},read:async()=>({people,lost:[]}),command:async()=>assert.fail('No CLI expected')})
  t.after(()=>deactivate())
  const call=(name,data)=>handlers['office.'+name](data)
  const before=await call('get')
  assert.equal(before.people[0].skin,'wild-ink')
  people=[peer,home]
  const paired=await call('get')
  const key=memberKey(home),other=memberKey(peer)
  assert.deepEqual(paired.people.map(p=>p.skin),['','wild-ink'])
  assert.equal(styleOf(paired.tokens,key),'shell')
  assert.equal(styleOf(paired.tokens,other),'boat')
  await assert.rejects(call('skin',{id:'fern',skin:'wild-ink'}))
  await assert.rejects(call('tokens',{owner:'fern',style:'shell'}))
  await call('skin',{id:other,skin:'wild-polar'})
  await call('tokens',{owner:other,style:'shell'})
  await call('skin',{id:key,skin:''})
  await call('tokens',{owner:key,style:''})
  people=[home,peer]
  const next=await call('get')
  assert.deepEqual(next.people.map(p=>p.skin),['','wild-polar'])
  assert.equal(next.people[0].pair,undefined)
  assert.equal(styleOf(next.tokens,key),'boat')
  assert.equal(styleOf(next.tokens,other),'shell')
  assert.equal(saved.skins.fern,'wild-ink')
  assert.equal(saved.tokens.byBot.fern,'shell')
})

function wardrobeHost(t, initial) {
  const handlers = {}
  let people = [home], lost = ['Peer'], saved = initial, refuse = false
  const storage = {
    get: async key => key === 'preferences' ? structuredClone(saved) : null,
    async set(key, value) {
      if (key !== 'preferences') return
      if (refuse) throw Error('Storage full')
      saved = structuredClone(value)
    },
  }
  start({storage, panels:{post(){}, handle(name,fn){ handlers[name]=fn }}}, {
    permissions:[], gpu:{stop(){}}, read:async()=>({people,lost}), command:async()=>assert.fail('Unexpected command'),
  })
  t.after(()=>deactivate())
  const call = (name,input) => handlers['office.'+name](input)
  const id = memberKey(home)
  return {
    get: () => call('get'), saved: () => saved, refuse: value => { refuse = value },
    complete(rows) { people = rows; lost = []; return call('get') },
    skin: (skin, undo, pair) => call('skin',{id,skin,undo,pair}),
    style: (style, undo) => call('tokens',{owner:id,style,undo}),
  }
}

test('undo across roster completion restores legacy choices, while reset masks them only for this member', async t=>{
  const id = memberKey(home)
  const h = wardrobeHost(t, {skins:{fern:'builder'},pairs:{fern:'wild-ink'},tokens:{all:'boat',byBot:{fern:'shell'}}})
  const initial = await h.get()
  assert.equal(initial.people[0].skin,'')
  assert.equal(styleOf(initial.tokens,id),'boat')
  const outfit = await h.skin('wild-spark'), worker = await h.style('lantern')
  await h.complete([home])
  await h.skin('',outfit.undo)
  await h.style('',worker.undo)
  const restored = await h.get()
  assert.equal(restored.people[0].skin,'builder')
  assert.equal(restored.people[0].pair,'wild-ink')
  assert.equal(styleOf(restored.tokens,id),'shell')
  assert.ok(!Object.hasOwn(h.saved().skins,id))
  assert.ok(!Object.hasOwn(h.saved().tokens.byBot,id))
  await h.skin('')
  await h.style('')
  const a = await h.skin('builder',undefined,'wild-map'), b = await h.style('shell')
  await h.skin('',a.undo)
  await h.style('',b.undo)
  assert.equal(h.saved().skins[id],'')
  assert.equal(h.saved().tokens.byBot[id],'')
  assert.equal(h.saved().skins.fern,'builder')
  assert.equal(h.saved().tokens.byBot.fern,'shell')
  assert.equal(h.saved().pairs[id],undefined)
  assert.equal(styleOf((await h.get()).tokens,id),'boat')
})

test('late or failed undo cannot overwrite a newer window, its partner, or a namesake', async t=>{
  const id=memberKey(home), other=memberKey(peer)
  const h=wardrobeHost(t,{skins:{[id]:'builder',[other]:'wild-map'},pairs:{[id]:'wild-ink'},
    tokens:{all:'boat',byBot:{[id]:'shell',[other]:'sub'}}})
  await h.get()
  const first=await h.skin('wild-spark'), firstWorker=await h.style('lantern')
  await h.complete([peer,home])
  h.refuse(true)
  await assert.rejects(h.skin('',first.undo),/Storage full/)
  await assert.rejects(h.style('',firstWorker.undo),/Storage full/)
  h.refuse(false)
  await h.skin('',first.undo)
  await h.style('',firstWorker.undo)
  assert.equal(h.saved().skins[id],'builder')
  assert.equal(h.saved().pairs[id],'wild-ink')
  assert.equal(h.saved().tokens.byBot[id],'shell')
  const stale=await h.skin('wild-spark'), staleWorker=await h.style('lantern')
  await h.skin('builder',undefined,'wild-map')
  await h.style('auto')
  const latest=await h.skin('wild-spark'), latestWorker=await h.style('lantern')
  await assert.rejects(h.skin('',stale.undo))
  await assert.rejects(h.style('',staleWorker.undo))
  assert.equal(h.saved().skins[id],'wild-spark')
  assert.equal(h.saved().tokens.byBot[id],'lantern')
  await h.skin('',latest.undo)
  await h.style('',latestWorker.undo)
  assert.equal(h.saved().pairs[id],'wild-map')
  assert.equal(h.saved().tokens.byBot[id],'auto')
  assert.equal(h.saved().skins[other],'wild-map')
  assert.equal(h.saved().tokens.byBot[other],'sub')
  assert.equal(h.saved().tokens.all,'boat')
})

test('a cold partial roster cannot claim unowned choices before the other computer arrives', async t=>{
  const hosts=devices.map(d=>({name:d.name,env:d.name}))
  const pending=Promise.withResolvers(),release=Promise.withResolvers()
  const collect=makeReader(hosts,async()=>({available:true,events:[]}),[],new Map(),async h=>{
    if(h.name==='local')await release.promise
    return [bot(h.name)]
  })
  const complete=collect(true,pending.resolve)
  t.after(()=>release.resolve())
  const settings={skins:{fern:'wild-ink'},tokens:{byBot:{fern:'shell'}}}
  const profiles=memberPreferences(), routes=memberRoutes()
  const view=data=>{
    profiles.observe(data)
    const people=routes.roster(data.people.map(p=>({...p,...profiles.look(p,settings)})))
    const tokens=profiles.tokens(settings.tokens,data.people)
    for(const p of people) {
      assert.equal(p.skin,'')
      assert.equal(styleOf(tokens,p.id),'auto')
    }
    return people
  }
  const partial=await pending.promise
  assert.ok(partial.pendingSources)
  const [first]=view(partial)
  assert.equal(first.computer,'Peer')
  release.resolve()
  const both=view(await complete)
  assert.equal(both.find(p=>p.computer==='Peer').id,first.id)
  assert.equal(view({people:[home],lost:[]})[0].skin,'')
  assert.equal(settings.skins.fern,'wild-ink')
})

test('a saved role, personal Worker and mixed seat remain with the same member on a single computer',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
  const figure=manifest.models.find(m=>m.auto && m.role).id
  const cast={fern:[figure,2]}
  const profiles=memberPreferences(),rows=[home,{...home,id:'child',kind:'agent',owner:'fern'}]
  profiles.observe({people:rows,lost:[]})
  const settings={skins:{},tokens:{byBot:{fern:'shell'}}}
  const routes=memberRoutes()
  const roster=rows.map(p=>({...p,...profiles.look(p,settings)}))
  for(const preview of [false,true]){
    const people=routes.roster(roster,preview)
    settle({members:[],fixedRoles:false})
    learn(manifest,cast)
    applySeating(seats([devices[0]],{},rows,cast))
    arrive(people)
    const p=people.find(p=>p.kind==='bot'),helper=people.find(p=>p.kind==='agent')
    assert.equal(p.host,'2F')
    assert.equal(helper.host,p.host)
    assert.equal(memory.get(p.id)[0],figure)
    assert.equal(styleOf(profiles.tokens(settings.tokens,rows),helper.owner),'shell')
  }
})

test('mixed seating recognizes existing unique seats without sharing an ambiguous old ID',()=>{
  const people=[home,peer,bot('Peer','reed'),bot('local','pine')]
  const prefs={mode:'mix',edited:true,order:[['reed',2],['pine',1],['fern',1]]}
  const seatsByMember=new Map(seats(devices,prefs,people).order)
  assert.equal(seatsByMember.size,4)
  assert.equal(seatsByMember.get(memberKey(people[2])),2)
  assert.equal(seatsByMember.get(memberKey(people[3])),1)
  assert.notEqual(seatsByMember.get(memberKey(home)),seatsByMember.get(memberKey(peer)))
})

test('a transfer stops if its recipient becomes private while the delivery marker is written', async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const recipient=bot('local','pine')
  const people=[{...home,asks:1},recipient,bot('Peer','pine')]
  const item={number:7,uid:'item',owner:{botId:'fern'},status:'needs_you',
    question:{eventId:'event',text:'When?'},chat:{kind:'home',id:'desk'}}
  const sent=[],marks=[]
  const inbox=confirmations({people:()=>people,hosts:[{name:'local',env:'local'}],permissions:[],invalidate(){},
    storage:{get:async()=>null,set:async(_,value)=>{marks.push(value);recipient.private=true}},
    async cli(env,kind,cmd,verb){
      if(cmd==='item')return verb==='list'?{items:[item]}:{item}
      sent.push(cmd)
    }})
  t.after(()=>inbox.dispose())
  const [{id,eventId}]=(await inbox.list()).rows
  const action={id,eventId,action:'transfer',to:recipient.id}
  assert.equal((await inbox.schedule(action)).state,'queued')
  t.mock.timers.tick(5000)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(sent,[])
  assert.deepEqual(marks,['unknown',false])
  assert.equal((await inbox.actionStatus(action)).state,'unavailable')
})

test('a provisional figure cannot overwrite a saved role when the completed roster has a unique owner',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
  const routes=memberRoutes()
  settle({members:[],computers:[{name:'local',floor:1},{name:'Peer',floor:2}],mixedSeats:new Map(),fixedRoles:false})
  const [first]=routes.roster([peer])
  learn(manifest)
  arrive([first])
  const prior=manifest.models.find(m=>m.auto && m.role && m.id!==memory.get(first.id)[0]).id
  learn(manifest,{fern:[prior,2]})
  arrive(routes.roster([{...peer,legacy:false}]))
  const full=routes.roster([{...peer,legacy:true},bot('local','pine')])
  arrive(full)
  assert.equal(memory.get(first.id)[0],prior)
  assert.equal(memory.get(first.id)[1],2)
})

test('a slow computer reclaims its saved role, and only the complete cast reaches storage', async t=>{
  const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
  const pine=bot('Peer','pine'), oak=bot('local','oak')
  const routes=memberRoutes(), key=memberKey(oak), other=memberKey(pine)
  settle({members:[],computers:[{name:'local',floor:1},{name:'Peer',floor:2}],mixedSeats:new Map(),fixedRoles:false})
  learn(manifest)
  arrive(routes.roster([pine]))
  const role=memory.get(other)[0]
  let saved={cast:{[key]:[role,1]}}, writes=0
  const handlers={}
  const storage={get:async k=>k==='preferences'?structuredClone(saved):null,async set(k,value){
    if(k!=='preferences')return
    if(++writes===1)throw Error('Storage unavailable')
    saved=structuredClone(value)
  }}
  start({storage,panels:{post(){},handle(name,fn){handlers[name]=fn}}},{
    permissions:[],gpu:{stop(){}},read:async()=>({people:[pine,oak],lost:[]}),command:async()=>assert.fail('Unexpected CLI')})
  t.after(()=>deactivate())
  const get=()=>handlers['office.get']()
  const cast=castStorage(handlers['office.remember'])
  learn(manifest,(await get()).memory)
  const early=routes.roster([pine])
  await cast.update(early,{pendingSources:true})
  assert.ok(identity(early[0]))
  await cast.update(routes.roster([pine]),{lost:['local']})
  assert.equal(writes,0)
  await cast.update(routes.roster([pine,oak]),{})
  assert.equal(writes,1)
  assert.deepEqual((await get()).memory,{[key]:[role,1]})
  await cast.flush()
  await cast.update(routes.roster([oak,pine]),{})
  assert.equal(writes,2)
  assert.deepEqual(saved.cast[key],[role,1])
  assert.notEqual(saved.cast[other][0],role)
  assert.equal(saved.cast[other][1],2)
  assert.deepEqual((await get()).memory,saved.cast)
})

test('a new member is saved once even when the remaining source returns empty', async()=>{
  const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
  const writes=[], routes=memberRoutes()
  settle({members:[],computers:[{name:'local',floor:1},{name:'Peer',floor:2}],mixedSeats:new Map(),fixedRoles:false})
  learn(manifest)
  const cast=castStorage(async data=>writes.push(data))
  await cast.update(routes.roster([peer]),{pendingSources:true})
  assert.equal(writes.length,0)
  await cast.update(routes.roster([peer]),{})
  await cast.update(routes.roster([peer]),{})
  assert.equal(writes.length,1)
  assert.equal(writes[0][memberKey(peer)][1],2)
})

test('disabling and reenabling a namesake preserves the mixed seats across restart', async()=>{
  const oak=bot('Peer','oak')
  const initial=[[memberKey(home),2],[memberKey(peer),2],[memberKey(oak),1]]
  let saved={edited:true,mode:'mix',order:initial}
  const create=()=>seatingDesk({computers:devices.map(({name})=>({name,env:name}))},{
    get:async()=>structuredClone(saved), set:async(_,data)=>{saved=structuredClone(data)}})
  const full={people:[home,peer,oak],lost:[]}, single={people:[home],lost:[]}
  const desk=create()
  await desk.ready
  const id=desk.view(full).devices[1].id
  await desk.change({id,enabled:false},full)
  assert.deepEqual(desk.view(single).order,[initial[0]])
  await desk.save()
  const back=create()
  await back.ready
  await back.change({id,enabled:true},single)
  back.view({...single,lost:['Peer']})
  await back.save()
  assert.deepEqual(back.view(full).order,initial)
})

test('single preview overrides and resets the scoped outfit and Worker without changing a namesake',()=>{
  const key=memberKey(home), other=memberKey(peer), people=[home]
  const profiles=memberPreferences()
  profiles.observe({people,lost:[]})
  const settings={skins:{fern:'wild-ink',[key]:'wild-polar',[other]:'wild-map'},pairs:{[key]:'qa'}}
  let tokens={all:'boat',byBot:{fern:'auto',[key]:'shell',[other]:'auto'}}
  const style=()=>styleOf(profiles.tokens(tokens,people,true),'fern')
  assert.equal(style(),'shell')
  dress(settings,{id:'fern',skin:'wild-orca',pair:'copy'},people)
  tokens=change(tokens,{owner:'fern',style:'auto'},people)
  assert.equal(profiles.look(home,settings).skin,'wild-orca')
  assert.equal(profiles.look(home,settings).pair,'copy')
  assert.equal(style(),'auto')
  dress(settings,{id:'fern',skin:''},people)
  tokens=change(tokens,{owner:'fern',style:''},people)
  assert.equal(profiles.look(home,settings).skin,'')
  assert.equal(profiles.look(home,settings).pair,undefined)
  assert.equal(style(),'boat')
  assert.equal(settings.skins[other],'wild-map')
  assert.equal(tokens.byBot[other],'auto')
  assert.equal(settings.skins.fern,'wild-ink')
  assert.equal(tokens.byBot.fern,'auto')
})
