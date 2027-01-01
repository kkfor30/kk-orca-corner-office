import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group } from '../assets/vendor/three.mjs'
import { play } from '../src/bay-fest-play.mjs'

function performance(state) {
  const view = { x: 0, z: 0, yaw: -.035, pitch: .5, zoom: 1 }
  const stage = {
    view, goal: { ...view }, theme: { festival: 'christmas' },
    plan: { studio: true, width: 24, depth: 22 },
    room: { world: new Group(), station: { sea: 0 } },
  }
  const designer = {
    async show() {
      return { createShow() {
        const root = new Group()
        return { root, dispose: () => root.removeFromParent() }
      } }
    },
  }
  const show = play(designer, () => {}, stage, state, () => false, () => {})
  const tick = changing => show.before(0, false, view, stage.goal, { scale: 28 }, 1280, 720, false, false, changing)
  return { show, tick, ...stage }
}

test('a departing show returns its camera goal unless a gesture took over', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(2026, 11, 23, 14) })
  for (const gesture of [false, true]) {
    const { view, goal, tick, show, room } = performance({ replay: true })
    const initial = { ...goal }
    tick()
    await Promise.resolve()
    tick()
    t.mock.timers.tick(8000)
    tick(true)
    assert.notDeepEqual(goal, initial)
    if (gesture) {
      show.stopCamera()
      view.zoom = goal.zoom = 1.3
    }
    show.dismiss()
    assert.deepEqual(goal, gesture ? view : initial)
    assert.equal(room.world.children.length, 0)
  }
})

test('a pending replay belongs to the next room and can still be stopped', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(2026, 11, 23, 14) })
  for (const stop of [false, true]) {
    const state = { replay: true }, old = performance(state)
    old.tick(true)
    assert.equal(old.show.presenting, false)
    assert.equal(state.replay, true)
    if (stop) state.replay = false
    old.show.dismiss()
    const next = performance(state)
    next.tick()
    await Promise.resolve()
    next.tick()
    assert.equal(next.show.playing, !stop)
    assert.equal(state.replay, false)
    next.show.dismiss()
  }
})

test('a holiday reached during a time change opens once in the arriving room', t => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(2026, 11, 24, 23, 59, 59) })
  const state = {}, old = performance(state)
  old.tick()
  t.mock.timers.tick(1000)
  old.tick(true)
  assert.equal(old.show.presenting, false)
  assert.equal(old.show.clockDue(), true)
  old.show.dismiss()
  const next = performance(state)
  next.tick()
  assert.equal(next.show.presenting, true)
  next.show.dismiss()
  const again = performance(state)
  again.tick()
  assert.equal(again.show.presenting, false)
  again.show.dismiss()
})

test('stopping a queued show on its holiday also stops automatic entry without recording a view', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(2026, 11, 25, 14) })
  const state = { stoppedOn: new Date() }
  const next = performance(state)
  assert.equal(next.show.clockDue(), false)
  next.tick()
  assert.equal(next.show.presenting, false)
  assert.equal(state.festivalDays?.christmas, undefined)
  state.replay = true
  next.tick()
  await Promise.resolve()
  next.tick()
  assert.ok(next.show.playing)
  next.show.dismiss()
})

test('a stop on the previous day leaves the holiday opening intact', t => {
  t.mock.timers.enable({ apis: ['Date'], now: +new Date(2026, 11, 24, 23, 59, 59) })
  const state = { stoppedOn: new Date() }
  const next = performance(state)
  next.tick()
  assert.equal(next.show.presenting, false)
  t.mock.timers.tick(1000)
  assert.equal(next.show.clockDue(), true)
  next.tick()
  assert.ok(next.show.presenting)
  next.show.dismiss()
})
