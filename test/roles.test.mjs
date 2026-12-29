import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compose } from '../local/casts.mjs'
import { root, publicHouse, settle } from '../local/house.mjs'
import { house, settle as open } from '../src/house.mjs'
import { learn, identity, outfit, allot, memory } from '../src/identity.mjs'
import { skinGroups, selectedSkin, assignModels, enginePets, matchesFigure } from '../src/registry.mjs'
import { parseModel } from '../local/gltf.mjs'

const m = compose(root)
const previous = compose(root, { casts: ['wild', 'makers', 'buddies'] })
const { roles, members, moe } = skinGroups(m)
const bot = { kind: 'bot', name: 'Sample', host: 'local', id: 'one', skin: '' }
const worker = { kind: 'agent', owner: bot.id, id: 'two' }
const team = [bot, worker]

test('specialist wardrobe preserves the paired cast and skin IDs', () => {
  assert.deepEqual(m.warnings, [])
  for (const [id, skill] of Object.entries(previous.skills)) assert.deepEqual(m.skills[id], skill)
  assert.deepEqual(m.models.filter(x => x.auto), previous.models.filter(x => x.auto))
  assert.deepEqual(members, skinGroups(previous).members)
  assert.equal(members.length, 25)
  assert.equal(roles.length, 14)
  assert.equal(new Set([...members, ...roles, ...moe].map(x => x.id)).size, 49)
  assert.equal(selectedSkin(m.models, 'speaker').id, 'planner')
  for (const look of [...roles, ...moe]) {
    assert.ok(!look.junior && !look.auto)
    const { json } = parseModel(readFileSync(join(root, look.file)))
    assert.ok(json.skins[0].joints.length)
    assert.equal(look.rig, 'animal')
    assert.equal(look.gait, 'carry')
    assert.equal(look.seat, 'lily')
    assert.ok(!look.sharedWalk && !json.images?.length && json.meshes[0].primitives.every(p => 'COLOR_0' in p.attributes))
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
  bot.skin = 'qa'
  learn(m, Object.fromEntries(memory))
  allot(team)
  assert.equal(outfit(worker, team, m.models), picked)
  assert.equal(outfit(bot, team, m.models), 'qa')
  bot.skin = ''
  assert.equal(outfit(worker, team, m.models), helper)
  assert.equal(outfit(bot, team, m.models), original)
  house.members = [{ bot: 'Sample', figure: 'painter' }]
  assert.equal(outfit(bot, team, m.models), 'painter')
  assert.equal(outfit(worker, team, m.models), helper)
})

test('all ten engines resolve to their own pets and empty collections stay hidden', () => {
  const roster = [...enginePets].map(([id]) => ({ kind: 'agent', id, agent: id.toUpperCase() }))
  const allocated = assignModels(m.models, roster)
  for (const [id, pet] of enginePets) {
    assert.equal(allocated.get(id).id, pet)
    assert.equal(allocated.get(id).agent, id)
  }
  assert.equal(assignModels(m.models, [{ kind: 'agent', id: 'z', agent: 'ZCode' }]).get('z').id, 'buddy-glm')
  assert.deepEqual(skinGroups(previous).moe, [])
})

test('Moe is opt-in, searchable, and summons existing companions', () => {
  assert.equal(moe.length, 10)
  assert.deepEqual(moe.filter(x => matchesFigure(x, 'ZCode')).map(x => x.id), ['moe-glm'])
  assert.deepEqual(moe.filter(x => matchesFigure(x, '香蕉')).map(x => x.id), ['moe-gemini'])
  assert.deepEqual(skinGroups({ ...m, hiddenSkins: moe.map(x => x.id) }).moe, [])
  open(publicHouse(settle()))
  for (const look of moe) {
    assert.ok(!look.auto && !look.agent && look.height >= 1.88 && look.height <= 2.06)
    assert.equal(Object.values(skinGroups(m)).flat().filter(x => x === look).length, 1)
    const chosen = { ...bot, skin: look.id }
    learn(m)
    allot([chosen, worker])
    const helper = outfit(worker, [chosen, worker], m.models)
    assert.equal(helper, m.skills[look.id].helper)
    assert.ok(previous.models.some(x => x.junior && x.id === helper))
  }
})
