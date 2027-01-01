import assert from 'node:assert/strict'
import test from 'node:test'
import { gathering } from '../src/bay-gather.mjs'
import { bayDock } from '../src/bay-dock.mjs'
import { interactions } from '../src/bay-dialogue.mjs'
import { house } from '../src/house.mjs'
import { floorPlan, navigator } from '../src/plan.mjs'

function scene(t, count = 6) {
  const nodes = {}, camera = [], notices = []
  const element = () => {
    const children = {}
    return {
      dataset: {}, append() {}, remove() {}, setAttribute() {},
      querySelector(key) { return children[key] ??= element() },
    }
  }
  globalThis.document = {
    documentElement: { lang: 'zh' }, createElement: element, createElementNS: element,
    body: { append(node) { nodes[node.id] = node } }, querySelector() { return null },
  }
  const keys = {}
  globalThis.window = {
    addEventListener(key, fn) { keys[key] = fn },
    removeEventListener(key) { delete keys[key] },
  }
  const canvas = element()
  const show = gathering({ add() {} }, canvas, shot => camera.push(shot), null, () => {}, text => notices.push(text))
  const fixed = house.fixedRoles
  t.after(() => {
    show.close()
    house.fixedRoles = fixed
    delete globalThis.document
    delete globalThis.window
  })
  const plan = floorPlan(count, false, true), layout = { plan, navigation: navigator(plan) }
  const actors = plan.desks.slice(0, count).map((base, i) => ({
    p: { id: String(i), kind: 'bot' }, mesh: {}, pin: element(), phase: 'settled', base, at: base, x: base.x,
  }))
  const director = {
    holders: new Map(), redirect() {},
    settle(a, seat) { this.holders.delete(a.at); this.holders.set(seat, a); a.at = seat; a.next = null },
    send(a, seat) { this.settle(a, seat); return true },
  }
  const start = () => show.start(0, actors, layout, director)
  const tick = time => show.update(time, actors, layout, director)
  function live(ids) {
    const people = actors.map(a => a.p)
    const events = ids.map((from, i) => ({
      from, to: ids[(i + 1) % ids.length], at: Date.now() - 10 + i, kind: 'chat', topic: 'bay', id: from,
    }))
    show.feed(interactions(events, people), people)
  }
  const board = nodes['bay-board']
  const clean = () => {
    assert.equal(show.preview, false)
    assert.ok(board.hidden)
    assert.deepEqual(canvas.dataset, {})
    assert.ok(actors.every(a => !a.conversation && !a.pin.dataset.discussion && !a.pin.dataset.speaker))
  }
  return { show, actors, layout, director, camera, notices, start, tick, live, board, clean, canvas, keys, nodes }
}

test('Teamwork filters before fixed roles and fills three places in shuffled rosters', t => {
  const { actors, show, start, tick, clean, canvas } = scene(t, 5)
  house.fixedRoles = true
  const [blocked, other, a, b, c] = actors
  const flags = [
    { asks: 1 }, { private: true }, { askUnknown: true }, { lost: true }, { unknown: true },
    { status: 'unknown' }, { state: 'unknown' }, { paused: true }, { offline: true }, { kind: 'agent' },
  ]
  a.p.busy = true
  b.p.roleKey = 'atlas'
  c.p.roleKey = 'frame'
  other.leaving = true
  let seed = 7
  for (const flag of flags) {
    blocked.p = { id: '0', kind: 'bot', roleKey: 'coil', ...flag }
    for (let i = actors.length - 1; i > 0; i--) {
      const j = (seed = seed * 17 % 101) % (i + 1)
      ;[actors[i], actors[j]] = [actors[j], actors[i]]
    }
    assert.equal(start(), true)
    assert.equal(canvas.dataset.conversation, 'note')
    assert.ok(b.conversation && c.conversation)
    tick(4)
    assert.equal(canvas.dataset.conversation, 'pair')
    tick(9)
    tick(10)
    assert.equal(show.count, 3)
    assert.ok(a.conversation && !blocked.conversation && !other.conversation)
    tick(18)
    clean()
  }
})

test('ambiguous IDs and absent actors cannot fill places or erase a live huddle', t => {
  const { actors, live, tick, show, start, camera, notices } = scene(t)
  actors[2].p.id = actors[3].p.id
  actors[3].p.private = true
  actors[4].dead = true
  actors[5].transfer = {}
  live(['0', '1'])
  tick(1)
  assert.equal(actors[0].at.kind, 'huddle')
  assert.equal(start(), false)
  assert.ok(show.hasLive && !show.preview)
  assert.equal(actors[0].at.kind, 'huddle')
  assert.deepEqual(camera, [])
  assert.match(notices.at(-1), /2\s*\/\s*3/)
  actors[4].dead = false
  assert.ok(start() && show.preview && !show.hasLive)
  show.stop(true)
  tick(2)
  assert.equal(actors[1].at.kind, 'huddle')
})

test('a rejected opening cue reports failure and a later click can start', t => {
  const { start, clean, notices, camera, show } = scene(t)
  const clock = t.mock.method(Date, 'now', () => 1)
  document.documentElement.lang = 'en'
  assert.equal(start(), false)
  clean()
  assert.match(notices.at(-1), /try again/i)
  clock.mock.restore()
  assert.equal(start(), true)
  show.stop(true)
  assert.equal(camera.filter(s => s === 'save').length, camera.filter(s => s === 'restore').length)
})

test('duplicate bots count once and switching to still mode releases the walk', t => {
  const { actors, start, tick, show, clean, layout, camera } = scene(t, 4)
  actors[0].p.id = actors[1].p.id
  assert.equal(start(), true)
  show.next()
  show.next()
  assert.ok(actors[3].conversation)
  assert.equal(actors.filter(a => a.p.id === '1' && a.conversation).length, 1)
  layout.still = true
  show.stop(true)
  show.settleStatic()
  tick(9)
  clean()
  assert.equal(camera.at(-1), 'restore')
  assert.ok(actors.every(a => a.at === a.base))
  layout.still = false
  assert.equal(start(), true)
  actors[3].p.paused = true
  tick(10)
  clean()
})

test('repeat launch, skip, replay, Escape and dismissal balance camera and reservations', t => {
  const { show, actors, start, board, camera, keys, clean, canvas } = scene(t)
  document.documentElement.lang = 'en'
  const next = board.querySelector('.forward').onclick
  start()
  next()
  start()
  assert.equal(canvas.dataset.conversation, 'pair')
  next()
  next()
  assert.equal(show.count, 3)
  next()
  assert.equal(canvas.dataset.conversation, 'note')
  assert.ok(actors.every(a => a.at === a.base))
  keys.keydown({ key: 'Escape' })
  next()
  clean()
  assert.deepEqual(camera, ['save', 'pair', 'overview', 'table', 'pair', 'restore'])
  start()
  board.querySelector('.dismiss').onclick()
  clean()
  assert.equal(camera.at(-1), 'restore')
})

test('a second dock click cannot run gallery cleanup over an active demo', t => {
  const { show, nodes, start, camera, canvas } = scene(t)
  globalThis.addEventListener = globalThis.removeEventListener = () => {}
  const dock = bayDock(null, null, {}, canvas, () => {}, () => show.stop(true), start)
  t.after(() => {
    dock.destroy()
    delete globalThis.addEventListener
    delete globalThis.removeEventListener
  })
  const launch = nodes['bay-dock'].querySelector('#bay-talk').onclick
  launch()
  show.next()
  launch()
  assert.equal(canvas.dataset.conversation, 'pair')
  assert.deepEqual(camera, ['save', 'pair'])
})

test('a pending review stops a live huddle even before the next header refresh', t => {
  const { actors, live, tick, show, clean } = scene(t)
  live(['0', '1'])
  tick(1)
  assert.ok(show.hasLive)
  actors[1].p.askUnknown = true
  tick(2)
  clean()
  actors[1].p.askUnknown = false
  tick(3)
  assert.ok(show.hasLive)
  actors[0].p.private = true
  tick(4)
  clean()
})

test('a changed cast stops even between steps or while seated and releases the camera once', t => {
  const { actors, start, tick, show, camera, clean, notices } = scene(t)
  start()
  actors[2].p.askUnknown = true
  show.next()
  clean()
  actors[2].p.askUnknown = false
  start()
  show.next()
  show.next()
  show.next()
  actors[0].p.private = true
  tick(1)
  clean()
  assert.ok(actors.every(a => a.at === a.base))
  actors[0].p.private = false
  start()
  actors[1].leaving = true
  tick(2)
  clean()
  assert.equal(camera.filter(s => s === 'restore').length, 3)
  assert.equal(notices.length, 3)
})

test('live updates wait for demo exit, then use only the latest group and release it on pause', t => {
  const { actors, live, tick, show, start, layout, keys, clean } = scene(t)
  live(['0', '1', '2'])
  tick(1)
  assert.equal(show.count, 3)
  start()
  live(['3', '4'])
  tick(2)
  assert.ok(show.preview && !show.hasLive && !actors[3].conversation)
  show.stop(true)
  tick(3)
  assert.equal(actors[3].at.kind, 'huddle')
  assert.equal(actors[0].at, actors[0].base)
  layout.still = true
  show.settleStatic()
  tick(4)
  assert.ok(actors.every(a => a.at === a.base))
  layout.still = false
  tick(5)
  assert.equal(actors[3].at.kind, 'huddle')
  keys.keydown({ key: 'Escape' })
  tick(6)
  clean()
})

test('a live table fills visible seats before applying the six-person limit', t => {
  const { actors, live, tick, show } = scene(t, 8)
  live(actors.map(a => a.p.id))
  actors[0].leaving = true
  actors[1].mesh = null
  tick(1)
  assert.equal(show.count, 6)
  assert.ok(actors.slice(2).every(a => a.at.kind === 'table'))
})

test('residents can be recalled and losing a seat during recall does not stall the walk', t => {
  const { show, actors, start, tick, director } = scene(t, 3)
  Object.assign(actors[2], { outside: true, inside: true, visit: 'sleep' })
  assert.ok(start())
  show.next()
  show.next()
  // Returning from town settles the actor at the desk after the first send.
  Object.assign(actors[2], { outside: false, inside: false, visit: '' })
  director.settle(actors[2], actors[2].base)
  tick(1)
  tick(2)
  assert.equal(show.count, 3)
})

test('filtered demo preflight counts distinct available bots before borrowing the view', t => {
  const { show, actors, layout, director, live, tick, camera } = scene(t, 4)
  const people = actors.map(a => a.p)
  actors[2].p.askUnknown = true
  actors[3].p.kind = 'agent'
  live(['0','1'])
  tick(1)
  let cleanups = 0
  const launch = () => show.start(2, actors, layout, director, () => cleanups++)
  assert.equal(show.canStart([...people, people[0]]), false)
  assert.equal(launch(), false)
  assert.equal(cleanups, 0)
  assert.ok(show.hasLive)
  assert.deepEqual(camera, [])
  actors[2].p.askUnknown = false
  assert.equal(show.canStart(people), true)
  assert.ok(launch())
  assert.equal(cleanups, 1)
})

test('Escape belongs to the foreground surface before a live huddle or demo', t => {
  const { show, live, tick, start, keys, clean } = scene(t)
  for (const preview of [false, true]) {
    if (preview) start()
    else { live(['0', '1']); tick(1) }
    const active = () => preview ? show.preview : show.hasLive
    for (const flag of [{ isComposing: true }, { keyCode: 229 }, { defaultPrevented: true }, { repeat: true }]) {
      keys.keydown({ key: 'Escape', ...flag })
      assert.ok(active(), JSON.stringify(flag))
    }
    for (const layer of ['dialog[open]', '#quick', '#card', '#drawer', '#slip', '#menu',
      '.desk-chat', '.house-call', '#skill-preview', '#plinth', '#loadcard', '.spyglass']) {
      document.querySelector = selector => selector.includes(layer) ? {} : null
      keys.keydown({ key: 'Escape' })
      assert.ok(active(), layer)
    }
    document.querySelector = () => null
    keys.keydown({ key: 'Escape' })
    clean()
  }
})

test('closing mid-demo releases the camera, seats and keyboard handler', t => {
  const { show, start, keys, camera, actors, clean } = scene(t)
  start()
  show.next()
  show.next()
  show.close()
  clean()
  assert.equal(keys.keydown, undefined)
  assert.equal(camera.at(-1), 'restore')
  assert.ok(actors.every(a => a.at === a.base))
})
