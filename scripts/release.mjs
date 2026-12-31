// Packs dist/plugin, the folder Orca installs.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { compose, printWarnings } from '../local/casts.mjs'
import { terminalHouse, own, root } from '../local/house.mjs'
import { clear, fileInside, spotInside } from '../local/inside.mjs'
import { page, plain } from '../local/page.mjs'

import { enginePets } from '../src/registry.mjs'
import { partners, portraitPath } from '../src/tokens/catalog.mjs'

process.chdir(root)
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const house = terminalHouse(), { plugin } = house, manifest = compose(root, house)
printWarnings(house, manifest)
if (!manifest.models.length) throw Error('No figures. Check "casts" in tide.config.json')

const dist = resolve(root, 'dist')
/** Copies a file or a folder of this repository below dist/<dir>, or writes `data` there. */
function copy(dir, path, data) {
  mkdirSync(join(dist, dir), { recursive: true })
  if (data === undefined && statSync(join(root, path)).isDirectory()) for (const part of readdirSync(join(root, path))) copy(dir, path + '/' + part)
  else writeFileSync(spotInside(join(dist, dir), path), data ?? readFileSync(fileInside(root, path)))
}
/** A file of a pack. It comes from the folder of that pack, whatever its name leads to. */
function figure(dir, path) {
  const [, pack, file] = /^casts\/([a-z0-9-]+)\/(.+)$/.exec(path) ?? []
  if (!pack) throw Error('Not a file of a pack: ' + path)
  copy(dir, path, readFileSync(fileInside(join(root, 'casts', pack), file)))
}
const fin = { mode: 'fill', path: 'M5.5 2H18.5A3.5 3.5 0 0 1 22 5.5V18.5A3.5 3.5 0 0 1 18.5 22H5.5A3.5 3.5 0 0 1 2 18.5V5.5A3.5 3.5 0 0 1 5.5 2ZM4.5 14.6C5.6 14.6 6.3 14 7.4 14 8 10.2 10.6 6.9 16 5.8 14.6 8.6 14.6 11.4 16 14.1 17.4 14.1 18.2 14.6 19.5 14.6V5.6A1.1 1.1 0 0 0 18.4 4.5H5.6A1.1 1.1 0 0 0 4.5 5.6Z' }
const title = house.title || plugin.name
const wideTitle = title + ' · ' + (house.language === 'zh' ? '全景' : 'Wide')
const picture = (name) => `assets/store/${name}.webp`
const shown = Object.entries(plugin.screenshots ?? {})
  .filter(([name]) => existsSync(picture(name)))
  .map(([name, media]) => ({ path: picture(name), ...(typeof media === 'string' ? { alt: media } : media) }))
const descriptor = {
  manifestVersion: 2, id: plugin.id, name: plugin.name, icon: 'assets/store/icon.webp', version, license: 'MIT',
  description: plugin.description,
  author: { name: plugin.author }, engines: { orca: '>=1.4.315' },
  ...(shown.length && { cover: shown[0], screenshots: (own ? shown : shown.slice(1)).map((media) => ({ ...media, caption: media.caption ?? media.alt })) }),
  execution: 'trusted-worker', pluginApi: 1,
  main: 'local/plugin.mjs', contributes: {
    panels: [{ entry: 'src/index.html', ui: 'html', icon: fin, id: plugin.panel, title, whenHidden: 'close' }],
    customEditors: [{ id: plugin.editor, title: wideTitle, extensions: [plugin.extension], entry: 'src/wide.html', frame: 'isolated', priority: 'default' }],
  }, capabilities: [{ kind: 'storage:own' }],
}
const template = readFileSync('src/index.html', 'utf8')
const html = (own?.decorate(template) ?? template)
  .replace('lang="en"', () => (house.language === 'en' ? 'lang="en"' : 'lang="zh-CN"') + (plugin.desktop && ` data-desktop="${plain(plugin.desktop)}"`))
  .replace('alt="" />Corner Office', () => 'alt="" />' + plain(title))
  .replace('<title>Corner Office</title>', () => `<title>${plain(title)}</title>`)
const wide = html.replace('<html ', '<html data-view="wide" ')
  .replace(/<title>.*?<\/title>/, () => '<title>' + plain(wideTitle) + '</title>')
const views = plugin.documents
// --root: the few generated files that let Orca install the repository itself, without a build.
if (process.argv.includes('--root')) {
  mkdirSync('assets/view', { recursive: true })
  writeFileSync('orca-plugin.json', JSON.stringify(descriptor, null, 2) + '\n')
  writeFileSync('casts/manifest.json', JSON.stringify(manifest, null, 1) + '\n')
  writeFileSync('src/wide.html', wide)
  for (const name of views) writeFileSync(`assets/view/${name}${plugin.extension}`, title)
  console.log('orca-plugin.json, casts/manifest.json, src/wide.html and assets/view are up to date')
  process.exit()
}
/** Who made the figures, on what terms, and what they are based on. */
const credits = ['# Figures in this office', '', ...manifest.packs.flatMap((p) => [
  `## ${p.name.zh === p.name.en ? p.name.en : `${p.name.zh} ${p.name.en}`}`, '',
  `- Pack: ${p.id}`, `- Author: ${p.author}`, `- License: ${p.license}`, `- Origin: ${p.origin}`, ...(p.credit ? [`- Based on: ${p.credit}`] : []), '',
])].map((line) => line.replace(/[\r\n]+/g, ' ')).join('\n')
/** What every copy of the office needs. */
function common(dir) {
  clear(join(dist, dir))
  copy(dir, 'assets/vendor')
  for (const name of ['bell','delivery','periscope','crown','bottle','swell']) copy(dir, 'assets/treats/treat-'+name+'.svg')
  for (const folder of ['tokens','perks']) copy(dir, 'src/'+folder)
  copy(dir, 'casts/manifest.json', JSON.stringify(manifest))
  copy(dir, manifest.walk)
  for (const id of [...enginePets.values(), ...partners.keys()]) figure(dir, portraitPath(id))
  for(const example of ['maker-drizzle','maker-dawdle'])figure(dir,'casts/makers/portraits/'+example+'.webp')
  for (const m of manifest.models) for (const path of [m.file, m.portrait, m.photo]) if (path) figure(dir, path)
  copy(dir, 'casts/CREDITS.md', credits)
  for (const { id } of manifest.packs) for (const name of readdirSync(join(root, 'casts', id))) if (/^(license|notice|credits|copying)(\.(md|txt))?$/i.test(name)) figure(dir, `casts/${id}/${name}`)
  copy(dir, 'assets/store/icon.webp', readFileSync(fileInside(root, house.icon)))
  for (const name of ['LICENSE', 'NOTICE', 'NOTICE.md']) if (existsSync(name)) copy(dir, name)
  for (const file of readdirSync('src').filter((s) => /\.(mjs|css)$/.test(s))) copy(dir, 'src/' + file)
}
common('plugin')
for (const { path } of shown) copy('plugin', path)
copy('plugin', 'orca-plugin.json', JSON.stringify(descriptor, null, 2) + '\n')
for (const name of ['product','browser','jump','devices','wardrobe','gltf','figure-quality','casts','inside','web-lease','web-successor','bottle','roll','confirm','snapshot','plugin', 'team', 'cli', 'house', 'note', 'headers', 'bay-events', 'bay-mail', 'gpu']) copy('plugin', `local/${name}.mjs`)
copy('plugin','local/browser-client.js')
if (existsSync('tide.config.json')) copy('plugin', 'tide.config.json')
copy('plugin', 'src/index.html', html)
copy('plugin', 'src/wide.html', wide)
for (const name of views) copy('plugin', `assets/view/${name}${plugin.extension}`, title)
const more = own?.build({ house, version, copy, common, page }) ?? []
console.log(['plugin', ...more].map((d) => 'dist/' + d).join(' + ') + ' ready')
