#!/usr/bin/env node
// figure.mjs <command>. See SKILL.md for the shortest route to a figure or token.
import { spawnSync } from 'node:child_process'
import { copyFileSync, constants, lstatSync, renameSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, freemem, tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { NO_BLENDER, demand, enlist, findBlender, findOffice, packs } from './lib/home.mjs'
import { args, failure, figureCLI, problem } from './lib/diagnostics.mjs'
import { pairedHelper, roster } from './lib/cast.mjs'
import { readRaw, writeFigure } from './lib/glb.mjs'
import { filesFor, id, outDir, packDir } from './lib/files.mjs'
import { browserFor, stage } from './lib/stage.mjs'

const HELP = `node figure.mjs <command>
  doctor [--mode dress|build|adopt|token]  verify this route's prerequisites
  bases                               list lead and helper IDs, including general roles
  parts  <base id>                    way A: number the parts of an office animal, with a picture
  dress  <look.json> --pack <name>    way A: repaint an office animal and dress it. No Blender
  build  <recipe.py> --pack <name>    way B: sculpt a lead and a helper from a recipe. Blender
  adopt  <adopt.json> --pack <name>   way C: bring in a finished .gltf or .glb. Blender
  kit    [word]                       way B: every sculpting call with all its settings and defaults
  look   --pack <name> [--only id]    turntable and office-size pictures again
  finish --pack <name>                portraits, photo and the office's own check
  check  --pack <name> [--static]     figure-check, without making portraits
  helper init <recipe.py>             copy the minimal lead + helper recipe to a new file
  helper check --pack <name>          check the pair, rig, attachment and motion contract
  token  init <folder>                create a minimal token in a new folder
  token  render <folder>              make the WebP icon, tile, atlas and PNG size sheet
  token  check <folder>               check both meshes and the generated WebPs
  token  check --registered           check the checkout's registered tokens and atlas
  wardrobe                            rebuild the things to wear (Blender)
  move-in --pack <name>               add the approved pack to the user's wardrobe
Options: --office <folder>  --blender <file>  --only <lead id>  --part lead|helper  --author <name>  --license <id>  --out <folder>
  --port <1-65535>  loopback port for parts, dress, build, adopt, look and finish (default: random free port)`
const options = { port: { type: 'string' }, office: { type: 'string' }, blender: { type: 'string' }, pack: { type: 'string' }, only: { type: 'string' }, part: { type: 'string' }, author: { type: 'string' }, license: { type: 'string' }, out: { type: 'string' }, mode: { type: 'string' }, static: { type: 'boolean' }, registered: { type: 'boolean' } }
let flag, command, target, port, operand
const say = (text) => console.log(text)
const here = dirname(fileURLToPath(import.meta.url)), started = Date.now()
const kb = (n) => Math.round(n / 1000) + ' KB'

async function main() {
  const parsed = args(options)
  const [action, argument, third] = parsed.positionals
  flag = parsed.values
  command = action
  target = argument
  operand = third
  if (flag.help || !command) return say(HELP)
  if (parsed.positionals.length > (['helper', 'token'].includes(command) ? 3 : 2)) throw Error('Too many positional arguments.')
  port = flag.port === undefined ? 0 : /^\d{1,5}$/.test(flag.port) ? Number(flag.port) : NaN
  if (flag.port !== undefined && !(port >= 1 && port <= 65535)) throw problem('--port must be a number from 1 to 65535.', 'Remove --port to use a free loopback port.')
  if (flag.only !== undefined) id(flag.only)
  if (flag.part !== undefined && !['lead', 'helper'].includes(flag.part)) throw problem('--part must be lead or helper.', 'For the full pair remove --part.')
  if (command === 'kit') return kit(target)
  const office = findOffice(flag.office)
  if (command === 'doctor') return doctor(office)
  if (command === 'bases') {
    for (const row of await roster(office, undefined, note => console.warn(`[WARN] ${note}`))) say(`${row.kind.padEnd(6)} ${row.body.id.padEnd(23)} ${row.name}`)
    return
  }
  if (command === 'token') {
    if (target === 'check' && flag.registered && !operand) return (await import('./token-check.mjs')).checkRegistered(office)
    if (!operand || flag.registered) throw Error('Use token init|render|check <folder> or token check --registered.')
    const dir = resolve(operand)
    if (target === 'check') return (await import('./token-check.mjs')).checkToken(office, dir)
    const { initToken, renderToken } = await import('./lib/token.mjs')
    if (target === 'init') return initToken(office, dir)
    if (target === 'render') return renderToken(office, dir, port)
    throw Error(`Unknown token command "${target}".`)
  }
  if (command === 'helper' && target === 'init') {
    if (!operand?.endsWith('.py')) throw Error('helper init needs a new .py recipe path.')
    copyFileSync(join(here, '../examples/paired.py'), operand, constants.COPYFILE_EXCL)
    return say('[OK] ' + resolve(operand))
  }
  // look and finish check the pack first; the camera asks for the packages itself.
  if (!['move-in', 'look', 'finish', 'check', 'helper'].includes(command)) demand(office)
  if (command === 'wardrobe') return wardrobe()
  if (command === 'parts') return (await import('./lib/dress.mjs')).showParts(office, target, outDir(office, 'parts', flag.out), port)
  if (!flag.pack) throw problem('Missing --pack.', 'Add --pack my-bots or pass the path to a pack folder.')
  const dir = packDir(office, flag.pack)
  if (command === 'helper' && target === 'check') return (await import('./helper-check.mjs')).checkHelpers(office, dir, flag.only)
  if (command === 'check') return figureCheck(office, dir, flag.out && resolve(flag.out))
  if (['dress', 'build', 'adopt'].includes(command) && (!target || !existsSync(target))) throw Error(`${command} needs a file${target ? `, ${target} does not exist` : ''}`)
  if (command === 'build') { const id = await build(office, dir, resolve(target)); return look(office, dir, id) }
  if (command === 'dress') { const id = await (await import('./lib/dress.mjs')).dress(office, dir, resolve(target), flag); return look(office, dir, id) }
  if (command === 'adopt') { const id = await (await import('./lib/adopt.mjs')).adopt(office, dir, resolve(target), flag, blend); return look(office, dir, id) }
  if (command === 'look') return look(office, dir, flag.only)
  if (command === 'finish') return finish(office, dir)
  if (command === 'move-in') return moveIn(office, dir)
  throw Error(`There is no "${command}".\n${HELP}`)
}

async function doctor(office) {
  const { mode } = flag
  if (mode !== undefined && !['dress', 'build', 'adopt', 'token'].includes(mode)) throw Error('--mode must be dress, build, adopt or token.')
  say(`office   ${office}`)
  say(`node     ${process.versions.node}`)
  if (+process.versions.node.split('.')[0] < 22) throw problem('Node is older than 22.', 'Run this command with Node 22 or newer.')
  demand(office)
  say('packages ready')
  if (!mode || ['build', 'adopt'].includes(mode) || flag.blender) {
    const blender = findBlender(flag.blender)
    say(`blender  ${blender ? `${blender.version}  ${blender.file}` : 'not found'}`)
    if (!blender && (mode || flag.blender)) throw Error(NO_BLENDER)
    if (!blender) say('Use dress or token without Blender. For build and adopt, use Blender 4.2+.')
  }
  if (mode) {
    const browser = await browserFor(office)
    try {
      const page = await browser.newPage()
      if (!await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))) throw Error('Browser WebGL 2 unavailable.')
    } finally {
      await browser.close()
    }
    say('browser  WebGL 2 ready')
  }
  say(`memory   ${(freemem() / 1e9).toFixed(1)} GB free`)
  say(`[OK] doctor${mode ? ' ' + mode : ''}`)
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
  if (!good) {
    rmSync(out, { recursive: true, force: true })
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !/^(Blender (\d|quit)|\[office\])/.test(line))
    const reason = r.error?.message ?? lines.at(-1) ?? `exit ${r.status}`
    const at = lines.findLast(line => /^File ".*", line \d+, in /.test(line))
    throw problem(`Blender stopped: ${reason}`, at ? `Fix ${at.replace(/^File /, '').replace(/, in .*$/, '')}, then rerun ${command}.` : `Run ${figureCLI} doctor --mode ${command === 'adopt' ? 'adopt' : 'build'}, then rerun ${command}.`)
  }
  return out
}

async function build(office, dir, recipe) {
  const out = blend('build.py', [recipe, '{out}', ...(flag.part ? [flag.part] : [])])
  try {
    const cast = JSON.parse(readFileSync(join(out, 'cast.json'), 'utf8'))
    // Standalone outfits are registered in extras and keep the bot's own pair.
    if (basename(dir) === 'roles' && flag.part === 'lead') {
      const { readPack, output } = await filesFor(office)
      const role = readPack(dir).extras?.find(b => b.id === cast.lead?.id)
      if (role) {
        const r = await writeFigure(output(dir, role.file), readRaw(join(out, 'lead')), role.id)
        say(`${role.id}.gltf  ${r.triangles} triangles, ${kb(r.bytes)}`)
        return role.id
      }
    }
    const borrowed = flag.part === 'lead' && cast?.helperId && !cast.helper
    if (!cast?.lead?.id || (!cast?.helper?.id && !borrowed)) throw Error('The recipe needs CAST.lead.id and CAST.helper.id, or helperId with --part lead.')
    for (const part of flag.part ? [flag.part] : ['lead', 'helper']) {
      if (!existsSync(join(out, part + '.json'))) throw Error(`The recipe must define ${part}(f) and export its mesh.`)
    }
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

function subjects(pack) {
  return pack.id === 'roles' ? [...pack.figures, ...(pack.extras ?? []).filter(b => b.rig === 'animal').map(lead => ({ lead }))] : pack.figures
}

async function look(office, dir, only) {
  const { readPack, output, fileInside } = await filesFor(office)
  const pack = readPack(dir), models = new Map()
  const mine = subjects(pack).filter(f => !only || f.lead.id === only)
  if (!mine.length) throw Error(only + ' is not in ' + pack.id)
  const rows = mine.some(f => f.helperId) ? await roster(office, dir) : []
  const others = pack.figures.filter(f => !mine.includes(f)).flatMap(f => specs(models, dir, f, fileInside, true))
  for (const name of ['wild', 'makers', 'buddies']) {
    if (name === pack.id) continue
    const base = packDir(office, name)
    if (!existsSync(join(base, 'cast.json'))) continue
    for (const f of readPack(base).figures) others.push(...specs(models, base, f, fileInside))
  }
  const out = outDir(office, pack.id, flag.out)
  const shots = mine.map(f => {
    const list = specs(models, dir, f, fileInside, !!flag.part)
    if (f.helperId) {
      const borrowed = pairedHelper(rows, dir, pack, f)
      list.push(...specs(models, borrowed.dir, { helper: borrowed.body }, fileInside))
    }
    return { list, a: output(out, f.lead.id + '-around.png'), b: output(out, f.lead.id + '-small.png') }
  })
  await stage(office, models, async (call) => {
    for (const { list, a, b } of shots) {
      writeFileSync(a, await call('around', list))
      writeFileSync(b, await call('small', list, others.filter(other => !list.some(item => item.file === other.file))))
      say(`look at  ${a}\nlook at  ${b}`)
    }
  }, port)
}

async function finish(office, dir) {
  const { readPack, output, fileInside } = await filesFor(office)
  const pack = readPack(dir), { stageFor } = await packs(office), models = new Map()
  const mine = subjects(pack).filter(f => !flag.only || f.lead.id === flag.only)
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
  figureCheck(office, dir, out)
}

function figureCheck(office, dir, out) {
  const args = [join(office, 'scripts/figure-check.mjs'), dir]
  if (out) args.push('--out', out)
  if (command === 'check' && flag.static) args.push('--static')
  if (flag.only) args.push('--only', flag.only)
  if (port) args.push('--port', String(port))
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: office, windowsHide: true })
  if (r.error || r.status === null) throw Error(r.error?.message ?? 'figure-check process stopped before producing a verdict.')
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

const next = {
  doctor: 'Run doctor --mode dress, build, adopt or token to check one route.',
  parts: 'Run bases, then run parts <ID> with a listed ID.',
  dress: 'Check the look JSON field named above. Start with examples/buddy-open.json and use bases or parts <ID> for choices.',
  build: 'Fix CAST or the failing recipe line. Start with helper init <new.py> for a known-good pair.',
  adopt: 'Check the adopt JSON and its model paths against examples/mushroom.json.',
  helper: 'Run helper init <new.py> or helper check --pack <pack>. For a built pair, fix the named cast.json field or recipe.',
  token: 'Run token init <new-folder>, token render <folder>, then token check <folder>. Check the named file in that folder.',
  finish: 'Check cast.json and its model paths, rerun build or dress for missing assets, then repeat finish.',
  check: 'Pass the pack folder with --pack and fix the named cast.json or asset field.',
}
main().then(() => {
  if (['dress', 'build', 'adopt', 'look', 'finish'].includes(command) && !process.exitCode && !flag.help) say(`${((Date.now() - started) / 1000).toFixed(0)} s`)
}).catch(error => {
  failure(error, next[command] ? `${next[command]} Command prefix: ${figureCLI}` : `Run ${figureCLI} --help.`)
  process.exitCode = 1
})
