import test from 'node:test'
import assert from 'node:assert/strict'
import { bottleBox } from '../src/bottles.mjs'
import { bottleDesk, journalKey } from '../local/bottle.mjs'

const settle = () => new Promise(resolve => setImmediate(resolve))
const who = { id: 'fern', host: 'bay' }
const people = () => [{ ...who, kind: 'bot' }]

const previous = globalThis.document
function panel(t, request) {
  const recipient = people()[0], calls = []
  function el(tag, textContent, className) {
    return {
      tag, textContent, className, children: [], dataset: {}, isConnected: true,
      append(...nodes) { this.children.push(...nodes) },
      replaceChildren(...nodes) { this.children = nodes },
      setAttribute() {}, toggleAttribute() {}, focus() {}, closest() { return null },
    }
  }
  const body = el('body')
  globalThis.document = { body, documentElement: { dataset: { desktop: '1' } }, querySelector: () => null }
  const box = bottleBox({
    el, tr: zh => zh, button: (text, onclick, cls) => Object.assign(el('button', text, cls), { onclick }),
    shown: () => true, stage: () => null, person: id => ({ ...recipient, id }), notify() {},
    choose: (id, item) => body.append(box.readReply(item)),
    async request(key, input) {
      calls.push([key, input])
      return request(key, input)
    },
  })
  t.after(() => {
    box.pause()
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  function compose(id = who.id) {
    const node = box.compose(id)
    const [, area, , send, status] = node.children
    return { node, area, send, status, type(text) { area.value = text; area.oninput() } }
  }
  return { box, body, compose, recipient, calls }
}

test('switch, blur, close and hide save the right drafts before a view reload', async t => {
  const saved = new Map(), hold = Promise.withResolvers()
  const f = panel(t, async (_, input) => {
    if (input.draft === undefined) return { turns: [], draft: saved.get(input.id) ?? { version: 0, text: '' } }
    if (input.draft === 'first') await hold.promise
    const version = input.version + 1
    saved.set(input.id, { text: input.draft, version })
    return { version }
  })
  const first = f.compose()
  first.type('first')
  first.area.onblur()
  first.type('last edit')
  const second = f.compose('reed')
  second.type('second')
  f.box.closeEditor()
  const third = f.compose('pine')
  third.type('third')
  f.box.pause()
  let finished = false
  const reload = f.box.flushDraft().then(() => { finished = true })
  await settle()
  assert.equal(finished, false)
  assert.equal(saved.get('reed').text, 'second')
  assert.equal(saved.get('pine').text, 'third')
  hold.resolve()
  await reload
  assert.deepEqual(saved.get('fern'), { text: 'last edit', version: 2 })
  assert.equal(f.calls.some(([k]) => k === 'bottleSend'), false)
})

test('closing after erasing a draft while blur is saving also clears the saved copy', async t => {
  const save = Promise.withResolvers(), writes = []
  const f = panel(t, async (_, input) => {
    if (input.draft === undefined) return { turns: [], draft: { text: '', version: 0 } }
    writes.push(input.draft)
    await save.promise
    return { version: input.version + 1 }
  })
  const a = f.compose()
  a.type('first')
  a.area.onblur()
  a.type('')
  f.box.closeEditor()
  const switching = f.box.flushDraft()
  save.resolve()
  await switching
  assert.deepEqual(writes, ['first', ''])
})

test('typing during a delayed reload save keeps the newest edit', async t => {
  const save = Promise.withResolvers(), writes = []
  const f = panel(t, async (_, input) => {
    if (input.draft === undefined) return { turns: [], draft: { text: '', version: 0 } }
    writes.push([input.version, input.draft])
    await save.promise
    return { version: input.version + 1 }
  })
  const a = f.compose()
  a.type('before')
  const switching = f.box.flushDraft()
  a.type('after')
  save.resolve()
  await switching
  assert.deepEqual(writes, [[0, 'before'], [1, 'after']])
})

test('a late initial draft cannot refill an editor the user just cleared', async t => {
  const loading = Promise.withResolvers()
  const f = panel(t, () => loading.promise)
  const a = f.compose()
  a.type('local')
  a.type('')
  loading.resolve({ turns: [], draft: { text: 'earlier draft', version: 3 } })
  await settle()
  assert.equal(a.area.value, '')
  a.type('new text')
  assert.ok(a.send.disabled)
  a.area.onblur()
  assert.equal(f.calls.length, 1)
})

test('a connected inline editor reflects availability and refuses stale or private saves', async t => {
  const loading = Promise.withResolvers()
  const f = panel(t, () => loading.promise)
  const a = f.compose()
  a.type('local')
  for (const state of ['paused', 'offline', 'private', 'host']) {
    const old = f.recipient[state]
    f.recipient[state] = state === 'host' ? 'other' : true
    f.box.update()
    assert.ok(a.send.disabled)
    a.area.onblur()
    f.recipient[state] = old
    f.box.update()
    assert.ok(!a.send.disabled)
  }
  loading.resolve({ turns: [], draft: { text: 'other window', version: 2 } })
  await settle()
  assert.equal(a.area.value, 'local')
  assert.equal(a.send.disabled, true)
  assert.equal(f.calls.length, 1)
})

test('closing a simple-view receipt before a full reply arrives does not mark it read', async t => {
  const late = Promise.withResolvers()
  const item = { ...who, desk: true, token: 'receipt', state: 'done' }
  const f = panel(t, (key, input) => key === 'bottles' ? [item] : late.promise)
  await f.box.resume()
  f.body.children[0].onclick()
  await settle()
  const reader = f.body.children.at(-1)
  reader.isConnected = false
  late.resolve({ text: 'long'.repeat(600), full: true })
  await settle()
  assert.deepEqual(f.calls.slice(1), [['bottleRead', { token: item.token, full: true, peek: true }]])
  assert.ok(!f.body.children[0].hidden)
})

test('a failed full read stays unread until a retry renders the full text', async t => {
  const item = { ...who, desk: true, token: 'receipt', state: 'done' }
  const text = 'long reply '.repeat(160)
  let reads = 0
  const f = panel(t, (key, input) => {
    if (key === 'bottles') return [item]
    if (input.acknowledge) return { read: true }
    return ++reads === 1 ? { chat: true } : { text, full: true }
  })
  await f.box.resume()
  const dock = f.body.children[0]
  dock.onclick()
  await settle()
  const [body, retry] = f.body.children.at(-1).children
  assert.ok(!retry.hidden && !dock.hidden)
  assert.equal(f.calls.length, 2)
  await retry.onclick()
  assert.equal(body.textContent, text)
  assert.ok(dock.hidden)
  assert.deepEqual(f.calls.slice(1).map(([, input]) => input), [
    { token: item.token, full: true, peek: true },
    { token: item.token, full: true, peek: true },
    { token: item.token, acknowledge: true },
  ])
})

test('a verified new draft leaves an unknown receipt intact and cannot replay its text', async t => {
  const saved = new Map(), sent = []
  const desk = bottleDesk({
    hosts: [{ name: who.host, env: 'local' }], people,
    storage: { get: async key => saved.get(key), set: async (key, value) => saved.set(key, structuredClone(value)) },
    async cli(_, action, method, address, flag, text) {
      if (action === 'bot') return { chats: [{ home: true, id: 'home' }] }
      if (method === 'send') {
        sent.push(text)
        if (sent.length === 1) throw Error('interrupted')
        return { status: 'refused' }
      }
      throw Error('unexpected operation')
    },
  })
  const f = panel(t, (key, input) => key === 'bottleSend' ? desk.send(input) : desk.context(input))
  const a = f.compose()
  await settle()
  a.type('first\nline')
  await a.send.onclick()
  assert.ok(a.area.readOnly && a.send.disabled)
  const journal = saved.get(journalKey)
  assert.equal(journal[0][1].state, 'unknown')
  const review = a.status.children.find(n => n.textContent === '已核对，写新消息')
  assert.ok(review)
  await review.onclick()
  assert.ok(!a.area.readOnly && a.send.disabled)
  assert.equal(a.area.value, '')
  a.area.onblur()
  await f.box.flushDraft()
  assert.equal((await desk.context(who)).draft.text, 'first\nline')
  assert.deepEqual(saved.get(journalKey), journal)
  a.type(' first\r\nline ')
  assert.ok(a.send.disabled)
  await f.box.send(who, true)
  assert.deepEqual(sent, ['first\nline'])
  a.type('different message')
  await a.send.onclick()
  assert.deepEqual(sent, ['first\nline', 'different message'])
  assert.deepEqual(saved.get(journalKey)[0], journal[0])
})

test('transport loss without a claimed draft revision never enables a local reset', async t => {
  const f = panel(t, async () => { throw Error('transport lost') })
  const a = f.compose()
  a.type('check delivery')
  await a.send.onclick()
  assert.ok(a.area.readOnly && a.send.disabled)
  assert.equal(a.area.value, 'check delivery')
  assert.ok(!a.status.children.some(n => n.textContent === '已核对，写新消息'))
})

function shared(t) {
  const storage = new Map(), sent = []
  const f = { now: Date.now(), sent, storage }
  const desk = bottleDesk({
    now: () => f.now,
    hosts: [{ name: who.host, env: 'local' }, { name: 'port', env: 'other' }],
    people: () => [
      { ...people()[0], private: f.private },
      ...f.single ? [] : [{ ...people()[0], host: 'port' }],
      ...(f.others ?? []),
    ],
    storage: { get: async key => storage.get(key), set: async (key, value) => storage.set(key, structuredClone(value)) },
    async cli(_, action, method, address, flag, text) {
      if (action === 'bot') {
        if (f.lookup) await f.lookup.promise
        return { chats: f.missingHome ? [] : [{ home: true, id: f.home ?? 'home' }] }
      }
      if (method === 'read') return { kind: 'chat', orcaSessionId: 'home', entries: [] }
      if (method !== 'send') throw Error('unexpected operation')
      sent.push(text)
      if (f.hold) await f.hold.promise
      if (f.refuse) return { status: 'refused' }
      if (f.accept) return { status: 'accepted', receipt: { requestId: 'ok', orcaSessionId: address.slice('orca_session_id:'.length) } }
      throw Error('interrupted')
    },
  })
  async function open(options = {}) {
    const p = panel(t, async (key, input) => {
      if (key === 'bottles') return desk.list(input)
      if (key === 'bottleContext') {
        const result = await desk.context(input)
        if (options.loading && input.draft === undefined && input.review === undefined) await options.loading.promise
        if (input.verify && options.verify) await options.verify()
        return result
      }
      assert.equal(key, 'bottleSend')
      const answer = desk.send(input)
      if (options.drop) throw Error('connection lost')
      if (options.delay) {
        await answer
        await options.delay.promise
      }
      return answer
    })
    if (options.live) await p.box.resume()
    const a = p.compose()
    await settle()
    const action = label => a.status.children.find(n => n.textContent === label)
    return { ...p, ...a, action, review: () => action('已核对，写新消息').onclick() }
  }
  return Object.assign(f, { desk, open })
}

test('reloading a claimed unknown draft keeps review available, then remembers the empty editor', async t => {
  const f = shared(t), a = await f.open()
  a.type('first\nline')
  await a.send.onclick()
  const b = await f.open()
  assert.equal(b.area.value, 'first\nline')
  assert.ok(b.area.readOnly && b.send.disabled)
  await b.review()
  const c = await f.open()
  assert.equal(c.area.value, '')
  assert.ok(!c.area.readOnly)
  c.type(' first\r\nline ')
  assert.ok(c.send.disabled)
  await c.box.flushDraft()
  assert.equal((await f.desk.context(who)).draft.text, 'first\nline')
  assert.deepEqual(f.sent, ['first\nline'])
})

test('review survives two unknown deliveries, rejects either text and preserves the distinct continuation', async t => {
  const f = shared(t), a = await f.open()
  for (const text of ['draft A', 'draft B']) {
    a.type(text)
    await a.box.flushDraft()
    assert.ok(!a.send.disabled)
    await a.send.onclick()
    await a.review()
  }
  a.type('draft C')
  await a.box.flushDraft()
  for (const text of ['draft A', 'draft B']) {
    const b = await f.open()
    assert.equal(b.area.value, 'draft C')
    b.type(text)
    await b.box.flushDraft()
    assert.ok(!b.area.readOnly && b.send.disabled)
    await b.box.send(who, true)
    assert.equal((await f.desk.context(who)).draft.text, 'draft C')
  }
  const c = await f.open()
  c.type('draft D')
  await c.box.flushDraft()
  assert.equal(await c.box.send(who, true), 'unknown')
  assert.deepEqual(f.sent, ['draft A', 'draft B', 'draft D'])
  assert.equal(f.storage.get(journalKey).length, 3)
  assert.ok(!JSON.stringify([...f.storage]).includes('draft'))
})

test('a stale window cannot overwrite newer work with a blocked draft or lock itself by clicking send', async t => {
  const f = shared(t), a = await f.open(), b = await f.open()
  a.type('same')
  await a.send.onclick()
  await a.review()
  a.type('later work')
  await a.box.flushDraft()
  b.type('same')
  await b.send.onclick()
  assert.ok(b.send.disabled && !b.area.readOnly)
  b.type('new local text')
  await b.box.flushDraft()
  assert.ok(b.send.disabled)
  assert.equal(b.area.value, 'new local text')
  assert.equal((await f.desk.context(who)).draft.text, 'later work')
  assert.deepEqual(f.sent, ['same'])
})

test('another live window waits for a pending delivery, follows review and keeps unsaved edits', async t => {
  const f = shared(t), a = await f.open(), b = await f.open({ live: true })
  f.hold = Promise.withResolvers()
  a.type('not confirmed')
  const send = a.send.onclick()
  await settle()
  const c = await f.open({ live: true })
  assert.ok(c.area.readOnly && c.send.disabled)
  assert.ok(!c.action('已核对，写新消息'))
  f.hold.resolve()
  await send
  await settle()
  assert.ok(b.area.readOnly && b.send.disabled && b.action('已核对，写新消息'))
  assert.ok(c.action('已核对，写新消息'))
  await a.review()
  await settle()
  assert.ok(!b.area.readOnly && !b.area.value)
  b.type('unsaved here')
  a.type('other window')
  await a.box.flushDraft()
  await settle()
  assert.equal(b.area.value, 'unsaved here')
  await b.box.flushDraft()
  assert.ok(b.send.disabled)
  assert.equal((await f.desk.context(who)).draft.text, 'other window')
  assert.deepEqual(f.sent, ['not confirmed'])
})

test('a lost initial response enables recovery only after the worker can prove the outcome', async t => {
  const f = shared(t), a = await f.open({ drop: true })
  f.hold = Promise.withResolvers()
  a.type('lost response')
  await a.send.onclick()
  await settle()
  assert.ok(!a.action('已核对，写新消息'))
  await a.action('重新核对回执').onclick()
  assert.ok(a.area.readOnly && !a.action('已核对，写新消息'))
  f.hold.resolve()
  await settle()
  await a.action('重新核对回执').onclick()
  await a.review()
  a.type('next')
  await a.box.flushDraft()
  assert.equal((await f.open()).area.value, 'next')
  assert.deepEqual(f.sent, ['lost response'])
})

test('the worker scopes duplicate checks, rejects stale reviews and expires only the text guard', async t => {
  const f = shared(t), a = await f.open()
  a.type('same')
  await a.send.onclick()
  const before = await f.desk.context(who)
  assert.equal((await f.desk.context({ ...who, version: before.draft.version, draft: ' same ' })).duplicate, true)
  const other = { ...who, host: 'port' }
  assert.equal((await f.desk.context({ ...other, version: 0, draft: 'same' })).version, 1)
  f.private = true
  assert.equal(await f.desk.context(who), null)
  f.private = false
  await a.review()
  a.type('different')
  await a.box.flushDraft()
  assert.ok((await f.desk.context({ ...who, review: before.draft.version })).conflict)
  const current = (await f.desk.context(who)).draft
  assert.equal(current.text, 'different')
  f.now += 86_400_000
  assert.equal((await f.desk.context({ ...who, version: current.version, draft: 'same' })).version, current.version + 1)
  assert.equal(f.storage.get(journalKey)[0][1].state, 'unknown')
})

test('late input behind an unknown response survives explicit review', async t => {
  const f = shared(t), a = await f.open()
  f.hold = Promise.withResolvers()
  a.type('submitted')
  const send = a.send.onclick()
  await settle()
  a.type('late edit')
  f.hold.resolve()
  await send
  await a.review()
  assert.equal(a.area.value, 'late edit')
  await a.box.flushDraft()
  assert.equal((await f.open()).area.value, 'late edit')
  assert.deepEqual(f.sent, ['submitted'])
})

test('a missing response can be reconciled after another window reviewed and continued', async t => {
  const f = shared(t), a = await f.open({ drop: true })
  a.type('original')
  await a.send.onclick()
  await settle()
  const b = await f.open()
  await b.review()
  b.type('new draft')
  await b.box.flushDraft()
  await a.action('重新核对回执').onclick()
  assert.equal(a.area.value, 'new draft')
  assert.ok(!a.area.readOnly)
  assert.deepEqual(f.sent, ['original'])
})

test('a missing response with an accepted receipt recovers the correct continuation', async t => {
  const f = shared(t), a = await f.open({ drop: true })
  f.accept = true
  a.type('accepted')
  await a.send.onclick()
  await settle()
  await a.action('重新核对回执').onclick()
  assert.equal(a.area.value, '')
  assert.ok(!a.area.readOnly)
  f.accept = false
  a.type('unconfirmed')
  await a.send.onclick()
  await settle()
  const b = await f.open()
  await b.review()
  b.type('after review')
  assert.equal(await b.box.send(who, true), 'unknown')
  assert.deepEqual(f.sent, ['accepted', 'unconfirmed', 'after review'])
})

test('reconciling late input cannot silently overwrite a continuation saved in another window', async t => {
  const f = shared(t), a = await f.open()
  f.hold = Promise.withResolvers()
  a.type('original')
  const pending = a.send.onclick()
  await settle()
  a.type('final local edit')
  f.hold.resolve()
  await pending
  const b = await f.open()
  await b.review()
  b.type('saved elsewhere')
  await b.box.flushDraft()
  await a.review()
  await a.box.flushDraft()
  assert.equal(a.area.value, 'final local edit')
  assert.equal((await f.desk.context(who)).draft.text, 'saved elsewhere')
  assert.ok(a.send.disabled)
  assert.deepEqual(f.sent, ['original'])
})

test('a delayed response cannot clear a newer revision when its review button is used', async t => {
  const delay = Promise.withResolvers()
  const f = shared(t), a = await f.open({ delay })
  a.type('original')
  const pending = a.send.onclick()
  await settle()
  const b = await f.open()
  await b.review()
  b.type('next revision')
  await b.box.flushDraft()
  delay.resolve()
  await pending
  await a.review()
  assert.equal(a.area.value, 'next revision')
  assert.ok(!a.area.readOnly)
  assert.deepEqual(f.sent, ['original'])
})

for (const early of [false, true]) test(early ? 'typing before the initial read preserves review and the edit'
  : 'another window with local input cannot bypass receipt review by restarting a conflict', async t => {
  const f = shared(t), a = await f.open(), loading = Promise.withResolvers()
  let b
  if (!early) {
    b = await f.open({ live: true })
    b.type('local continuation')
  }
  a.type('original')
  await a.send.onclick()
  if (early) {
    b = await f.open({ loading })
    b.type('local continuation')
    loading.resolve()
  }
  await settle()
  const restart = b.action('核对后重新开始')
  if (restart) await restart.onclick()
  b.area.onblur()
  await b.box.flushDraft()
  const current = await f.desk.context(who)
  assert.equal(current.delivery, 'unknown')
  assert.equal(current.draft.text, 'original')
  assert.ok(!restart && b.send.disabled && b.area.readOnly)
  assert.ok(b.status.children.some(n => n.textContent?.includes('结果不明')))
  assert.ok(b.status.children.some(n => /结果不明.*核对.*未保存/.test(n.textContent)))
  await b.send.onclick()
  await b.box.send(who, true)
  assert.deepEqual(f.sent, ['original'])
  const review = b.action('已核对，写新消息')
  await Promise.all([review.onclick(), review.onclick()])
  assert.equal(b.area.value, 'local continuation')
  assert.ok(!b.area.readOnly && !b.send.disabled)
  assert.equal(b.calls.filter(([, input]) => input.review !== undefined).length, 1)
  b.area.onblur()
  await b.box.flushDraft()
  assert.equal((await f.open()).area.value, 'local continuation')
  b.type(' original ')
  await b.box.flushDraft()
  assert.ok(b.send.disabled)
  assert.deepEqual(f.sent, ['original'])
})

for (const operation of ['save', 'send', 'legacy', 'empty host']) test('the worker independently protects the unreviewed draft on ' + operation, async t => {
  const f = shared(t), a = await f.open()
  a.type('original')
  await a.send.onclick()
  const before = await f.desk.context(who)
  const version = before.draft.version
  if (operation === 'empty host') f.single = true
  if (operation === 'save') await f.desk.context({ ...who, version, draft: 'different' })
  else await f.desk.send({
    ...who, text: 'different', requestId: 'v2-' + Date.now() + '-' + crypto.randomUUID(),
    ...(operation === 'send' ? { draftVersion: version } : {}),
    ...(operation === 'empty host' ? { host: '' } : {}),
  })
  assert.deepEqual(f.sent, ['original'])
  assert.deepEqual((await f.desk.context(who)).draft, before.draft)
  assert.equal((await f.desk.context(who)).delivery, 'unknown')
  assert.equal(f.storage.get(journalKey).length, 1)
})

test('a stale conflict button cannot approve a delivery that started after the conflict', async t => {
  const f = shared(t), a = await f.open(), b = await f.open()
  b.type('local')
  a.type('old draft')
  await a.box.flushDraft()
  await b.box.flushDraft()
  const restart = b.action('核对后重新开始')
  assert.ok(restart)
  a.type('original')
  await a.send.onclick()
  await restart.onclick()
  await b.send.onclick()
  assert.deepEqual(f.sent, ['original'])
  assert.ok(b.area.readOnly && b.action('已核对，写新消息'))
  await b.review()
  assert.equal(b.area.value, 'local')
})

for (const accept of [false, true]) test('a competing edit waits for a pending send to become ' + (accept ? 'accepted' : 'unknown'), async t => {
  const f = shared(t), a = await f.open(), b = await f.open({ live: true })
  b.type('local')
  f.accept = accept
  f.hold = Promise.withResolvers()
  a.type('original')
  const posting = a.send.onclick()
  await settle()
  try {
    const current = await f.desk.context(who)
    const version = current.draft.version
    assert.equal(current.delivery, 'checking')
    assert.ok((await f.desk.context({ ...who, review: version })).conflict)
    assert.ok((await f.desk.context({ ...who, version, draft: 'local' })).conflict)
    assert.equal((await f.desk.send({
      ...who, text: 'local', draftVersion: version, requestId: 'v2-' + Date.now() + '-' + crypto.randomUUID(),
    })).state, 'conflict')
    assert.ok(b.area.readOnly && b.send.disabled)
    assert.ok(b.action('重新核对回执') && !b.action('已核对，写新消息'))
    await b.action('重新核对回执').onclick()
    assert.ok(!b.action('核对后重新开始') && b.send.disabled)
  } finally {
    f.hold.resolve()
    await posting
  }
  await settle()
  if (!accept) {
    assert.ok(b.action('已核对，写新消息'))
    await a.review()
    await settle()
  }
  assert.equal(b.area.value, 'local')
  assert.ok(!b.area.readOnly && !b.send.disabled)
  assert.deepEqual(f.sent, ['original'])
})

for (const blur of [false, true]) test('a stale window learns about required review on ' + (blur ? 'blur' : 'send'), async t => {
  const f = shared(t), a = await f.open(), b = await f.open()
  a.type('original')
  await a.send.onclick()
  b.type('local')
  if (blur) {
    b.area.onblur()
    await b.box.flushDraft()
  } else await b.send.onclick()
  assert.ok(b.area.readOnly && b.action('已核对，写新消息'))
  assert.equal((await f.desk.context(who)).draft.text, 'original')
  await b.review()
  assert.equal(b.area.value, 'local')
  assert.deepEqual(f.sent, ['original'])
})

test('evicting the draft body cannot remove a pending review or expose it to a namesake', async t => {
  const f = shared(t), a = await f.open()
  a.type('original')
  await a.send.onclick()
  f.others = Array.from({ length: 24 }, (_, i) => ({ ...people()[0], id: 'more-' + i }))
  for (const p of f.others) await f.desk.context({ ...p, draft: 'another draft', version: 0 })
  const current = await f.desk.context(who)
  assert.equal(current.draft.text, '')
  assert.equal(current.delivery, 'unknown')
  assert.equal((await f.desk.context({ ...who, host: 'port' })).delivery, '')
  assert.ok((await f.desk.context({ ...who, version: current.draft.version, draft: 'new' })).conflict)
  const b = await f.open()
  await b.review()
  b.type('new')
  await b.box.flushDraft()
  assert.equal((await f.desk.context(who)).draft.text, 'new')
})

test('a stale review action cannot acknowledge a different claim', async t => {
  const f = shared(t), a = await f.open()
  a.type('first')
  await a.send.onclick()
  const review = a.action('已核对，写新消息')
  const b = await f.open()
  await b.review()
  b.type('second delivery')
  await b.send.onclick()
  await a.box.reload(who)
  await review.onclick()
  assert.equal((await f.desk.context(who)).delivery, 'unknown')
  assert.equal(a.area.value, 'second delivery')
  await a.review()
  assert.equal(a.area.value, '')
})

test('a missing home cannot hide an existing unknown receipt behind ordinary conflict recovery', async t => {
  const f = shared(t), a = await f.open(), b = await f.open()
  a.type('saved')
  await a.box.flushDraft()
  b.type('edit')
  await b.box.flushDraft()
  a.type('unconfirmed')
  await a.send.onclick()
  f.missingHome = true
  await b.action('核对后重新开始').onclick()
  assert.ok(b.action('已核对，写新消息') && b.area.readOnly)
  assert.equal(b.area.value, 'edit')
  assert.equal((await f.desk.context(who)).delivery, 'unknown')
})

for (const [reason, expected, action] of [
  ['refused', 'unavailable', 'blur'],
  ['no home', 'unavailable', 'refresh'],
  ['private', 'unavailable', 'blur'],
  ['changed home', 'changed', 'send'],
  ['expired', 'expired', 'refresh'],
]) test('a competing edit needs review when delivery ends with ' + reason, async t => {
  const options = { live: true }
  const f = shared(t), a = await f.open(), b = await f.open(options)
  await a.box.hydrate(who, true)
  b.type('local continuation')
  a.type('original')
  f.lookup = Promise.withResolvers()
  const posting = a.box.send(who, true)
  await settle()
  assert.ok(b.area.readOnly && b.action('重新核对回执'))
  const stale = options.loading = Promise.withResolvers()
  const checking = b.box.reload(who)
  await settle()
  delete options.loading
  f.refuse = reason === 'refused'
  f.missingHome = reason === 'no home'
  if (reason === 'changed home') f.home = 'other'
  if (reason === 'expired') f.now += 86_401_000
  if (reason === 'private') {
    f.private = b.recipient.private = true
    b.box.update()
    assert.equal(b.area.value, '')
    assert.equal(await f.desk.context(who), null)
  }
  f.lookup.resolve()
  assert.equal(await posting, expected)
  await settle()
  if (reason === 'private') {
    f.private = b.recipient.private = false
    b.box.update()
    await b.box.reload(who)
  }
  stale.resolve()
  await checking
  if (action === 'refresh') {
    await b.box.reload(who)
    await b.box.reload(who)
  }
  const retained = { text: 'original', version: 1 }
  assert.deepEqual((await f.desk.context(who)).draft, retained)
  if (action === 'send') await b.box.send(who, true)
  else b.area.onblur()
  await b.box.flushDraft()
  assert.deepEqual((await f.desk.context(who)).draft, retained)
  assert.equal(b.area.value, 'local continuation')
  assert.ok(!b.area.readOnly && b.send.disabled && b.action('核对后重新开始'))
  assert.deepEqual(f.sent, f.refuse ? ['original'] : [])
  f.missingHome = false
  await b.action('核对后重新开始').onclick()
  assert.ok(!b.send.disabled)
  b.area.onblur()
  await b.box.flushDraft()
  assert.deepEqual((await f.desk.context(who)).draft, retained)
  assert.equal(b.area.value, 'local continuation')
  b.type('local continuation revised')
  b.area.onblur()
  await b.box.flushDraft()
  assert.equal((await f.desk.context(who)).draft.text, 'local continuation revised')
})

for (const edit of [null, 'original', '', 'late match']) test('refused draft with local input ' + JSON.stringify(edit), async t => {
  const f = shared(t), a = await f.open(), b = await f.open({ live: true })
  if (edit === '') {
    a.type('previous')
    await a.box.flushDraft()
    await b.box.reload(who)
  }
  if (edit !== null) b.type(edit)
  a.type('original')
  f.refuse = true
  f.hold = Promise.withResolvers()
  const posting = a.send.onclick()
  await settle()
  assert.ok(b.area.readOnly)
  // An input event finishing a composition may match the retained original.
  if (edit === 'late match') b.type('original')
  f.hold.resolve()
  await posting
  await settle()
  b.area.onblur()
  await b.box.flushDraft()
  assert.equal((await f.desk.context(who)).draft.text, 'original')
  assert.equal(b.area.value, edit === '' ? '' : 'original')
  assert.equal(!!b.action('核对后重新开始'), edit === '')
  assert.ok(!a.send.disabled)
  await a.send.onclick()
  assert.deepEqual(f.sent, ['original', 'original'])
})

test('a blur between the delivery check and the expired chat lookup cannot replace the original', async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('previous turn')
  await a.send.onclick()
  const waiting = Promise.withResolvers(), resume = Promise.withResolvers()
  const b = await f.open({ verify() { waiting.resolve(); return resume.promise } })
  b.type('other window')
  f.lookup = Promise.withResolvers()
  a.type('original')
  const posting = a.box.send(who, true)
  await settle()
  await b.box.reload(who)
  assert.ok(b.action('重新核对回执'))
  f.now += 86_401_000
  f.lookup.resolve()
  assert.equal(await posting, 'expired')
  const resolving = b.box.reload(who)
  await waiting.promise
  b.area.onblur()
  await b.box.flushDraft()
  resume.resolve()
  await resolving
  assert.equal((await f.desk.context(who)).draft.text, 'original')
  assert.equal(b.area.value, 'other window')
  assert.ok(b.send.disabled && b.action('核对后重新开始'))
})

test('a new receipt on another home cannot silently redirect a local edit', async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('first')
  await a.send.onclick()
  const b = await f.open(), draft = b.box.draftFor(who)
  const { previous, sessionVersion } = draft
  b.type('local edit')
  f.home = 'new-home'
  a.type('second')
  await a.send.onclick()
  a.type('other edit')
  await a.box.flushDraft()
  const next = await f.desk.context(who)
  assert.ok(next.previous && next.previous !== previous && next.sessionVersion !== sessionVersion)
  assert.equal(next.draft.text, 'other edit')
  for (let i = 0; i < 2; i++) {
    await b.box.reload(who)
    assert.match(b.status.children.join(' '), /草稿已变更，主聊天已变化/)
    assert.ok(b.send.disabled && draft.conflict)
    assert.equal(draft.sessionVersion, sessionVersion)
    assert.equal(draft.previous, previous)
  }
  await b.box.send(who, true)
  assert.deepEqual(f.sent, ['first', 'second'])
  await b.action('核对后重新开始').onclick()
  assert.equal(draft.sessionVersion, next.sessionVersion)
  assert.equal(draft.previous, next.previous)
  assert.ok(!b.send.disabled)
  b.area.onblur()
  await b.box.flushDraft()
  assert.deepEqual((await f.desk.context(who)).draft, next.draft)
  await b.send.onclick()
  assert.deepEqual(f.sent, ['first', 'second', 'local edit'])
})

test('a draft review that discovers a new home cannot also approve it', async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('first')
  await a.send.onclick()
  const b = await f.open(), draft = b.box.draftFor(who)
  const original = draft.previous
  b.type('local edit')
  a.type('other edit')
  await a.box.flushDraft()
  f.home = 'new-home'
  await b.box.reload(who)
  assert.ok(original && draft.previous === original && draft.conflict && !draft.state)
  const stale = b.action('核对后重新开始')
  await stale.onclick()
  assert.match(b.status.children.join(' '), /草稿已变更，主聊天已变化/)
  await stale.onclick()
  b.area.onblur()
  await b.box.flushDraft()
  await b.box.send(who, true)
  assert.equal((await f.desk.context(who)).draft.text, 'other edit')
  assert.ok(b.send.disabled && draft.conflict)
  f.home = 'another-home'
  await b.action('核对后重新开始').onclick()
  assert.ok(b.send.disabled && draft.state === 'changed')
  await b.action('核对后重新开始').onclick()
  assert.equal(b.area.value, 'local edit')
  assert.ok(!b.send.disabled && !draft.previous)
  const retained = (await f.desk.context(who)).draft
  b.area.focus()
  b.area.onblur()
  await b.box.flushDraft()
  assert.deepEqual((await f.desk.context(who)).draft, retained)
  await b.box.reload(who)
  assert.equal(draft.sessionVersion, (await f.desk.context({ ...who, verify: true })).sessionVersion)
  assert.ok(!draft.previous && !b.send.disabled)
  f.home = 'third-home'
  await b.box.reload(who)
  assert.ok(draft.state === 'changed' && b.send.disabled)
  assert.deepEqual(f.sent, ['first'])
})

for (const late of [false, true]) test('expiry review preserves a competing draft saved ' +
  (late ? 'after the warning' : 'before the first review'), async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('first')
  await a.send.onclick()
  const b = await f.open()
  b.type('local')
  let editor = b
  if (!late) {
    f.home = 'new-home'
    a.type('second')
    await a.send.onclick()
    a.type('remote')
    await a.box.flushDraft()
    b.area.onblur()
    await b.box.flushDraft()
    await b.action('核对后重新开始').onclick()
    assert.match(b.status.children.join(' '), /主聊天已变化/)
    await b.action('核对后重新开始').onclick()
    b.area.onblur()
    await b.box.flushDraft()
    assert.equal((await f.desk.context(who)).draft.text, 'remote')
    b.box.closeEditor()
  }
  f.now += 86_401_000
  if (late) await b.box.reload(who)
  else {
    editor = b.compose()
    await settle()
  }
  assert.match(editor.status.children.join(' '), /回执已过期/)
  if (late) {
    a.type('remote')
    await a.box.flushDraft()
  }
  const saved = (await f.desk.context(who)).draft
  assert.equal(saved.text, 'remote')
  await editor.status.children.find(n => n.textContent === '核对后重新开始').onclick()
  assert.ok(!editor.send.disabled)
  editor.area.focus()
  editor.area.onblur()
  await b.box.flushDraft()
  assert.deepEqual((await f.desk.context(who)).draft, saved)
  const reopened = b.compose()
  await settle()
  assert.equal(reopened.area.value, 'local')
  assert.deepEqual(f.sent, late ? ['first'] : ['first', 'second'])
  reopened.type('revised')
  reopened.area.onblur()
  await b.box.flushDraft()
  assert.equal((await f.desk.context(who)).draft.text, 'revised')
})

for (const conflict of [false, true]) test('an expired receipt does not mask a delivery length error, conflict ' + conflict, async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('first')
  await a.send.onclick()
  const b = await f.open()
  if (conflict) {
    b.type('local edit')
    a.type('other edit')
    await a.box.flushDraft()
  }
  f.now += 86_401_000
  await b.box.reload(who)
  b.type('"'.repeat(15_000))
  assert.ok(b.send.disabled && b.action('核对后重新开始'))
  assert.match(b.status.children.join(' '), /回执已过期/)
  if (conflict) assert.match(b.status.children.join(' '), /草稿已变更/)
  assert.match(b.status.children.join(' '), /超出投递长度/)
  b.type('valid')
  assert.doesNotMatch(b.status.children.join(' '), /超出投递长度/)
  assert.ok(b.send.disabled && b.action('核对后重新开始'))
  assert.deepEqual(f.sent, ['first'])
})

for (const changed of [false, true]) test('a competing draft cannot mask ' + (changed ? 'a changed chat' : 'an expired receipt'), async t => {
  const f = shared(t), a = await f.open()
  f.accept = true
  a.type('first')
  await a.send.onclick()
  const b = await f.open()
  b.type('local edit')
  a.type('other edit')
  await a.box.flushDraft()
  f.now += 86_401_000
  if (changed) f.home = 'new-home'
  await b.box.reload(who)
  const draft = b.box.draftFor(who)
  assert.ok(draft.conflict && b.send.disabled)
  assert.equal(draft.state, changed ? 'changed' : 'expired')
  const copy = b.status.children.map(n => n.textContent ?? n).join(' ')
  assert.match(copy, /草稿已变更/)
  assert.match(copy, changed ? /主聊天已变化/ : /回执已过期/)
  b.area.onblur()
  await b.box.flushDraft()
  await b.box.send(who, true)
  assert.equal((await f.desk.context(who)).draft.text, 'other edit')
  await b.action('核对后重新开始').onclick()
  assert.equal(b.area.value, 'local edit')
  assert.ok(!draft.previous && !b.send.disabled)
  assert.equal(draft.sessionVersion, (await f.desk.context({ ...who, verify: true })).sessionVersion)
  assert.deepEqual(f.sent, ['first'])
})
