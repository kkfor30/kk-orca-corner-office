// Run from the checkout: node --test skills/corner-office-figure/test/paths.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parse, readFigure } from '../scripts/lib/glb.mjs'
import { dress } from '../scripts/lib/dress.mjs'
import { adopt } from '../scripts/lib/adopt.mjs'
import * as stage from '../scripts/lib/stage.mjs'
import { fileInside } from '../../../local/inside.mjs'

const office = resolve(import.meta.dirname, '../../..')
const cli = join(office, 'skills/corner-office-figure/scripts/figure.mjs')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const save = (file, data) => writeFileSync(file, JSON.stringify(data))

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'office-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'birds'), out = join(root, 'shots'), recipe = join(root, 'look.json')
  mkdirSync(out)
  const source = join(office, 'casts/makers')
  const pack = read(join(source, 'cast.json'))
  pack.id = 'birds'
  pack.figures = pack.figures.slice(0, 1)
  const [f] = pack.figures
  for (const b of [f.lead, f.helper]) cpSync(join(source, b.file), join(dir, b.file))
  const manifest = join(dir, 'cast.json')
  const check = (cmd, expected) => {
    save(manifest, pack)
    // A rejected pack must fail before the browser is launched, even for the last field.
    const result = spawnSync(process.execPath, [cli, cmd, '--pack', dir, '--out', out], {
      cwd: office, windowsHide: true, encoding: 'utf8', env: { ...process.env, CHROME: join(root, 'no-browser') }
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, expected)
    assert.doesNotMatch(result.stderr, /No browser/)
  }
  return { root, dir, out, recipe, manifest, pack, f, check }
}

for (const [field, change, error] of [
  ['pack id', (p) => { p.id = '../other' }, /id/i],
  ['mismatched folder', (p) => { p.id = 'other' }, /folder/],
  ['lead id', (_, f) => { f.lead.id = '../other' }, /id/i],
  ['helper id', (_, f) => { f.helper.id = ['other'] }, /id/i],
  ['model', (_, f) => { f.lead.file = '../other.glb' }, /lead.file/],
  ['portrait', (_, f) => { f.helper.portrait = '../other.webp' }, /helper.portrait/],
  ['pair photo', (_, f) => { f.photo = '../other.webp' }, /photo/],
  ['dependency', (p) => { p.needs = ['../other'] }, /id|needs/i],
]) test('reject ' + field + ' before photography', t => {
  const { pack, f, check } = fixture(t)
  change(pack, f)
  check('finish', error)
})

test('a photo directory junction cannot create outside subfolders', t => {
  const { root, dir, f, check } = fixture(t)
  symlinkSync(root, join(dir, 'photos'), 'junction')
  f.photo = 'photos/new/pair.webp'
  check('finish', /link|inside/)
  assert.equal(existsSync(join(root, 'new')), false)
})

test('a linked preview cannot overwrite another file', t => {
  const { root, out, f, check } = fixture(t)
  const original = join(root, 'original')
  writeFileSync(original, 'unchanged')
  linkSync(original, join(out, f.lead.id + '-small.png'))
  check('look', /link/)
  assert.equal(readFileSync(original, 'utf8'), 'unchanged')
})

test('dress rejects the helper id before creating the pack', async t => {
  const { root, dir, recipe, manifest } = fixture(t)
  save(recipe, { base: 'wild-breeze', id: 'dusk', helper: { id: '../../other' } })
  await assert.rejects(dress(office, dir, recipe, {}), /id/i)
  assert.equal(existsSync(manifest), false)
  assert.equal(existsSync(join(root, 'other.gltf')), false)
})

test('dress preflights model destinations before changing cast.json', async t => {
  const { dir, recipe, manifest, pack, root } = fixture(t)
  save(manifest, pack)
  const target = join(root, 'original')
  writeFileSync(target, 'unchanged')
  linkSync(target, join(dir, 'models/dusk.gltf'))
  save(recipe, { base: 'wild-breeze', id: 'dusk' })
  await assert.rejects(dress(office, dir, recipe, {}), /link/)
  assert.deepEqual(read(manifest), pack)
  assert.equal(readFileSync(target, 'utf8'), 'unchanged')
})

for (const [field, value, error] of [['id', '../../other', /id/i], ['file', '../other.glb', /inside/]]) {
  test('adopt rejects ' + field + ' before starting Blender', async t => {
    const { root, dir, recipe } = fixture(t)
    const spec = read(join(office, 'skills/corner-office-figure/examples/mushroom.json'))
    writeFileSync(join(root, spec.lead.file), 'sample')
    spec.lead[field] = value
    save(recipe, spec)
    let started = false
    await assert.rejects(adopt(office, dir, recipe, {}, () => { started = true; throw Error('Blender started') }), error)
    assert.equal(started, false)
  })
}

test('dress keeps the pack license and records the source separately', async t => {
  const { dir, recipe, manifest } = fixture(t)
  save(recipe, { base: 'wild-breeze', id: 'dusk' })
  for (const [options, expected] of [[{}, 'UNLICENSED'], [{ license: 'CC-BY-4.0' }, 'CC-BY-4.0'], [{}, 'CC-BY-4.0']]) {
    await dress(office, dir, recipe, options)
    assert.equal(read(manifest).license, expected)
    assert.match(read(manifest).credit, /MIT/)
  }
  const lead = read(manifest).figures.find(f => f.lead.id === 'dusk').lead
  assert.match(lead.file, /\.gltf$/)
  const file = join(dir, lead.file)
  const { json } = parse(readFileSync(file))
  const roundTrip = await readFigure(file)
  assert.ok(roundTrip.index.length > 0 && roundTrip.normal.every(Number.isFinite))
  const first = json.bufferViews[0].extensions.EXT_meshopt_compression
  first.count++
  assert.throws(() => parse(Buffer.from(JSON.stringify(json))), /stream/)
  first.count--
  json.buffers[0].uri = 'outside.bin'
  assert.throws(() => parse(Buffer.from(JSON.stringify(json))), /embedded/)
})

test('only the selected model and renderer are available on loopback', async t => {
  const { dir, f } = fixture(t)
  const key = 'casts/birds/' + f.lead.file
  const server = stage.pictureServer(office, new Map([[key, [dir, f.lead.file]]]), fileInside)
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  t.after(() => server.close())
  const status = (path, headers = {}) => new Promise((ok, fail) => {
    get({ hostname: '127.0.0.1', port: server.address().port, path, headers }, res => {
      res.resume()
      ok(res.statusCode)
    }).on('error', fail)
  })
  assert.equal(await status('/' + key), 200)
  assert.equal(await status('/src/models.mjs'), 200)
  assert.equal(await status('/', { host: 'other.invalid' }), 403)
  for (const path of ['/package.json', '/local/house.mjs', '/_skill/lib/home.mjs', '/casts/birds/' + f.helper.file, '/%FF']) assert.equal(await status(path), 404)
})
