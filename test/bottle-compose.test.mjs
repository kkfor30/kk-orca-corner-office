import assert from 'node:assert/strict'
import test from 'node:test'
import { bottleBox, pickerCaption } from '../src/bottles.mjs'
import { house } from '../src/house.mjs'
import { combine } from '../src/presence.mjs'

function mailbox(t, english = false) {
  const person = { id: 'a', host: 'bay', kind: 'bot', busy: true }
  const sent = [], notices = []
  let save, deliver, current, closed = 0
  function el(tag, textContent, className) {
    return {
      tag, textContent, className, dataset: {}, children: [], isConnected: true,
      append(...nodes) { this.children.push(...nodes) },
      replaceChildren(...nodes) { this.children = nodes },
      setAttribute() {}, toggleAttribute() {},
    }
  }
  globalThis.document = {
    documentElement: { dataset: { desktop: '1' } }, body: el('body'),
    querySelector: () => current,
  }
  const box = bottleBox({
    tr: (zh, en) => english ? en : zh, el, button: (text, onclick, cls) => Object.assign(el('button', text, cls), { onclick }),
    stage: () => null, person: id => ({ ...person, id }), shown: () => true, close: () => closed++,
    notify: text => notices.push(text),
    request: async (key, input) => {
      if (key === 'bottleContext') return new Promise(resolve => { save = resolve })
      assert.equal(key, 'bottleSend')
      sent.push(input.text)
      return new Promise(resolve => { deliver = resolve })
    },
  })
  t.after(() => { box.pause(); delete globalThis.document })
  function open(id = person.id) {
    if (current) current.isConnected = false
    current = box.compose(id)
    const [, area, , send, status] = current.children
    return { area, send, status, type(text) { area.value = text; area.oninput() } }
  }
  return {
    person, box, open, sent, notices, who: box.target(person.id), get closed() { return closed },
    saved: () => save({ version: 1 }), reply: state => deliver({ state, queued: true }),
  }
}

function observeHeading(t) {
  let resize, intersect
  const size = globalThis.ResizeObserver, visibility = globalThis.IntersectionObserver
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() {}
    disconnect() { resize = null }
  }
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersect = callback }
    observe() {}
    disconnect() { intersect = null }
  }
  t.after(() => {
    if (size) globalThis.ResizeObserver = size
    else delete globalThis.ResizeObserver
    if (visibility) globalThis.IntersectionObserver = visibility
    else delete globalThis.IntersectionObserver
  })
  return { resize: () => resize(), visible: ratio => intersect([{ intersectionRatio: ratio }]), closed: () => !resize && !intersect }
}

test('show the recipient only when the heading cannot identify them', t => {
  const f = mailbox(t)
  f.person.display = 'Pilot West'
  const { resize, visible, closed } = observeHeading(t)
  const heading = { textContent: 'Pilot West', clientWidth: 100, scrollWidth: 100 }
  const [scope] = f.box.compose('a', undefined, heading).children
  resize()
  assert.equal(scope.textContent, '')
  visible(0)
  assert.equal(scope.textContent, 'Pilot West')
  visible(1)
  assert.equal(scope.textContent, '')
  heading.clientWidth = 50
  resize()
  assert.equal(scope.textContent, 'Pilot West')
  heading.clientWidth = 100
  resize()
  f.person.display = 'Pilot East'
  f.box.update()
  assert.equal(scope.textContent, 'Pilot East')
  f.person.host = 'port'
  f.box.update()
  assert.match(scope.textContent, /电脑已变化.*重新选择/)
  assert.doesNotMatch(scope.textContent, /触发任务/)
  f.box.closeEditor()
  assert.ok(closed())
})

for (const english of [false, true]) test('the picker only adds missing context and warns near the limit ' + (english ? 'en' : 'zh'), async t => {
  const f = mailbox(t, english)
  f.person.display = 'Pilot West'
  f.person.contact = 'message'
  const { resize } = observeHeading(t)
  assert.ok(f.box.compose('').hidden)
  const choice = { textContent: 'Pilot West', clientWidth: 90, scrollWidth: 90 }
  const editor = f.box.compose('a')
  editor.previousElementSibling = { querySelector: () => choice }
  const [scope, area, count, send, status] = editor.children
  await Promise.resolve()
  resize()
  for (const n of [0, 7, 27_498, 27_499, 27_999, 28_000, 1]) {
    area.value = 'a'.repeat(n)
    area.oninput()
    assert.equal(scope.textContent, '')
    assert.equal(count.hidden, n < 27_499)
    if (!count.hidden) assert.equal(count.textContent, n + ' / 27999')
    assert.equal(send.disabled, !n || n > 27_999)
    assert.equal(status.children.length, Number(n > 27_999))
  }
  choice.clientWidth = 40
  resize()
  assert.equal(scope.textContent, 'Pilot West')
  assert.deepEqual(f.sent, [])
})

test('namesakes keep their configured device apart from the clipped name', t => {
  const original = house.computers
  t.after(() => { house.computers = original })
  house.computers = [{ name: 'Alpha', label: 'East' }, { name: 'Beta', label: 'West' }]
  const name = 'Design team '.repeat(10).trim()
  const rows = house.computers.map(pc => ({ ...pc, people: [{ id: 'a', name, kind: 'bot', private: true }] }))
  const { people } = combine(rows)
  assert.deepEqual(people.map(pickerCaption), [{ name, suffix: ' East' }, { name, suffix: ' West' }])
  house.computers[1].label = 'East'
  assert.deepEqual(people.reverse().map(p => pickerCaption(p).suffix), [' East 2', ' East 1'])
  house.computers[1].label = ''
  assert.equal(pickerCaption(people[0]).suffix, ' PC 2')
})

test('a member number cannot be mistaken for the end of a device name', t => {
  const original = house.computers
  t.after(() => { house.computers = original })
  house.computers = [{ name: 'Studio' }, { name: 'Studio 2' }]
  const bot = id => ({ id, name: 'Pilot', kind: 'bot' })
  const { people } = combine([
    { name: 'Studio', people: [bot('a'), bot('b')] },
    { name: 'Studio 2', people: [bot('a')] },
  ])
  assert.equal(people[1].name, people[2].name)
  assert.deepEqual(people.map(p => pickerCaption(p).suffix), [' Studio #1', ' Studio #2', ' Studio 2'])
})

test('a visible device does not hide a clipped or scrolled picker name', async t => {
  const f = mailbox(t)
  f.person.display = 'Design team West'
  const { resize, visible } = observeHeading(t)
  const name = { clientWidth: 25, scrollWidth: 90 }
  const choice = { textContent: f.person.display, clientWidth: 65, scrollWidth: 65, querySelector: () => name }
  const editor = f.box.compose('a')
  editor.previousElementSibling = { querySelector: () => choice }
  const [scope] = editor.children
  await Promise.resolve()
  resize()
  assert.equal(scope.textContent, f.person.display)
  name.clientWidth = 90
  resize()
  assert.equal(scope.textContent, '')
  visible(0)
  assert.equal(scope.textContent, f.person.display)
  visible(1)
  assert.equal(scope.textContent, '')
})

for (const desk of [true, false]) test((desk ? 'desk' : 'bottle') + ' click waiting on a draft save cannot send a subsequent edit', async t => {
  const f = mailbox(t), draft = f.box.draftFor(f.who)
  draft.text = 'first'
  const saving = f.box.keepDraft(f.who)
  const clicked = f.box.send(f.who, desk)
  draft.text = 'still editing'
  f.saved()
  await saving
  assert.deepEqual(f.sent, [])
  await clicked
  assert.equal(draft.text, 'still editing')
  const next = f.box.send(f.who, desk)
  f.reply('accepted')
  await next
  assert.deepEqual(f.sent, ['still editing'])
})

test('a delayed queued receipt cannot close a reopened editor or leave it locked', async t => {
  const f = mailbox(t), first = f.open()
  first.type('hello')
  const pending = first.send.onclick()
  await first.send.onclick()
  assert.ok(first.send.disabled && first.area.readOnly)
  f.open('b').type('separate draft')
  const second = f.open('a')
  document.activeElement = second.area
  f.reply('accepted')
  await pending
  assert.deepEqual(f.sent, ['hello'])
  assert.equal(f.closed, 0)
  assert.equal(second.area.readOnly, false)
  assert.equal(second.area.value, '')
  assert.equal(second.send.disabled, true)
  assert.match(f.notices[0], /忙完/)
  assert.equal(f.open('b').area.value, 'separate draft')
})

test('a late receipt clears only the submitted text after switching away and back', async t => {
  const f = mailbox(t), first = f.open('a')
  first.type('original')
  const pending = first.send.onclick()
  f.open('b').type('other recipient')
  const reopened = f.open('a')
  assert.ok(reopened.area.readOnly)
  // Inject a late input event even though ordinary typing is locked.
  reopened.type('next draft')
  f.reply('accepted')
  await pending
  assert.deepEqual(f.sent, ['original'])
  assert.equal(f.closed, 0)
  assert.equal(reopened.area.value, 'next draft')
  assert.ok(!reopened.area.readOnly && !reopened.send.disabled)
  assert.equal(f.open('b').area.value, 'other recipient')
  assert.equal(f.open('a').area.value, 'next draft')
})

test('the editor stays locked across a blur save and unlocks on refusal', async t => {
  const f = mailbox(t), editor = f.open()
  editor.type('hello')
  const saving = f.box.keepDraft(f.who)
  const click = editor.send.onclick()
  assert.ok(editor.area.readOnly && editor.send.disabled)
  f.saved()
  await saving
  assert.deepEqual(f.sent, ['hello'])
  assert.ok(editor.area.readOnly && editor.send.disabled)
  f.reply('unavailable')
  await click
  assert.ok(!editor.area.readOnly && !editor.send.disabled)
  assert.equal(editor.area.value, 'hello')
})

test('a successful retry closes its own editor once', async t => {
  const f = mailbox(t), editor = f.open()
  editor.type('hello')
  const failed = editor.send.onclick()
  f.reply('unavailable')
  await failed
  assert.equal(f.closed, 0)
  editor.type('updated')
  assert.equal(editor.status.children.length, 0)
  assert.deepEqual(f.notices, [])
  const retried = editor.send.onclick()
  f.reply('accepted')
  await retried
  assert.equal(f.closed, 1)
  assert.deepEqual(f.sent, ['hello', 'updated'])
})

test('recipient changes disable a stale editor and uncertain delivery never retries', async t => {
  const f = mailbox(t), editor = f.open()
  editor.type('hello')
  for (const key of ['private', 'paused', 'unknown', 'lost', 'offline', 'host']) {
    const old = f.person[key]
    f.person[key] = key === 'host' ? 'port' : true
    f.box.update()
    assert.ok(editor.send.disabled || editor.send.hidden, key)
    await editor.send.onclick()
    assert.deepEqual(f.sent, [])
    f.person[key] = old
    f.box.update()
  }
  const pending = editor.send.onclick()
  f.reply('unknown')
  await pending
  f.box.update()
  assert.ok(editor.area.readOnly && editor.send.disabled)
  assert.equal(editor.area.value, 'hello')
  await editor.send.onclick()
  assert.deepEqual(f.sent, ['hello'])
})
