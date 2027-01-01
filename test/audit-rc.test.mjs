import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { start, deactivate } from '../local/plugin.mjs'
import { read, combine } from '../local/team.mjs'
import { publicFields } from '../local/snapshot.mjs'

const pilot = { id:'pilot', name:'Pilot', agent:'codex' }
const item = () => ({ number:7, uid:'item-key', status:'needs_you', owner:{botId:pilot.id},
  chat:{kind:'home',id:'home'}, title:'Desk decision', revision:1,
  question:{eventId:'event-key',decisions:[{question:'Keep this'}, {question:'Replace this'}]} })

function worker(t, paired=false, member=pilot) {
  const state = { item:item(), sent:[], waits:0, pages:[], errors:[], requests:[] }
  const storage = new Map([['render-mode','still']])
  if (paired) storage.set('seating.1',{seen:true,enabled:['local','west'].map(env=>
    createHash('sha256').update(env).digest('hex').slice(0,20))})
  const handlers = {}, permissions=[]
  const command = async (env, kind, verb, target, ...args) => {
    if (kind==='worktree') return {worktrees:[]}
    if (verb==='list') return {bots:[member]}
    if (verb==='item') {
      const items=paired||args.includes('planned,done')?[]:[state.item]
      return {items,counts:{needs_you:items.length}}
    }
    if (verb==='chats') return {chats:[{home:true,id:'home'}]}
    if (verb==='send') {
      state.sent.push(env)
      return {status:'accepted',receipt:{orcaSessionId:'home', requestId:'receipt-'+state.sent.length}}
    }
    if (verb==='read') return {kind:'chat',orcaSessionId:'home',entries:[]}
    if (verb==='wait') {
      state.waits++
      return {status:state.done?'done':'timed_out',stage:'queued',requestId:target,orcaSessionId:'home',turn:'own',outcome:'success'}
    }
    throw Error(verb)
  }
  const panels = {
    handle(name,fn){handlers[name]=fn},
    post(name){for (const page of state.pages) void page.evaluate(key=>window.callbacks[key]?.(),name).catch(()=>{})},
  }
  start({panels, storage:{get:async key=>structuredClone(storage.get(key)),set:async (key,v)=>storage.set(key,structuredClone(v))}},{
    command, permissions, gpu:{stop(){},read(){return null}},
    discover:async()=>[{name:'West',id:'west'}],
    async read(_,hosts){
      const rows=await Promise.all(hosts.map(async h=>({...h,people:await read(h,new Map(),permissions,hosts.length,{force:true,query:command})})))
      return combine(rows)
    },
  })
  t.after(()=>deactivate())
  state.call=(key,input)=>handlers['office.'+key](input)
  return state
}

test('P2-02: only desktop receives revision metadata for non-private items', async t=>{
  const f=worker(t)
  const get=async()=> (await f.call('get')).people[0]
  const p=await get()
  assert.match(p.askRevision,/^[0-9a-f]{16}$/)
  assert.doesNotMatch(JSON.stringify(p),/event-key|item-key|Desk decision|Keep this/)
  assert.ok(!('askRevision' in publicFields(p,p.host,id=>id)))
  f.item.title='Different wording'
  assert.equal((await get()).askRevision,p.askRevision)
  f.item.question.eventId='new-event'
  assert.notEqual((await get()).askRevision,p.askRevision)
  const query=async (_,kind,verb)=>kind==='worktree'?{worktrees:[]}:verb==='list'?{bots:[pilot]}:{items:[f.item],counts:{needs_you:1}}
  const [privateBot]=await read({name:'local',env:'local'},new Map(),[],1,{query,force:true,settings:{privateMembers:[pilot]}})
  assert.equal(privateBot.asks,1)
  assert.ok(!('askRevision' in privateBot))
})

async function openView(t,f,view) {
  if(!f.browser){
    const {chromium}=await import('playwright-core')
    f.browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
    t.after(async()=>{await f.browser.close();assert.deepEqual(f.errors,[])})
  }
  const page=await f.browser.newPage({viewport:{width:800,height:640}})
  f.pages.push(page)
  page.on('pageerror',error=>f.errors.push(error.message))
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname
    if(!/^\/(src|assets|casts)\//.test(path))return route.abort()
    const file=new URL('..'+path,import.meta.url)
    if(path==='/src/panel.mjs')return route.fulfill({contentType:'text/javascript',
      body:readFileSync(file,'utf8')+'\nwindow.reviewPilot=()=>review(rosterPeople.find(p=>p.sourceId==="pilot"&&p.computer==="local").id); window.gather=()=>roll.start()'})
    return route.fulfill({path:fileURLToPath(file)})
  })
  await page.exposeFunction('ipc',(name,input)=>{
    f.requests.push({view,name,input})
    return f.call(name.slice(7),input)
  })
  await page.addInitScript(view=>{
    localStorage.setItem('corner-office:tide.view',view)
    localStorage.setItem('tide.bell.sound','off')
    window.callbacks={}
    window.orca={locale:'en',document:{onDidChange(){}},plugin:{
      on(key,handler){window.callbacks[key]=handler}, request:window.ipc,
    }}
    window.hide=hidden=>{
      Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    }
  },view)
  await page.goto('http://localhost/src/wide.html',{waitUntil:'domcontentloaded'})
  if(view==='3d'){
    // Software WebGL can take over 30s to draw or lose its first context on startup.
    page.setDefaultTimeout(120_000)
    const ready='main:not(.loading) #art'
    await page.waitForSelector(ready+', .pb-3d')
    if(await page.locator('.pb-3d').isVisible()){
      await page.locator('.pb-3d').click()
      await page.waitForSelector(ready)
    }
  }else await page.waitForSelector('.pb-person')
  return page
}

const edge={skip:process.platform!=='win32'}
test('P2-02: real worker change notification refreshes both cards with equal counts and keeps unchanged inputs',edge,async t=>{
  const f=worker(t)
  for(const view of ['plain','3d']){
    const page=await openView(t,f,view)
    if(view==='plain')await page.locator('.pb-person').click()
    else await page.evaluate(()=>window.reviewPilot())
    await page.waitForSelector('#confirm textarea')
    await page.evaluate(()=>{
      const fields=document.querySelectorAll('#confirm textarea')
      for(const field of fields){field.value='draft';field.dispatchEvent(new Event('input'))}
      window.kept=fields[0]
      kept.focus()
      kept.setSelectionRange(2,2)
    })
  }
  f.item.revision++
  f.item.question.decisions[1].question='Updated choice'
  const data=await f.call('get')
  assert.equal(data.asks,1)
  for(const page of f.pages){
    await page.getByText('Updated choice',{exact:true}).waitFor()
    assert.deepEqual(await page.locator('#confirm textarea').evaluateAll(nodes=>nodes.map(n=>n.value)),['draft',''])
    assert.ok(await page.evaluate(()=>document.activeElement===kept&&kept.selectionStart===2))
  }
})

test('P1-05: closed desk completion and read state reach both views, hidden views stop and resume checks',edge,async t=>{
  const f=worker(t)
  const plain=await openView(t,f,'plain'), wide=await openView(t,f,'3d')
  const send=async token=>{
    const result=await f.call('bottleSend',{...pilotAddress,requestId:token,text:'test',desk:true})
    assert.equal(result.state,'accepted')
  }
  const pilotAddress={id:pilot.id,host:'local'}
  const dock=page=>page.locator('.bottle-dock[data-state=done]:not([hidden])')
  f.done=true
  await send('first-desk-request')
  for(const page of f.pages)await dock(page).waitFor()
  assert.equal(f.waits,1)
  await dock(plain).click()
  // An empty history cannot verify the reply. Both reminders must survive
  // until the reader explicitly marks this receipt read.
  await plain.getByText(/Reply unavailable/).waitFor()
  for(const page of f.pages)assert.equal(await dock(page).count(),1)
  await plain.getByRole('button',{name:'Mark read'}).click()
  for(const page of f.pages)await dock(page).waitFor({state:'hidden'})
  await send('second-desk-request')
  for(const page of f.pages)await page.evaluate(()=>window.hide(true))
  await new Promise(resolve=>setTimeout(resolve,5100))
  assert.equal(f.waits,1)
  await wide.evaluate(()=>window.hide(false))
  await dock(wide).waitFor()
  assert.equal(f.waits,2)
  assert.equal(await dock(plain).count(),0)
  await plain.evaluate(()=>window.hide(false))
  await dock(plain).waitFor()
  assert.equal(f.waits,2)
})

test('a context click pins the chosen namesake, while a right drag or Escape leaves no menu',edge,async t=>{
  const f=worker(t,true)
  const page=await openView(t,f,'3d')
  const face=page.locator('.face[data-name="Pilot West"]')
  const menu=page.locator('#quick[data-open=true]')
  await face.click({button:'right'})
  await page.mouse.move(1,1)
  await page.waitForTimeout(450)
  assert.match(await menu.innerText({timeout:5000}),/Pilot West/)
  await page.keyboard.press('Escape')
  assert.equal(await face.evaluate(b=>b===document.activeElement),true)
  await page.keyboard.press('Shift+F10')
  assert.equal(await menu.locator('button:focus').count(),1)
  await page.keyboard.press('Escape')
  const {x,y,width,height}=await face.boundingBox()
  await page.mouse.move(x+width/2,y+height/2)
  await page.mouse.down({button:'right'})
  await page.mouse.move(x+width/2+80,y+height/2,{steps:4})
  await page.mouse.up({button:'right'})
  assert.equal(await menu.count(),0)
  assert.deepEqual(f.sent,[])

  await t.test('the lower edge of Send stays clear of sync and the bottom controls',async()=>{
    await page.setViewportSize({width:320,height:240})
    await face.focus()
    await page.keyboard.press('Shift+F10')
    await menu.locator('button[name=message]').click()
    await page.locator('#menu textarea').fill('Check the schedule')
    await page.keyboard.press('Tab')
    const send=page.locator('#menu .send:focus')
    await send.click({trial:true,timeout:5000})
    assert.ok(await send.evaluate(button=>{
      button.scrollIntoView({block:'end'})
      const box=button.getBoundingClientRect()
      return button.contains(document.elementFromPoint(box.x+box.width/2,box.bottom-7))
    }))
    for(const selector of ['#bay-open','#bay-talk','#readout']){
      await page.locator(selector).click({trial:true,timeout:5000})
    }
    assert.deepEqual(f.sent,[])
  })
})

test('the keyboard menu reveals the action for a long namesake on the selected computer',edge,async t=>{
  const name='North Harbor Studio weekly scheduling and customer research team meeting minutes and document review assistant'
  const f=worker(t,true,{...pilot,name})
  await f.call('seating',{mode:'mix'})
  const page=await openView(t,f,'3d')
  await page.setViewportSize({width:320,height:240})
  const west=page.locator('.face[data-name$=" West"]')
  await west.focus()
  await page.keyboard.press('Shift+F10')
  const action=page.locator('#quick button:focus')
  assert.equal(await action.getAttribute('name',{timeout:5000}),'message')
  assert.ok(await action.evaluate(button=>{
    const box=button.getBoundingClientRect()
    return [box.top+2,box.bottom-2].every(y=>button.contains(document.elementFromPoint(box.x+box.width/2,y)))
  }))
  await page.keyboard.press('Enter')
  await page.locator('#menu textarea').waitFor({timeout:5000})
  assert.match(await page.locator('#menu .bottle-scope').innerText(),/West/)
  assert.deepEqual(f.sent,[])
})

test('P1-02: 3D gathering sends a dated request to the chosen computer through the worker',edge,async t=>{
  const f=worker(t,true)
  const page=await openView(t,f,'3d')
  await page.evaluate(()=>{window.gather();document.querySelector('.roll-banner button').click()})
  const west=page.locator('.roll-row').filter({hasText:'West'})
  await west.locator('.roll-write').click()
  await west.locator('textarea').fill('review')
  assert.match(await west.locator('.roll-send').innerText(),/main chat/i)
  await west.locator('.roll-send').click()
  await page.locator('.roll-row[data-sent=accepted]').waitFor()
  const {input}=f.requests.find(r=>r.name==='office.assign')
  assert.equal(input.computer,'West')
  assert.equal(input.id,pilot.id)
  assert.match(input.requestId,/^r1-\d{13}-[a-f0-9]{32}$/)
  const {computer,...ambiguous}=input
  assert.equal(await f.call('assign',ambiguous),'unavailable')
  assert.deepEqual(f.sent,['west'])
})
