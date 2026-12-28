// Files are opened and written where they belong, whatever a name or a link says.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { clear, fileInside, spotInside } from '../local/inside.mjs'

const all = mkdtempSync(join(tmpdir(), 'tide-inside-')), pack = join(all, '包 one'), out = join(all, '包 one more')
after(() => clear(all))
for (const dir of [join(pack, 'models'), out]) mkdirSync(dir, { recursive: true })
writeFileSync(join(pack, 'models/fox.glb'), 'fox')
writeFileSync(join(out, 'secret.glb'), 'secret')
// A junction needs no rights on Windows, elsewhere it is an ordinary link.
symlinkSync(out, join(pack, 'linked'), 'junction')

test('reading stays below the folder', () => {
  assert.equal(readFileSync(fileInside(pack, 'models/fox.glb'), 'utf8'), 'fox')
  // The folder next door starts with the same letters.
  for (const path of ['../包 one more/secret.glb', 'linked/secret.glb', 'models', 'models/none.glb', '', '.', join(out, 'secret.glb'), '/etc/hosts', '\\\\host\\share\\a.glb', 'C:a.glb', 'models/fox.glb:x', 'a\0b', null, 5, {}])
    assert.throws(() => fileInside(pack, path), { code: 'OUTSIDE' }, String(path))
})
test('writing makes folders, and nothing on the far side of a link', () => {
  writeFileSync(spotInside(pack, 'new/deep/fox.webp'), 'picture')
  assert.equal(readFileSync(join(pack, 'new/deep/fox.webp'), 'utf8'), 'picture')
  assert.equal(spotInside(pack, 'models/fox.glb'), join(spotInside(pack, 'models/x'), '../fox.glb'))
  for (const path of ['../out.webp', 'linked/new/a.webp', 'linked/secret.glb', 'models', 'a/../../b', join(out, 'a')])
    assert.throws(() => spotInside(pack, path), { code: 'OUTSIDE' }, path)
  assert.equal(existsSync(join(out, 'new')), false)
})
test('a file that is itself a link is not written through', (t) => {
  try { symlinkSync(join(out, 'secret.glb'), join(pack, 'models/link.glb'), 'file') } catch { return t.skip('no right to make file links here') }
  assert.throws(() => spotInside(pack, 'models/link.glb'), { code: 'OUTSIDE' })
  assert.throws(() => fileInside(pack, 'models/link.glb'), { code: 'OUTSIDE' })
})
test('clearing a folder leaves alone what a link in it leads to', () => {
  const at = join(all, '办公室 office')
  mkdirSync(join(at, 'deep'), { recursive: true })
  writeFileSync(join(at, 'deep/a'), 'a')
  symlinkSync(out, join(at, 'linked'), 'junction')
  clear(at)
  clear(at)
  assert.equal(existsSync(at), false)
  assert.equal(readFileSync(join(out, 'secret.glb'), 'utf8'), 'secret')
})
