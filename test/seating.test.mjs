import test from 'node:test'
import assert from 'node:assert/strict'
import {seatingDesk,paired,probe} from '../local/devices.mjs'
import {seats,arrangeSeats,distribute} from '../src/seat-plan.mjs'
import {applySeating,decks,zoned} from '../src/house.mjs'
import {arrive} from '../src/roster.mjs'
import {tally} from '../src/presence.mjs'
import {floorPlan,assignDesks} from '../src/plan.mjs'

const pc=(i,count=2)=>({id:'pc'+i,name:'desk'+i,enabled:true,count,env:'env'+i})
const roster=devices=>devices.flatMap(d=>Array.from({length:d.count},(_,i)=>({kind:'bot',host:d.name,id:d.name+i,name:'Writer'})))
const store=()=>{
  const map=new Map()
  return {get:async k=>structuredClone(map.get(k)),set:async(k,v)=>map.set(k,structuredClone(v))}
}
test('one to four sources stay on two floors, including empty floors, assistants and long rows',()=>{
  for(const n of [1,2,3,4]){
    const devices=[8,4,3,1].slice(0,n).map((count,i)=>pc(i,count))
    const people=roster(devices),prefs={}
    const state=seats(devices,prefs,people)
    assert.equal(state.split,n>1)
    if(n===2)assert.deepEqual(state.devices.map(d=>d.floor),[1,2])
    applySeating(state)
    assert.equal(decks.length,2)
    arrive(people)
    if(n!==2)assert.ok(Math.abs(people.filter(p=>p.host===decks[0].id).length-people.length/2)<=0.5)
    if(n<2)continue
    for(const d of devices)assert.ok(arrangeSeats(devices,prefs,people,{id:d.id,floor:1}))
    const all=roster(devices)
    all.push({kind:'agent',id:'helper',owner:all[0].id,host:all[0].host})
    applySeating(seats(devices,prefs,all))
    arrive(all)
    assert.ok(all.every(p=>p.host===decks[0].id))
    assert.ok(decks[0].short.endsWith('+'+(n-1)))
    const plan=floorPlan(all.length,true,true,zoned(all.length,0))
    assert.equal(assignDesks(plan.desks,all).size,all.length)
  }
  assert.deepEqual(distribute([pc(0,5),pc(1,6),pc(2,1)]),[1,2,1])
})
test('mixed desks, shuffle, undo, restart, offline and original computer',async()=>{
  const storage=store(),house={computers:[pc(0,7),pc(1,3)],messageHeaders:true}
  const data={people:roster(house.computers),lost:[]}
  const desk=seatingDesk(house,storage)
  await desk.ready
  assert.equal(desk.headers(),true)
  await desk.change({mode:'mix'},data)
  const before=desk.view(data)
  await desk.change({shuffle:true},data)
  const mixed=desk.view(data)
  assert.notDeepEqual(mixed.order,before.order)
  await desk.save()
  const fresh=seatingDesk(house,storage)
  await fresh.ready
  data.people.reverse()
  data.lost.push('desk1')
  assert.deepEqual(fresh.view(data).order,mixed.order)
  applySeating(mixed)
  const rows=structuredClone(data.people)
  rows.push({id:'helper',owner:rows[0].id,kind:'agent',host:rows[0].host})
  rows[0].private=true
  const owner=rows[0]
  arrive(rows)
  assert.equal(owner.private,true)
  assert.equal(owner.computer,'desk1')
  assert.equal(rows.find(p=>p.id==='helper').host,owner.host)
  assert.deepEqual(tally(rows,data).missing,['desk1'])
  assert.deepEqual(decks.map(d=>d.plate),['1F','2F'])
  await fresh.change({undo:true},data)
  assert.deepEqual(fresh.view(data).order,before.order)
  await assert.rejects(fresh.change({undo:true},data))
})
test('trusted discovery, status, last source, saved choices, handoff prompt and reset',async()=>{
  const storage=store(),house={computers:[{name:'home',env:'local'}]}
  const list=async()=>[{id:'abc',name:'Studio'},{id:'def',name:'Tablet'}]
  const create=()=>seatingDesk(house,storage,list,async id=>id==='abc'?'online':'old')
  const desk=create()
  await desk.ready
  const data={people:roster([pc(0)]).map(p=>({...p,host:'home'})),lost:[]}
  assert.equal(desk.view(data).offer,true)
  await desk.change({discover:true},data)
  const [home,other,old]=desk.view(data).devices
  assert.equal(other.enabled,false)
  assert.equal('env' in other,false)
  await assert.rejects(desk.change({id:home.id,enabled:false},data))
  await assert.rejects(desk.change({id:old.id,enabled:true},data))
  await assert.rejects(desk.change({id:'unknown',enabled:true,env:'abc'},data))
  await desk.change({id:other.id,enabled:true},data)
  await desk.change({dismiss:true},data)
  await desk.save()
  const fresh=create()
  await fresh.ready
  assert.equal(fresh.view(data).offer,false)
  assert.deepEqual(fresh.sources().map(d=>d.env),['local','abc'])
  await fresh.change({id:other.id,enabled:false},data)
  assert.deepEqual(fresh.sources().map(d=>d.env),['local'])
  await fresh.change({headers:true},data)
  assert.equal(fresh.headers(),true)
  await fresh.change({reset:true},data)
  assert.equal(fresh.headers(),false)
  assert.equal(fresh.view(data).changed,false)
  assert.equal(fresh.view(data).offer,false)
  assert.equal(await probe('x',async()=>({runtime:{appVersion:'1.4.314',reachable:true}})),'old')
  assert.equal(await probe('x',async()=>({runtime:{appVersion:'1.4.318',reachable:true}})),'online')
  assert.equal(await probe('x',async()=>{throw Error()}),'offline')
  assert.equal((await paired(async()=>({environments:[{id:'a',name:'a'},{id:'b',name:'b',pairedDeviceId:'c'}]}))).length,1)
})
