import test from 'node:test'
import assert from 'node:assert/strict'
import { bottleBox } from '../src/bottles.mjs'
import { messageLimit } from '../src/message-size.mjs'

const who = { id: 'fern', host: 'port' }

function mailbox(t, request) {
  const previous = globalThis.document
  globalThis.document = { documentElement: { dataset: {} } }
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document })
  return bottleBox({ request, button: () => ({}), shown: () => true, person: () => ({ ...who, kind: 'bot' }) })
}

test('saving must not silently redirect a desk click to a different conversation', async t => {
  const saved = Promise.withResolvers(), sent = []
  const box = mailbox(t, async (key, input) => {
    if (key === 'bottleContext') return saved.promise
    sent.push(input)
    return { state: 'unavailable' }
  })
  const draft = box.draftFor(who)
  Object.assign(draft, { text: 'ready', previous: 'first', sessionVersion: 'home' })
  const saving = box.keepDraft(who)
  const pending = box.send(who, true)
  Object.assign(draft, { previous: 'second', sessionVersion: 'other' })
  saved.resolve({ version: 1 })
  await Promise.all([saving, pending])
  assert.deepEqual(sent, [])
  assert.equal(draft.text, 'ready')
  await box.send(who, true)
  assert.equal(sent[0].previous, 'second')
  assert.equal(sent[0].sessionVersion, 'other')
})

test('an unsavable draft stays editable without a false cross-window conflict', async t => {
  const writes = []
  const box = mailbox(t, async (_, { draft }) => {
    writes.push(draft)
    return draft.length > messageLimit || draft.includes('\0') ? { conflict: true } : { version: 1 }
  })
  const draft = box.draftFor(who)
  for (const text of ['x'.repeat(messageLimit + 1), 'a\0b', 'shortened']) {
    draft.text = text
    await box.keepDraft(who)
    assert.ok(!draft.conflict)
  }
  assert.deepEqual(writes, ['shortened'])
  assert.equal(draft.synced, 'shortened')
})

test('an old context cannot replace a newer continuation at the same draft revision', async t => {
  const late = Promise.withResolvers()
  const current = { draft: { version: 0, text: '' }, turns: [], previous: 'new', sessionVersion: 'home' }
  let first = true
  const box = mailbox(t, async () => {
    if (!first) return current
    first = false
    return late.promise
  })
  const opening = box.hydrate(who)
  await box.hydrate(who)
  late.resolve({ ...current, previous: 'old' })
  await opening
  assert.equal(box.draftFor(who).previous, 'new')
})

test('late verification cannot unlock a send whose delivery is unknown', async t => {
  const verify = Promise.withResolvers(), checking = Promise.withResolvers()
  const context = { draft: { version: 0, text: '' }, turns: [], previous: null, sessionVersion: 'home' }
  const box = mailbox(t, async (key, input) => {
    if (key === 'bottleSend') throw Error('interrupted')
    if (input.verify) {
      checking.resolve()
      return verify.promise
    }
    return context
  })
  const draft = box.draftFor(who)
  Object.assign(draft, { previous: 'old', sessionVersion: 'home' })
  const opening = box.hydrate(who)
  await checking.promise
  draft.text = 'check delivery'
  await box.send(who, true)
  assert.equal(draft.state, 'unknown')
  verify.resolve(context)
  await opening
  assert.equal(draft.state, 'unknown')
  assert.equal(draft.text, 'check delivery')
})
