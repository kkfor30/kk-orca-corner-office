// Finds the office, Blender and the pack, and keeps cast.json in step with what was made.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { filesFor, id as checkId } from './files.mjs'
export const skill = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const isOffice = (d) => existsSync(join(d, 'src/templates.mjs')) && existsSync(join(d, 'scripts/figure-check.mjs'))
export function findOffice(named) {
  if (named ?? process.env.CORNER_OFFICE_DIR) {
    const d = resolve(named ?? process.env.CORNER_OFFICE_DIR); if (isOffice(d)) return d
    throw Error(`${d} is not an office checkout (no src/templates.mjs in it)`)
  }
  for (const start of [process.cwd(), skill]) for (let d = start; ; d = dirname(d)) { if (isOffice(d)) return d; if (dirname(d) === d) break }
  throw Error('Where is the office source folder? Run this inside its folder, add --office <folder>, or set CORNER_OFFICE_DIR')
}
export const ready = (office) => ['three', 'playwright-core', 'meshoptimizer'].every((m) => existsSync(join(office, 'node_modules', m)))
export const demand = (office) => { if (!ready(office)) throw Error(`The office at ${office} has no node_modules yet. Run "npm ci" in it once`) }

const version = (exe) => { const r = spawnSync(exe, ['--version'], { encoding: 'utf8', timeout: 60000, windowsHide: true }); const m = /Blender (\d+)\.(\d+)/.exec(r.stdout ?? ''); return m ? [+m[1], +m[2]] : null }
export function findBlender(named) {
  const exe = process.platform === 'win32' ? 'blender.exe' : 'blender', list = [], kids = (d) => { try { return readdirSync(d).sort().reverse().map((n) => join(d, n)) } catch { return [] } }
  const given = named ?? process.env.BLENDER
  if (given) list.push(given, join(given, exe))
  else {
    list.push('blender')
    if (process.platform === 'win32') {
      for (const d of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean)) for (const v of kids(join(d, 'Blender Foundation'))) list.push(join(v, exe))
      for (const drive of ['C:', 'D:', 'E:', 'F:']) for (const d of ['', 'tools', 'Tools', 'apps', 'Program Files', 'Program Files/Blender Foundation']) for (const v of kids(join(drive + '/', d)).filter((n) => /blender/i.test(basename(n)))) list.push(join(v, exe), ...kids(v).filter((n) => /blender/i.test(basename(n))).map((n) => join(n, exe)))
      const steamFolders = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((d) => join(d, 'Steam'))
      for (const drive of ['C:', 'D:', 'E:', 'F:']) for (const folder of ['Steam', 'SteamLibrary']) steamFolders.push(join(drive + '/', folder))
      for (const lib of steamFolders) list.push(join(lib, 'steamapps/common/Blender', exe))
    } else if (process.platform === 'darwin') list.push('/Applications/Blender.app/Contents/MacOS/Blender', join(process.env.HOME ?? '', 'Applications/Blender.app/Contents/MacOS/Blender'))
    else { list.push('/usr/bin/blender', '/snap/bin/blender', '/var/lib/flatpak/exports/bin/org.blender.Blender'); for (const d of ['/opt', process.env.HOME ?? '/root']) for (const v of kids(d).filter((n) => /blender/i.test(basename(n)))) list.push(join(v, exe)) }
  }
  for (const file of new Set(list)) { if (file !== 'blender' && !existsSync(file)) continue; const v = version(file); if (v && (v[0] > 4 || (v[0] === 4 && v[1] >= 2))) return { file, version: v.join('.') }; if (v && given) throw Error(`${file} is Blender ${v.join('.')}, this needs 4.2 or newer`) }
  return null
}
export const NO_BLENDER = `Blender 4.2 or newer was not found. It is free: https://www.blender.org/download/ (the portable .zip is enough, no installer needed).
Then set BLENDER to its program file and run this again. Without Blender, "dress" still works: it repaints one of the office animals.`

export const packs = async (office) => import(pathToFileURL(join(office, 'local/casts.mjs')).href)
export const words = async (office) => import(pathToFileURL(join(office, 'src/templates.mjs')).href)
const both = (v) => (typeof v === 'string' ? { zh: v, en: v } : v)
/** Fill in what the maker left out and put the figure into cast.json, replacing an older take of it. */
export async function enlist(office, dir, cast, { author, license, origin = 'original', credit } = {}) {
  const { readPack, validate, output } = await filesFor(office)
  const id = checkId(basename(dir))
  checkId(cast.lead?.id)
  if (cast.helper) checkId(cast.helper.id)
  if (cast.helperId !== undefined) checkId(cast.helperId)
  const file = join(dir, 'cast.json')
  const pack = existsSync(file) ? readPack(dir) : { format: 1, id, name: { zh: id, en: id }, author: author ?? 'Me', license: license ?? 'UNLICENSED', origin, figures: [] }
  if (author) pack.author = author; if (license) pack.license = license
  if (origin === 'derived') { pack.origin = 'derived'; if (credit && !pack.credit?.includes(credit)) pack.credit = [pack.credit, credit].filter(Boolean).join('; ') }
  const { lead, helper, helperId, skill: act = {}, ...rest } = cast
  const body = (b, kind) => ({ id: b.id, name: both(b.name), file: `models/${b.id}.gltf`, portrait: `portraits/${b.id}.webp`, height: b.height ?? (kind === 'lead' ? 2.15 : 1), color: b.color, rig: b.rig ?? (kind === 'lead' ? 'animal' : 'helper'), gait: b.gait ?? (kind === 'lead' ? 'walk' : 'bounce'), ...(b.style && { style: b.style }), ...(b.emitter && { emitter: b.emitter }) })
  const figure = { lead: body(lead, 'lead'), ...(helper ? { helper: body(helper, 'helper') } : { helperId }), skill: { ...act, name: both(act.name) }, ...(helper && { photo: `photos/${lead.id}.webp` }), desk: 'books', seat: 'lounge', ...rest }
  if (helperId && !(pack.figures ?? []).some((f) => f.helper?.id === helperId)) pack.needs = [...new Set([...(pack.needs ?? []), rest.needs ?? 'wild'])]
  delete figure.needs
  const at = pack.figures.findIndex((f) => f.lead.id === lead.id); if (at < 0) pack.figures.push(figure); else pack.figures[at] = figure
  validate(dir, pack)
  mkdirSync(dir, { recursive: true })
  const models = [lead, helper].filter(Boolean).map(b => output(dir, 'models/' + b.id + '.gltf'))
  writeFileSync(output(dir, 'cast.json'), JSON.stringify(pack, null, 2) + '\n'); return { pack, figure, models }
}
