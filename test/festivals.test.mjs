import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from '../assets/vendor/three.mjs'
import { moment } from '../src/calendar.mjs'
import { countdown, evening } from '../src/bay-eve.mjs'
import { festivalSky } from '../src/bay-fireworks.mjs'
import { audience } from '../src/bay-watch.mjs'
import { places, setPorchFestival } from '../src/whereabouts.mjs'

test('porch follows the current show and language, including a reset', t => {
  const document = { documentElement: { lang: 'zh' } }
  globalThis.document = document
  t.after(() => {
    delete globalThis.document
    setPorchFestival(null)
  })
  for (const [fest, zh, en] of [
    ['newyear', '看跨年烟花', 'Watching fireworks'],
    ['christmas', '看极光雪橇', 'Watching the sleigh'],
    ['halloween', '看幽灵帆船', 'Watching the ghost ship'],
    ['cny', '看舞龙游海', 'Watching the dragon'],
    [null, '在门口看演出', 'Watching the show'],
  ]) {
    setPorchFestival(fest)
    document.documentElement.lang = 'zh'
    assert.equal(places.porch, zh)
    document.documentElement.lang = 'en'
    assert.equal(places.porch, en)
  }
})

test('replay holds each numeral a full second and welcomes the calendar year across midnight', () => {
  const state = { replay: true }
  const from = +new Date(2026, 11, 30, 22)
  const at = ms => evening(state, new Date(from + ms), false).at
  for (let i = 0; i < 5; i++) {
    assert.equal(countdown(at(i * 1000)), 5 - i)
    assert.equal(countdown(at(i * 1000 + 999)), 5 - i)
  }
  assert.equal(at(5000), 0)
  assert.equal(countdown(at(5000)), 0)
  assert.equal(moment({}, new Date(from)).year, 2027)
  assert.equal(moment({}, new Date(2027, 0, 1)).year, 2027)
  assert.equal(moment({}, new Date(2027, 11, 31)).year, 2028)
  const edge = new Date(2028, 0, 1)
  assert.equal(countdown(evening(state, new Date(+edge - 100), false).at), 1)
  assert.equal(evening(state, edge, false).at, 0)
  assert.equal(countdown(evening(state, edge, true).at), 0)
})

test('stopping a queued New Year replay leaves the first visit unseen until play', () => {
  const day = new Date(2027, 0, 1, 12), state = { stoppedOn: day }
  const seen = []
  const storage = { getItem: () => null, setItem: (_, year) => seen.push(year) }
  assert.equal(evening(state, day, false, storage).start, undefined)
  assert.deepEqual(seen, [])
  state.replay = true
  assert.equal(evening(state, day, false, storage).at, -5)
  assert.deepEqual(seen, ['2027'])
  const previous = { stoppedOn: new Date(2026, 11, 31, 21) }
  assert.equal(evening(previous, day, false, storage).at, -1.8)
})

test('sky accepts four simultaneous salutes, frees slots, and releases its only draw batch', () => {
  const room = {
    world: new T.Group(), townMaterials: [],
    town: { homes: [], anchors: { clock: new T.Group(), float: new T.Group() } },
    station: { sea: 0, shore: { whale: { body: { visible: true } } } },
  }
  const sky = festivalSky(room, { width: 20, depth: 12 })
  const camera = new T.OrthographicCamera(-20, 20, 15, -15)
  const paint = (at, still = false) => sky.paint(camera, 1200, 900, 1, at,
    { watch: true, length: 40, year: 2027, digit: countdown(at), still }, new Map(), { windows: 1 })
  const mesh = room.world.children[0]
  let released = 0
  for (const resource of [mesh.geometry, mesh.material])
    resource.addEventListener('dispose', () => released++)
  paint(-3)
  assert.equal(sky.launch(200, 10), false)
  assert.equal(sky.launch(200, 600), false)
  for (let i = 0; i < 4; i++) assert.equal(sky.launch(200, 180), true)
  assert.equal(sky.launch(200, 180), false)
  paint(-2)
  assert.equal(sky.launch(200, 180), false)
  paint(1.4)
  assert.ok(mesh.geometry.instanceCount > 0)
  assert.equal(sky.launch(200, 180), true)
  paint(1.5, true)
  assert.equal(sky.launch(200, 180), false)
  assert.equal(room.world.children.length, 1)
  sky.dispose()
  assert.equal(released, 2)
  assert.equal(room.world.children.length, 0)
  assert.equal(room.townMaterials.length, 0)
  assert.equal(sky.launch(200, 180), false)
})

test('each show has its own audience timing, a single speaker, and silent static poses', () => {
  for (const [fest, at, pose, line] of [
    ['newyear', .45, 'cheer', '新年快乐！'],
    ['christmas', 18.6, 'cheer', '收到礼物！'],
    ['halloween', 18.4, 'raise', '哇幽灵船！'],
    ['cny', 19.6, 'cheer', '接好运！'],
  ]) {
    const crowd = audience({ width: 14, depth: 10, stairs: { x: 0 }, edge: 2 }, () => false, fest)
    const actors = [0, 1].map(x => ({
      p: { kind: 'bot' }, base: { floor: 0 }, mesh: {}, boss: 0, at: {}, phase: 'settled',
      x, anchor: new T.Group(), speech: { style: {} },
    }))
    const director = {
      holders: new Map(),
      send(a, spot) { a.at = spot; return true },
      settle(a, spot) { a.at = spot },
    }
    function play(at, still = false) {
      const cue = { watch: true, at, still, length: 30, year: 2027 }
      crowd.pose(actors, director, { hit: () => false }, 1, cue)
      for (const a of actors) a.anchor.position.set(0, 0, 0)
      crowd.react(cue)
    }
    play(-.1)
    play(at)
    assert.equal(actors[0].cue.stand, pose)
    assert.deepEqual(actors.map(a => a.line).filter(Boolean), [line])
    if (fest === 'newyear') {
      assert.ok(actors.every(a => a.anchor.position.y > .9))
      play(2.5)
      assert.deepEqual(actors.map(a => a.line).filter(Boolean), ['2027 冲！'])
    }
    play(at, true)
    assert.ok(actors.every(a => !a.line && !a.speech.style.translate))
    crowd.dismiss(director)
    assert.ok(actors.every(a => !a.called && !a.cue && a.at === a.base))
  }
})
