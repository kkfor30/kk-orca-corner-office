import assert from 'node:assert/strict'
import test from 'node:test'
import { bottleDesk } from '../local/bottle.mjs'
import { bottleBox } from '../src/bottles.mjs'
import { createDelivery } from '../local/confirm.mjs'
import { assignmentDelivery } from '../local/roll.mjs'
import { fitsMessage, messageLimit } from '../src/message-size.mjs'

const user = text => ({ kind: 'message', role: 'user', text })
const answer = text => ({ kind: 'message', role: 'assistant', text })
const token = n => 'test-request-token-' + n

function fixture() {
  const people = [
    { id: 'fern', kind: 'bot', host: 'port' },
    { id: 'gull', kind: 'bot', host: 'hill' },
  ]
  const hosts = [{ name: 'port', env: 'local' }, { name: 'hill', env: 'paired' }]
  const home = new Map([['local', 'chat-fern'], ['paired', 'chat-gull']])
  const history = new Map([['chat-fern', []], ['chat-gull', []]])
  const receipts = new Map(), saved = new Map(), calls = []
  const storage = {
    async get(key) { return saved.get(key) },
    async set(key, value) { saved.set(key, structuredClone(value)) },
  }
  let time = 50_000, refuse = false, uncertain = false
  const cli = async (env, a, b, address, option, value) => {
    calls.push([env, a, b, address, option])
    if (a === 'bot' && b === 'chats') return { chats: [{ home: true, id: home.get(env) }] }
    if (a !== 'agent') throw Error('unexpected fixture command')
    const chat = address.replace(/^orca_session_id:/, '')
    if (b === 'read') {
      return { kind: 'chat', state: 'done', orcaSessionId: chat, entries: history.get(chat)?.slice(-Number(value)) ?? [] }
    }
    if (b === 'send') {
      if (refuse) return { status: 'refused' }
      if (uncertain) throw Error('fixture transport interrupted')
      history.get(chat).push(user(value))
      const requestId = 'send-' + receipts.size
      receipts.set(requestId, { requestId, orcaSessionId: chat, status: 'timed_out', stage: 'queued' })
      return { status: 'accepted', receipt: { requestId, orcaSessionId: chat, delivery: 'admitted_queued' } }
    }
    if (b === 'wait') return receipts.get(address)
    throw Error('unexpected fixture command')
  }
  const start = () => bottleDesk({
    cli, storage, deliver: assignmentDelivery(createDelivery({ cli, storage })), people: () => people, hosts, now: () => time,
  })
  const desk = start()
  const send = (n, text, input = {}) => desk.send({ id: 'fern', host: 'port', requestId: token(n), text, desk: true, ...input })
  const finish = (n, text, result = {}) => {
    const receipt = receipts.get('send-' + n)
    history.get(receipt.orcaSessionId).push(answer(text))
    Object.assign(receipt, { status: 'done', outcome: 'success', turn: 'own', ...result })
  }
  return {
    desk, start, send, finish, history, receipts, home, saved, calls, people,
    advance: () => {time += 6500},
    mode: (flags = {}) => { ({ refuse, uncertain } = flags) },
  }
}

test('closing a new desk with unchanged asks keeps one receipt check and no polling', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const previous = globalThis.document
  globalThis.document = { documentElement: { dataset: { desktop: '1' } }, body: { append() {} } }
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document })
  const who = { id: 'fern', host: 'port' }, watches = []
  let open = true, token
  const box = bottleBox({
    button: () => ({}), shown: () => true,
    person: () => ({ ...who, kind: 'bot', asks: 1, idleSince: null }),
    request: async (key, input) => {
      if (key === 'bottleSend') {
        token = input.requestId
        return { state: 'accepted' }
      }
      watches.push(input.watch)
      return [{ ...who, token, desk: true, state: 'running' }]
    },
  })
  box.attachDesk({ showing: () => open, changed() {} })
  box.draftFor(who).text = 'Hello'
  await box.send(who, true)
  open = false
  box.viewChanged()
  assert.deepEqual(watches, [])
  t.mock.timers.tick(4800)
  await Promise.resolve()
  assert.equal(box.thread(who)[0].state, 'running')
  t.mock.timers.tick(30000)
  assert.deepEqual(watches, [token])
})

test('desk reads verified long turns once, preserves context and keeps storage free of message text', async () => {
  const f = fixture()
  const prompt = '请检查这份测试清单。'.repeat(80), reply = '测试回信。'.repeat(170)
  assert.equal((await f.send(1, prompt)).state, 'accepted')
  assert.equal((await f.desk.list())[0].state, 'queued')
  assert.equal(f.calls.filter(call => call[2] === 'wait').length, 0)
  f.finish(0, reply)
  assert.equal((await f.desk.list({ watch: token(1) }))[0].state, 'done')
  const before = f.calls.filter(call => call[2] === 'read').length
  const preview = await f.desk.read({ token: token(1), peek: true })
  assert.equal(Array.from(preview.text).length, 500)
  assert.equal(preview.truncated, true)
  assert.deepEqual(await f.desk.read({ token: token(1), acknowledge: true }), { read: true })
  assert.deepEqual(await f.desk.list(), [])
  assert.deepEqual(await f.desk.read({ token: token(1), full: true, peek: true }), { text: reply, full: true })
  assert.equal(f.calls.filter(call => call[2] === 'read').length, before + 1)
  assert.equal((await f.send(2, prompt, { previous: token(1) })).state, 'accepted')
  f.finish(1, '同一句追问的第二次回复')
  assert.equal((await f.desk.list({ watch: token(2) }))[0].state, 'done')
  assert.equal((await f.desk.read({ token: token(2), full: true })).text, '同一句追问的第二次回复')
  assert.equal(JSON.stringify([...f.saved]).includes(prompt), false)
  assert.equal(JSON.stringify([...f.saved]).includes(reply), false)
})

test('desk refuses to attribute a shared, overlapping or shortened answer and checks the original chat', async () => {
  for (const mode of ['overlap', 'shortened', 'shared', 'session', 'restart']) {
    const f = fixture()
    await f.send(1, '同文')
    f.finish(0, '正确回信', mode === 'shared' ? { turn: 'shared' } : {})
    if (mode === 'overlap') f.history.get('chat-fern').push(user('同文'), answer('别人的回信'))
    if (mode === 'shortened') f.history.get('chat-fern').at(-1).shortened = true
    if (mode === 'session') f.receipts.get('send-0').orcaSessionId = 'other-chat'
    const desk = mode === 'restart' ? f.start() : f.desk
    await desk.list({ watch: token(1) })
    assert.deepEqual(await desk.read({ token: token(1), full: true }), { chat: true }, mode)
    let opened
    await desk.open({ id: 'fern', host: 'port', token: token(1) }, ref => { opened = ref })
    assert.equal(opened.chat, 'chat-fern', mode)
  }
})

test('routing is scoped to Bot, host and Home Chat; a refused or uncertain send never retries itself', async () => {
  const f = fixture()
  assert.equal((await f.send(1, '跨机地址不符', { host: 'hill' })).state, 'unavailable')
  assert.equal((await f.send(2, '本机请求')).state, 'accepted')
  assert.equal((await f.send(3, '远端请求', { id: 'gull', host: 'hill' })).state, 'accepted')
  f.finish(0, '本机回信')
  f.finish(1, '远端回信')
  await f.desk.list({ watch: token(3) })
  assert.equal((await f.desk.read({ token: token(3), full: true })).text, '远端回信')
  assert.equal(await f.desk.read({ token: token(2), full: true }), null)
  await f.desk.list({ watch: token(2) })
  assert.equal((await f.desk.read({ token: token(2), full: true })).text, '本机回信')
  f.home.set('local', 'new-home')
  assert.equal((await f.send(4, '接续旧会话', { previous: token(2) })).state, 'changed')
  f.home.set('local', 'chat-fern')
  f.mode({ refuse: true })
  assert.equal((await f.send(5, '可手动重试')).state, 'unavailable')
  f.mode({ uncertain: true })
  assert.equal((await f.send(6, '结果不明')).state, 'unknown')
  f.mode()
  assert.equal((await f.send(7, '结果不明')).state, 'unknown')
  const sent = f.calls.filter(call => call[2] === 'send')
  assert.equal(sent.length, 4)
  f.people[1].offline = true
  assert.equal((await f.send(8, '离线', { id: 'gull', host: 'hill' })).state, 'unavailable')
})

test('a changed roster can settle an inactive desk without polling steady turns twice', async () => {
  const f = fixture()
  assert.equal((await f.send(1, '消息')).state, 'accepted')
  f.people[0].busy = true
  const watch = { watch: token(1) }
  assert.equal((await f.desk.list(watch))[0].state, 'queued')
  f.finish(0, '收到')
  assert.equal((await f.desk.list(watch))[0].state, 'queued')
  assert.equal(f.calls.filter(call => call[2] === 'wait').length, 1)
  f.people[0].busy = false
  assert.equal((await f.desk.list(watch))[0].state, 'done')
  assert.equal(f.calls.filter(call => call[2] === 'wait').length, 2)
  f.people[0].private = true
  assert.equal(await f.desk.read({ token: token(1), peek: true }), null)
  assert.equal(await f.desk.context({ id: 'fern', host: 'port' }), null)
})

test('a desk needs an explicit host even when only one Bot matches', async () => {
  const f = fixture()
  assert.equal((await f.send(1, '未选设备', { host: '' })).state, 'invalid')
  assert.equal(await f.desk.context({ id: 'fern', host: '' }), null)
  assert.equal(f.calls.length, 0)
})

test('overlapping draft saves share a revision and a delayed read cannot rewind it', async t => {
  const { desk } = fixture()
  const who = { id: 'fern', host: 'port' }
  const late = Promise.withResolvers()
  const previous = globalThis.document
  globalThis.document = { documentElement: { dataset: {} } }
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document })
  const box = bottleBox({
    button: () => ({}), shown: () => true,
    request: (_, input) => input.draft === undefined ? late.promise : desk.context(input),
  })
  const draft = box.draftFor(who)
  draft.text = 'First'
  const first = box.keepDraft(who)
  draft.text = 'Second'
  await Promise.all([first, box.keepDraft(who), box.keepDraft(who)])
  assert.ok(!draft.conflict)
  const earlier = await desk.context(who)
  assert.deepEqual(earlier.draft, { text: 'Second', version: 2 })
  const loading = box.hydrate(who)
  for (const text of ['Third', 'Second']) {
    draft.text = text
    await box.keepDraft(who)
  }
  late.resolve(earlier)
  await loading
  assert.equal(draft.version, 4)
  await desk.context({ ...who, draft: 'A different window', version: 4 })
  draft.text = 'Unsaved local edit'
  await box.keepDraft(who)
  assert.equal(draft.conflict, true)
  assert.equal((await desk.context(who)).draft.text, 'A different window')
})

test('the legacy bottle keeps its receipt, preview and explicit open path', async () => {
  const f = fixture()
  await f.desk.send({ id: 'fern', text: '纸条', requestId: token(1) })
  f.finish(0, '回'.repeat(501))
  const [row] = await f.desk.list()
  assert.equal(row.state, 'done')
  assert.deepEqual(await f.desk.read({ token: token(1) }), { text: '回'.repeat(500), truncated: true })
  assert.deepEqual(await f.desk.list(), [])
})

test('message length rejects the transport boundary and Windows quoting overhead without truncation', () => {
  assert.equal(fitsMessage('问'.repeat(messageLimit)), true)
  assert.equal(fitsMessage('问'.repeat(messageLimit + 1)), false)
  assert.equal(fitsMessage('"'.repeat(messageLimit)), false)
  assert.equal(fitsMessage('问\0答'), false)
})
