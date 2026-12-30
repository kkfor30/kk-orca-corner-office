// npm test: no browser, no Orca, no network.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { compose, packs } from '../local/casts.mjs'
import { publicHouse, root, settle, unpairedSettings } from '../local/house.mjs'
import { headerSQL } from '../local/headers.mjs'
import { readHeaders, SQL } from '../local/bay-mail.mjs'
import { house, settle as open } from '../src/house.mjs'
import { deckOf, identity, learn, memory } from '../src/identity.mjs'
import { tally } from '../src/presence.mjs'
import { arrive } from '../src/roster.mjs'
import { skinGroups, selectedSkin } from '../src/registry.mjs'
import { vacant, visitors } from '../src/welcome.mjs'

const plain = settle(), manifest = compose(root, { ...plain, casts: ['wild', 'makers', 'buddies'] })
const team = (n, more = {}) => Array.from({ length: n }, (_, i) => ({ id: 'bot-' + i, kind: 'bot', name: 'Bot ' + i, host: 'local', skin: '', ...more }))
test('activity and approvals remain independent by computer',()=>{
  const people=[...team(1,{busy:true,askUnknown:true}),{host:'local',unknown:true},{host:'remote',asks:2}]
  const all=tally(people,{people})
  assert.equal(all.busyCount,1)
  assert.equal(all.askCount,2)
  assert.deepEqual(all.uncertain,['local'])
  assert.deepEqual(all.missing,[])
  assert.equal(tally(people,{people},'local').askCount,'—')
  assert.deepEqual(tally(people,{people},'remote').uncertain,[])
  const slow=tally(people,{people,lost:['remote'],why:['slow']})
  assert.deepEqual(slow.retrying,['remote'])
  assert.equal(slow.busyCount,1)
  assert.equal(slow.askCount,'—')
  assert.deepEqual(tally(people,{people,lost:['remote'],why:['closed']}).retrying,[])
})
/** A page that opens: settings, figures and what the host remembered. */
function start(raw = {}, kept = {}) {
  Object.assign(house, { computers: [], members: [], fixedRoles: false }, publicHouse(settle(raw)))
  open(house)
  learn(manifest, kept)
}
const figures = (people) => people.map((p) => manifest.skills[identity(p)]?.lead)

test('every module parses', () => {
  for (const dir of ['src', 'local', 'scripts', 'skills/corner-office-figure/scripts', 'skills/corner-office-figure/scripts/lib', 'skills/corner-office-figure/scripts/page']) for (const f of readdirSync(join(root, dir)).filter((f) => f.endsWith('.mjs'))) execFileSync(process.execPath, ['--check', join(root, dir, f)], { windowsHide: true })
})
test('the public packs load without a remark', () => {
  assert.deepEqual(manifest.warnings, [])
  const available = manifest.models.filter(m=>m.auto).map(m=>m.id)
  assert.equal(available.length, 25)
  const shelf = Object.values(skinGroups(manifest)).flat().map(m=>m.id)
  assert.deepEqual(shelf.sort(),manifest.models.filter(m=>m.auto&&m.collection!=='buddy').map(m=>m.id).sort())
  for(const m of manifest.models.filter(m=>m.junior)) assert.equal(selectedSkin(manifest.models,m.id),m)
})
test('preview is only offered for a confirmed empty roster, never on connection loss', () => {
  const empty = {people:[]}, setup = {welcome:true}
  assert.equal(vacant(empty,setup), true)
  for (const data of [{}, {people:team(1)}, {people:[],lost:['local']}, {people:[],unknownHosts:['desk']},
    {people:[],partial:true}, {people:[],unavailable:true}]) assert.equal(vacant(data,setup),false)
  assert.equal(vacant(empty,{welcome:false}),false)
})
test('sample figures have their own seats and never join the real allocation', () => {
  start({}, {'real-user':['wild-polar',1]})
  const before = JSON.stringify([...memory])
  const rows = visitors(manifest.models, zh=>zh)
  assert.equal(rows.length,8)
  assert.equal(new Set(rows.map(p=>p.skin)).size,8)
  assert.equal(rows.filter(p=>p.host==='1F').length,4)
  assert.deepEqual(figures(rows),rows.map(p=>p.skin))
  assert.equal(JSON.stringify([...memory]),before)
})
test('every pack passes the static figure check', () => {
  for (const id of ['wild', 'makers', 'buddies', 'roles', 'moe']) execFileSync(process.execPath, [join(root, 'scripts/figure-check.mjs'), join(root, 'casts', id), '--static'], { stdio: 'pipe', windowsHide: true })
  assert.ok([...packs(root).keys()].length >= 2)
})
test('no settings file, and a broken one, still give a working office', () => {
  assert.equal(plain.computers.length, 1)
  assert.equal(plain.messageHeaders, false)
  const bad = settle({ wall: 5, computers: 'x', members: [{}], casts: [] })
  assert.equal(bad.wall, plain.wall)
  assert.equal(bad.computers.length, 1)
  assert.ok(bad.warnings.length >= 3)
})
for (const n of [0, 1, 7, 13, 15, 16, 24, 26]) test(`${n} bots: use all available figures before sharing, storeys even`, () => {
  start()
  const people = team(n)
  arrive(people)
  const worn = figures(people)
  assert.ok(worn.every(Boolean))
  assert.equal(new Set(worn).size, Math.min(n, 15))
  const up = people.filter((p) => p.host === '2F').length
  assert.ok(Math.abs(n - 2 * up) <= 1)
})
test('more bots than figures: shared evenly', () => {
  start()
  const people = team(51)
  arrive(people)
  const count = {}
  for (const f of figures(people)) count[f] = (count[f] ?? 0) + 1
  assert.equal(Object.keys(count).length, 15)
  assert.ok(Math.max(...Object.values(count)) <= 4)
})
test('somebody new, somebody gone and a restart change nobody else', () => {
  start()
  const people = team(9)
  arrive(people)
  const was = figures(people), decks = people.map(deckOf)
  start({}, JSON.parse(JSON.stringify(Object.fromEntries(memory))))
  const later = [...team(9).slice(2), { ...team(1)[0], id: 'a-new-one' }].reverse()
  arrive(later)
  for (const p of later) if (p.id !== 'a-new-one') {
    const i = Number(p.id.slice(4))
    assert.equal(figures([p])[0], was[i])
    assert.equal(deckOf(p), decks[i])
  }
})
test('a member named in the settings, and a figure picked by hand', () => {
  start({ members: [{ bot: 'bot 3', figure: 'wild-orca' }, { id: 'bot-4', figure: 'wild-polar' }] })
  const people = team(6)
  people[5].skin = 'wild-ink'
  arrive(people)
  const worn = figures(people)
  assert.deepEqual([worn[3], worn[4], worn[5]], ['wild-orca', 'wild-polar', 'wild-ink'])
  assert.equal(worn.filter((f) => f === 'wild-orca').length, 1)
})
test('two computers take a storey each', () => {
  start({ computers: [{ env: 'local', name: 'Desk' }, { env: 'server', name: 'Cellar' }] })
  const people = [...team(3, { host: 'Desk' }), ...team(2, { host: 'Cellar' }).map((p) => ({ ...p, id: 'x' + p.id }))]
  arrive(people)
  assert.deepEqual(people.map((p) => p.host), ['Desk', 'Desk', 'Desk', 'Cellar', 'Cellar'])
})
test('a typo suggests a figure without silently changing the default', () => {
  start()
  const original = team(2)
  arrive(original)
  const expected = figures(original)
  start({members:[{bot:'Bot 0',figure:'wild-mapp'},{id:'bot-1',figure:expected[1]}]})
  const current = team(2)
  arrive(current)
  assert.deepEqual(figures(current),expected)
  assert.equal(house.figureNotes.length,1)
  for (const text of Object.values(house.figureNotes[0]))
    assert.ok(text.includes('Bot 0') && text.includes('wild-mapp') && /\bwild-map\b/.test(text))
})
test('only a failed pairing reveals its selector in local diagnostics', () => {
  const h = settle({computers:[{env:'one',name:'Desk'},{env:'missing-env',name:'Lab'}]})
  assert.deepEqual(unpairedSettings(h,{lost:['Desk','Lab'],why:['timeout','unpaired']}),{unpaired:[{name:'Lab',env:'missing-env'}]})
  assert.deepEqual(unpairedSettings(h,{lost:[],why:[]}),{})
})
test('the page setup omits environment names', () => {
  const page = publicHouse(settle({ computers: [{ env: 'secret-host', name: 'A' }], orca: '/secret/path' }))
  assert.ok(!JSON.stringify(page).includes('secret'))
})
test('message headers: no text column is ever asked for', () => {
  assert.ok(!/\b(subject|body|payload|spec|prompt|task_title)\b/i.test([...Object.values(SQL), ...Object.values(headerSQL)].join(' ')))
  assert.deepEqual(readHeaders({ bots: [] }, { file: join(root, 'no-such.db') }).events, [])
})
test('the page asks nobody but its own server', () => {
  for (const f of readdirSync(join(root, 'src'))) {
    if (!/\.(mjs|html|css)$/.test(f)) continue
    const text = readFileSync(join(root, 'src', f), 'utf8').replace(/http:\/\/www\.w3\.org\/\S+/g, '')
    assert.ok(!/https?:\/\//.test(text), f)
  }
})
