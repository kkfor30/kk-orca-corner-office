import test from 'node:test'
import assert from 'node:assert/strict'
import { commutes } from '../src/commute.mjs'
import { floorPlan, floorY, navigator, RISE } from '../src/plan.mjs'
import { unknown } from '../src/presence.mjs'
import { minute, observations, stops, whereabouts } from '../src/whereabouts.mjs'

const now = Date.now()
const bot = (id, minutes) => ({
  id, name: id, kind: 'bot', model: { id }, idleSince: now - minutes * minute, asks: 0,
})
const sleep = bot('pilot', 300)
const gaps = [unknown(sleep), { ...sleep, askUnknown: true, idleSince: null }]

// Use the real two-floor navigator and commute loop. Only the scene and desk signs are stubs.
function scene(t, person, festival) {
  const element = () => ({ append() {}, setAttribute() {}, classList: { toggle() {} }, remove() {} })
  globalThis.document = { createElement: element, documentElement: { lang: 'en' } }
  t.after(() => { delete globalThis.document })
  const plan = floorPlan(12, true, true)
  const base = plan.desks.find(d => d.floor === 1)
  const a = {
    p: person, base, at: base, phase: 'settled', ...base,
    pin: { dataset: {} }, anchor: { scale: { setScalar() {} } },
  }
  const crew = new Map([[person.id, a]])
  const { x, z } = plan.door
  const threshold = [x + 6, floorY, z]
  const house = { id: person.id, threshold, window: threshold, yaw: 0, route: [threshold, [x, floorY, z]] }
  const town = { walks: { homes: [house], stops: [] }, setWindow(id, value) { house.override = value } }
  let settles = 0
  const trips = commutes(element())
  trips.setup(town, plan, navigator(plan), {
    settle(actor, seat) { settles++; Object.assign(actor, seat) },
  }, { phase: festival ? 'night' : 'day', dark: !!festival, festival })
  t.after(() => trips.reset(crew.values()))
  function frame(p, watch = false) {
    if (p) {
      a.p = p
      trips.sync([p], crew)
    }
    trips.tick([a.p], crew, 0, 0.05, false, watch)
    return settles
  }
  frame(person, !!festival)
  return { a, frame, trips }
}

for (const [place, restricted] of [['sleep', false], ['sleep', true], ['tv', true]]) {
  test(`${place} stays put through missed polls and recovery (private=${restricted})`, t => {
    const p = { ...bot('pilot', place === 'tv' ? 90 : 300), private: restricted }
    const { a, frame } = scene(t, p)
    const missing = { ...p, idleSince: null, askUnknown: true }
    for (const row of [unknown(p), p, missing, unknown(missing), missing, p]) {
      if (row !== p) a.house.override = null // town.sync clears window state
      assert.equal(frame(row), 1)
      if (row === p) assert.equal(a.house.override, place === 'tv' ? 'tv' : 'dark')
      assert.equal(a.visit, place)
      assert.equal(a.pin.dataset.visit, place)
      assert.ok(a.inside && !a.road)
    }
  })
}

test('a missed poll on the stairs keeps the original journey until arrival', t => {
  const { a, frame } = scene(t, bot('pilot', 0))
  frame(sleep)
  const road = a.road
  for (let i = 0; i < 120 && a.y === RISE; i++) frame()
  assert.ok(a.y > 0 && a.y < RISE)
  for (const row of [...gaps, sleep]) {
    const before = a.y
    assert.equal(frame(row), 1)
    assert.equal(a.road, road)
    assert.ok(a.y < before)
  }
  for (let i = 0; i < 125 && a.road; i++) frame()
  assert.ok(a.inside && !a.road)
  assert.equal(a.visit, 'sleep')
  assert.equal(frame(sleep), 2)
})

test('work starts the return immediately and confirmed alerts settle at once', t => {
  const { a, frame } = scene(t, sleep)
  frame(gaps[0])
  frame({ ...sleep, busy: true })
  assert.equal(a.road?.target, 'office')
  assert.ok(!a.inside && a.distance > 0)
  for (const status of [{ asks: 1 }, { offline: true }, { lost: true }, { waitingHelpers: 1 }, { failed: true }]) {
    frame(sleep)
    for (let i = 0; i < 125 && a.road; i++) frame()
    assert.ok(a.inside)
    frame({ ...gaps[1], ...status })
    assert.ok(!a.outside && !a.road)
    assert.equal(a.y, RISE)
  }
})

test('a held seat survives reordering and is released on real work', () => {
  const residents = stops.map(id => bot(id, 15))
  const extra = bot('new', 15)
  let previous = whereabouts(residents, { now })
  for (const row of [unknown(residents[0]), { ...residents[0], askUnknown: true }, residents[0]]) {
    previous = whereabouts([extra, row, ...residents.slice(1)], { now, previous })
    assert.deepEqual(residents.map(p => previous.get(p.id).where), stops)
    assert.equal(previous.get(extra.id).why, 'full')
  }
  const next = whereabouts([extra, { ...unknown(residents[0]), busy: true }], { now, previous })
  assert.equal(next.get(extra.id).where, stops[0])
  assert.equal(next.get(stops[0]).where, 'office')
})

test('cold starts, roll call cooldown and confirmed duty override uncertainty', () => {
  const previous = whereabouts([sleep], { now })
  for (const row of gaps) {
    assert.equal(whereabouts([row], { now }).get(row.id).where, 'office')
    assert.equal(whereabouts([row], { now, previous, stayUntil: now + 1 }).get(row.id).where, 'office')
    for (const status of [{ busy: true }, { asks: 1 }, { waiting: true }, { waitingHelpers: 1 },
      { offline: true }, { lost: true }, { failed: true }]) {
      assert.equal(whereabouts([{ ...row, ...status }], { now, previous }).get(row.id).where, 'office')
    }
    assert.equal(whereabouts([{ ...row, paused: true }], { now, previous }).get(row.id).where, 'paused')
  }
})

test('a fresh observed idle clock does not recall a resident after a feed gap', () => {
  const observe = observations()
  let previous = whereabouts([sleep], { now })
  for (const row of [gaps[0], sleep, sleep]) {
    const people = observe([row], now)
    previous = whereabouts(people, { now, previous })
    assert.equal(previous.get(row.id).where, 'sleep')
  }
})

test('a conversation and roll call override a held destination', t => {
  const { a, frame, trips } = scene(t, sleep)
  a.conversation = {}
  frame(gaps[0])
  assert.ok(!a.outside)
  a.conversation = null
  frame(gaps[1])
  assert.ok(!a.outside)
  frame(sleep)
  assert.equal(a.road?.target, 'sleep')
  trips.gather(() => {})
  frame(gaps[0])
  assert.equal(a.road?.target, 'office')
})

for (const festival of ['newyear', 'christmas', 'halloween', 'cny']) {
  test(`${festival} audience stays through a missed poll but answers a summons`, t => {
    const { a, frame } = scene(t, sleep, festival)
    assert.equal(a.visit, 'porch')
    frame(gaps[1], true)
    assert.equal(a.porch, 1)
    a.called = true
    frame(gaps[0], true)
    assert.equal(a.road?.target, 'office')
  })
}
