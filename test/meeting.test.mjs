import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {interactions,dialogue} from '../src/bay-dialogue.mjs'
import {gathering,huddleSlots} from '../src/bay-gather.mjs'
import {floorPlan,navigator,SPACE} from '../src/plan.mjs'
import {messageHeaders} from '../local/headers.mjs'

const now=Date.now()
const bots=[...'abcde'].map(id=>({id,kind:'bot'}))
const event=(from,to,kind='chat',age=1,topic='t')=>({
  id:[from,to,kind,age,topic].join('-'),from,to,kind,topic,at:now-age
})
const pair=[event('a','b','question',300000),event('b','a','reply')]
const chain=[...pair,event('c','b','chat',1000)]
const kinds=(events,people=bots,time=now)=>interactions(events,people,time).map(i=>i.kind)

test('rooms count recent speakers, not recipients, membership or separate rooms',()=>{
  for(const kind of ['group','swarm']){
    const first=event('a','b',kind,300000)
    assert.deepEqual(kinds([first,event('a','c',kind)]),[])
    assert.deepEqual(kinds([first,event('b','a',kind,1,'other')]),[])
    const room=[first,event('b','a',kind)]
    assert.deepEqual(kinds(room),['table'])
    assert.deepEqual(kinds(room,bots,now+1),[])
  }
})

test('a three-speaker thread with a response needs no triangle',()=>{
  assert.deepEqual(kinds(chain),['table'])
  assert.deepEqual(dialogue(chain,bots,now).ids,['a','b','c'])
  assert.deepEqual(kinds(chain,bots,now+300001),[])
  assert.ok(!kinds([event('a','b','question'),event('c','a','question'),event('b','a','question')]).includes('table'))
})

test('two bots exchange a question and answer or chats in one rolling window',()=>{
  assert.deepEqual(kinds(pair),['pair'])
  assert.deepEqual(kinds([event('a','b'),event('b','a')]),['pair'])
  assert.deepEqual(kinds([event('a','b'),event('b','a'),event('a','b','chat',10)]),['pair'])
  assert.ok(!kinds(pair,bots,now+1).includes('pair'))
  assert.ok(!kinds([{...pair[0],id:'t'},pair[1]]).includes('pair'))
  for(const state of [{asks:1},{askUnknown:true},{kind:'agent'},{offline:true},{paused:true}])
    assert.ok(!kinds(pair,[{...bots[0],...state},...bots.slice(1)]).includes('pair'))
})

test('dispatch, one-way chats and separate threads stay mail',()=>{
  assert.deepEqual(kinds([event('a','b','handoff')]),['handoff'])
  assert.deepEqual(kinds([event('a','b'),event('a','c'),event('a','d')]),Array(3).fill('handoff'))
  assert.deepEqual(kinds([event('a','b'),event('b','a','chat',1,'other')]),['handoff','handoff'])
  assert.deepEqual(kinds([event('a','b','handoff'),event('b','a','handoff')]),['handoff','handoff'])
})

test('two huddles reserve disjoint navigable standing positions',()=>{
  const plan=floorPlan(6,false,true),navigation=navigator(plan),holders=new Map()
  for(const offset of [0,2]){
    const slots=huddleSlots({plan,navigation},plan.desks.slice(offset,offset+2).map(at=>({at,x:at.x})),holders)
    assert.equal(slots.length,2)
    for(const s of slots){
      assert.equal(navigation.hit(s.x,s.z,s.floor),false)
      for(const o of holders.keys())if(s.floor===o.floor)assert.ok(Math.hypot(s.x-o.x,s.z-o.z)>=SPACE)
      holders.set(s,true)
    }
    assert.equal(Math.abs(slots[0].yaw-slots[1].yaw),Math.PI)
  }
})

test('live meeting preempts overlapping pair, permits independent pair, dismiss and expiry release reservations',t=>{
  const element=()=>({append(){},setAttribute(){},querySelector:element,remove(){},dataset:{}})
  globalThis.document={createElement:element,createElementNS:element,body:element(),documentElement:{}}
  globalThis.window={addEventListener(){},removeEventListener(){}}
  t.after(()=>{delete globalThis.document;delete globalThis.window})
  const plan=floorPlan(6,false,true),layout={plan,navigation:navigator(plan)}
  const actors=bots.map((p,i)=>({p:{...p},mesh:{},pin:element(),phase:'settled',at:plan.desks[i],base:plan.desks[i],x:plan.desks[i].x}))
  const director={holders:new Map(),settle(a,s){this.send(a,s)},send(a,s){this.holders.delete(a.at);this.holders.set(s,a);a.at=s;return true},redirect(){}}
  const live=gathering({},element(),()=>{})
  const tick=items=>{live.feed(items,bots);live.update(10,actors,layout,director)}
  const other=[event('d','e','chat',20,'u'),event('e','d','chat',10,'u')]
  const items=interactions([...pair,...other],bots,now)
  tick(items)
  assert.equal(actors.filter(a=>a.at.kind==='huddle').length,4)
  assert.ok(live.moving)
  live.update(12,actors,layout,director)
  assert.ok(live.hasLive && live.active && !live.moving)
  live.feed(items.map(item=>({...item,at:item.at+1})),bots)
  live.update(13,actors,layout,director)
  assert.ok(live.moving)
  // Auto -> Still -> Auto must release the old seats and route both pairs again.
  layout.still=true
  live.settleStatic()
  tick(items)
  assert.ok(actors.every(a=>a.at===a.base&&!a.pin.dataset.discussion))
  layout.still=false
  tick(items)
  assert.equal(actors.filter(a=>a.at.kind==='huddle').length,4)
  tick([...interactions(chain,bots,now),...items])
  assert.equal(live.count,3)
  assert.equal(actors.filter(a=>a.at.kind==='huddle').length,2)
  live.update(12,actors,layout,director)
  assert.ok(live.usesTable && !live.moving)
  layout.still=true
  tick([...interactions(chain,bots,now),...items])
  assert.ok(actors.every(a=>a.at===a.base&&!a.pin.dataset.discussion))
  layout.still=false
  tick([...interactions(chain,bots,now),...items])
  assert.equal(actors.filter(a=>a.pin.dataset.discussion==='table').length,3)
  assert.equal(actors.filter(a=>a.at.kind==='huddle').length,2)
  actors[3].p.asks=1
  tick(interactions([...chain,...other],bots,now))
  assert.equal(actors[4].at,actors[4].base)
  tick(items.map(i=>({...i,at:now-301000})))
  assert.ok(actors.every(a=>a.at===a.base))
  tick(items)
  live.dismissLive()
  tick(items)
  assert.ok(!live.hasLive&&actors.every(a=>a.at===a.base))
  live.close()
})

test('opt-in local headers use posted group replies and scoped run senders without leaking handles',async t=>{
  const {DatabaseSync}=await import('node:sqlite')
  const dir=mkdtempSync(join(tmpdir(),'meeting-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const db=new DatabaseSync(join(dir,'orchestration.db'))
  db.exec(`
    CREATE TABLE bot_group_reply_intents(group_id,session_id,ended_at,reply_order);
    CREATE TABLE bot_group_posted_replies(group_id,reply_order);
    INSERT INTO bot_group_reply_intents VALUES ('room-secret','sa',${now},1),('room-secret','sb',${now},2),('room-secret','sc',${now},3);
    INSERT INTO bot_group_posted_replies VALUES ('room-secret',1),('room-secret',2);
    CREATE TABLE dispatch_contexts(run_id,assignee_handle,assignee_orca_session_id);
    CREATE TABLE runs(id,coordinator_handle,coordinator_orca_session_id);
    CREATE TABLE messages(id,run_id,from_handle,to_handle,type,thread_id,created_at);
    INSERT INTO dispatch_contexts VALUES ('run-secret','worker','sd');
    INSERT INTO runs VALUES ('run-secret','leader','se');
    INSERT INTO messages VALUES (1,'run-secret','worker','leader','question',null,datetime('now')),
      (2,'run-secret','leader','worker','status',null,datetime('now'));
  `)
  db.close()
  const read=messageHeaders('desk',dir),hosts=[{name:'desk',bindings:new Map(bots.map(p=>['s'+p.id,p.id]))}]
  const local=bots.map(p=>({...p,host:'desk'}))
  const {events}=await read(local,hosts)
  assert.deepEqual(interactions(events,bots).map(i=>i.ids).sort(),[['a','b'],['d','e']])
  assert.ok(!JSON.stringify(events).includes('secret'))
  assert.deepEqual((await read(local.slice(1,4),hosts)).events,[])
  const mixed=local.map(p=>p.id==='b'?{...p,host:'elsewhere'}:p.id==='d'?{...p,private:true}:p)
  assert.deepEqual((await read(mixed,hosts)).events,[])
})
