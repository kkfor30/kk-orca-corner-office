import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { missingSources, plainPortraits } from '../src/plain.mjs'
import { tally } from '../src/presence.mjs'
import { bindSlot } from '../src/bay-dock.mjs'
import { placements } from '../src/tokens/display.mjs'
import { activeRoster, onSite, assignModels, deskGroup, deskLabels, skinGroups, enginePets, figureCaption, matchesFigure } from '../src/registry.mjs'
import { learn, outfit } from '../src/identity.mjs'
import { catalog, pets, partners, portraitPath } from '../src/tokens/catalog.mjs'
import { automaticStyle, change, savedStyle, styleOf } from '../src/tokens/preferences.mjs'
import { ledger, seats } from '../src/tokens/roster.mjs'
import { pedestal, portraitSheet, standeeIds } from '../src/tokens/standees.mjs'

const manifest = JSON.parse(readFileSync(new URL('../casts/manifest.json', import.meta.url)))
const { models } = manifest
const bot = { kind: 'bot', id: 'a', name: 'A', skin: 'wild-polar' }
const worker = { kind: 'agent', owner: bot.id, busy: true, id: 'w', agent: 'Claude' }

test('simple view marks unknown activity and honors a desk partner override', () => {
  const people = [{ ...bot, host: 'port', unknown: true }, worker]
  const snapshot = { people, tokens: { byBot: { a: 'call-breeze' } } }
  assert.deepEqual(missingSources(tally(people, snapshot)), ['port'])
  assert.equal(plainPortraits(models, people, snapshot).get(worker.id).id, 'call-breeze')
})

test('a buddies-only stand disables the empty main slot and keeps helpers selectable', () => {
  const groups = Object.fromEntries(Object.keys(deskLabels).map(key => [key, []]))
  const main = {}, helper = {}, picked = []
  bindSlot(main, false, groups, key => picked.push(key))
  bindSlot(helper, true, groups, key => picked.push(key))
  assert.equal(main.disabled, true)
  assert.equal(helper.disabled, false)
  main.onclick()
  helper.onclick()
  assert.deepEqual(picked, ['auto'])
})

test('automatic selection and undo accept old global defaults without reviving invalid overrides', () => {
  for (const all of ['auto','each','bottle','removed',undefined]) {
    for (const prior of ['auto','each','bottle','removed',undefined,'buddy-coral']) {
      const prefs = {all, byBot: {a: prior, b: 'shell'}}
      const before = styleOf(prefs,'a')
      const undo = savedStyle(prefs,'a')
      const next = change(prefs, {owner:'a',style:automaticStyle(prefs,'a')}, [bot])
      assert.equal(styleOf(next,'a'), 'auto')
      assert.equal(next.byBot.a, ['each','bottle'].includes(all) ? 'auto' : undefined)
      assert.equal(next.byBot.b, 'shell')
      assert.equal(styleOf(change(next, {owner:'a',style:undo}, [bot]), 'a'), before)
      const global = change(prefs, {owner:'',style:automaticStyle(prefs)}, [bot])
      assert.equal(global.all, 'auto')
      assert.equal(styleOf(global,'b'), 'shell')
      const restored = change(global, {owner:'',style:savedStyle(prefs)}, [bot])
      assert.equal(styleOf(restored,'c'), styleOf(prefs,'c'))
    }
  }
})

test('the seating cap never truncates live tasks or approvals; a freed chair removes one standee', () => {
  const workers = Array.from({length:29}, (_,i) => ({ ...worker, id:'w'+i, asks:Number(i===28) }))
  const book = ledger()
  const read = () => {
    const reports = [bot,...workers]
    const roster = activeRoster(reports)
    const seats = onSite(roster)
    book.update(reports, roster)
    const desks = new Map(seats.map((person,i) => [person.id,i]))
    const rows = book.rows(roster, [], desks)
    assert.ok(rows.every(row => !desks.has(row.id)))
    return [roster.filter(p=>p.busy).length, seats.length-1, rows.length]
  }
  assert.deepEqual(read(), [29,24,5])
  Object.assign(workers[0], {busy:false,finished:true,recent:true})
  assert.deepEqual(read(), [28,24,4])
  for(const p of workers)Object.assign(p, {busy:false,finished:true,asks:0})
  assert.deepEqual(read(), [0,0,0])
})

test('only the 39 main figures and custom imports belong to the Bot shelf', () => {
  const shelf = Object.values(skinGroups(manifest)).flat()
  assert.deepEqual(Object.keys(deskLabels), ['crews', 'roles', 'moe', 'custom'])
  assert.deepEqual(Object.keys(deskLabels).map(key => shelf.filter(m => deskGroup(m) === key).length), [15, 14, 10, 0])
  assert.equal(shelf.length, 39)
  const bots = Array.from({length: 40}, (_, i) => ({ ...bot, id: String(i), skin: '' }))
  assert.ok([...assignModels(models, bots).values()].every(m => !pets.has(m.id)))
  assert.equal(outfit({ ...bot, skin: 'buddy-coral' }, [], models), 'buddy-coral')
  const onlyPets = models.filter(m => pets.has(m.id))
  assert.ok(assignModels(onlyPets, [bots[0]]).get('0'))
})

test('each worker figure drives both the assigned glTF and the handoff style', () => {
  learn(manifest)
  assert.deepEqual([pets.size, partners.size, catalog.size], [10, 14, 10])
  const book = ledger()
  book.update([worker], [bot])
  for (const id of standeeIds) {
    const global = change({}, { style: id })
    const override = change({ all: 'boat' }, { owner: bot.id, style: id }, [bot])
    for (const prefs of [global, override]) {
      const skin = outfit(worker, [bot], models, prefs)
      assert.equal(skin, id)
      assert.ok(assignModels(models, [{ ...worker, skin }]).get(worker.id).file)
      const tokenStyle = styleOf(prefs, bot.id)
      assert.equal(book.rows([{ ...bot, tokenStyle }], [], new Map())[0].style, id)
    }
    assert.equal(outfit(worker, [bot], models, change(global, { owner: bot.id, style: 'auto' }, [bot])), 'buddy-coral')
  }
  for (const all of ['auto', 'each', ...catalog.keys()])
    assert.equal(outfit(worker, [bot], models, { all }), 'buddy-coral')
})

test('seated workers stay off both surfaces while overflow and receipts appear once', () => {
  const book = ledger()
  const desks = new Map([[bot.id, 0], ['w', 1], ['second', 2]])
  const workers = [worker, { ...worker, id: 'second' }]
  book.update(workers, [bot, ...workers])
  assert.deepEqual(book.rows([bot], [], desks), [])
  const extras = Array.from({length: 5}, (_, i) => ({ ...worker, id: 'extra' + i }))
  book.update([...workers, ...extras, { ...worker, id: 'error', busy: false, failed: true }], [bot, ...workers])
  const landed = [{ ...worker, id: 'back', at: 1 }, { ...worker, at: 2 }]
  const rows = book.rows([bot], landed, desks)
  const { perDesk, counter } = placements(rows, [{}])
  assert.deepEqual(perDesk.get(0).map(r => r.id), extras.map(p => p.id))
  assert.deepEqual(counter.map(r => r.tone).sort(), ['done', 'failed'])
  assert.equal(placements(rows, []).counter.length, 7)
  assert.equal(book.rows([bot], landed, desks, new Set(['second'])).filter(r => r.id === 'w').length, 1)
})

test('pet and moe captions pair a distinct localized title with one searchable engine', () => {
  const names = ['Claude', 'Codex', 'Gemini', 'DeepSeek', 'Kimi', 'Grok', 'Antigravity', 'Qwen', 'OpenCode', 'GLM']
  for (const name of names) {
    const key = name.toLowerCase()
    const moe = 'moe-' + ({ antigravity: 'anti', opencode: 'open' }[key] ?? key)
    for (const id of [enginePets.get(key), moe]) {
      const m = models.find(m => m.id === id)
      if (id === moe) assert.equal(m.agent, undefined)
      for (const label of [m.name, m.en]) {
        const { title, engine, full } = figureCaption(m, label)
        assert.equal(engine, name)
        assert.equal(title, label.split(' · ').at(-1))
        assert.equal(full.split(engine).length, 2)
        assert.ok(matchesFigure(m, full))
      }
    }
  }
})

test('engine pets precede inherited outfits but preserve explicit worker looks', () => {
  learn(manifest)
  for (const [agent, id] of enginePets)
    assert.equal(outfit({ ...worker, agent }, [bot], models), id)
  assert.equal(outfit({ ...worker, agent: 'ZCode2' }, [bot], models), 'buddy-glm')
  for (const field of ['skin', 'look'])
    assert.equal(outfit({ ...worker, [field]: 'planner' }, [bot], models), 'planner')
  assert.equal(outfit({ ...worker, agent: 'unknown' }, [bot], models), manifest.skills['wild-polar'].helper)
})

test('dispatch and return use the feed even for helpers outside the visible floor', () => {
  const book = ledger()
  book.update([worker], [bot])
  const rows = prefs => book.rows([{ ...bot, tokenStyle: styleOf(prefs, bot.id) }],
    [{ ...worker, id: 'back', agent: 'Codex2', at: 1 }, { ...worker, id: 'other', agent: '?', at: 2 }], new Map())
  assert.deepEqual(rows().map(r => r.style), ['buddy-capsule', 'bottle', 'buddy-coral'])
  for (const all of ['each', 'boat', 'bottle']) {
    const prefs = { all }
    assert.ok(rows(prefs).every(r => catalog.has(r.style) && r.style === styleOf(prefs, bot.id)))
    const personal = change(prefs, { owner: bot.id, style: 'shell' }, [bot])
    assert.ok(rows(change(personal, { style: 'auto' })).every(r => r.style === 'shell'))
    assert.ok(rows(personal).every(r => r.style === 'shell'))
  }
  assert.throws(() => change({}, { style: 'moe-open' }))
  const mixed = Array.from({ length: 7 }, (_, i) => ({ ...rows()[i % 3], id: String(i) }))
  const group = seats(mixed).visible[0]
  assert.equal(group.count, 7)
  assert.equal(group.style, 'bottle')
  assert.equal(seats(mixed.map(r => ({ ...r, style: 'buddy-coral' }))).visible[0].style, 'buddy-coral')
})

test('the 14 Bay partners are available globally and individually without changing each', () => {
  assert.equal(partners.size, 14)
  for (const id of partners.keys()) {
    const all = change({}, { style: id })
    assert.equal(styleOf(all, bot.id), id)
    assert.equal(styleOf(change({}, { owner: bot.id, style: id }, [bot]), bot.id), id)
    assert.equal(styleOf(change(all, { owner: bot.id, style: 'auto' }, [bot]), bot.id), 'auto')
  }
  assert.ok(catalog.has(styleOf({ all: 'each' }, bot.id)))
  assert.equal(standeeIds.length, 24)
  for (const id of standeeIds) assert.equal(models.find(m => m.id === id).portrait, portraitPath(id))
  const base = pedestal()
  assert.ok(base.attributes.position.count / 3 + 2 < 240)
  base.dispose()
})

test('portrait sheet refreshes a still scene once per loaded image and cancels pending loads', t => {
  const images = []
  globalThis.Image = class { constructor() { images.push(this) } }
  const ctx = {
    save(){}, translate(){}, drawImage(){}, clearRect(){}, fillRect(){}, restore(){},
    createLinearGradient: () => ({ addColorStop(){} }), getImageData: () => ({ data: [] }),
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => { delete globalThis.document; delete globalThis.Image })
  let frames = 0
  const sheet = portraitSheet(() => frames++)
  for (const id of [...standeeIds, ...standeeIds]) sheet.load(id)
  assert.equal(images.length, 24)
  const version = sheet.map.version
  images[0].onload()
  assert.equal(frames, 1)
  assert.ok(sheet.map.version > version)
  sheet.map.dispose()
  assert.ok(images.every(image => image.onload === null))
})
