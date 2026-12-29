import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compose } from '../local/casts.mjs'
import { root, publicHouse, settle } from '../local/house.mjs'
import { house, settle as open } from '../src/house.mjs'
import { learn, identity, outfit, allot, memory } from '../src/identity.mjs'
import { skinGroups, selectedSkin, assignModels } from '../src/registry.mjs'
import { parseModel } from '../local/gltf.mjs'

const m = compose(root)
const previous = compose(root, { casts: ['wild', 'makers', 'buddies'] })
const { roles, members } = skinGroups(m)
const bot = { kind: 'bot', name: 'Sample', host: 'local', id: 'one', skin: '' }
const worker = { kind: 'agent', owner: bot.id, id: 'two' }
const team = [bot, worker]

test('specialist wardrobe preserves the paired cast and skin IDs', () => {
  assert.deepEqual(m.warnings, [])
  assert.deepEqual(m.skills, previous.skills)
  assert.deepEqual(m.models.filter(x => x.auto), previous.models.filter(x => x.auto))
  assert.deepEqual(members, skinGroups(previous).members)
  assert.equal(members.length, 24)
  assert.equal(roles.length, 19)
  assert.equal(new Set([...members, ...roles].map(x => x.id)).size, 43)
  assert.equal(selectedSkin(m.models, 'speaker').id, 'planner')
  for (const look of roles) {
    assert.ok(look.sharedWalk && !look.junior && !look.auto)
    const { json } = parseModel(readFileSync(join(root, look.file)))
    assert.ok(json.skins[0].joints.length && json.images[0].mimeType === 'image/png')
    assert.equal(readFileSync(join(root, look.portrait)).toString('ascii', 8, 12), 'WEBP')
  }
})

test('choosing a specialist, reopening and resetting keep the same helper', () => {
  open(publicHouse(settle()))
  learn(m)
  allot(team)
  const original = outfit(bot, team, m.models)
  const helper = outfit(worker, team, m.models)
  assert.ok(original && helper && identity(bot))
  for (const look of roles) {
    bot.skin = look.id
    learn(m, Object.fromEntries(memory))
    allot(team)
    const skin = outfit(bot, team, m.models)
    assert.equal(assignModels(m.models, [{ ...bot, skin }]).get(bot.id).id, look.id)
    assert.equal(outfit(worker, team, m.models), helper)
    assert.equal(identity(bot), identity({ ...bot, skin: '' }))
  }
  const chosen = members.find(m => m.id !== original)
  bot.skin = chosen.id
  const picked = outfit(worker, team, m.models)
  bot.pair = chosen.id
  bot.skin = 'growth'
  learn(m, Object.fromEntries(memory))
  allot(team)
  assert.equal(outfit(worker, team, m.models), picked)
  assert.equal(outfit(bot, team, m.models), 'growth')
  bot.skin = ''
  assert.equal(outfit(worker, team, m.models), helper)
  assert.equal(outfit(bot, team, m.models), original)
  house.members = [{ bot: 'Sample', figure: 'painter' }]
  assert.equal(outfit(bot, team, m.models), 'painter')
  assert.equal(outfit(worker, team, m.models), helper)
})
