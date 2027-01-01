import test from 'node:test'
import assert from 'node:assert/strict'
import { desktopPerson } from '../local/plugin.mjs'
import { house } from '../src/house.mjs'
import { pickerCaption } from '../src/bottles.mjs'
import { combine, memberRoutes } from '../src/presence.mjs'
import { menuIdentity } from '../src/relations.mjs'
import { rosterFocus } from '../src/topbar.mjs'
import { handoffRows } from '../src/tokens/board.mjs'

function keyboard() {
  let active
  const control = action => ({ focus() { active = this }, action })
  return { control, get active() { return active } }
}

test('refreshing a different surface leaves the focused member action alone', () => {
  const keys = keyboard(), menu = {}, board = {}
  const west = JSON.stringify(['west', 'fern']), east = JSON.stringify(['east', 'fern'])
  const fallback = keys.control('menu')
  function render(surface, members, action = 'related') {
    const focus = rosterFocus(keys.active, surface)
    const buttons = members.map(id => {
      const button = keys.control([action, id])
      focus.track(button, action, id)
      return button
    })
    focus.restore(fallback)
    return buttons
  }
  const original = render(menu, [west, east])[1]
  original.focus()
  render(board, [west, east])
  assert.equal(keys.active, original)
  const moved = render(menu, [east, west])
  assert.equal(keys.active, moved[0])
  render(menu, [east, west], 'message')
  assert.equal(keys.active, fallback)
  moved[0].focus()
  render(menu, [west])
  assert.equal(keys.active, fallback)
})

test('separate returned helpers can point to one owner without exchanging focus', () => {
  const keys = keyboard(), board = {}, close = keys.control('close')
  const helper = id => ({ id, owner: 'parent', name: 'Twin', model: {}, tone: 'done' })
  const first = helper('first'), second = helper('second')
  function render(rows) {
    const focus = rosterFocus(keys.active, board)
    const buttons = handoffRows(rows, null, zh => zh, String).map(row => {
      const b = keys.control(row.id)
      focus.track(b, 'visit', row.key)
      return b
    })
    focus.restore(close)
    return buttons
  }
  render([first, second])[1].focus()
  const moved = render([second, first])
  assert.equal(keys.active, moved[0])
  assert.equal(keys.active.action, 'parent')
  // A new active task opens the helper, so Enter must not switch targets.
  render([{ ...second, tone: 'busy' }, first])
  assert.equal(keys.active, close)
})

test('handoffs retain the owner, state and return time without raw tool names', () => {
  const row = { id: 'a', name: 'Twin', owner: 'parent', ownerName: 'Oak', activity: 'read', model: {} }
  const rows = [{ ...row, tone: 'busy' }, { ...row, id: 'b', tone: 'done', at: 5 }]
  const zh = handoffRows(rows, null, cn => cn, n => n + ' 分钟前')
  const en = handoffRows(rows, null, (_, en) => en, n => n + ' min ago')
  assert.deepEqual(zh.map(r => r.text), ['在忙 · Oak', '已回来 · Oak · 5 分钟前'])
  assert.deepEqual(en.map(r => r.text), ['Working · Oak', 'Back · Oak · 5 min ago'])
  assert.deepEqual(en.map(r => r.id), ['a', 'parent'])
})

test('namesake senders keep distinct short sources when the roster moves', t => {
  const { computers, showSource } = house
  t.after(() => Object.assign(house, { computers, showSource }))
  house.showSource = true
  house.computers = ['Alpha', 'Beta'].map(name => ({ name, label: 'Studio' }))
  const name = 'Fern'.repeat(50)
  const { people } = combine(house.computers.map(c => ({
    ...c, people: [{ kind: 'bot', id: 'fern', name, private: c.name === 'Alpha' }]
  })))
  const [first, second] = people.map(p => menuIdentity(p, people))
  assert.ok(first.source && second.source && first.source !== second.source)
  for (const item of [first, second]) {
    assert.equal(item.display, name)
    assert.ok(item.name.includes(item.source))
    assert.doesNotMatch(item.name, /Alpha|Beta/)
  }
  people.reverse()
  assert.deepEqual(menuIdentity(people[1], people), first)
  house.computers[1].label = 'West'
  assert.equal(menuIdentity(people[0], people).source, 'West')
  const lone = { ...people[1], name: 'Fern Alpha' }
  assert.equal(menuIdentity(lone, [lone]).name, lone.name)
  assert.equal(menuIdentity(lone, [lone]).source, '')
})

test('literal device endings stay private and numbered device labels stay unique on desktop', t => {
  const { computers, showSource } = house
  t.after(() => Object.assign(house, { computers, showSource }))
  house.showSource = true
  house.computers = ['Alpha', 'Beta', 'Gamma'].map((name, i) => ({ name, label: i === 2 ? 'Studio 1' : 'Studio' }))
  function identities(names) {
    const rows = names.map((name, i) => ({
      ...house.computers[i], people: [{ kind: 'bot', id: 'fern', name, private: true }]
    }))
    const people = combine(rows).people.map(p => desktopPerson(p))
    return people.map(p => menuIdentity(p, people))
  }
  for (const tail of ['', ' 7']) {
    const originals = ['Fern Alpha' + tail, 'Fern Beta' + tail]
    assert.deepEqual(identities(originals).map(p => [p.name, p.source]), originals.map(name => [name, '']))
  }
  const senders = identities(['Fern', 'Fern', 'Fern'])
  assert.equal(new Set(senders.map(p => p.source)).size, 3)
  assert.equal(senders[2].source, 'Studio 1')
  assert.ok(senders.every(p => p.display === 'Fern' && p.name === 'Fern ' + p.source))
})

test('recipient labels preserve literal names and reserve numbered device aliases after routing', t => {
  const original = house.computers
  t.after(() => { house.computers = original })
  house.computers = ['Alpha', 'Beta', 'Gamma'].map((name, i) => ({ name, label: i === 2 ? 'Studio 1' : 'Studio' }))
  const routes = memberRoutes()
  function recipients(names) {
    const rows = names.map((name, i) => ({
      ...house.computers[i], people: [{ kind: 'bot', id: 'fern', name, private: i === 0 }]
    }))
    return routes.roster(combine(rows).people.map(p => desktopPerson(p)))
  }
  const originals = ['Fern Alpha', 'Fern Beta 7']
  assert.deepEqual(recipients(originals).map(pickerCaption), originals.map(name => ({ name, suffix: '' })))
  const people = recipients(['Fern', 'Fern', 'Fern'])
  const captions = people.map(pickerCaption)
  assert.deepEqual(captions.map(c => c.suffix), [' Studio 2', ' Studio 3', ' Studio 1'])
  assert.deepEqual(people.map(p => menuIdentity(p, people).name), captions.map(c => c.name + c.suffix))
})

test('private device numbers avoid configured and generated labels in both views', t => {
  const { computers, showSource } = house
  t.after(() => Object.assign(house, { computers, showSource }))
  house.showSource = true
  for (const labels of [['', 'PC 1'], ['', 'PC', 'PC', '', 'PC 3']]) {
    house.computers = labels.map((label, i) => ({ name: 'Station' + i, label }))
    const rows = house.computers.map(c => ({
      ...c, people: [{ id: 'fern', kind: 'bot', name: 'Fern', private: true }]
    }))
    const people = memberRoutes().roster(combine(rows).people.map(p => desktopPerson(p)))
    const names = people.map(p => pickerCaption(p).suffix.trim())
    assert.equal(new Set(names).size, people.length)
    assert.ok(names.every(name => /^PC \d+$/.test(name)))
    assert.equal(names.at(-1), labels.at(-1))
    assert.deepEqual(people.map(p => menuIdentity(p, people).source), names)
    assert.deepEqual(people.reverse().map(p => pickerCaption(p).suffix.trim()), names.reverse())
  }
})
