import test from 'node:test'
import assert from 'node:assert/strict'
import { seatingDesk } from '../local/devices.mjs'
import { start, deactivate } from '../local/plugin.mjs'
import { makeReader } from '../local/team.mjs'

test('a disabled peer cannot rejoin with cached tool permissions after a failed connection', async () => {
  const home = { name: 'Home', env: 'local' }, peer = { name: 'Peer', env: 'peer' }
  const permissions = [], cache = new Map()
  let offline = false
  const load = async (host, bindings, waiting) => {
    if (host === home) return []
    if (offline) throw Error('Disconnected')
    waiting.push({ host: host.name, person: 'fern', address: 'term_waiting' })
    return [{ id: 'fern', name: 'Fern', host: host.name, kind: 'bot', asks: 1 }]
  }
  const collect = hosts => makeReader(hosts, async () => ({ available: false }), permissions, cache, load)(true)
  await collect([home, peer])
  assert.equal(permissions.length, 1)
  await collect([home])
  assert.deepEqual(permissions, [])
  offline = true
  const failed = await collect([home, peer])
  assert.deepEqual(failed.lost, ['Peer'])
  assert.deepEqual(failed.people, [])
  assert.deepEqual(permissions, [])
  offline = false
  assert.equal((await collect([home, peer])).people[0].id, 'fern')
  assert.equal(permissions.length, 1)
})

test('a cold offline roster keeps saved floors until a complete reading confirms departures', async () => {
  const house = { computers: [{ name: 'Desk', env: 'local' }] }
  const original = { edited: true, order: [['fern', 2], ['pine', 1]] }
  let saved = structuredClone(original)
  const storage = { get: async () => structuredClone(saved), set: async (_, next) => { saved = next } }
  const desk = seatingDesk(house, storage)
  await desk.ready
  assert.equal(desk.view({ people: [], lost: ['Desk'] }).devices[0].count, null)
  await desk.save()
  assert.deepEqual(saved, original)
  const member = id => ({ id, host: 'Desk', kind: 'bot' })
  const back = desk.view({ people: [member('fern'), member('sprout')], lost: [] })
  assert.deepEqual(back.order, [['fern', 2], ['sprout', 1]])
  await desk.save()
  assert.deepEqual(saved.order, back.order)
  desk.view({ people: [], lost: [] })
  await desk.save()
  assert.deepEqual(saved.order, [])
})

test('deactivation revokes an assignment still waiting for its delivery marker', async t => {
  const handlers = {}, sends = []
  const writing = Promise.withResolvers(), release = Promise.withResolvers()
  const storage = { get: async () => null, async set(key) {
    if (key.startsWith('roll-')) { writing.resolve(); await release.promise }
  } }
  start({ storage, panels: { post() {}, handle(name, call) { handlers[name] = call } } }, {
    permissions: [], gpu: { stop() {} },
    read: async () => ({ people: [{ id: 'fern', kind: 'bot', host: 'local', asks: 0 }], lost: [] }),
    async command(env, kind, cmd) {
      if (cmd === 'chats') return { chats: [{ id: 'home', home: true }] }
      sends.push(cmd)
      return { status: 'accepted', receipt: { orcaSessionId: 'home', requestId: 'sent' } }
    },
  })
  t.after(() => deactivate())
  await handlers['office.get']()
  const job = handlers['office.assign']({ id: 'fern', text: 'Tomorrow', requestId: 'test-request-token' })
  await writing.promise
  deactivate()
  release.resolve()
  assert.equal(await job, 'unavailable')
  assert.deepEqual(sends, [])
})
