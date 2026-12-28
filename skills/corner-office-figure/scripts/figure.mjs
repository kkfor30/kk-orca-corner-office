#!/usr/bin/env node
// figure.mjs <command>. One entrance for all three ways to make an office figure. SKILL.md tells the story.
import { spawnSync } from 'node:child_process'
import { lstatSync, renameSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, freemem, tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { NO_BLENDER, demand, enlist, findBlender, findOffice, packs, ready } from './lib/home.mjs'
import { readRaw, writeFigure } from './lib/glb.mjs'
import { filesFor, id, outDir, packDir } from './lib/files.mjs'
import { stage } from './lib/stage.mjs'

const HELP = `node figure.mjs <command>
  doctor                              what this computer can do
  parts  <base id>                    way A: number the parts of an office animal, with a picture
  dress  <look.json> --pack <name>    way A: repaint an office animal and dress it. No Blender
  build  <recipe.py> --pack <name>    way B: sculpt a lead and a helper from a recipe. Blender
  adopt  <adopt.json> --pack <name>   way C: bring in a finished .gltf or .glb. Blender
  kit    [word]                       way B: every sculpting call with all its settings and defaults
  look   --pack <name> [--only id]    turntable and office-size pictures again
  finish --pack <name>                portraits, photo and the office's own check
  wardrobe                            rebuild the things to wear (Blender)
  move-in --pack <name>               add the approved pack to the user's wardrobe
Options: --office <folder>  --blender <file>  --only <lead id>  --part lead|helper  --author <name>  --license <id>  --out <folder>
  --port <1-65535>  loopback port for parts, dress, build, adopt, look and finish (default: random free port)`
const { values: flag, positionals: [command, target] } = parseArgs({ allowPositionals: true, options: { port: { type: 'string' }, office: { type: 'string' }, blender: { type: 'string' }, pack: { type: 'string' }, only: { type: 'string' }, part: { type: 'string' }, author: { type: 'string' }, license: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean' } } })
const port = flag.port === undefined ? 0 : /^\d{1,5}$/.test(flag.port) ? Number(flag.port) : NaN
const say = (text) => console.log(text)
const here = dirname(fileURLToPath(import.meta.url)), started = Date.now()
const kb = (n) => Math.round(n / 1000) + ' KB'

async function main() {
  if (flag.help || !command) return say(HELP)
  if (flag.port !== undefined && !(port >= 1 && port <= 65535)) throw Error('--port must be a number from 1 to 65535')
  if (flag.only !== undefined) id(flag.only)
  if (command === 'kit') return kit(target)
  const office = findOffice(flag.office)
  if (command === 'doctor') return doctor(office)
  // look and finish check the pack first; the camera asks for the packages itself.
  if (!['move-in', 'look', 'finish'].includes(command)) demand(office)
  if (command === 'wardrobe') return wardrobe()
  if (command === 'parts') return (await import('./lib/dress.mjs')).showParts(office, id(target), outDir(office, 'parts', flag.out), port)
  if (!flag.pack) throw Error('Name the pack: --pack my-bots')
  const dir = packDir(office, flag.pack)
  if (['dress', 'build', 'adopt'].includes(command) && (!target || !existsSync(target))) throw Error(`${command} needs a file${target ? `, ${target} does not exist` : ''}`)
  if (command === 'build') { const id = await build(office, dir, resolve(target)); return look(office, dir, id) }
  if (command === 'dress') { const id = await (await import('./lib/dress.mjs')).dress(office, dir, resolve(target), flag); return look(office, dir, id) }
  if (command === 'adopt') { const id = await (await import('./lib/adopt.mjs')).adopt(office, dir, resolve(target), flag, blend); return look(office, dir, id) }
  if (command === 'look') return look(office, dir, flag.only)
  if (command === 'finish') return finish(office, dir)
  if (command === 'move-in') return moveIn(office, dir)
  throw Error(`There is no "${command}".\n${HELP}`)
}

function doctor(office) {
  const blender = findBlender(flag.blender), node = +process.versions.node.split('.')[0]
  say(`office   ${office}`); say(`node     ${process.versions.node}${node < 22 ? '  too old, take 22 or newer' : ''}`)
  say(`packages ${ready(office) ? 'ready' : 'missing: run "npm ci" in the office folder'}`); say(`blender  ${blender ? `${blender.version}  ${blender.file}` : 'not found'}`)
  say(`memory   ${(freemem() / 1e9).toFixed(1)} GB free${freemem() < 1.5e9 ? '. Close something before sculpting' : ''}`)
  say(blender ? 'ways     A dress, B build, C adopt' : 'ways     A dress'); if (!blender) say('\n' + NO_BLENDER)
}

/** The calls a recipe can make, read from the code itself. Only what the guide talks about. */
function kit(word = '') {
  const guide = readFileSync(join(here, '../references/sculpt.md'), 'utf8')
  for (const [file, title] of [['parts', 'Ready-made parts'], ['figure', 'Pieces and joints'], ['clay', 'Shapes and paint']]) {
    const rows = [...readFileSync(join(here, `figurekit/${file}.py`), 'utf8').matchAll(/^( *)def ([a-z]\w*)\((.*)\):/gm)].filter(([, pad, name]) => pad.length < 5 && new RegExp(`\\b${name}\\(`).test(guide) && name.includes(word))
    if (rows.length) say(`${title}\n` + rows.map(([, pad, name, list]) => `  ${pad ? (file === 'clay' ? 'shape.' : 'f.') : ''}${name}(${pad ? list.replace(/^s(, )?/, '') : list})`).join('\n'))
  }
}

/** Run one of our Python files inside Blender. Returns the folder it filled. */
function blend(script, args) {
  const blender = findBlender(flag.blender); if (!blender) throw Error(NO_BLENDER)
  const out = mkdtempSync(join(tmpdir(), 'office-')); const r = spawnSync(blender.file, ['-b', '--factory-startup', '-P', join(here, script), '--', ...args.map((a) => (a === '{out}' ? out : a))], { windowsHide: true, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } })
  const text = (r.stdout ?? '') + (r.stderr ?? ''), good = /\[office\] done/.test(text)
  for (const line of text.split(/\r?\n/)) if (/^\[office\]/.test(line) && !/done$/.test(line)) say(line.slice(9))
  if (!good) { rmSync(out, { recursive: true, force: true }); throw Error('Blender stopped:\n' + text.split(/\r?\n/).filter((l) => l.trim() && !/^Blender (\d|quit)/.test(l)).slice(-25).join('\n')) }
  return out
}

async function build(office, dir, recipe) {
  const out = blend('build.py', [recipe, '{out}', ...(flag.part ? [flag.part] : [])])
  try {
    const cast = JSON.parse(readFileSync(join(out, 'cast.json'), 'utf8')); if (!cast.lead?.id || !cast.helper?.id) throw Error('The recipe needs CAST with a lead and a helper, each with an id')
    const { models } = await enlist(office, dir, cast, flag)
    for (const kind of ['lead', 'helper']) if (existsSync(join(out, kind + '.json'))) { const r = await writeFigure(models[kind === 'lead' ? 0 : 1], readRaw(join(out, kind)), cast[kind].id); say(`${cast[kind].id}.gltf  ${r.triangles} triangles, ${kb(r.bytes)}`) }
    return cast.lead.id
  } finally { rmSync(out, { recursive: true, force: true }) }
}

/** For people who add something to wear.py. */
async function wardrobe() {
  const { output } = await filesFor(findOffice(flag.office))
  const out = blend('wardrobe.py', ['{out}']), home = join(here, '../wardrobe'); mkdirSync(home, { recursive: true })
  for (const f of readdirSync(out)) if (f.endsWith('.bin')) { const name = id(f.slice(0, -4)), r = await writeFigure(output(home, name + '.gltf'), readRaw(join(out, name)), name); say(`${name}  ${r.triangles} triangles, ${kb(r.bytes)}`) }
  writeFileSync(output(home, 'wardrobe.json'), readFileSync(join(out, 'wardrobe.json'))); rmSync(out, { recursive: true, force: true })
}

/** Register only models this shot uses. A first partial build may lack its other half. */
function specs(models, dir, f, fileInside, partial = false) {
  return [f.lead, f.helper].flatMap((b, i) => {
    if (!b || (partial && !existsSync(join(dir, b.file)))) return []
    fileInside(dir, b.file)
    const file = 'casts/' + basename(dir) + '/' + b.file
    models.set(file, [dir, b.file])
    return [{ ...b, file, junior: i === 1 }]
  })
}

async function look(office, dir, only) {
  const { readPack, output, fileInside } = await filesFor(office)
  const pack = readPack(dir), models = new Map()
  const mine = pack.figures.filter(f => !only || f.lead.id === only)
  if (!mine.length) throw Error(only + ' is not in ' + pack.id)
  const others = pack.figures.filter(f => !mine.includes(f)).flatMap(f => specs(models, dir, f, fileInside, true))
  for (const name of ['wild', 'makers', 'buddies']) {
    if (name === pack.id) continue
    const base = packDir(office, name)
    if (!existsSync(join(base, 'cast.json'))) continue
    for (const f of readPack(base).figures) others.push(...specs(models, base, f, fileInside))
  }
  const out = outDir(office, pack.id, flag.out)
  const shots = mine.map(f => ({
    list: specs(models, dir, f, fileInside, !!flag.part),
    a: output(out, f.lead.id + '-around.png'),
    b: output(out, f.lead.id + '-small.png')
  }))
  await stage(office, models, async (call) => {
    for (const { list, a, b } of shots) {
      writeFileSync(a, await call('around', list))
      writeFileSync(b, await call('small', list, others))
      say(`look at  ${a}\nlook at  ${b}`)
    }
  }, port)
}

async function finish(office, dir) {
  const { readPack, output, fileInside } = await filesFor(office)
  const pack = readPack(dir), { stageFor } = await packs(office), models = new Map()
  const mine = pack.figures.filter(f => !flag.only || f.lead.id === flag.only)
  if (!mine.length) throw Error('No matching figure in ' + pack.id)
  const out = outDir(office, pack.id, flag.out)
  const shots = mine.map(f => {
    const list = specs(models, dir, f, fileInside)
    for (const s of list) output(dir, s.portrait)
    if (f.photo) output(dir, f.photo)
    for (const pose of ['sit', 'walk', 'dispatch']) output(out, f.lead.id + '-' + pose + '.png')
    return { f, list }
  })
  await stage(office, models, async (call) => {
    for (const { f, list } of shots) {
      for (const s of list) if (!flag.part || s.junior === (flag.part === 'helper')) writeFileSync(output(dir, s.portrait), await call('portrait', s))
      if (f.photo && list[1] && !flag.part) writeFileSync(output(dir, f.photo), await call('photo', ...list, { ...stageFor(f.lead.color), ...f.stage }))
      say('pictures ' + f.lead.id)
    }
  }, port)
  const args = [join(office, 'scripts/figure-check.mjs'), dir, '--out', out]
  if (flag.only) args.push('--only', flag.only)
  if (port) args.push('--port', String(port))
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: office, windowsHide: true })
  process.exitCode = r.status ?? 1
}

async function moveIn(office, dir) {
  const {readOutfits,folder}=await import(pathToFileURL(join(office,'local/wardrobe.mjs')))
  const name=id(basename(dir))
  const {files}=readOutfits(dir,name)
  const home=homedir(),root=folder(home)
  for(const part of [dirname(root),root]){
    if(!lstatSync(part,{throwIfNoEntry:false}))mkdirSync(part,{mode:0o700})
    if(!lstatSync(part).isDirectory())throw Error('Unexpected link at the wardrobe folder')
  }
  const dest=join(root,name)
  if(lstatSync(dest,{throwIfNoEntry:false}))throw Error('This pack already exists. Use a fresh pack name to keep the original.')
  const {output}=await filesFor(office)
  const temp=mkdtempSync(join(root,'.adding-'))
  try{
    for(const [path,bytes] of files)writeFileSync(output(temp,path),bytes,{flag:'wx',mode:0o600})
    readOutfits(temp,name)
    renameSync(temp,dest)
  }catch(error){
    if(dirname(temp)===root && basename(temp).startsWith('.adding-'))rmSync(temp,{recursive:true,force:true})
    throw error
  }
  say('Ready in '+dest+'\nOpen Outfit on the Bot card and select the new figure.')
}

main().then(() => command && !['doctor', 'kit', 'parts', 'move-in'].includes(command) && !flag.help && say(`${((Date.now() - started) / 1000).toFixed(0)} s`)).catch((e) => { console.error('✗ ' + e.message); process.exitCode = 1 })
