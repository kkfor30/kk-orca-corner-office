import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { catalog } from '../../../src/tokens/catalog.mjs'
import { picture } from '../../../local/figure-quality.mjs'
import { checkHelpers } from '../scripts/helper-check.mjs'
import { roster } from '../scripts/lib/cast.mjs'
import { dress } from '../scripts/lib/dress.mjs'
import { checkToken } from '../scripts/token-check.mjs'

const office = resolve(import.meta.dirname, '../../..')
const skill = resolve(import.meta.dirname, '..')
const figure = join(skill, 'scripts/figure.mjs')
const token = join(skill, 'scripts/token-check.mjs')
const helper = join(skill, 'scripts/helper-check.mjs')
const template = join(skill, 'examples/token')
const run = (program, ...args) => spawnSync(process.execPath, [program, ...args], { cwd: office, encoding: 'utf8', windowsHide: true })
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => writeFileSync(file, JSON.stringify(data))
function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), 'corner-skill-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
function failed(result, reason) {
  assert.notEqual(result.status, 0, result.stdout)
  assert.match(result.stderr, /^\[FAIL\] .+$/m)
  assert.match(result.stderr, /^\[FIX\] .+$/m)
  assert.match(result.stderr, reason)
  assert.doesNotMatch(result.stderr, /TypeError|at async /)
}

test('base roster includes all 14 general roles and both parts of paired packs', async () => {
  const rows = await roster(office)
  assert.equal(rows.filter(row => row.name === 'roles' && row.kind === 'lead').length, 14)
  for (const [id, kind] of [['buddy-open', 'lead'], ['maker-drizzle', 'lead'], ['wild-breeze', 'lead'], ['call-cargo', 'helper']]) {
    assert.equal(rows.find(row => row.body.id === id).kind, kind)
  }
})

for (const [base, partner, provider, motion, rig] of [
  ['buddy-open', 'call-cargo', 'wild', 'freight', 'buddy'],
  ['buddy-capsule', 'call-orca', 'wild', 'bubble', 'buddy'],
  ['buddy-kimi', 'call-beat', 'wild', 'drum', 'buddy'],
  ['architect', 'call-beat', 'wild', 'drum', 'animal'],
  ['builder', 'call-beat', 'wild', 'drum', 'animal'],
  ['maker-dawdle', 'call-dash', 'makers', 'paper', 'animal'],
]) test(`dress keeps ${base}'s rig and writes the actual helper provider`, async t => {
  const dir = sandbox(t)
  const input = join(dir, 'look.json'), packDir = join(dir, 'repaint')
  write(input, { id: 'my-repaint', base, paint: { A: '#25ab9a' } })
  await dress(office, packDir, input, {})
  const pack = read(join(packDir, 'cast.json'))
  const [f] = pack.figures
  assert.deepEqual(pack.needs, [provider])
  assert.equal(f.helperId, partner)
  assert.equal(f.helper, undefined)
  assert.equal(f.skill.motion, motion)
  assert.equal(f.lead.rig, rig)
  assert.ok(existsSync(join(packDir, f.lead.file)))
  const notes = []
  await checkHelpers(office, packDir, f.lead.id, note => notes.push(note))
  assert.match(notes[0], /ready → dispatch → work → return → rest/)
})

test('dress can repaint a borrowed helper or switch to a helper in another pack', async t => {
  const dir = sandbox(t)
  const file = join(dir, 'look.json')
  const basic = { id: 'my-open', base: 'buddy-open' }
  for (const [override, expected] of [
    [{ helper: { id: 'my-cargo', paint: { A: '#28af89' } } }, 'my-cargo'],
    [{ helperId: 'call-dash' }, 'call-dash'],
  ]) {
    const packDir = join(dir, expected)
    write(file, { ...basic, ...override })
    await dress(office, packDir, file, {})
    const pack = read(join(packDir, 'cast.json'))
    const [f] = pack.figures
    assert.equal(f.helper?.id ?? f.helperId, expected)
    if (f.helper) assert.ok(existsSync(join(packDir, f.helper.file)))
    else assert.deepEqual(pack.needs, ['makers'])
  }
})

test('dress reports input fields and available bases before writing', t => {
  const dir = sandbox(t), file = join(dir, 'look.json'), out = join(dir, 'bad-pack')
  for (const [edit, reason] of [
    [{ base: undefined }, /base.*ID/],
    [{ base: 'nonexistent' }, /base.*not a known lead ID.*figure\.mjs bases/],
    [{ base: 'call-cargo' }, /base.*lead ID/],
    [{ helperId: 'architect' }, /helperId.*helper ID/],
    [{ helper: null }, /helper.*JSON object/],
    [{ helper: { id: 'new-helper' }, helperId: 'call-cargo' }, /either helper.*helperId/],
    [{ paint: { A: false } }, /paint\.A.*hex color/],
  ]) {
    write(file, { id: 'bad-repaint', base: 'buddy-open', ...edit })
    failed(run(figure, 'dress', file, '--pack', out), reason)
    assert.equal(existsSync(out), false)
  }
})

test('helper scaffold and helper-check reject a wrong provider, joint casing and oversized pair', t => {
  const dir = sandbox(t)
  const packDir = join(dir, 'my-pair')
  const source = join(office, 'casts/buddies')
  const raw = read(join(source, 'cast.json'))
  const base = raw.figures.find(f => f.lead.id === 'buddy-open')
  const pack = { ...raw, id: 'my-pair', figures: [base], needs: ['wild'] }
  const original = join(office, 'casts/wild/models/call-cargo.gltf')
  const helperModel = read(original)
  const own = { id: 'my-cargo', name: 'Cargo', height: 1, color: '#477381', rig: 'helper', gait: 'tracks', file: 'models/local.gltf', portrait: 'portraits/local.webp' }
  const manifest = join(packDir, 'cast.json')
  // Build the fixture without launching a browser or writing into casts/.
  const models = join(packDir, 'models')
  const { status, stderr } = run(figure, 'helper', 'init', join(dir, 'new.py'))
  assert.equal(status, 0, stderr)
  assert.equal(readFileSync(join(dir, 'new.py'), 'utf8'), readFileSync(join(skill, 'examples/paired.py'), 'utf8'))
  mkdirSync(models, { recursive: true })
  copyFileSync(join(source, base.lead.file), join(packDir, base.lead.file))
  write(manifest, { ...pack, needs: ['makers'] })
  failed(run(helper, packDir), /call-cargo.*missing.*wild/)
  const paired = { ...base, helperId: undefined, helper: own }
  write(manifest, { ...pack, figures: [{ ...paired, lead: { ...base.lead, height: 1 } }] })
  copyFileSync(original, join(packDir, own.file))
  failed(run(helper, packDir), /helper\.height.*0\.900/)
  helperModel.nodes.find(n => n.name === 'PawL').name = 'pawL'
  write(join(packDir, own.file), helperModel)
  write(manifest, { ...pack, figures: [paired] })
  failed(run(helper, packDir), /bones PawL/)
})

test('token scaffold uses the real kit and both geometry budgets', async t => {
  const dir = join(sandbox(t), 'my-signal')
  const created = run(figure, 'token', 'init', dir)
  assert.equal(created.status, 0, created.stderr)
  assert.equal(read(join(dir, 'token.json')).id, 'my-signal')
  copyFileSync(join(template, 'desk-compass.webp'), join(dir, 'my-signal.webp'))
  copyFileSync(join(template, 'desk-compass-tile.webp'), join(dir, 'my-signal-tile.webp'))
  copyFileSync(join(template, 'overview.webp'), join(dir, 'overview.webp'))
  const valid = run(token, dir)
  assert.equal(valid.status, 0, valid.stderr)
  assert.match(valid.stdout, /144 full \/ 232 mini/)
  assert.match(valid.stdout, /full: X \[-0\.390, 0\.390\], Z \[-0\.390, 0\.390\], Y bottom\/top \[0\.000, 0\.880\]/)
  assert.match(valid.stdout, /center X\/Z \(0\.000, 0\.000\) vs ±0\.12, box volume [0-9.]+/)
  assert.match(valid.stdout, /mini \(without pedestal\): X/)
  for (const file of ['my-signal.webp', 'my-signal-tile.webp', 'overview.webp']) {
    assert.ok(valid.stdout.includes(`${file} ${readFileSync(join(dir, file)).length} B`))
  }
  writeFileSync(join(dir, 'my-signal.webp'), 'text')
  failed(run(token, dir), /WebP/)
  const source = join(dir, 'my-signal.mjs')
  writeFileSync(source, "import {box} from './kit.mjs'; export default g => { box(g,0,3,0,1,1,1,'#008888',0) }")
  failed(run(token, dir), /bounds/)
  writeFileSync(source, "import {box} from './kit.mjs'; export default g => { for(let i=0;i<300;i++) box(g,0,.5,0,.6,1,.6,'#008888',0) }")
  failed(run(token, dir), /3600 triangles, limit 3500/)
  await checkToken(office, template, () => {})
})

test('token render adds a PNG size sheet beside the original WebPs', t => {
  const dir = join(sandbox(t), 'my-sizes')
  const init = run(figure, 'token', 'init', dir)
  assert.equal(init.status, 0, init.stderr)
  const render = run(figure, 'token', 'render', dir)
  if (render.status && /No browser found|WebGL 2 unavailable|Error creating WebGL context/i.test(render.stderr)) {
    return t.skip('token rendering requires a browser with WebGL 2')
  }
  assert.equal(render.status, 0, render.stderr)
  assert.ok(render.stdout.includes(join(realpathSync.native(dir), 'my-sizes-sizes.png')))
  for (const [file, width, height] of [
    ['my-sizes.webp', 128, 128],
    ['my-sizes-tile.webp', 128, 128],
    ['overview.webp', (catalog.size + 2) * 128, 128],
    ['my-sizes-sizes.png', 624, 392],
  ]) {
    const bytes = readFileSync(join(dir, file))
    const image = picture(bytes)
    assert.deepEqual([image.w, image.h], [width, height], file)
    assert.equal(bytes.toString('ascii', 1, 4) === 'PNG', file.endsWith('.png'), file)
  }
})

test('doctor reports both usable environment and actionable failure', t => {
  const dir = sandbox(t)
  const normal = run(figure, 'doctor')
  assert.equal(normal.status, 0, normal.stderr)
  assert.match(normal.stdout, /\[OK\] doctor/)
  failed(run(figure, 'doctor', '--office', dir), /not an office checkout/)
  failed(run(figure, 'doctor', '--mode', 'build', '--blender', join(dir, 'no-blender')), /Blender 4\.2/)
  failed(run(figure, 'doctor', '--typo'), /typo/)
})

test('figure-check, build and finish report malformed inputs with fix hints', t => {
  const dir = sandbox(t)
  failed(run(join(office, 'scripts/figure-check.mjs'), dir), /cast\.json/)
  failed(run(figure, 'finish', '--pack', join(dir, 'missing-pack')), /cast\.json/)
  failed(run(figure, 'build', join(dir, 'missing.py'), '--pack', join(dir, 'missing-pack')), /missing\.py/)
})
