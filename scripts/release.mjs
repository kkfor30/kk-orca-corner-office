// Packs dist/plugin, the folder Orca installs.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clear, fileInside, spotInside } from '../local/inside.mjs'
import { enginePets } from '../src/registry.mjs'
import { partners, portraitPath } from '../src/tokens/catalog.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
process.chdir(root)
const local = process.argv.includes('--local')
// Keep an independent inventory. A new file in a recursively copied directory
// needs an explicit release decision, including in builds without a Git checkout.
const allowed = new Set(`
  LICENSE NOTICE.md orca-plugin.json casts/CREDITS.md casts/manifest.json
  assets/models/animations/walk-armature.gltf assets/store/icon.webp assets/store/cover.webp
  assets/store/01-desk-chat-approve.webp assets/store/02-team-collab.webp assets/store/03-figures-pets.webp
  assets/store/04-perks-whale-knock.webp assets/store/05-festivals.webp assets/store/06-modes-2d-skill.webp
  assets/treats/treat-bell.svg assets/treats/treat-bottle.svg assets/treats/treat-crown.svg
  assets/treats/treat-delivery.svg assets/treats/treat-periscope.svg assets/treats/treat-swell.svg
  assets/vendor/MESHOPTIMIZER-LICENSE.txt assets/vendor/THREE-LICENSE.txt assets/vendor/draco/LICENSE.txt
  assets/vendor/draco/draco_decoder.js assets/vendor/meshopt_decoder.mjs assets/vendor/three.mjs
  assets/view/Office.kkcorneroffice src/ambience.mjs src/ask-anchor.mjs src/ask-card.mjs src/ask-swipe.mjs
  src/bay-accents.mjs src/bay-addresses.mjs src/bay-bell.mjs src/bay-breach.mjs src/bay-bust.mjs
  src/bay-cabin-motion.mjs src/bay-cabin.mjs src/bay-constellation.mjs src/bay-crests.mjs src/bay-dialogue.mjs
  src/bay-dock.mjs src/bay-dragon-swim.mjs src/bay-dragon.mjs src/bay-env-interior.mjs src/bay-environment.mjs
  src/bay-errands.mjs src/bay-eve.mjs src/bay-fest-play.mjs src/bay-fest-profile.mjs src/bay-fest-sweep.mjs
  src/bay-fest-water.mjs src/bay-fest.mjs src/bay-fireworks.mjs src/bay-flight.mjs src/bay-foreshore.mjs
  src/bay-gather.mjs src/bay-ghost.mjs src/bay-harbor-hill.mjs src/bay-harbor-motion.mjs
  src/bay-harbor-tower.mjs src/bay-harbor.mjs src/bay-haunt.mjs src/bay-hillside.mjs src/bay-houses.mjs
  src/bay-iron-show.mjs src/bay-iron.mjs src/bay-knock.mjs src/bay-lettering.mjs src/bay-midnight.mjs
  src/bay-motion.mjs src/bay-newyear.mjs src/bay-outdoor.mjs src/bay-routes.mjs src/bay-show-frame.mjs
  src/bay-show-kit.mjs src/bay-sight.mjs src/bay-skiff.mjs src/bay-sleigh.mjs src/bay-sparks.mjs
  src/bay-stand.mjs src/bay-studio.mjs src/bay-town.mjs src/bay-visit.mjs src/bay-watch.mjs src/bay.css
  src/bottles.mjs src/browser-button.mjs src/calendar.mjs src/chime.mjs src/clarity.mjs src/commute.mjs
  src/companions.mjs src/confirm.mjs src/connection.mjs src/crew.mjs src/desk-chat.css src/desk-chat.mjs
  src/event-cues.mjs src/figures.mjs src/fx.mjs src/geometry.mjs src/harbor.mjs src/house.mjs src/identity.mjs
  src/index.html src/inspection.mjs src/jump.mjs src/language.mjs src/lantern-turn.mjs src/make-figure.mjs
  src/markdown.mjs src/message-size.mjs src/meter.mjs src/models.mjs src/nameplates.mjs src/occlusion.mjs
  src/office.css src/panel-shape.mjs src/panel.mjs src/perks/celebration.mjs src/perks/courier.mjs
  src/perks/gulls.mjs src/perks/index.mjs src/perks/kit.mjs src/perks/periscope.mjs src/perks/rigging.mjs
  src/perks/spray-sequence.mjs src/perks/spray/crown-landscape/atlas.json
  src/perks/spray/crown-landscape/foam.webp src/perks/spray/swell-landscape/atlas.json
  src/perks/spray/swell-landscape/foam.webp src/perks/spray/swell-portrait/atlas.json
  src/perks/spray/swell-portrait/foam.webp src/perks/surf.mjs src/perks/wave.mjs src/personal.mjs
  src/plain-bay.mjs src/plain.css src/plain.mjs src/plan.mjs src/pose.mjs src/presence.mjs src/registry.mjs
  src/relations.mjs src/roll.css src/roll.mjs src/room.mjs src/roster.mjs src/screens.mjs src/seat-plan.mjs
  src/seating.mjs src/signature-emotes.mjs src/signature-styles.mjs src/skill-art.mjs src/skill-show.mjs
  src/stage.mjs src/still.mjs src/storage-key.mjs src/summoning.mjs src/templates.mjs src/themes.mjs
  src/tokens/beacon-kid.mjs src/tokens/beacon-kid.webp src/tokens/board.mjs src/tokens/boat.mjs
  src/tokens/boat.webp src/tokens/bottle.mjs src/tokens/bottle.webp src/tokens/buoy.mjs src/tokens/buoy.webp
  src/tokens/catalog.mjs src/tokens/chip-clam.mjs src/tokens/chip-clam.webp src/tokens/clap-gull.mjs
  src/tokens/clap-gull.webp src/tokens/display.mjs src/tokens/fiddler-qa.mjs src/tokens/fiddler-qa.webp
  src/tokens/kit.mjs src/tokens/lantern.mjs src/tokens/lantern.webp src/tokens/models.mjs
  src/tokens/overview.mjs src/tokens/overview.webp src/tokens/picker.mjs src/tokens/plates.mjs
  src/tokens/preferences.mjs src/tokens/roster.mjs src/tokens/shell.mjs src/tokens/shell.webp
  src/tokens/standees.mjs src/tokens/sub.mjs src/tokens/sub.webp src/tokens/tokens.css src/topbar.mjs
  src/view.mjs src/viewport.mjs src/weather.mjs src/welcome.mjs src/whereabouts.mjs src/wide.html
`.trim().split(/\s+/))
const worker = `
  bay-events.mjs bay-mail.mjs bottle.mjs browser-client.js browser.mjs casts.mjs cli.mjs confirm.mjs
  devices.mjs figure-quality.mjs gltf.mjs gpu.mjs headers.mjs house.mjs inside.mjs jump.mjs note.mjs
  plugin.mjs product.mjs roll.mjs snapshot.mjs team.mjs wardrobe.mjs web-lease.mjs web-successor.mjs
`.trim().split(/\s+/)
for (const file of worker) allowed.add('local/'+file)
const figures = {
  buddies: 'buddy-anti buddy-azure buddy-capsule buddy-coral buddy-glm buddy-grok buddy-kimi buddy-open buddy-qwen buddy-spectra',
  makers: 'ali-acorn ali-squirrel call-dash call-sprout call-wake-bell maker-dawdle maker-drizzle maker-nightwatch',
  moe: 'moe-anti moe-claude moe-codex moe-deepseek moe-gemini moe-glm moe-grok moe-kimi moe-open moe-qwen',
  roles: 'ai-dev architect builder data debug operations ops painter planner qa reader research studio video',
  wild: 'call-beat call-breeze call-cargo call-flare call-focus call-ink call-orca call-polar call-rudder call-star call-surf wild-breeze wild-cargo wild-flare wild-focus wild-ink wild-map wild-orca wild-polar wild-rudder wild-spark wild-surf',
}
for (const [pack, names] of Object.entries(figures)) {
  allowed.add('casts/'+pack+'/cast.json')
  for (const name of names.split(' ')) {
    allowed.add('casts/'+pack+'/models/'+name+'.gltf')
    allowed.add('casts/'+pack+'/portraits/'+name+'.webp')
  }
}
for (const photo of `
  casts/makers/photos/ali-squirrel.webp casts/makers/photos/maker-dawdle.webp
  casts/makers/photos/maker-drizzle.webp casts/makers/photos/maker-nightwatch.webp
  casts/wild/photos/wild-breeze.webp casts/wild/photos/wild-cargo.webp casts/wild/photos/wild-flare.webp
  casts/wild/photos/wild-ink.webp casts/wild/photos/wild-orca.webp casts/wild/photos/wild-polar.webp
  casts/wild/photos/wild-rudder.webp casts/wild/photos/wild-surf.webp
`.trim().split(/\s+/)) allowed.add(photo)

function checkTree(base, dir, output=false) {
  for (const item of readdirSync(join(base,dir), {withFileTypes:true})) {
    const path = dir ? dir+'/'+item.name : item.name
    if (item.isDirectory()) {
      checkTree(base,path,output)
      continue
    }
    if (!item.isFile() || !allowed.has(path) && (output || !development.has(path)))
      throw Error('Unexpected public package file: '+path+' (use --local for a personal build)')
    if (output && /\.(?:m?js|html|json|css|md|gltf|txt)$/i.test(path) &&
        /(?:[a-z]:[\\/]+Users[\\/]|\/(?:home|Users)\/[^/\s]+\/|-----BEGIN [A-Z ]*PRIVATE KEY-----|"(?:privateMembers|dataDir)"\s*:)/i.test(readFileSync(join(base,path),'utf8')))
      throw Error('Possible private data in public output: '+path)
  }
}
const development = new Set(['local/host.mjs','local/local.css','local/page.mjs','local/request.mjs','local/server.mjs'])
if (!local) {
  if (existsSync('tide.config.json') || process.env.TIDE_CONFIG || existsSync('local/private.cjs'))
    throw Error('Public build refuses tide.config.json, TIDE_CONFIG or local/private.cjs. Use --local for a personal build.')
  for (const dir of ['src','local','assets/vendor','assets/store','assets/treats','assets/models','casts']) checkTree(root,dir)
}
// house.mjs loads private.cjs at import time. Enforce the public guard first.
const { terminalHouse, own } = await import('../local/house.mjs')
const { compose, printWarnings } = await import('../local/casts.mjs')
const { page, plain } = await import('../local/page.mjs')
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
for (const file of worker) copy('plugin', 'local/'+file)
if (local && existsSync('tide.config.json')) copy('plugin', 'tide.config.json')
copy('plugin', 'src/index.html', html)
copy('plugin', 'src/wide.html', wide)
for (const name of views) copy('plugin', `assets/view/${name}${plugin.extension}`, title)
const more = own?.build({ house, version, copy, common, page }) ?? []
if (!local) {
  try { checkTree(join(dist,'plugin'),'',true) }
  catch (error) { clear(join(dist,'plugin')); throw error }
}
console.log(['plugin', ...more].map((d) => 'dist/' + d).join(' + ') + ' ready')
