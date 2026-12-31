import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { combine, invalidate, makeReader, read } from '../local/team.mjs'
import { confirmations, createDelivery } from '../local/confirm.mjs'
import { destinations } from '../local/jump.mjs'
import { rollDesk, assignmentDelivery, rollLifetime } from '../local/roll.mjs'
import { headerSQL, messageHeaders } from '../local/headers.mjs'
import { files, webLease, pruneReceipts } from '../local/web-lease.mjs'
import { start, deactivate } from '../local/plugin.mjs'

const host = {name:'Desk',env:'local'}
const root = fileURLToPath(new URL('..',import.meta.url))
function temp(t) {
  const dir=mkdtempSync(join(tmpdir(),'office-a-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
function storage(values=new Map()) {
  return { get:async k=>values.get(k), set:async(k,v)=>values.set(k,v),
    keys:async()=>[...values.keys()], delete:async k=>values.delete(k) }
}
const none=async()=>({available:false,events:[]})
test('a protected namesake without a resolved owner cannot grant a tool or bind a session',async()=>{
  const bots=['secret','public'].map(id=>({id,name:'Twin'}))
  const settings={privateMembers:[{id:'secret'}]}
  let roster, calls=0
  const permissions=[], people=()=>roster
  const inbox=confirmations({people,permissions,hosts:[host],storage:storage()})
  const jump=destinations({people,hosts:[host],cli:async()=>{calls++},openLink:async()=>{calls++}})
  let stale
  for(const [path,count] of [['/secret',0],['/public',1],['/none',0],['/secret/public',0]]){
    const worktrees=[
      {botHome:true,bot:'Twin',path,agents:[{paneKey:'home',orcaSessionId:'main'}]},
      {agents:[{paneKey:'mid',parentPaneKey:'home'},{paneKey:'child',parentPaneKey:'mid',
        state:'blocked',address:'term_target',orcaSessionId:'child'}]},
    ]
    const query=async(_,kind,cmd)=>kind==='worktree'?{worktrees}:cmd==='list'?{bots}:{items:[],counts:{needs_you:0}}
    const bindings=new Map()
    permissions.length=0
    roster=await read(host,bindings,permissions,1,{settings,query})
    const helper=roster.find(p=>p.kind==='agent')
    const cards=(await inbox.list()).rows.filter(r=>r.kind==='tool')
    assert.equal(helper.asks,1)
    assert.equal(cards.length,count)
    assert.equal(permissions.length,count)
    assert.equal(bindings.has('child'),!!count)
    assert.equal(bindings.has('main'),!!count)
    if(count)stale=cards[0]
    else {
      permissions.push({host:host.name,person:helper.id,address:'term_target'})
      if(stale)assert.equal(await inbox.open(stale,()=>++calls),false)
      assert.equal((await jump.navigate({person:helper.id,host:host.name,address:'term_target'})).state,'failed')
    }
  }
  assert.equal(calls,0)
  inbox.dispose()
})

const hosts=['East','West'].map(name=>({name,env:name.toLowerCase()}))
test('assignments bind the source before lookup and again after home chat resolution',async()=>{
  const rows=hosts.map(({name})=>({name,people:[{id:'same',kind:'bot',name:'Fox',host:name}]}))
  const {people}=combine(rows)
  assert.deepEqual(people.map(p=>p.name),['Fox East','Fox West'])
  for(const p of people)p.host='floor'
  const sent=[]
  let change
  const desk=rollDesk({hosts,people:()=>people,cli:async(env,_,verb)=>{
    if(verb==='item')return {items:[{assignee:{botId:'same'},status:'done',title:env,closedAt:1}]}
    change?.()
    return {chats:[{home:true,id:'chat'}]}
  },deliver:async t=>{sent.push(t.env);return 'accepted'}})
  const request={id:'same',text:'hello',requestId:'a'.repeat(32)}
  assert.equal(await desk.assign(request),'unavailable')
  assert.deepEqual((await desk.list()).map(p=>[p.computer,p.done]).sort(),[['East','east'],['West','west']])
  const west={...request,computer:'West'}
  assert.equal(await desk.assign(west),'accepted')
  people.reverse()
  people[1].offline=true
  assert.equal(await desk.assign(west),'accepted')
  assert.equal(await desk.assign(request),'unavailable')
  people[1].offline=false
  change=()=>{people[0].offline=true}
  assert.equal(await desk.assign(west),'unavailable')
  people.shift()
  assert.equal(await desk.assign(west),'unavailable')
  assert.deepEqual(sent,['west','west'])
})

test('a gathering keeps two device rows and one West draft during detail refill and reordering',
  {skip:process.platform!=='win32'},async t=>{
    const {chromium}=await import('playwright-core')
    const browser=await chromium.launch({channel:'msedge'})
    t.after(()=>browser.close())
    const page=await browser.newPage()
    await page.route('http://roll.test/**',route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<html data-desktop="local"><body></body></html>'})
      return route.fulfill({path:join(root,path)})
    })
    await page.goto('http://roll.test/')
    await page.evaluate(async()=>{
      localStorage.setItem('tide.bell.sound','off')
      const {rollPanel}=await import('/src/roll.mjs')
      const el=(tag,text='',className='')=>Object.assign(document.createElement(tag),{textContent:text,className})
      const people=window.people=['East','West'].map(computer=>({id:'same',computer,name:computer,kind:'bot',host:'floor'}))
      const stage={ring(ready){queueMicrotask(ready);return true}}
      window.roll=rollPanel({people:()=>people,el,button:(text,onclick,cls)=>Object.assign(el('button',text,cls),{onclick}),
        tr:(_,en)=>en,stage:()=>stage,portrait:()=>el('div'),state:()=>'',helperLink:()=>el('div'),received(){},
        request:async(name,input)=>{
          if(name==='roll')return people.map(p=>({...p,done:p.name+' only'}))
          window.sent=input
          return 'accepted'
        }})
      roll.start()
    })
    const rows=page.locator('.roll-row'), west=rows.filter({hasText:'West only'})
    await west.waitFor()
    assert.equal(await rows.count(),2)
    await west.locator('.roll-write').click()
    await west.locator('textarea').fill('Go')
    await page.evaluate(()=>{people.reverse();roll.update()})
    await west.locator('.roll-send').click()
    assert.equal(await page.evaluate(()=>window.sent.computer),'West')
    assert.equal(await rows.count(),2)
  })

test('poll cache is bypassed on demand, invalidation is targeted, and a hung count stays unknown',async()=>{
  const bots=['hang','quick','third','fourth'].map(id=>({id,name:id}))
  let n=0
  const calls=[]
  async function query(env,kind,cmd,...args){
    if(kind==='worktree')return {worktrees:[]}
    if(cmd==='list')return {bots}
    const id=args[args.indexOf('--bot')+1]
    calls.push(id)
    if(id==='hang')return new Promise(()=>{})
    return {items:[],counts:{needs_you:n}}
  }
  const source={env:'test-poll',name:'Local'}
  const load=(...args)=>read(...args.slice(0,4),{...args[4],query,budget:50})
  const team=makeReader([source],none,[],new Map(),load)
  const first=await team()
  assert.equal(first.people[0].askUnknown,true)
  assert.equal(first.people[3].asks,0)
  n=1
  await team(false,null,new Set([source.env]))
  assert.equal(calls.length,4)
  const [a,b]=await Promise.all([team(true),team(true)])
  assert.equal(a.people[1].asks,1)
  assert.equal(b.people[3].asks,1)
  assert.equal(calls.length,7)
  invalidate(source.env,'quick')
  n=0
  const next=await team(false,null,new Set([source.env]))
  assert.deepEqual(next.people.slice(1).map(p=>p.asks),[0,1,1])
  assert.equal(calls.length,8)
})
test('a warm roster marks the missing source unknown within budget',async()=>{
  let slow=false
  const team=makeReader(hosts,none,[],new Map(),async h=>{
    if(slow&&h.name==='West')return new Promise(()=>{})
    return [{id:h.env,kind:'bot',name:h.name,host:h.name,busy:slow}]
  },50)
  await team()
  slow=true
  const result=await team(true)
  assert.equal(result.people[0].busy,true)
  assert.equal(result.people[1].unknown,true)
  assert.deepEqual(result.why,['slow'])
})
test('returning panels share a forced poll even if a background read was already in progress',async t=>{
  const handlers={}, calls=[], gate=Promise.withResolvers(), started=Promise.withResolvers()
  start({storage:storage(),panels:{post(){},handle(k,v){handlers[k.slice(7)]=v}}},{
    permissions:[],gpu:{stop(){}},read:async force=>{
      calls.push(force)
      if(calls.length===2){started.resolve();await gate.promise}
      return {people:[],lost:[]}
    }})
  t.after(()=>deactivate())
  await handlers.get()
  const poll=handlers.get()
  await started.promise
  const a=handlers.presence({id:'one'}),b=handlers.presence({id:'two'})
  gate.resolve()
  await Promise.all([poll,a,b])
  assert.deepEqual(calls,[false,false,true])
})

test('active runs include all handle candidates, reuse visible headers and recover after busy',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'office-a-')),db=new DatabaseSync(join(dir,'orchestration.db'))
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})})
  db.exec(`
    CREATE TABLE messages(id,run_id,from_handle,to_handle,type,thread_id,created_at);
    CREATE INDEX message_time ON messages(created_at);
    CREATE TABLE dispatch_contexts(run_id,assignee_handle,assignee_orca_session_id);
    CREATE INDEX dispatch_run ON dispatch_contexts(run_id);
    CREATE TABLE runs(id PRIMARY KEY,coordinator_handle,coordinator_orca_session_id);
    INSERT INTO runs VALUES ('r','lead','sa');
    INSERT INTO dispatch_contexts VALUES ('r','worker','sb'),('old','worker','sc');
    INSERT INTO messages VALUES (1,'r','lead','worker','status',NULL,datetime('now')),
      (2,'r','worker','lead','question',NULL,datetime('now'));
    WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<10000)
      INSERT INTO runs SELECT x,'old','gone' FROM n;
    INSERT INTO dispatch_contexts SELECT id,'worker','old' FROM runs WHERE id!='r';
    INSERT INTO messages SELECT id,id,'lead','worker','status',NULL,datetime('now','-1 year') FROM runs WHERE id!='r';
  `)
  const plan=db.prepare('EXPLAIN QUERY PLAN '+headerSQL.runs).all(Date.now()-300000).map(r=>r.detail).join('\n')
  assert.match(plan,/SEARCH messages USING INDEX message_time/)
  assert.match(plan,/SEARCH dispatch_contexts USING INDEX dispatch_run/)
  const team=[{id:'a',kind:'bot',host:'Desk'},{id:'b',kind:'agent',owner:'a',host:'Desk'}]
  const sources=[{name:'Desk',bindings:new Map([['sa','a'],['sb','b']])}]
  const headers=messageHeaders('Desk',dir)
  assert.equal((await headers(team,sources)).events.length,2)
  db.exec("INSERT INTO dispatch_contexts VALUES ('r','worker','hidden')")
  assert.equal((await headers(team,sources)).events.length,2)
  team[0].private=true
  assert.deepEqual((await headers(team,sources)).events,[])
  team[0].private=false
  assert.deepEqual((await headers(team,sources)).events,[])
  db.exec("DELETE FROM dispatch_contexts WHERE assignee_orca_session_id='hidden'")
  const fresh=messageHeaders('Desk',dir)
  db.exec('BEGIN EXCLUSIVE')
  const before=Date.now()
  assert.equal((await fresh(team,sources)).available,false)
  const elapsed=Date.now()-before
  db.exec('ROLLBACK')
  assert.ok(elapsed<1000,'busy took '+elapsed+' ms')
  assert.equal((await fresh(team,sources)).events.length,2)
  sources[0].bindings.delete('sb')
  assert.deepEqual((await fresh(team,sources)).events,[])
})

function questionDesk(store,send){
  const item={number:1,uid:'one',owner:{botId:'bot'},question:{eventId:'event',text:'Q'},
    status:'needs_you',chat:{kind:'home',id:'home'}}
  const person={kind:'bot',id:'bot',host:'Desk',asks:1}
  const inbox=confirmations({people:()=>[person],hosts:[host],permissions:[],storage:store,invalidate(){},
    cli:async (env,cmd,type,verb)=>cmd==='agent'?send():verb==='list'?{items:[item]}:{item}})
  return {inbox,person}
}
const accepted=()=>({status:'accepted',receipt:{orcaSessionId:'home',requestId:'ok'}})
test('departed approvals expire after grace, with pending deliveries protected',async t=>{
  let stamp=1_800_000_000_000
  t.mock.method(Date,'now',()=>stamp)
  const gate=Promise.withResolvers(),began=Promise.withResolvers()
  const {inbox,person}=questionDesk(storage(),()=>{began.resolve();return gate.promise})
  t.after(()=>inbox.dispose())
  const [row]=(await inbox.list()).rows
  const input={id:row.id,eventId:row.eventId,choices:[[]],notes:['ok']}
  const sending=inbox.send(input)
  await began.promise
  person.asks=0
  stamp+=121000
  await inbox.list()
  assert.equal(await inbox.open(input,()=>true),true)
  gate.resolve(accepted())
  assert.equal(await sending,'accepted')
  await inbox.list()
  assert.equal(await inbox.open(input,()=>true),false)
  person.asks=1
  await inbox.list()
  person.asks=0
  stamp+=1000
  await inbox.list()
  assert.equal(await inbox.open(input,()=>true),true)
})
test('expired assignments cannot be replayed after pruning, and uncertainty survives',async t=>{
  let stamp=1_800_000_000_000, calls=0
  t.mock.method(Date,'now',()=>stamp)
  const map=new Map(),store=storage(map)
  const deliver=assignmentDelivery(createDelivery({storage:store,cli:async()=>++calls===1?accepted():null}))
  const input={env:'local',person:'bot',chat:'home',text:'go',requestId:'r1-'+stamp+'-'+'a'.repeat(32)}
  assert.equal(await deliver(input),'accepted')
  assert.equal(await deliver(input),'sent')
  assert.equal(await deliver({...input,requestId:input.requestId.replaceAll('a','b')}),'unknown')
  const old='roll-'+'f'.repeat(64)
  map.set(old,'accepted')
  await pruneReceipts(store)
  assert.equal(map.size,3)
  stamp+=rollLifetime+1
  await pruneReceipts(store)
  assert.equal(map.size,2)
  assert.equal(map.get(old),'accepted')
  assert.ok([...map.values()].includes('unknown'))
  assert.equal(await deliver(input),'invalid')
  assert.equal(calls,2)
})

test('a comment survives initial mirror, incremental updates and desktop recovery without its text',async t=>{
  const dir=temp(t),entry=join(dir,'mirror.mjs')
  const id='a'.repeat(36),folder=join(dir,id)
  const values=new Map([['browser-profile',id]])
  const fake='note-'+'c'.repeat(64),privateKey='confidential-'+'d'.repeat(64)
  values.set(fake,'unknown')
  values.set(privateKey,'private')
  values.set('note-invalid','accepted')
  values.set('note-'+'e'.repeat(64),'raw text')
  writeFileSync(entry,`
    import {writeFileSync} from 'node:fs'
    import {join} from 'node:path'
    process.on('message',msg=>{
      if(msg.dir){
        writeFileSync(join(msg.dir,'initial'),JSON.stringify(msg.values))
        process.send(true)
      }else if(msg.key)writeFileSync(join(${JSON.stringify(folder)},'delta'),JSON.stringify([msg.key,msg.value]))
    })
    process.on('disconnect',()=>process.exit())
  `)
  const lease=webLease(storage(values),{root:dir,entry:pathToFileURL(entry)})
  t.after(()=>lease.close())
  await lease.touch()
  assert.deepEqual(JSON.parse(readFileSync(join(folder,'initial'))),[[fake,'unknown']])
  let calls=0
  const send=()=>{calls++;return accepted()}
  const {inbox}=questionDesk(lease.storage,send)
  const [row]=(await inbox.list()).rows
  const input={id:row.id,eventId:row.eventId,text:'original text',nonce:'b'.repeat(32)}
  assert.equal(await inbox.comment(input),'accepted')
  const key=[...values.keys()].find(k=>k.startsWith('note-')&&values.get(k)==='accepted'&&k!=='note-invalid')
  assert.match(key,/^note-[0-9a-f]{64}$/)
  const delta=join(folder,'delta')
  for(let i=0;i<100&&(!existsSync(delta)||!readFileSync(delta,'utf8').includes('accepted'));i++)await wait(20)
  assert.deepEqual(JSON.parse(readFileSync(delta)),[key,'accepted'])
  lease.close()
  inbox.dispose()
  values.clear()
  values.set('browser-profile',id)
  writeFileSync(files(folder).updates,JSON.stringify([[key,'accepted'],[fake,'unknown'],[privateKey,'accepted'],
    ['note-bad','accepted'],['note-'+'a'.repeat(64),'original text']]))
  const back=webLease(storage(values),{root:dir})
  t.after(()=>back.close())
  const replay=questionDesk(back.storage,send).inbox
  await replay.list()
  assert.equal(await replay.comment(input),'sent')
  assert.equal(calls,1)
  assert.deepEqual([...values.keys()],['browser-profile',key,fake])
  assert.equal(values.get(fake),'unknown')
  replay.dispose()
})

test('public packaging refuses personal settings, extra files and output with home paths',t=>{
  const dir=temp(t)
  for(const path of ['local','src','assets','casts','scripts/release.mjs','package.json','LICENSE'])
    cpSync(join(root,path),join(dir,path),{recursive:true,filter:file=>!file.endsWith('private.cjs')})
  const build=(...args)=>execFileSync(process.execPath,['scripts/release.mjs',...args],
    {cwd:dir,windowsHide:true,env:{...process.env,TIDE_CONFIG:''},stdio:'pipe'})
  const config=join(dir,'tide.config.json')
  writeFileSync(config,JSON.stringify({owner:'fixture'}))
  assert.throws(()=>build(),/Public build refuses/)
  assert.ok(!existsSync(join(dir,'dist')))
  build('--local')
  assert.equal(JSON.parse(readFileSync(join(dir,'dist/plugin/tide.config.json'))).owner,'fixture')
  rmSync(config)
  for(const path of ['src/local-draft.mjs','src/tokens/secret.json','src/perks/extra.css','local/private.cjs']){
    writeFileSync(join(dir,path),'throw Error("must not load")')
    assert.throws(()=>build(),/Unexpected public package file|Public build refuses/)
    rmSync(join(dir,path))
  }
  build()
  assert.ok(!existsSync(join(dir,'dist/plugin/tide.config.json')))
  writeFileSync(join(dir,'src/office.css'),'/* /home/fixture/secret */')
  assert.throws(()=>build(),/Possible private data/)
  assert.ok(!existsSync(join(dir,'dist/plugin')))
})
