import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { bottleDesk } from '../local/bottle.mjs'
import { bottleBox } from '../src/bottles.mjs'
import { createDelivery } from '../local/confirm.mjs'
import { assignmentDelivery } from '../local/roll.mjs'

const day = 86_400_000
const who = { id: 'pilot', host: 'bay' }
const settle = () => new Promise(resolve => setImmediate(resolve))

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1700000000000 })
  const old = globalThis.document
  globalThis.document = { documentElement: { dataset: { desktop: '1' } }, body: { append() {} } }
  t.after(() => { if (old) globalThis.document = old; else delete globalThis.document })
  const node = () => ({ dataset: {}, replaceChildren() {}, toggleAttribute() {} })
  const memory = new Map(), calls = [], sent = []
  const storage = { get: async k => structuredClone(memory.get(k)), set: async (k,v) => memory.set(k, structuredClone(v)) }
  const person = () => ({ ...who, kind: 'bot', asks: 1, busy: false, idleSince: null })
  const f = { chat: 'home', calls, sent, memory, complete: false }
  const cli = async (_, action, method, target) => {
    calls.push(method)
    if (action === 'bot') return { chats: [{ home: true, id: f.chat }] }
    if (method === 'read') return { kind: 'chat', orcaSessionId: f.chat, entries: [] }
    if (method === 'send') {
      sent.push(target)
      if (f.refuse) return { status: 'refused' }
      if (f.unknown) throw Error('interrupted')
      return { status: 'accepted', receipt: { requestId: 'r' + sent.length, orcaSessionId: f.chat, delivery: 'admitted_queued' } }
    }
    if (method === 'wait') return { requestId: target, orcaSessionId: f.chat, status: f.complete ? 'done' : 'timed_out',
      stage: 'queued', turn: 'own', outcome: 'success' }
    throw Error(method)
  }
  f.start = () => bottleDesk({ cli, storage, hosts: [{ name: who.host, env: 'local' }], people: () => [person()],
    deliver: assignmentDelivery(createDelivery({ cli, storage })) })
  f.desk = f.start()
  f.box = () => {
    const screen = { visible: true }
    const box = bottleBox({ el: node, button: node, tr: x=>x, stage: ()=>null, person, shown: () => screen.visible,
      request: (key,input) => {
        const method = { bottleSend: 'send', bottleRead: 'read', bottles: 'list', bottleContext: 'context' }[key]
        return f.desk[method](input)
      } })
    box.attachDesk({ showing: () => false, changed() {} })
    return Object.assign(box, { screen, draft: box.draftFor(who), turns: box.thread(who) })
  }
  f.tick = async ms => { t.mock.timers.tick(ms); await settle() }
  return f
}

test('P1-03: hidden flush, two simultaneous sends claim one draft before CLI, explicit review keeps text', async t => {
  const f = setup(t), a = f.box(), b = f.box()
  a.draft.text = 'shared draft'
  a.screen.visible = false
  await a.keepDraft(who)
  a.screen.visible = true
  await b.hydrate(who)
  assert.equal(b.draft.text, a.draft.text)
  const results = await Promise.all([a.send(who,true), b.send(who,true)])
  assert.deepEqual(results, ['accepted','conflict'])
  assert.equal(f.calls.filter(m=>m==='chats').length, 2)
  assert.equal(f.sent.length, 1)
  assert.equal(b.draft.text, 'shared draft')
  assert.equal(b.draft.conflict, true)
  assert.equal((await f.desk.context(who)).draft.text, '')
  await b.send(who,true)
  await b.hydrate(who,true)
  assert.equal(b.draft.text, 'shared draft')
  assert.equal(b.draft.conflict, false)
  assert.equal(f.sent.length, 1)
})

async function sharedDraft(t) {
  const f = setup(t), a = f.box(), b = f.box()
  a.draft.text = 'part 1'
  a.screen.visible = false
  await a.keepDraft(who)
  await b.hydrate(who)
  assert.equal(b.draft.version, 1)
  b.draft.text += ' + part 2'
  a.screen.visible = true
  return { f, a, b }
}

test('a reopened synced draft follows a newer save in another window', async t => {
  const { a, b } = await sharedDraft(t)
  await b.keepDraft(who)
  await a.hydrate(who)
  assert.equal(a.draft.text, 'part 1 + part 2')
  assert.equal(a.draft.synced, a.draft.text)
  assert.equal(a.draft.version, 2)
  assert.ok(!a.draft.conflict)
})

test('reopening after another window sends cannot resurrect a synced draft', async t => {
  const { f, a, b } = await sharedDraft(t)
  assert.equal(await b.send(who, true), 'accepted')
  await a.hydrate(who)
  assert.equal(a.draft.text, '')
  assert.equal(a.draft.synced, '')
  assert.equal(a.draft.version, 3)
  assert.ok(!a.draft.conflict)
  await a.keepDraft(who)
  await a.send(who, true)
  assert.equal(f.sent.length, 1)
  assert.deepEqual((await f.desk.context(who)).draft, {text:'',version:3})
})

test('unsaved local edits conflict with a newer remote draft without overwriting it', async t => {
  const { f, a, b } = await sharedDraft(t)
  a.draft.text = 'local edit'
  await b.keepDraft(who)
  await a.hydrate(who)
  assert.equal(a.draft.conflict, true)
  assert.equal(a.draft.text, 'local edit')
  await a.keepDraft(who)
  assert.deepEqual((await f.desk.context(who)).draft, {text:'part 1 + part 2',version:2})
})

test('P1-04: only the worker supplies continuation, expiry is distinct from a changed home or uncertain delivery', async t => {
  const f = setup(t), box = f.box()
  box.draft.text = 'first'
  assert.equal(await box.send(who,true), 'accepted')
  const token = box.turns[0].token
  await f.tick(day-1)
  assert.equal((await f.desk.context(who)).previous, token)
  await f.tick(1)
  box.draft.text = 'follow up'
  assert.equal(await box.send(who,true), 'expired')
  assert.equal(box.turns.length, 1)
  assert.equal((await f.desk.context(who)).previous, null)
  assert.equal(await box.hydrate(who,true), true)
  assert.equal(box.draft.text, 'follow up')
  assert.equal(f.sent.length, 1)
  assert.equal(await box.send(who,true), 'accepted')
  f.chat = 'different'
  box.draft.text = 'next'
  assert.equal(await box.send(who,true), 'changed')
  assert.equal(f.sent.length, 2)
  f.chat = 'home'
  await box.hydrate(who)
  assert.equal(box.draft.state, '')
  f.refuse = true
  assert.equal(await box.send(who,true), 'unavailable')
  f.refuse = false
  f.unknown = true
  assert.equal(await box.send(who,true), 'unknown')
  await box.hydrate(who,true)
  await box.send(who,true)
  assert.equal(box.draft.state, 'unknown')
  assert.equal(f.sent.length, 4)
})

test('P1-05: two visible views share backoff, receive added, completed and read changes, pause and resume', async t => {
  const f = setup(t), a = f.box(), b = f.box()
  const waits = () => f.calls.filter(m=>m==='wait').length
  await Promise.all([a.resume(), b.sync()])
  a.draft.text = 'pending'
  await a.send(who,true)
  await settle()
  assert.equal(b.turns[0].token, a.turns[0].token)
  await f.tick(4800)
  assert.equal(waits(), 1)
  await f.tick(6500)
  assert.equal(waits(), 2)
  await f.tick(6500)
  assert.equal(waits(), 2)
  a.screen.visible = false
  a.pause()
  f.complete = true
  await f.tick(6500)
  assert.equal(b.turns[0].state, 'done')
  assert.equal(waits(), 3)
  a.screen.visible = true
  await a.resume()
  await a.acknowledge(a.turns[0])
  await settle()
  assert.equal(b.turns[0].read, true)
  f.complete = false
  a.draft.text = 'another'
  assert.equal(await a.send(who,true), 'accepted')
  await settle()
  for (const box of [a,b]) { box.screen.visible = false; box.pause() }
  await f.tick(90000)
  assert.equal(waits(), 3)
  f.complete = true
  b.screen.visible = true
  await b.resume()
  assert.equal(b.turns.at(-1).state, 'done')
  assert.equal(waits(), 4)
  b.pause()
})

test('P2-08: timed receipts compact across restarts, expired replay rejected, unknown retained', async t => {
  const f = setup(t)
  const make = n => ({ ...who, requestId: 'v2-'+Date.now()+'-test-request-token-'+n, text:'private message '+n })
  const first = make(0)
  assert.equal((await f.desk.send(first)).state, 'accepted')
  for(let i=1;i<32;i++)assert.equal((await f.desk.send(make(i))).state,'accepted')
  f.unknown = true
  const lost = make(32)
  assert.equal((await f.desk.send(lost)).state, 'unknown')
  f.unknown = false
  const journal = () => [...f.memory].filter(([key])=>key.startsWith('bottle-'))
  assert.equal(journal().length, 1)
  assert.equal(journal()[0][1].length, 33)
  assert.equal(JSON.stringify([...f.memory]).includes('private message'),false)
  const restart = f.start()
  assert.equal((await restart.send(lost)).state,'unknown')
  await f.tick(day)
  await restart.list()
  await settle()
  assert.equal(journal()[0][1].length,1)
  assert.equal(journal()[0][1][0][1].state,'unknown')
  assert.equal((await f.start().send(first)).state,'expired')
  assert.equal(f.sent.length,33)
})

async function edge(t,width=1024,height=768) {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(()=>browser.close())
  const page = await browser.newPage({ viewport:{width,height} })
  const errors = []
  page.on('pageerror',error=>errors.push(error.message))
  t.after(()=>assert.deepEqual(errors,[]))
  await page.route('http://desk.test/**',route=>{
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({contentType:'text/html',body:
      '<!doctype html><html data-desktop="local"><link rel="stylesheet" href="/office.css"><link rel="stylesheet" href="/bay.css"><body></body></html>'})
    return route.fulfill({path:fileURLToPath(new URL('../src'+path,import.meta.url))})
  })
  await page.goto('http://desk.test/')
  await page.evaluate(()=>{
    const el = (tag,text='',className='') => Object.assign(document.createElement(tag),{ textContent:text,className })
    window.ui = { el, button:(text,onclick,cls)=>Object.assign(el('button',text,cls),{onclick}),
      tr:(cn,en)=>window.english?en:cn, portrait:()=>null }
  })
  return page
}

test('P2-02 Edge: warnings preserve the form and caret, counts and revisions merge only matching questions',
  {skip:process.platform!=='win32'}, async t=>{
    const page = await edge(t)
    await page.evaluate(async ()=>{
      const { confirmPanel } = await import('/confirm.mjs')
      const question = text=>({ question:text, replies:[{label:'OK'}] })
      window.rows = ['pilot','mate'].map(person=>({ id:person+'-1',person,kind:'question',eventId:'event-1',
        decisions:[question('first'),question('second')] }))
      window.pilot = {id:'pilot',name:'Pilot',asks:1}
      const mate = {id:'mate',name:'Mate',asks:1}
      window.calls = 0
      window.panel = confirmPanel({ ...ui, svg:()=>'', syncNote:()=>window.warning||'', event:()=>{}, scope:()=>true,
        person:id=>id==='pilot'?pilot:mate, totals:()=>({askCount:rows.length, waiting:[pilot,mate]}),
        request:async ()=>{calls++;return {rows:structuredClone(rows)}} })
      await panel.show('pilot')
      const notes=document.querySelectorAll('#confirm textarea')
      window.note=notes[0]
      window.field=note.parentNode
      field.querySelector('input').click()
      for(const n of notes){
        n.value='abcdefg'
        n.dispatchEvent(new Event('input'))
      }
      note.focus()
      note.setSelectionRange(3,3)
    })
    const focused = ()=>page.evaluate(()=>document.activeElement===note&&note.selectionStart===3&&note.selectionEnd===3)
    for (const warning of ['connection lost','']) {
      await page.evaluate(value=>{window.warning=value;panel.update()},warning)
      assert.equal(await focused(),true)
      assert.equal(await page.evaluate(()=>field===note.parentNode&&field.isConnected&&calls===1),true)
      assert.equal(await page.locator('.confirm-warning').count(),warning?1:0)
    }
    await page.evaluate(async ()=>{
      rows.push({...rows[0],id:'pilot-2'})
      pilot.asks++
      await panel.update()
    })
    assert.equal(await page.locator('.ask-count').first().textContent(),'2 件')
    assert.equal(await page.locator('.confirm-count').textContent(),'全部 3 件')
    assert.equal(await focused(),true)
    await page.evaluate(async ()=>{
      rows[0].decisions[1].replies[0].label='different'
      pilot.askRevision='r2'
      await panel.update()
    })
    assert.equal(await focused(),true)
    assert.equal(await page.locator('#confirm input').first().isChecked(),true)
    assert.deepEqual(await page.locator('#confirm textarea').evaluateAll(nodes=>nodes.map(n=>n.value)),['abcdefg',''])
    assert.match(await page.locator('.confirm-note').textContent(),/问题已更新/)
    await page.evaluate(async ()=>{
      rows[0].eventId='replacement'
      rows[0].decisions[0].question='revised'
      await panel.update('r3')
    })
    assert.match(await page.locator('.ask-page').textContent(),/revised/)
    assert.equal(await page.locator('#confirm textarea').first().inputValue(),'')
    assert.equal(await page.locator('#confirm input').first().isChecked(),false)
  })

test('Edge: desk chat keyboard shortcuts', { skip: process.platform !== 'win32' }, async t => {
  const page = await edge(t)
  await page.evaluate(async () => {
    const { deskChat } = await import('/desk-chat.mjs')
    const who = { id: 'pilot', host: 'bay' }
    const draft = { text: '', state: '' }
    window.sentDrafts = []
    window.reviews = []
    const mailbox = {
      target: () => who, thread: () => [], draftFor: () => draft, keepDraft: async () => {},
      hydrate: async () => {}, chatButton: () => ui.button('Open chat'),
      attachDesk() {}, viewChanged() {}, watchCurrent() {},
      send: () => window.sentDrafts.push(draft.text),
      newMessage: async () => window.reviews.push(draft.version),
    }
    const chat = deskChat({ ...ui, mailbox, person: () => ({ ...who, kind: 'bot' }),
      stage: () => null, readOnly: () => false })
    chat.open(who.id)
    window.updateDraft = changes => { Object.assign(draft, changes); chat.changed() }
  })
  const area = page.locator('.desk-chat textarea')
  const sent = () => page.evaluate(() => window.sentDrafts)

  await t.test('Enter sends', async () => {
    await area.fill('plain')
    await area.press('Enter')
    assert.deepEqual(await sent(), ['plain'])
  })

  await t.test('Shift+Enter inserts a new line without sending', async () => {
    await area.fill('first line')
    await area.press('End')
    await area.press('Shift+Enter')
    assert.equal(await area.inputValue(), 'first line\n')
    assert.deepEqual(await sent(), ['plain'])
  })

  await t.test('Enter during IME composition does not submit', async () => {
    await area.fill('in progress')
    const enter = { key: 'Enter', bubbles: true, cancelable: true }
    const wasHandled = async options => area.evaluate((element, init) =>
      !element.dispatchEvent(new KeyboardEvent('keydown', init)), { ...enter, ...options })
    await area.dispatchEvent('compositionstart')
    assert.equal(await wasHandled({}), false)
    await area.dispatchEvent('compositionend')
    assert.equal(await wasHandled({ isComposing: true }), false)
    assert.equal(await wasHandled({ keyCode: 229 }), false)
    assert.deepEqual(await sent(), ['plain'])
  })

  await t.test('Control+Enter and Meta+Enter still send', async () => {
    await area.fill('control')
    await area.press('Control+Enter')
    await area.fill('meta')
    await area.press('Meta+Enter')
    assert.deepEqual(await sent(), ['plain', 'control', 'meta'])
  })

  await t.test('a focused conflict action cannot approve a later receipt', async () => {
    await page.evaluate(() => updateDraft({ conflict: true, version: 1 }))
    const action = page.locator('.desk-chat-action')
    await action.focus()
    const conflict = await action.elementHandle()
    await page.evaluate(() => updateDraft({ conflict: false, state: 'unknown', canStartNew: true, version: 2, synced: 'another message' }))
    await page.keyboard.press('Enter')
    await conflict.evaluate(node => node.click())
    assert.match(await page.locator('.desk-chat-error').innerText(), /结果不明.*核对.*未保存/)
    const prior = await action.elementHandle()
    await page.evaluate(() => updateDraft({ version: 3 }))
    await prior.evaluate(node => node.click())
    assert.deepEqual(await page.evaluate(() => reviews), [])
    await action.click()
    assert.deepEqual(await page.evaluate(() => reviews), [3])
    assert.deepEqual(await sent(), ['plain', 'control', 'meta'])
  })
})

test('P2-03 Edge: short sheets scroll, an offscreen reply remains unread until its own bubble enters the history',
  {skip:process.platform!=='win32'}, async t=>{
    const page = await edge(t,320,360)
    await page.evaluate(async ()=>{
      const { deskChat }=await import('/desk-chat.mjs')
      const who={id:'pilot',host:'bay'}
      window.turns=Array.from({length:12},(_,i)=>({ token:String(i),state:'done',read:i!==0,
        prompt:i===0?'long prompt '.repeat(160):'prompt',full:'reply '+i }))
      window.draft={text:'',state:''}
      window.read=[]
      const mailbox={target:()=>who,thread:()=>turns,draftFor:()=>draft,keepDraft:async()=>{},hydrate:async()=>{},
        acknowledge:async turn=>{read.push(turn.token);turn.read=true},chatButton:()=>ui.button('Open chat'),
        attachDesk(){},viewChanged(){},watchCurrent(){},label:()=>''}
      window.chat=deskChat({...ui,mailbox,person:()=>({...who,kind:'bot'}),stage:()=>null,readOnly:()=>false})
      chat.open(who.id,null,turns[0])
    })
    await page.waitForSelector('.desk-chat-history')
    for(const [width,height] of [[320,360],[360,320],[320,440]]){
      await page.setViewportSize({width,height})
      const metrics = await page.evaluate(async long=>{
        window.english=long
        if(long){
          draft.text='multi line draft\n'.repeat(6)
          draft.conflict=true
          turns[0].lookupFailed=true
          chat.changed()
        }
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const sheet=document.querySelector('.desk-chat'), history=sheet.querySelector('ol')
        const style=getComputedStyle(history), rect=sheet.getBoundingClientRect()
        return {height:history.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom),
          fits:rect.top>=0&&rect.bottom<=innerHeight&&rect.left>=0&&rect.right<=innerWidth,
          reachable:sheet.scrollHeight<=sheet.clientHeight||getComputedStyle(sheet).overflowY==='auto',
          clipped:history.querySelector('.desk-chat-message:not(.from-user)').getBoundingClientRect().top>=history.getBoundingClientRect().bottom,
          read:read.length}
      },height===440)
      t.diagnostic(width+'x'+height+' '+JSON.stringify(metrics))
      assert.ok(metrics.height>=60 && metrics.fits && metrics.reachable && metrics.clipped)
      assert.equal(metrics.read,0)
    }
    await page.locator('.desk-chat-message:not(.from-user)').first().scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>read.length===1,null,{timeout:3000})
    assert.deepEqual(await page.evaluate(()=>read),['0'])
    await page.evaluate(()=>{draft.conflict=false;draft.state='expired';chat.changed()})
    assert.equal(await page.locator('.desk-chat textarea').isEditable(),true)
    assert.equal(await page.getByText('Review and restart').isVisible(),true)
  })
