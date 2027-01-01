import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmations } from '../local/confirm.mjs'

const item = { number: 4, uid: 'task', status: 'needs_you', owner: { botId: 'fern' },
  title: 'Choose a time', question: { eventId: 'event', text: 'When?' }, chat: { kind: 'home', id: 'home' } }
const address = { id: 'Desk:4', eventId: 'event' }

function board(t) {
  const host = { name: 'Desk', env: 'local' }
  const people = [{ id: 'fern', host: host.name, kind: 'bot', asks: 1 }]
  const calls = []
  const storage = { get: async () => null, set: async () => {} }
  const source = { page: async () => ({ items: [item] }), item }
  const inbox = confirmations({ people: () => people, hosts: [host, { name: 'Peer', env: 'other' }], storage, permissions: [], invalidate() {},
    async cli(env, kind, command, verb) {
      calls.push([env, kind, command, verb])
      if (kind === 'agent') return { status: 'accepted', receipt: { orcaSessionId: 'home', requestId: 'sent' } }
      return verb === 'list' ? source.page() : { item: source.item }
    } })
  t.after(() => inbox.dispose())
  return { host, people, calls, storage, source, inbox }
}

test('a departed reviewer stops a pending page and its continuation', async t => {
  const { people, calls, source, inbox } = board(t)
  const started = Promise.withResolvers(), page = Promise.withResolvers()
  source.page = () => { started.resolve(); return page.promise }
  const pending = inbox.list()
  await started.promise
  people.length = 0
  source.page = async () => ({ items: [] })
  page.resolve({ items: [item], nextCursor: 'more' })
  assert.deepEqual((await pending).rows, [])
  assert.equal(calls.length, 1)
})

test('a delayed receipt cannot return a question after its owner becomes private', async t => {
  const { people, storage, inbox } = board(t)
  const started = Promise.withResolvers(), receipt = Promise.withResolvers()
  storage.get = async () => { started.resolve(); return receipt.promise }
  const pending = inbox.list()
  await started.promise
  people[0].private = true
  receipt.resolve(null)
  assert.deepEqual((await pending).rows, [])
  assert.deepEqual((await inbox.list()).rows.map(r => r.kind), ['private'])
})

test('a private count with two possible computers cannot choose a chat by list order', async t => {
  const { people, inbox } = board(t)
  people[0].private = true
  people.push({ ...people[0], host: 'Peer' })
  const reference = { id: 'private-fern', eventId: '' }
  assert.equal(await inbox.open(reference, () => true), false)
  people.pop()
  assert.equal(await inbox.open(reference, () => true), true)
})

test('a display name reused by another computer cannot resolve an old review', async t => {
  const { host, calls, inbox } = board(t)
  await inbox.list()
  host.env = 'other'
  assert.equal(await inbox.send({ ...address, choices: [[]], notes: ['Tomorrow'] }), 'changed')
  assert.equal(await inbox.open(address, () => true), false)
  assert.equal(calls.length, 1)
})

test('disposing while a receipt is loading cannot arm a deferred action', async t => {
  const { storage, calls, inbox } = board(t)
  await inbox.list()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const receipt = Promise.withResolvers()
  storage.get = () => receipt.promise
  const job = inbox.schedule({ ...address, action: 'done' })
  inbox.dispose()
  receipt.resolve(null)
  const result = await job
  t.mock.timers.tick(5000)
  await new Promise(setImmediate)
  assert.equal(calls.length, 1)
  assert.equal(result.state, 'changed')
})

test('recently closed titles are hidden once the owner is protected', async t => {
  const { people, inbox, source } = board(t)
  await inbox.list()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const action = { ...address, action: 'done' }
  assert.equal((await inbox.schedule(action)).state, 'queued')
  t.mock.timers.tick(5000)
  await new Promise(setImmediate)
  source.item = { ...item, lastEventId: 'closed', status: 'done' }
  people[0].asks = 0
  assert.equal((await inbox.actionStatus(action)).state, 'updated')
  assert.equal((await inbox.list()).recent[0].title, item.title)
  people[0].private = true
  assert.deepEqual((await inbox.list()).recent, [])
})
