import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkToken, tokenMeshes, tokenSlot, tokenSpec } from '../token-check.mjs'
import { filesFor, id } from './files.mjs'
import { skill } from './home.mjs'
import { stage } from './stage.mjs'

export async function initToken(office, dir) {
  const name = id(basename(dir))
  await tokenSlot(office, name)
  mkdirSync(dir)
  const source = join(skill, 'examples/token')
  writeFileSync(join(dir, name + '.mjs'), readFileSync(join(source, 'desk-compass.mjs')), { flag: 'wx' })
  const kit = pathToFileURL(join(office, 'src/tokens/kit.mjs')).href
  writeFileSync(join(dir, 'kit.mjs'), `export * from ${JSON.stringify(kit)}\n`, { flag: 'wx' })
  writeFileSync(join(dir, 'token.json'), JSON.stringify({ id: name, name: { zh: '桌面罗盘', en: 'Desk compass' } }, null, 2) + '\n', { flag: 'wx' })
  console.log(`[OK] ${join(dir, name + '.mjs')}. Edit the builder and token.json name, then run token render.`)
}

export async function renderToken(office, dir, port) {
  const spec = tokenSpec(dir)
  const { dir: runtime, count, slot } = await tokenSlot(office, spec.id)
  const { fileInside, output } = await filesFor(office)
  const { default: build } = await import(pathToFileURL(fileInside(dir, spec.id + '.mjs')).href)
  const [{ geo }] = await tokenMeshes(office, build)
  const arrays = Object.fromEntries(['position', 'normal', 'color'].map(key => [key, Array.from(geo.getAttribute(key).array)]))
  const atlas = readFileSync(join(runtime, 'overview.webp')).toString('base64')
  const files = {
    icon: output(dir, spec.id + '.webp'),
    tile: output(dir, spec.id + '-tile.webp'),
    atlas: output(dir, 'overview.webp'),
    sizes: output(dir, spec.id + '-sizes.png'),
  }
  const result = await stage(office, new Map(), call => call('tokenArt', arrays, atlas, count, slot), port, 'token')
  for (const [key, file] of Object.entries(files)) writeFileSync(file, Buffer.from(result[key], 'base64'))
  await checkToken(office, dir)
  console.log(Object.values(files).join('\n'))
}
