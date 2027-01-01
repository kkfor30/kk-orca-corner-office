import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from '../assets/vendor/three.mjs'
import { lanternTurn } from '../src/lantern-turn.mjs'
import { layered } from '../src/still.mjs'

function lighthouse() {
  const world = new T.Group(), bayBeacon = new T.Group(), fan = new T.Group()
  fan.name = 'bay-beacon-fan'
  bayBeacon.userData = { baseTop: 0, radius: 1 }
  bayBeacon.position.y = 2
  bayBeacon.add(fan)
  world.add(bayBeacon)
  return { world, bayBeacon, fan, station: { festival: 'newyear' } }
}

for (const fail of [false, true]) {
  test('the lighthouse keeps the old scenery and restores the live scene on capture ' + (fail ? 'failure' : 'success'), () => {
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-8, 8, 6, -6)
    const room = lighthouse(), resident = new T.Group(), previous = {}
    scene.add(room.world, resident)
    let target = previous, snapshot, released = 0, captured
    const renderer = {
      shadowMap: {},
      getRenderTarget: () => target,
      setRenderTarget: value => { target = value },
      render() {
        snapshot = target
        snapshot.addEventListener('dispose', () => released++)
        captured = [room.world.visible, room.fan.visible, resident.visible]
        if (fail) throw new Error('Capture unavailable')
      },
    }
    const layers = layered(renderer, scene, camera, { shadow: { mapSize: { x: 64 } } })
    const mask = camera.layers.mask
    const effect = lanternTurn(layers, room, camera, { width: 960, height: 720 }, 640, 480)
    assert.deepEqual(captured, [true, false, false])
    assert.equal(target, previous)
    assert.equal(camera.layers.mask, mask)
    assert.ok(room.fan.visible && resident.visible)
    if (fail) assert.equal(effect, null)
    else {
      assert.deepEqual([snapshot.width, snapshot.height], [960, 720])
      assert.equal(snapshot.texture.colorSpace, T.SRGBColorSpace)
      assert.equal(snapshot.texture.internalFormat, 'RGBA8')
      assert.equal(snapshot.isXRRenderTarget, true)
      const { picture, depthMap } = effect.cover.material.uniforms
      assert.equal(picture.value, snapshot.texture)
      assert.ok(depthMap.value && depthMap.value === snapshot.depthTexture)
      const next = lighthouse()
      assert.ok(effect.advance(next, 0, false))
      assert.ok(effect.advance(next, 5, true))
      assert.equal(next.fan.visible, false)
      assert.equal(effect.advance(next, 7, true), false)
      effect.dispose()
      effect.dispose()
      assert.equal(next.fan.visible, true)
    }
    assert.equal(released, 1)
    layers.dispose()
  })
}
