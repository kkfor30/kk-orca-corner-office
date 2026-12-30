import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from '../assets/vendor/three.mjs'
import { signature, performance, beat, peak, duration } from '../src/signature-emotes.mjs'
import { moveLabel } from '../src/signature-styles.mjs'
import { summoning } from '../src/summoning.mjs'
import { standActions, standAction, standDuration, lineup, plinth } from '../src/bay-stand.mjs'

const manifest=JSON.parse(readFileSync(new URL('../casts/manifest.json',import.meta.url)))
const models=manifest.models.filter(m=>!m.junior)
function rig(){
  const body=new T.Group()
  body.position.set(.3,.7,-.1);body.scale.set(1.2,1.23,.93);body.rotation.set(.1,6.7,-.05)
  for(const name of ['PawR','PawL','Face','FootL','FootR','Tail']){
    const joint=new T.Group()
    joint.name=name;joint.rotation.x=.18;joint.rotateY(.37);body.add(joint)
  }
  return body
}
const state=body=>[body,...body.children].map(j=>[j.position.toArray(),j.rotation.toArray(),j.quaternion.toArray(),j.scale.toArray()])

const styles=models.map(m=>signature(m,manifest.skills[m.id]))
const names=new Set(styles.map(s=>s.routine))

test('49 leads cover ten distinct full-body trajectories with a held crest',()=>{
  assert.equal(styles.length,49)
  assert.ok(styles.every(style=>style.explicit))
  assert.equal(names.size,10)
  const labels=models.map(m=>moveLabel(m,manifest.skills[m.id]))
  for(const lang of [0,1]){
    assert.ok(labels.every(pair=>pair[lang].trim()))
    assert.equal(new Set(labels.map(pair=>pair[lang])).size,10)
  }
  assert.equal(new Set(styles.map(s=>JSON.stringify(s))).size,49)
  assert.ok(duration>=3.2&&duration<=3.8)
  assert.ok(peak[1]-peak[0]>=.45&&peak[1]-peak[0]<=.6)
  const paths=new Set()
  for(const name of names){
    const frames=Array.from({length:72},(_,i)=>beat(i*.05,name))
    assert.ok(frames.some(p=>p.rise>.05||p.step>.05),name)
    assert.ok(frames.some(p=>Math.abs(p.stretch-1)>.06),name)
    assert.ok(frames.some(p=>Math.max(Math.abs(p.pitch),Math.abs(p.roll),Math.abs(p.turn))>.1),name)
    paths.add(JSON.stringify(frames.map(p=>[p.rise,p.step,p.pitch,p.turn,p.roll,p.flip,p.stretch])))
    assert.deepEqual(beat(peak[0],name),beat(peak[1],name))
  }
  assert.equal(paths.size,10)
  assert.equal(beat(2.15,'backflip-star').flip,-2*Math.PI)
  assert.equal(beat(2.15,'whirlwind-spark').turn,4*Math.PI)
  assert.ok(beat(1,'radar-crouch').stretch<.65)
  assert.ok(beat(2.15,'hammer-shock').pitch>.9)
  assert.ok(beat(2.15,'flag-charge').step>.3)
  assert.ok(beat(2.15,'levitate-halo').rise>.4)
  assert.ok(beat(.75,'spotlight-pose').turn>0&&beat(2,'spotlight-pose').turn<0)
  const jumps=[.48,1.19,2.15].map(t=>beat(t,'bounce-juggle').rise)
  assert.ok(jumps[0]>.25&&jumps[0]<jumps[1]&&jumps[1]<jumps[2])
  for(const t of [.8,1.57])assert.equal(beat(t,'bounce-juggle').rise,0)
})

test('all routines restore every transform and release each layer once on expiry or interruption',t=>{
  let max=0,draws=0
  for(const style of styles)for(const office of [false,true]){
    const body=rig(),scene=new T.Scene(),base=new T.Vector3()
    const before=state(body),fx=performance(scene,body,style,office)
    const [root]=scene.children,resources=new Set()
    let triangles=0,released=0
    for(const mesh of root.children){
      triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
      resources.add(mesh.geometry);resources.add(mesh.material)
      assert.equal(mesh.material.forceSinglePass,true)
      assert.equal(mesh.material.side,2)
    }
    for(const resource of resources)resource.addEventListener('dispose',()=>released++)
    assert.ok(triangles>0&&triangles<=1500,style.routine)
    assert.ok(root.children.length<=5)
    max=Math.max(max,triangles);draws=Math.max(draws,root.children.length)
    const changed=new Set()
    for(const time of [.51,1.26,1.75,...peak]){
      fx.frame(time,base,2,.4)
      state(body).forEach((pose,i)=>{if(JSON.stringify(pose)!==JSON.stringify(before[i]))changed.add(i)})
    }
    for(const i of [0,1,2,3,4,5])assert.ok(changed.has(i),style.routine+' joint '+i)
    const held=state(body)
    fx.frame(peak[0],base,2,.4)
    assert.deepEqual(state(body),held)
    fx.restore();assert.deepEqual(state(body),before)
    fx.frame(1.3,base,2,.4)
    if(office)fx.dispose()
    else fx.frame(duration,base,2,.4)
    fx.dispose()
    assert.deepEqual(state(body),before)
    assert.equal(scene.children.length,0)
    assert.equal(released,resources.size)
  }
  t.diagnostic('maxTriangles='+max+' maxDraws='+draws)
})

test('external models and skills override only known routines and valid colors',()=>{
  for(const spec of [undefined,null,{id:'constructor'},{id:'__proto__',color:17},{rig:'buddy',emote:{routine:'missing'}}]){
    const style=signature(spec)
    assert.equal(style.explicit,false)
    assert.ok(names.has(style.routine))
    assert.match(style.color,/^#[a-f0-9]{6}$/i)
    performance(new T.Scene(),rig(),style).dispose()
  }
  const custom={id:'guest',color:'#abc123',emote:{routine:'flag-charge'}}
  assert.equal(signature(custom).color,custom.color)
  assert.equal(signature(custom).routine,'flag-charge')
  const override=signature(custom,{emote:{routine:'zen-orbit',color:'#123456'}})
  assert.equal(override.routine,'zen-orbit')
  assert.equal(override.color,'#123456')
  assert.equal(signature(models[0],manifest.skills[models[0].id]).color,manifest.skills[models[0].id].stage.ink)
})

test('simultaneous signatures share GPU resources until the last interruption',()=>{
  const scene=new T.Scene(),style=signature(models[0])
  const a=performance(scene,rig(),style),b=performance(scene,rig(),style)
  const [one,two]=scene.children.map(root=>root.children[0])
  let released=0
  for(const key of ['geometry','material']){
    assert.equal(one[key],two[key])
    one[key].addEventListener('dispose',()=>released++)
  }
  a.dispose();assert.equal(released,0)
  b.dispose();b.dispose()
  assert.equal(released,2)
  assert.equal(scene.children.length,0)
})

test('office preview restores rig on cancellation, replacement and expiry without a helper',async()=>{
  const scene=new T.Scene(),calls=summoning(scene,manifest),body=rig(),initial=state(body)
  const a={mesh:{body,height:2},p:{model:models[0]},anchor:new T.Group(),base:{yaw:-1}}
  let done=0
  for(const event of ['cancel','replace','expire','pause','mesh']){
    await calls.preview(a,null,()=>done++)
    calls.before(1,[a]);calls.before(2.7,[a]);calls.after(2.7,.016,.5)
    assert.notDeepEqual(state(body),initial)
    if(event==='pause'){a.p.paused=true;calls.before(3,[a]);a.p.paused=false}
    else if(event==='mesh'){a.mesh={body:rig(),height:2};calls.before(3,[a]);a.mesh={body,height:2}}
    else if(event==='expire')calls.before(5,[a])
    else{
      if(event==='replace')await calls.preview(a,null,()=>done++)
      calls.cancel()
    }
    assert.deepEqual(state(body),initial)
    assert.equal(scene.children.length,0)
    assert.equal(calls.active,false)
    assert.equal(a.demonstrating,undefined)
  }
  assert.equal(done,6)
})

test('stand switches five modes in still mode, including legacy aliases',async()=>{
  assert.deepEqual(standActions,['emote','work','dispatch','ask','celebrate'])
  assert.deepEqual(['','skill','reply','pass','done'].map(standAction),['emote','emote','work','dispatch','celebrate'])
  assert.equal(standDuration,duration)
  const casts=lineup(manifest)
  assert.ok(models.every(m=>casts[m.id]))
  const key=Object.keys(casts).find(k=>casts[k].token)
  const ctx=new Proxy({createRadialGradient:gradient,createLinearGradient:gradient},{get:(o,k)=>o[k]??(()=>{})})
  function gradient(){return {addColorStop(){}}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try{
    const phases=[],renderer={shadowMap:{},render(){}}
    const stand=plinth(renderer,{},manifest,casts,()=>{},(_k,_t,p)=>phases.push(p),()=>true)
    assert.ok(await stand.open(key))
    const scene=stand.state.env.scene,count=scene.children.length-1
    for(const mode of standActions){
      stand.action(mode);stand.tick(.2,800,650)
      assert.ok(stand.paused&&stand.time===peak[0])
      assert.equal(scene.children.length,count)
    }
    assert.deepEqual(phases,standActions)
    stand.close()
    assert.equal(stand.active,false)
  }finally{delete globalThis.document}
})
