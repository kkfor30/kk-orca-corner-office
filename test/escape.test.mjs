import assert from 'node:assert/strict'
import test from 'node:test'
import { visitors } from '../src/bay-visit.mjs'
import { confirmPanel } from '../src/confirm.mjs'

function surfaces(t) {
  const nodes = []
  const el = () => {
    const node = Object.assign(new EventTarget(), {
      style: {}, dataset: {}, isConnected: true, children: [], remove() {}, closest() { return null },
      append(...children) { this.children.push(...children) },
      replaceChildren(...children) {
        this.children.forEach(child => { child.isConnected = false })
        this.children = children
      },
      setAttribute() {}, toggleAttribute() {}, focus() { document.activeElement = this },
      show() { this.open = true }, close() { this.open = false },
    })
    nodes.push(node)
    return node
  }
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), {
    body: el(), documentElement: { lang: 'en', dataset: { desktop: 'true' } },
    createElement: el, querySelector: () => null,
  })
  const globals = {
    window: win, document: doc, innerWidth: 420, innerHeight: 640,
    addEventListener: win.addEventListener.bind(win), cancelAnimationFrame() {},
    ResizeObserver: class { observe() {} disconnect() {} },
  }
  Object.assign(globalThis, globals)
  t.after(() => { for (const key of Object.keys(globals)) delete globalThis[key] })
  return { el, nodes }
}

function escape(target, options = {}) {
  const e = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape', ...options })
  target.dispatchEvent(e)
  return e
}

test('closing a modal image leaves its modeless review open until a new Escape', async t => {
  const { el, nodes } = surfaces(t)
  const pending = Promise.withResolvers()
  let closed = 0
  const panel = confirmPanel({
    el, totals: () => ({}), canLocate: false, request: () => pending.promise,
    event: e => { if (e.type === 'close') closed++ },
  })
  const dialog = nodes.find(n => n.id === 'confirm')
  const image = el()
  image.show()
  dialog.querySelector = selector => selector === '.review-zoom[open]' && image.open ? image : null
  const opening = panel.show()
  // Model the native default action on the modal, including OS close requests.
  const press = options => {
    const key = escape(document, options)
    if (!key.defaultPrevented && image.open && image.dispatchEvent(new Event('cancel', { cancelable: true }))) image.close()
  }
  for (const options of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }]) {
    press(options)
    assert.ok(image.open && panel.open)
  }
  dialog.oncancel({ target: dialog, preventDefault() {} })
  assert.ok(image.open && panel.open)
  press()
  assert.ok(!image.open && panel.open)
  for (const options of [{ repeat: true }, { isComposing: true }, { keyCode: 229 }]) press(options)
  const consumed = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' })
  consumed.preventDefault()
  document.dispatchEvent(consumed)
  assert.equal(closed, 0)
  press()
  pending.resolve({ rows: [] })
  await opening
  assert.equal(closed, 1)
  assert.equal(panel.open, false)
})

test('a house yields to foreground controls and stops handling keys on disposal', t => {
  const { el, nodes } = surfaces(t)
  const home = { id: 'a', name: 'Fern', resident: { host: 'Home', model: { id: 'fern' } } }
  const visit = visitors(el(), el(), new Map(), () => [0, 0], () => {}, () => {}, () => {})
  visit.sync({ homes: [home], select() {} })
  const opener = nodes.find(n => n.className === 'home-key')
  opener.onclick()
  for (const front of ['#loadcard', '.spyglass', '.desk-chat', 'dialog[open]']) {
    document.querySelector = selector => selector.includes(front) ? {} : null
    assert.equal(escape(window).defaultPrevented, false, front)
    assert.ok(visit.active)
  }
  document.querySelector = () => null
  assert.ok(escape(window).defaultPrevented)
  assert.equal(visit.active, false)
  assert.equal(document.activeElement, opener)
  opener.onclick()
  visit.dispose()
  assert.equal(escape(window).defaultPrevented, false)
})

test('a refreshed house key still receives focus for the same resident', t => {
  const { el, nodes } = surfaces(t)
  const homes = ['east', 'west'].map(id => ({
    id, name: 'Fern', resident: { host: id, model: { id: 'fern' } },
  }))
  const visit = visitors(el(), el(), new Map(), () => [0, 0], () => {}, () => {}, () => {})
  visit.sync({ homes, select() {} })
  const keys = nodes.find(n => n.className === 'home-keys')
  const opener = keys.children[1]
  opener.onclick()
  window.dispatchEvent(new Event('tide:language'))
  assert.equal(opener.isConnected, false)
  escape(window)
  assert.equal(document.activeElement, keys.children[1])
  visit.dispose()
})
