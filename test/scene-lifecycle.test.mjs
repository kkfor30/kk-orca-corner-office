import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../assets/vendor/three.mjs'
import { cloneLiveMaterial, layered, shared } from '../src/still.mjs'
import { answerAtWindow } from '../src/bay-knock.mjs'
import { performance as emote, signature } from '../src/signature-emotes.mjs'
import { officeAngle, officeFrame, choosePlan } from '../src/panel-shape.mjs'
import { leapSite, leapView } from '../src/perks/celebration.mjs'
import { fitChair, exitOf } from '../src/plan.mjs'
import { tideHeight } from '../src/bay-environment.mjs'
import { zoned } from '../src/house.mjs'

test('a single redraw prepares a late prop inside the live scan interval', () => {
  const scene = new T.Scene()
  const renderer = { shadowMap: {}, domElement: {}, render() {} }
  const layers = layered(renderer, scene, { layers: {} }, { shadow: { mapSize: { x: 64 } } })
  layers.draw(false, false, 100)
  const prop = new T.Mesh()
  scene.add(prop)
  const original = prop.material.onBeforeCompile
  layers.draw(false, false, 110)
  assert.equal(prop.material.onBeforeCompile, original)
  layers.draw(false, false, 120, null, false, true)
  const shader = { uniforms: {}, fragmentShader: 'void main() {}' }
  prop.material.onBeforeCompile(shader)
  assert.ok(shader.uniforms.houseDeep)
  layers.dispose()
})

test('scenery twins and clipped clones keep the source shader and just one depth pass', () => {
  const scene = new T.Scene(), world = new T.Group(), room = new T.Group()
  scene.add(world)
  world.add(room)
  const material = new T.MeshStandardMaterial()
  material.onBeforeCompile = function (shader) { shader.uniforms.tint = this.color }
  material.customProgramCacheKey = () => 'tinted'
  const layers = layered({shadowMap: {}}, scene, {}, {shadow: {mapSize: {x: 64}}})
  const fixed = new T.Mesh(new T.BoxGeometry(), material)
  const live = new T.Mesh(fixed.geometry, material)
  room.add(fixed)
  scene.add(live)
  layers.sort(room)
  layers.prepare(scene)
  assert.notEqual(live.material, material)
  const mirror = cloneLiveMaterial(live.material)
  const chair = shared(mirror)
  for (const copy of [mirror, chair]) {
    const surface = new T.Mesh(fixed.geometry, copy)
    layers.prepare(surface)
    layers.prepare(surface)
    const shader = {uniforms: {}, fragmentShader: '#include <shadowmap_pars_fragment>\nvoid main() {}'}
    copy.onBeforeCompile(shader)
    assert.equal(shader.uniforms.tint, copy.color)
    assert.equal(shader.fragmentShader.match(/uniform highp sampler2D houseDeep;/g).length, 1)
    assert.equal(!!shader.uniforms.livingMap, copy === chair)
    assert.match(copy.customProgramCacheKey(), /tinted/)
    copy.dispose()
  }
  let released = 0
  live.material.addEventListener('dispose', () => released++)
  material.dispose()
  material.dispose()
  assert.equal(released, 1)
  layers.dispose()
  assert.ok(!scene.children.some(node => node.userData.page))
  fixed.geometry.dispose()
})

// Small rigid skinned triangle. Deliberately keep the low-detail object
// separate so restoring only the full model is observable.
function actor() {
  const scene = new T.Scene(), anchor = new T.Group(), body = new T.Group()
  scene.add(anchor)
  anchor.add(body)
  const full = new T.BufferGeometry()
  full.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.15, 0, .5, -.15, 0, 0, .7, 0]), 3))
  full.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(12), 4))
  full.setAttribute('skinWeight', new T.BufferAttribute(new Float32Array([1,0,0,0,1,0,0,0,1,0,0,0]), 4))
  full.setIndex([0,1,2])
  const low = new T.BufferGeometry()
  const skin = new T.Mesh(low, new T.MeshStandardMaterial())
  skin.castShadow = skin.isSkinnedMesh = true
  skin.bindMatrix = new T.Matrix4()
  // Attached skins invert their updated world transform before skinning.
  const inverse = new T.Matrix4()
  Object.defineProperty(skin, 'bindMatrixInverse', {get: () => inverse.copy(skin.matrixWorld).invert()})
  skin.skeleton = {bones: [skin], boneInverses: [new T.Matrix4()]}
  body.add(skin)
  const mesh = {body, height: 2, restHeight: 2, detail() { skin.geometry = full }, tick() {}}
  const resident = {mesh, anchor, blob: {visible: false}, inside: true, p: {model: {}}}
  return {scene, resident, skin, full, low, anchor, body}
}

test('closing a window after a change of outfit releases the crop and restores the shared anchor', () => {
  const {scene, resident, skin, full, low, anchor, body} = actor()
  const home = {window: [1, 2, 3], yaw: .38, lights: [new T.Matrix4()]}
  anchor.scale.setScalar(.7)
  anchor.position.set(-1, .3, 1)
  anchor.rotation.set(0, .8, 0, 'YXZ')
  const at = anchor.position.clone(), q = anchor.quaternion.clone()
  const original = skin.material, before = scene.onBeforeRender, after = scene.onAfterRender
  let released = 0
  const call = answerAtWindow(home, resident, true)
  assert.equal(call.tick(true), 'wave')
  const crop = skin.geometry
  assert.equal(crop.attributes.position, full.attributes.position)
  assert.equal(skin.material.clippingPlanes.length, 1)
  assert.notEqual(skin.material, original)
  crop.addEventListener('dispose', () => released++)
  skin.material.addEventListener('dispose', () => released++)
  resident.mesh = {body: new T.Group()}
  assert.equal(call.tick(false), '')
  call.close()
  call.close()
  assert.equal(released, 2)
  assert.equal(skin.geometry, low)
  assert.equal(skin.material, original)
  assert.ok(skin.castShadow)
  assert.equal(scene.onBeforeRender, before)
  assert.equal(scene.onAfterRender, after)
  assert.ok(!scene.getObjectByName('bay.open-window'))
  assert.ok(!anchor.visible && anchor.position.equals(at) && anchor.quaternion.equals(q))
  assert.equal(anchor.scale.x, .7)
  assert.equal(body.scale.x, 1)
  assert.equal(full.attributes.position.count, 3)
})

test('tilts and rolls keep the lowest skinned point on or above the stand and restore the pose', () => {
  const {scene, body, full, skin} = actor()
  skin.geometry = full
  body.position.set(-.32, .002, 0)
  body.rotation.set(0, Math.PI*2, 0, 'YXZ')
  const rotation = body.rotation.clone()
  const rest = body.position.clone()
  for (const style of [signature({id:'wild-polar'}), {prop:'work',color:'#00abab',move:'lift'}]) {
    const fx = emote(scene, body, style)
    for (const t of [.23, .71, 1.27, 2.34, 3.35]) {
      fx.frame(t, body.position, 1, 0)
      body.updateMatrixWorld(true)
      for (let i = 0; i < 3; i++) {
        const v = new T.Vector3().fromBufferAttribute(full.attributes.position, i).applyMatrix4(skin.matrixWorld)
        assert.ok(v.y >= rest.y - 1e-6, String(v.y))
      }
    }
    fx.dispose()
    assert.ok(body.position.equals(rest))
    assert.ok(body.rotation.equals(rotation))
  }
})

test('a wide seated figure clears the desk without changing the walkable exit or screen position', () => {
  for (const sign of [-1, 1]) {
    const seat = { x: 1.6*sign, z: -2, yaw: -1.24*sign, out: 2.12*sign, floor: 0, y: 0 }
    const exit = exitOf(seat)
    const {scene, body, full, skin, anchor} = actor()
    skin.geometry = full
    // An extended wing and two feet, in the local space of the chair.
    full.attributes.position.array.set([-.32,.81,.57, .3,.4,.54, 0,1.22,.69])
    fitChair(seat, { rig: 'animal', gait: 'wings' })
    anchor.position.set(seat.chairX, 0, seat.chairZ)
    anchor.rotation.y = seat.yaw
    anchor.updateMatrixWorld(true)
    const fx = emote(scene, body, signature({id:'wild-map'}), true)
    const v = new T.Vector3()
    for (let i=0; i<90; i++) {
      fx.frame((i+.5)*.04, anchor.position, 2, -.26*sign)
      anchor.updateMatrixWorld(true)
      for (let j=0; j<3; j++) {
        v.fromBufferAttribute(full.attributes.position,j).applyMatrix4(skin.matrixWorld)
        const z = (v.x-seat.x)*Math.sin(seat.yaw)+(v.z-seat.z)*Math.cos(seat.yaw)
        if (v.y>=.77 && v.y<=.86) assert.ok(z<.32)
        if (v.y>=1.05 && v.y<=1.91) assert.ok(z<1.25)
      }
    }
    fx.dispose()
    assert.deepEqual(exitOf(seat), exit)
    fitChair(seat)
    assert.equal(seat.chairX, seat.x)
    assert.equal(seat.chairZ, seat.z)
  }
})

test('the tide settles within one idle interval and can reverse without a jump', () => {
  const low = -.6, high = .38
  const mid = tideHeight(low, high, 1.25)
  assert.ok(mid > low && mid < high)
  assert.equal(tideHeight(mid, low, 0), mid)
  for (const [from,to] of [[low,high],[high,low],[mid,low],[mid,mid+.001]]) {
    let last=from
    for(let i=1; i<=32; i++){
      const next=tideHeight(from,to,i/8)
      assert.ok(Math.abs(next-to)<=Math.abs(last-to))
      last=next
    }
    assert.equal(last,to)
  }
})

test('the orca stays on screen after zooming, orbiting and returning to every office aspect', () => {
  for (const [w,h] of [[360,620],[720,620],[1280,720],[1440,900]]) {
    const plan = choosePlan(8,true,zoned(4,4),false,w,h,'auto')
    const angle = officeAngle(plan), fit = officeFrame(plan,w,h,angle)
    const site = leapSite(plan)
    assert.ok(site.x - 3.05*site.k > plan.width/2)
    if (w >= 1280) assert.equal(site.k,1.36)
    for (const view of [
      {...angle, x:fit.x, z:fit.z, zoom:1},
      {yaw:1.45, pitch:1.06, x:-11, z:.4, zoom:7.16},
      {yaw:-.35, pitch:.36, x:0, z:10, zoom:8},
    ]) {
      const frame = {view:Object.freeze(view),scale:fit.scale*view.zoom,w,h}
      const lens = leapView(site,frame,1.6) ?? view
      const dx = site.x-lens.x, dz = site.z-lens.z
      const right = dx*Math.cos(lens.yaw)-dz*Math.sin(lens.yaw)
      const down = (dx*Math.sin(lens.yaw)+dz*Math.cos(lens.yaw))*Math.sin(lens.pitch)
      const px = fit.scale*lens.zoom
      assert.ok((Math.abs(right)+3.05*site.k)*px <= w/2-8)
      assert.ok((Math.abs(down)+4.3*site.k)*px <= h/2-52)
      assert.equal(leapView(site,frame,0),undefined)
      assert.equal(leapView(site,frame,5),undefined)
    }
  }
})
