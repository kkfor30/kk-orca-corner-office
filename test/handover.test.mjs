import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { bottleDesk, journalKey } from '../local/bottle.mjs'
import { browserService } from '../local/browser.mjs'
import { files, mirrored, webLease } from '../local/web-lease.mjs'

test('only bounded, well-formed bottle journals cross the handover', () => {
  const key = 'bottle-' + 'a'.repeat(64)
  const value = {state:'accepted', at:Date.now()}
  const row = [key, value]
  assert.ok(mirrored(journalKey, []))
  for (const state of ['unknown','accepted','refused'])
    assert.ok(mirrored(journalKey, [[key, {...value,state}]]))
  assert.ok(mirrored(key, 'accepted'))
  assert.ok(!mirrored(key, [row]))
  for (const bad of [null, 'unknown', {}, new Array(1), [row,row], [[key]], [[key,value,'text']],
    [['bottle-abc',value]], [['note-'+'a'.repeat(64),value]], [[key,null]],
    ...[{state:'sent'}, {at:-1}, {at:0.5}, {at:Number.MAX_SAFE_INTEGER+1}, {text:'private'}]
      .map(extra=>[[key,{...value,...extra}]]),
    Array.from({length:4097},(_,i)=>['bottle-'+i.toString(16).padStart(64,'0'),value])])
    assert.equal(mirrored(journalKey, bad), false)
})

test('paired successor sends both message kinds and returns v2 replay protection to desktop', async t => {
  const root = mkdtempSync(join(tmpdir(),'office-handover-'))
  const entry = join(root,'child.mjs')
  const successor = new URL('../local/web-successor.mjs',import.meta.url)
  writeFileSync(entry, `
    import { standby } from '${successor.href}'
    standby(()=>({
      permissions:[], gpu:{stop(){}},
      read:async()=>({people:[{id:'pilot',host:'local',kind:'bot',name:'Pilot',asks:0}],lost:[]}),
      async command(env,kind,verb,target,flag,text){
        if(verb==='chats')return {chats:[{id:'home',home:true}]}
        if(verb==='read')return {kind:'chat',orcaSessionId:'home',entries:[]}
        if(verb==='send' && text==='uncertain')throw Error('disconnected')
        if(verb==='send')return {status:'accepted',receipt:{requestId:crypto.randomUUID(),orcaSessionId:'home'}}
        throw Error(verb)
      },
    }))
  `)
  const values = new Map()
  const storage = {get:async k=>values.get(k), set:async(k,v)=>values.set(k,v), keys:async()=>[...values.keys()]}
  const lease = webLease(storage,{root,entry:pathToFileURL(entry),host:process.pid})
  let origin, ticket, back
  const browser = browserService(lease.storage,()=>{},async url=>{
    origin = new URL(url).origin
    ticket = new URL(url).hash.slice(1)
    return true
  })
  t.after(async()=>{
    browser.close()
    lease.close()
    back ??= webLease(storage,{root})
    await back.storage.get(journalKey)
    back.close()
    rmSync(root,{recursive:true,force:true})
  })
  assert.ok(await browser.open())
  const {publicKey,privateKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'})
  async function post(data) {
    const body = JSON.stringify(data)
    const headers = {origin,connection:'close','sec-fetch-site':'same-origin','content-type':'application/json'}
    if(data.boot) headers['x-tide-signature'] = sign('sha256',Buffer.from(body),
      {key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')
    const res = await fetch(origin+'/bridge',{method:'POST',body,headers})
    assert.equal(res.status,200)
    return res.json()
  }
  const {id} = await post({name:'pair',ticket,pub:publicKey.export({format:'jwk'})})
  const who = {id:'pilot',host:'local'}
  const input = text=>({...who,requestId:'v2-'+Date.now()+'-'+randomUUID(),text})
  const accepted = input('accepted before takeover'), unknown = input('previous uncertain')
  const mark = ({requestId},state)=>['bottle-'+createHash('sha256').update(
    JSON.stringify(['local',who.id,requestId])).digest('hex'), {state,at:Date.now()}]
  const before = [mark(accepted,'accepted'),mark(unknown,'unknown')]
  await lease.storage.set(journalKey,before)
  await lease.touch()
  browser.close()
  lease.close()
  let boot
  for(let i=0;i<100 && !boot;i++){
    try { boot = (await post({name:'hello'})).boot }
    catch(error){ if(error.cause?.code!=='ECONNREFUSED')throw error; await wait(50) }
  }
  assert.ok(boot)
  const call = async(name,input)=>(await post({name,input,id,boot,time:Date.now(),nonce:randomUUID()})).value
  await call('get')
  const send = async input=>(await call('bottleSend',input)).state
  assert.equal(await send(accepted),'sent')
  assert.equal(await send(unknown),'unknown')
  const desk = {...input('desk note'),desk:true}, bottle = input('bottle note'), lost = input('uncertain')
  assert.equal(await send(desk),'accepted')
  assert.equal(await send(bottle),'accepted')
  assert.equal(await send(lost),'unknown')
  const path = files(join(root,values.get('browser-profile'))).updates
  const updates = new Map(JSON.parse(readFileSync(path,'utf8')))
  const journal = updates.get(journalKey)
  assert.deepEqual(journal.slice(0,2),before)
  assert.deepEqual(journal.map(([,v])=>v.state),['accepted','unknown','accepted','accepted','unknown'])
  assert.doesNotMatch(JSON.stringify(journal),/desk note|bottle note|uncertain/)
  back = webLease(storage,{root})
  assert.deepEqual(await back.storage.get(journalKey),journal)
  // Force the replay path to rely on the journal alone, without conversation history.
  values.delete('bottles.1')
  let sends = 0
  const desktop = bottleDesk({storage:back.storage,people:()=>[{...who,kind:'bot'}],
    hosts:[{name:'local',env:'local'}],cli:async(_,kind,verb)=>{
      if(verb==='chats')return {chats:[{id:'home',home:true}]}
      if(verb==='send')sends++
    }})
  for(const [message,state] of [[desk,'sent'],[bottle,'sent'],[lost,'unknown']])
    assert.equal((await desktop.send(message)).state,state)
  assert.equal(sends,0)
})
