import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dialKey, rosterFocus, treatPictures } from '../src/topbar.mjs'
import { tokenPicker } from '../src/tokens/picker.mjs'
import { change } from '../src/tokens/preferences.mjs'

test('perks reuse pending pictures and recover a failed icon without reloading its neighbours', t => {
  const original = globalThis.Image
  t.after(() => {
    if (original) globalThis.Image = original
    else delete globalThis.Image
  })
  const reads = []
  globalThis.Image = class {
    style = {}
    set src(url) { reads.push(url) }
    closest() { return this.open }
    decode() { return Promise.reject(new Error('decode unavailable')) }
  }
  const picture = treatPictures([{file:'bell.svg'}, {file:'wave.svg'}])
  assert.equal(reads.length, 2)
  const bell = picture('bell.svg'), wave = picture('wave.svg')
  assert.equal(picture('bell.svg'), bell)
  assert.equal(reads.length, 2)
  wave.open = true
  wave.onerror()
  wave.onerror()
  assert.equal(reads.length, 3)
  assert.notEqual(picture('wave.svg'), wave)
  assert.equal(picture('bell.svg'), bell)
  assert.equal(reads.length, 4)
})

test('refresh keeps Enter on the same roster action after names collide and rows move', () => {
  let active
  const button = (id, action) => ({
    textContent: 'Twin',
    focus() { active = this },
    click() { return [id, action] },
  })
  function refresh(ids, secondary = 'open') {
    const focus = rosterFocus(active)
    const buttons = []
    for (const id of ids) {
      for (const action of ['find', secondary]) {
        const b = button(id, action)
        focus.track(b, action, id)
        buttons.push(b)
      }
    }
    focus.restore(search)
    return buttons
  }
  const search = button('', 'search')
  const outside = button('', 'theme')
  outside.focus()
  const rows = refresh(['a', 'b'])
  assert.equal(active, outside)
  rows[3].focus()
  const moved = refresh(['b', 'a'])
  assert.equal(active, moved[1])
  assert.deepEqual(active.click(), ['b', 'open'])
  refresh(['b', 'a'], 'message')
  assert.equal(active, search)
  moved[0].focus()
  refresh(['a'])
  assert.equal(active, search)
})

test('theme arrows wrap within the focused group and leave modified keys alone', () => {
  let focused, clicks = []
  const buttons = ['auto','zh','en'].map(value => ({
    focus() { focused = this },
    click() { clicks.push(value) },
  }))
  buttons[0].focus()
  const key = (key, extra) => dialKey({
    key, currentTarget: { querySelectorAll: () => buttons }, target: focused,
    preventDefault() {}, stopPropagation() {}, ...extra,
  })
  key('ArrowLeft')
  assert.equal(focused, buttons[2])
  key('ArrowDown')
  key('ArrowRight')
  key('ArrowUp')
  key('Home')
  key('End')
  key('ArrowLeft', { isComposing: true })
  key('ArrowRight', { ctrlKey: true })
  key('Tab')
  assert.deepEqual(clicks, ['en','auto','zh','auto','en'])
})

test('reselecting a Worker design and switching language keep the target and Undo', async t => {
  const previous = globalThis.Option
  globalThis.Option = class { constructor(text, value) { this.value = value } }
  t.after(() => {
    if (previous) globalThis.Option = previous
    else delete globalThis.Option
  })
  const snapshot = { people: ['a', 'b'].map(id => ({ id, kind: 'bot', name: 'Twin' })), tokens: { all: 'boat' } }
  const writes = []
  function show(zh, selection, fail = false) {
    const nodes = []
    const el = (tag, text, css) => {
      const node = {
        tag, css, dataset: {}, value: '', firstChild: { textContent: text },
        setAttribute() {}, append() {}, replaceChildren(options) { this.value = options.value },
        querySelectorAll: () => nodes.filter(n => n.dataset.style),
      }
      nodes.push(node)
      return node
    }
    const root = tokenPicker({
      el, tr: (cn, en) => zh ? cn : en, get: () => snapshot,
      button: (text, click, css) => Object.assign(el('button', text, css), { click }),
      async save(input) {
        if (fail) throw new Error('offline')
        writes.push(input)
        snapshot.tokens = change(snapshot.tokens, input, snapshot.people)
      },
    }, selection)
    return {
      root, owner: nodes.find(n => n.tag === 'select'),
      status: nodes.find(n => n.tag === 'small'),
      shell: nodes.find(n => n.dataset.style === 'shell'),
      reset: nodes.find(n => n.firstChild.textContent === 'Use global default'),
      undo: nodes.find(n => n.css?.includes('undo')),
    }
  }
  const first = show(false)
  assert.equal(first.status.hidden, true)
  first.owner.value = 'b'
  first.owner.onchange()
  assert.equal(first.status.hidden, false)
  assert.match(first.status.textContent, /Global default.*Boat/)
  await first.shell.click()
  await first.shell.click()
  assert.deepEqual(writes, [{ owner: 'b', style: 'shell' }])
  snapshot.people.reverse()
  const second = show(true, first.root.selection())
  assert.equal(second.owner.value, 'b')
  assert.equal(second.status.textContent, '专属')
  assert.equal(second.undo.hidden, false)
  await second.undo.click()
  assert.deepEqual(writes[1], { owner: 'b', style: '' })
  assert.equal(second.undo.hidden, true)
  assert.match(second.status.textContent, /跟随全局.*纸船/)
  assert.equal(snapshot.tokens.all, 'boat')
  snapshot.people.shift()
  assert.equal(show(false, second.root.selection()).owner.value, '')
  // The other computer has not replied. An apparently inherited style
  // can still have a legacy override, so an explicit reset must reach the host.
  snapshot.pendingSources = true
  const connecting = show(false)
  connecting.owner.value = 'a'
  connecting.owner.onchange()
  assert.equal(connecting.reset.hidden, false)
  await connecting.reset.click()
  assert.deepEqual(writes[2], { owner: 'a', style: '' })
  assert.equal(snapshot.tokens.all, 'boat')
  const failed = show(false, undefined, true)
  await failed.shell.click()
  assert.equal(failed.status.hidden, false)
  assert.match(failed.status.textContent, /Save failed/)
  assert.equal(failed.root.inert, false)
  assert.equal(snapshot.tokens.all, 'boat')
})
