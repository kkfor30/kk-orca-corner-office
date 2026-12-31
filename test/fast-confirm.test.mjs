import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { start, deactivate } from '../local/plugin.mjs'
import { makeReader, read, itemsFor, reminderRefs, invalidate } from '../local/team.mjs'
import { confirmations } from '../local/confirm.mjs'
import { mirrored } from '../local/web-lease.mjs'
import { tally } from '../src/presence.mjs'

const headers=async()=>({available:false})
const bot=id=>({id,name:id,agent:'codex'})
const item=(botId,number=1)=>({number,uid:'item-'+number,status:'needs_you',owner:{botId},
  title:'Decision',chat:{kind:'home',id:'home'},description:'not-for-cache',
  question:{eventId:'event-'+number,text:'Review '+number}})
const page=items=>({items,counts:{needs_you:items.length}})
const key=env=>createHash('sha256').update(env).digest('hex').slice(0,20)
const remote='review-peer'
function desktop(t,rosters,lookup,beforeRoster){
  const handlers={},permissions=[],calls=[],budgets={},writes=[]
  const changed=Promise.withResolvers()
  let reader
  const query=async(env,kind,cmd,verb,...args)=>{
    if(kind==='worktree')return {worktrees:[]}
    if(cmd==='list'){await beforeRoster?.();return {bots:rosters[env]}}
    assert.equal(cmd,'item')
    const id=args[args.indexOf('--bot')+1]
    calls.push([env,verb,id])
    return lookup(env,id,verb)
  }
  const storage={get:async name=>name==='seating.1'?{enabled:Object.keys(rosters).map(key)}:null,
    set:async(k,v)=>writes.push([k,v])}
  start({storage,panels:{post:()=>changed.resolve(),handle:(name,fn)=>{handlers[name.slice(7)]=fn}}},{
    permissions,gpu:{stop(){}},command:query,discover:async()=>[{id:remote,name:'Peer'}],
    read(force,sources,enabled,partial,recheck,priority){
      reader??=makeReader(sources,headers,permissions,new Map(),(h,b,p,n,o)=>{
        budgets[h.env]=o.budget
        return read(h,b,p,n,{...o,query})
      })
      return reader(force,partial,recheck,priority)
    }
  })
  t.after(()=>{
    deactivate()
    for(const [env,bots] of Object.entries(rosters))for(const b of bots)invalidate(env,b.id)
  })
  return {...handlers,calls,budgets,changed:changed.promise,writes}
}

test('ten paired bots share six lanes and one list per bot across poll and open',async t=>{
  let active=0,peak=0
  const bots=Array.from({length:10},(_,i)=>bot('member-'+i))
  const d=desktop(t,{[remote]:bots},async(_,id)=>{
    const i=bots.findIndex(b=>b.id===id)
    peak=Math.max(peak,++active)
    await wait(250+(i%5)*25)
    active--
    return page([item(id,i+1)])
  })
  const roster=await d.get()
  assert.equal(d.budgets[remote],7500)
  assert.equal(peak,6)
  assert.ok(roster.people.every(p=>p.asks===1&&!p.askUnknown&&!p.askStale))
  assert.doesNotMatch(JSON.stringify(roster),/Review 1|not-for-cache|event-1/)
  const result=await d.questions()
  assert.equal(result.rows.length,10)
  assert.deepEqual(d.calls.map(c=>c[2]).sort(),bots.map(b=>b.id))
  assert.doesNotMatch(JSON.stringify(itemsFor(remote,bots[0].id)),/not-for-cache/)
  assert.doesNotMatch(JSON.stringify(d.writes),/Review 1|not-for-cache|event-1/)
  assert.equal(mirrored('questions',result),false)
})

test('cold open publishes the local roster before a blocked peer',async t=>{
  const gate=Promise.withResolvers()
  const d=desktop(t,{local:[bot('here')],[remote]:[bot('there')]},async(env,id)=>{
    if(env===remote)await gate.promise
    return page([item(id)])
  })
  try{
    const first=await d.questions()
    assert.deepEqual(first.rows.map(r=>r.person),['here'])
    assert.equal(d.budgets.local,3000)
  }finally{gate.resolve()}
  await d.changed
  assert.equal((await d.questions({cached:true})).rows.length,2)
})

test('cold priority question is available before slower bots on its computer',async t=>{
  const gate=Promise.withResolvers()
  const d=desktop(t,{local:[bot('slow'),bot('priority')]},async(_,id)=>{
    if(id==='slow')await gate.promise
    return page([item(id,id==='slow'?2:1)])
  })
  try{
    assert.deepEqual((await d.questions({person:'priority'})).rows.map(r=>r.person),['priority'])
    assert.equal(d.calls[0][2],'priority')
  }finally{gate.resolve()}
  await d.changed
})

test('a timed-out page keeps the last complete list until a successful replacement',async()=>{
  const h={name:'Peer',env:'slow-peer'},id='delayed',permissions=[],gate=Promise.withResolvers()
  let phase=0
  const query=async(_,kind,cmd,...args)=>{
    if(kind==='worktree')return {worktrees:[]}
    if(cmd==='list')return {bots:[bot(id)]}
    if(phase===1)return args.includes('--cursor')?gate.promise:{...page([item(id,2)]),nextCursor:'second'}
    return page(phase===0?[item(id)]:[])
  }
  const collect=()=>read(h,new Map(),permissions,1,{query,force:true,budget:80})
  const [first]=await collect()
  phase=1
  const people=await collect()
  assert.equal(people[0].asks,1)
  assert.equal(people[0].askRevision,first.askRevision)
  assert.deepEqual(tally(people).stale,['Peer'])
  const inbox=confirmations({people:()=>people,hosts:[h],permissions,itemsFor,storage:{get:async()=>null}})
  assert.equal((await inbox.list()).rows[0].eventId,'event-1')
  gate.resolve(page([item(id,3)]))
  await wait(0)
  assert.equal(itemsFor(h.env,id)[0].number,1)
  phase=2
  assert.equal((await collect())[0].asks,0)
  assert.deepEqual(itemsFor(h.env,id),[])
  inbox.dispose()
})

test('private namesake and unresolved helper never cache bodies or receive tool handles',async()=>{
  const h={name:'Desk',env:'restricted'},permissions=[],limits=[]
  const bots=['private-id','ordinary-id'].map(id=>({id,name:'Twin'}))
  const worktrees=[{botHome:true,bot:'Twin',path:'/ambiguous',agents:[{paneKey:'parent'}]},
    {botHome:true,bot:'Twin',path:'/private-id',agents:[]},
    {agents:[{paneKey:'child',parentPaneKey:'parent',state:'blocked',address:'secret-address'}]}]
  const query=async(_,kind,cmd,...args)=>{
    if(kind==='worktree')return {worktrees}
    if(cmd==='list')return {bots}
    const id=args[args.indexOf('--bot')+1]
    limits.push([id,args[args.indexOf('--limit')+1]])
    return id===bots[0].id?page([{...item(id),title:'secret-title'}]):page([])
  }
  const collect=privateMembers=>read(h,new Map(),permissions,1,{query,settings:{privateMembers},force:true})
  await collect([])
  assert.ok(itemsFor(h.env,bots[0].id).length)
  limits.length=permissions.length=0
  const people=await collect([{id:bots[0].id}])
  assert.deepEqual(limits,[['private-id','1'],['ordinary-id','100']])
  assert.equal(itemsFor(h.env,bots[0].id),undefined)
  assert.equal(itemsFor(h.env,people[2].id),undefined)
  assert.deepEqual(reminderRefs(h.env,bots[0].id),[])
  assert.deepEqual(permissions,[])
  assert.ok(people[2].unresolved&&people[2].private)
  const inbox=confirmations({people:()=>people,hosts:[h],permissions,itemsFor,storage:{get:async()=>null}})
  const result=await inbox.list()
  assert.deepEqual(result.rows.map(r=>r.kind),['private','private'])
  assert.doesNotMatch(JSON.stringify(result),/secret-title|secret-address|event-1|Review 1/)
  inbox.dispose()
})

test('cached answers still require a matching live item show',async t=>{
  const d=desktop(t,{local:[bot('author')]},async(_,id,verb)=>verb==='show'?
    {item:{...item('author'),title:'Changed'}}:page([item(id)]))
  await d.get()
  const {id,eventId}=(await d.questions()).rows[0]
  assert.equal(await d.answer({id,eventId,choices:[[]],notes:['ok']}),'changed')
  assert.equal(d.calls[1][1],'show')
  assert.ok(d.calls.every(c=>c[1]!=='send'))
  await d.get()
})

test('opening a desk returns cached questions while only that bot refreshes and pushes a revision',async t=>{
  const gate=Promise.withResolvers(),started=Promise.withResolvers()
  let next=false
  const d=desktop(t,{local:[bot('other')],[remote]:[bot('peer'),bot('target')]},async(env,id)=>{
    if(next){started.resolve();await gate.promise}
    return page([item(id,id==='target'?(next?3:2):1)])
  })
  await d.get()
  await d.changed
  const old=await d.get()
  const before=d.calls.length
  const now=Date.now()
  t.mock.method(Date,'now',()=>now+6000)
  next=true
  try{
    const reply=await d.questions({person:'target',computer:'Peer'})
    assert.equal(reply.rows.find(r=>r.person==='target').eventId,'event-2')
    await started.promise
    assert.deepEqual(d.calls.slice(before),[[remote,'list','target']])
  }finally{gate.resolve()}
  const fresh=await d.get()
  const rev=data=>data.people.find(p=>p.id==='target').askRevision
  assert.notEqual(rev(old),rev(fresh))
  assert.equal((await d.questions({cached:true})).rows.find(r=>r.person==='target').eventId,'event-3')
  assert.equal(d.calls.length,before+1)
})

test('closing one item refills a missing cache before the roster catches up',async t=>{
  const h={env:'refill',name:'Desk'},id='author',permissions=[],listed=[]
  const first=item(id),second=item(id,2)
  let done=false
  const cli=async(_,kind,cmd,verb,...args)=>{
    if(kind==='worktree')return {worktrees:[]}
    if(cmd==='list')return {bots:[bot(id)]}
    if(kind==='agent'){
      done=true
      return {status:'accepted',receipt:{orcaSessionId:'home',requestId:'accepted'}}
    }
    if(verb==='show')return {item:done?{...first,status:'done'}:first}
    listed.push(args[args.indexOf('--bot')+1])
    return page(done?[second]:[first,second])
  }
  const people=await read(h,new Map(),permissions,1,{query:cli})
  people.push({kind:'bot',host:h.name,id:'restricted',private:true,asks:1},
    {kind:'agent',host:h.name,id:'helper',unresolved:true,asks:1})
  const inbox=confirmations({people:()=>people,hosts:[h],permissions,itemsFor,cli,invalidate,
    storage:{get:async()=>null,set:async()=>{}}})
  t.after(()=>inbox.dispose())
  const {rows}=await inbox.list()
  assert.deepEqual(rows.map(r=>r.kind),['question','question','private','private'])
  t.mock.timers.enable({apis:['setTimeout']})
  const action={id:rows[0].id,eventId:rows[0].eventId,action:'done'}
  assert.equal((await inbox.schedule(action)).state,'queued')
  t.mock.timers.tick(5000)
  await new Promise(setImmediate)
  assert.equal((await inbox.actionStatus(action)).state,'updated')
  assert.equal(itemsFor(h.env,id),undefined)
  assert.equal(people[0].asks,2)
  const refill=await inbox.list()
  assert.deepEqual(refill.failed,[])
  assert.deepEqual(refill.rows.map(r=>r.eventId),['event-2','',''])
  assert.deepEqual(listed,[id,id])
})

for(const hide of [false,true])test('open during poll '+(hide?'drops queued reviews when hidden':'rechecks only the requested desk'),async t=>{
  const gate=Promise.withResolvers(),started=Promise.withResolvers()
  let polling=false
  const d=desktop(t,{local:[bot('wanted'),bot('other')]},async(_,id)=>page([item(id,id==='wanted'?1:2)]),
    async()=>{if(polling){started.resolve();await gate.promise}})
  t.mock.timers.enable({apis:['Date','setInterval'],now:Date.now()})
  await d.presence({id:'frame',state:'live'})
  await d.get()
  polling=true
  t.mock.timers.tick(6200)
  await started.promise
  const settled=d.get()
  try{
    for(let i=0;i<2;i++)assert.equal((await d.questions({person:'wanted'})).rows.length,2)
    if(hide)await d.presence({id:'frame',state:'hidden'})
    assert.equal(d.calls.length,2)
  }finally{gate.resolve()}
  await settled
  assert.deepEqual(d.calls.slice(2),hide?[]:[['local','list','wanted']])
})

test('switching to all during a desk refresh skips the newly refreshed bot',async t=>{
  const gate=Promise.withResolvers(),started=Promise.withResolvers()
  let busy=false
  const d=desktop(t,{local:[bot('first'),bot('second')]},async(_,id)=>{
    if(busy&&id==='first'){started.resolve();await gate.promise}
    return page([item(id,id==='first'?1:2)])
  })
  await d.presence({id:'frame',state:'live'})
  await d.get()
  const now=Date.now()
  t.mock.method(Date,'now',()=>now+6000)
  busy=true
  await d.questions({person:'first'})
  await started.promise
  const settled=d.get()
  try{await d.questions()}finally{gate.resolve()}
  await settled
  assert.deepEqual(d.calls.slice(2).map(c=>c[2]),['first','second'])
})

async function edge(t){
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({channel:'msedge'})
  t.after(()=>browser.close())
  const view=await browser.newPage()
  await view.route('http://review.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<html data-desktop="local"><body></body></html>'})
    return route.fulfill({path:fileURLToPath(new URL('../src'+path,import.meta.url))})
  })
  await view.goto('http://review.test/')
  return view
}

test('Edge: a partial roster clears resolved questions and retains uncertain drafts',
  {skip:process.platform!=='win32'},async t=>{
    const view=await edge(t)
    const result=await view.evaluate(async()=>{
      const {confirmPanel}=await import('/confirm.mjs')
      const {tally}=await import('/presence.mjs')
      const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className})
      const online={id:'online',host:'Desk',asks:1},peer={id:'peer',host:'Peer',asks:0,offline:true}
      const people=[online,peer,{id:'other',host:'Other',asks:0}],snapshot={people,partial:true,lost:['Peer']}
      const requests=[]
      const totals=()=>tally(people,snapshot)
      const row=p=>({id:p.host+':1',person:p.id,eventId:'event',kind:'question',decisions:[{question:p.id,replies:[]}]})
      const panel=confirmPanel({el,button:(text,onclick,cls)=>Object.assign(el('button',text,cls),{onclick}),
        tr:cn=>cn,svg:()=>'',portrait:()=>null,person:id=>people.find(p=>p.id===id),event(){},scope:()=>true,
        syncNote:()=>'partial',totals,canLocate:false,request:async(_,input)=>{
          requests.push(input)
          return {rows:people.filter(p=>p.asks).map(row)}
        }})
      const badge=()=>document.querySelector('#confirm .ask-count').textContent
      const input=()=>document.querySelector('#confirm textarea')
      await panel.show(online.id)
      const before=badge()
      online.asks=0
      await panel.update(totals().askRevision)
      const clear=[totals().askCount,badge(),!!input()]
      online.asks=1
      await panel.update(totals().askRevision)
      document.querySelector('#confirm .confirm-count').click()
      await Promise.resolve()
      const all=requests.at(-1)
      const area=input()
      area.value='keep me'
      area.dispatchEvent(new Event('input'))
      area.focus()
      online.asks=0
      const states=[]
      for(const flag of ['askUnknown','unknown','offline']){
        online[flag]=true
        await panel.update(totals().askRevision)
        states.push(input()?.value)
        online[flag]=false
      }
      await panel.update(totals().askRevision)
      return {before,clear,all,states,resolved:!input()}
    })
    assert.deepEqual(result,{before:'1 件',clear:['—','0 件',false],all:{cached:false},states:['keep me','keep me','keep me'],resolved:true})
  })

test('Edge: a pushed question keeps the same focused textarea, draft and selection',
  {skip:process.platform!=='win32'},async t=>{
    const view=await edge(t)
    const result=await view.evaluate(async()=>{
      const {confirmPanel}=await import('/confirm.mjs')
      const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className})
      const p={id:'target',name:'Target',computer:'Peer',asks:1,askRevision:'one'},requests=[]
      const rows=[{id:'Peer:1',eventId:'first',person:p.id,kind:'question',decisions:[{question:'Stay',replies:[]}]}]
      const panel=confirmPanel({el,button:(text,onclick,cls)=>Object.assign(el('button',text,cls),{onclick}),
        tr:cn=>cn,svg:()=>'',portrait:()=>null,person:()=>p,event(){},scope:()=>true,syncNote:()=>'',
        totals:()=>({askCount:p.asks,waiting:[p]}),request:async(_,input)=>{
          requests.push(input)
          return {rows:structuredClone(rows)}
        }})
      await panel.show(p.id)
      const area=document.querySelector('#confirm textarea')
      area.value='draft text'
      area.dispatchEvent(new Event('input'))
      area.focus()
      area.setSelectionRange(2,6)
      rows.push({...rows[0],id:'Peer:2',eventId:'second'})
      p.asks++
      p.askRevision='two'
      await panel.update('two')
      return {focused:document.activeElement===area,text:area.value,selection:[area.selectionStart,area.selectionEnd],
        count:document.querySelector('.ask-count').textContent,requests}
    })
    assert.deepEqual(result,{focused:true,text:'draft text',selection:[2,6],count:'2 件',
      requests:[false,true].map(cached=>({person:'target',computer:'Peer',cached}))})
  })
