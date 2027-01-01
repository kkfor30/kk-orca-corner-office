import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmations, createDelivery } from '../local/confirm.mjs'
import { assignmentDelivery, rollDesk } from '../local/roll.mjs'
import { bottleDesk } from '../local/bottle.mjs'
import { destinations } from '../local/jump.mjs'
import { memberRoutes } from '../src/presence.mjs'

const host = { name: 'Desk', env: 'local' }
const bot = { id: 'fern', host: host.name, kind: 'bot', asks: 1, canOpen: true }

test('an ID-only jump never picks the first of two computers', async () => {
  const roster = [bot, { ...bot, host: 'Peer' }]
  const opened = []
  const jump = destinations({ people: () => roster, hosts: [host, { name: 'Peer', env: 'other' }],
    openLink: async link => opened.push(link) })
  assert.equal((await jump.member({ id: bot.id })).state, 'failed')
  roster.reverse()
  assert.equal((await jump.member({ id: bot.id })).state, 'failed')
  assert.deepEqual(opened, [])
  assert.equal((await jump.member({ id: bot.id, computer: 'Peer' })).state, 'sidebar')
  assert.equal((await jump.member({ id: bot.id, computer: 'Missing' })).state, 'failed')
  assert.deepEqual(opened, [])
  roster.shift()
  assert.equal((await jump.member({ id: bot.id })).state, 'requested')
  assert.deepEqual(opened, ['orca://bot/fern'])
})

test('both views keep namesake desks, reviews and receipts bound across roster reversals and absences', async () => {
  const pair = ['East', 'West'].map(computer => ({ ...bot, computer, name: 'Fern', host: '1F' }))
  const routes = memberRoutes(async (name, data) => {
    if (name === 'questions') return { rows: pair.map(p => ({ person: p.id, computer: p.computer })) }
    if (name === 'bottles') return { rows: [{ id: bot.id, host: 'West' }] }
    return data
  })
  const [east, west] = routes.roster(pair)
  assert.notEqual(east.id, west.id)
  assert.equal(routes.roster([pair[1]])[0].id, west.id)
  assert.equal(routes.roster([...pair].reverse())[1].id, east.id)
  assert.deepEqual((await routes.request('questions')).rows.map(r => r.person), [east.id, west.id])
  assert.equal((await routes.request('bottles')).rows[0].id, west.id)
  for (const p of [west, east]) {
    assert.deepEqual(await routes.request('open', { id: p.id }), { id: bot.id, computer: p.computer })
    const target = { id: p.id, host: p.computer }
    assert.deepEqual(await routes.request('bottleSend', target), { id: bot.id, host: p.computer })
    assert.deepEqual(await routes.request('privateAccess', { person: p.id }), { person: bot.id, computer: p.computer })
  }
})

for (const action of ['answer', 'comment', 'assign', 'bottle']) {
  test(action + ' stops when the recipient becomes private during receipt persistence', async t => {
    const person = { ...bot }
    const writing = Promise.withResolvers(), release = Promise.withResolvers()
    const calls = []
    const marks = new Map()
    const storage = { get: async key => marks.get(key), set: async (key, value) => {
      marks.set(key, value)
      writing.resolve()
      await release.promise
    } }
    const item = { number: 1, uid: 'one', owner: { botId: bot.id }, status: 'needs_you',
      question: { eventId: 'event', text: 'When?' }, chat: { kind: 'home', id: 'home' } }
    const desk = { people: () => [person], hosts: [host], storage,
      async cli(env, kind, cmd, verb) {
        if (cmd === 'chats') return { chats: [{ id: 'home', home: true }] }
        if (cmd === 'item') return verb === 'list' ? { items: [item] } : { item }
        calls.push(cmd)
        return { status: 'accepted', receipt: { orcaSessionId: 'home', requestId: 'one' } }
      } }
    const deliver = assignmentDelivery(createDelivery(desk))
    const input = { id: bot.id, text: 'Tomorrow', requestId: 'v2-' + Date.now() + '-test-request-token' }
    let send
    if (action === 'assign') send = () => rollDesk({ ...desk, deliver }).assign(input)
    else if (action === 'bottle') send = () => bottleDesk({ ...desk, deliver }).send({ ...input, host: bot.host }).then(r => r.state)
    else {
      const inbox = confirmations({ ...desk, permissions: [], invalidate() {} })
      t.after(() => inbox.dispose())
      const [{ id, eventId }] = (await inbox.list()).rows
      send = () => action === 'answer' ? inbox.send({ id, eventId, choices: [[]], notes: ['Tomorrow'] })
        : inbox.comment({ id, eventId, text: 'Tomorrow', nonce: 'test-comment' })
    }
    const pending = send()
    await writing.promise
    person.private = true
    release.resolve()
    assert.equal(await pending, 'unavailable')
    assert.deepEqual(calls, [])
    person.private = false
    assert.equal(await send(), 'accepted')
    assert.equal(await send(), 'sent')
    assert.deepEqual(calls, ['send'])
  })
}
