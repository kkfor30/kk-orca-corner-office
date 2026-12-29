// Reads figure packs and turns them into the one manifest the office works with.
// docs/figure-format.md describes a pack. Everything here runs in Node, never in the page.
import { existsSync, readdirSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { DESKS, MOTIONS, RIGS, SEATS } from '../src/templates.mjs'
import { DEFAULTS, own } from './house.mjs'
import { fileInside } from './inside.mjs'
import { note, readJson, word } from './note.mjs'
import { figureWarnings } from '../src/registry.mjs'

export function printWarnings(house, manifest) {
  const lang = house.language === 'auto' ? (/^zh/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'zh' : 'en') : house.language
  const lines = [...house.warnings, ...manifest.warnings, ...figureWarnings(house.members, manifest)]
  for (const text of new Set(lines.map(w=>w[lang]))) console.warn('! ' + text)
}

export const FORMAT = 1
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const COLOR = /^#[0-9a-f]{6}$/i
const FILE = /^(?!.*\.\.)[a-z0-9_-]+(\/[a-z0-9_.-]+)*$/i
const WORD = /^[a-z0-9-]{1,40}$/i
// Every field of the format. Whatever else a pack says is dropped before anything reads it.
const FIELDS = {
  pack: ['format', 'id', 'name', 'author', 'license', 'origin', 'credit', 'figures', 'needs', 'shelf', ...(own?.FIELDS.pack ?? [])],
  figure: ['lead', 'helper', 'helperId', 'skill', 'desk', 'seat', 'photo', 'stage', 'engine', 'keywords', 'auto', ...(own?.FIELDS.figure ?? [])],
  body: ['id', 'name', 'file', 'portrait', 'height', 'color', 'rig', 'gait', 'style', 'emitter', ...(own?.FIELDS.body ?? [])],
  skill: ['motion', 'name', 'steps'],
  words: ['zh', 'en'],
  stage: ['ink', 'rim', 'floor', 'paper', 'glow'],
}

const mapping = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const list = (v) => (Array.isArray(v) ? v : [])
const both = (v) => !!v && typeof v === 'object' && [v.zh, v.en].every((s) => typeof s === 'string' && s.trim())
const steps = (v) => Array.isArray(v) && v.length === 5 && v.every((s) => typeof s === 'string' && s.trim())
const say = (v) => (typeof v === 'string' ? { zh: v, en: v } : v)
const id = (v) => typeof v === 'string' && ID.test(v)
const path = (v, ends) => typeof v === 'string' && FILE.test(v) && ends.test(v)
/** What is wrong with a file a pack names, or ''. Links count as the file they lead to. */
function lacks(dir, name) {
  try { fileInside(dir, name) } catch { return existsSync(join(dir, name)) ? `${name} is not a file inside the pack` : `${name} does not exist` }
  return ''
}

/** A pack with the fields of the format and no others. `dropped` collects the rest. */
export function tidy(pack, dropped = []) {
  const pick = (kind, v, at, extra = []) => {
    if (!mapping(v)) return v
    const out = {}
    for (const [key, value] of Object.entries(v)) if (FIELDS[kind].includes(key) || extra.includes(key)) out[key] = value; else dropped.push(at + key)
    return out
  }
  const names = (v, at) => { for (const key of ['name', 'steps']) if (mapping(v?.[key])) v[key] = pick('words', v[key], `${at}${key}.`); return v }
  const body = (b, at) => names(pick('body', b, at), at)
  // Standalone outfits have no independent helper, summoning action or casting
  // privileges. Personal figure packs still require full pairs.
  const roles = !own && pack?.id === 'roles' && pack.shelf === 'general'
  const out = names(pick('pack', pack, '', roles ? ['extras'] : []), '')
  if (Array.isArray(out?.figures)) out.figures = out.figures.map((f, i) => {
    const at = `figures[${i}].`, g = pick('figure', f, at)
    if (mapping(g)) {
      for (const key of ['lead', 'helper']) if (g[key]) g[key] = body(g[key], `${at}${key}.`)
      if (g.skill) g.skill = names(pick('skill', g.skill, at + 'skill.'), at + 'skill.')
      if (g.stage) g.stage = pick('stage', g.stage, at + 'stage.')
    }
    return g
  })
  if (Array.isArray(out?.extras)) out.extras = out.extras.map((b, i) => {
    const at = 'extras[' + i + '].'
    if (!roles) return body(b, at)
    return names(pick('body', b, at, ['gear', 'signature', 'shape', 'aliases', 'desk', 'seat']), at)
  })
  return out
}

/** Problems in the words of the file: [{ at, text }]. An empty list means the file is fine. */
export function review(given, dir) {
  const out = [], ids = new Set()
  const bad = (at, text) => out.push({ at, text })
  if (!mapping(given)) return [{ at: 'cast.json', text: 'must be a JSON object' }]
  const pack = tidy(given)
  if (pack.format !== FORMAT) bad('format', `must be ${FORMAT}`)
  if (!id(pack.id)) bad('id', 'use lower case letters, digits and single hyphens')
  if (!both(say(pack.name))) bad('name', 'needs { "zh": …, "en": … }')
  for (const key of ['author', 'license', 'origin'])
    if (typeof pack[key] !== 'string' || !pack[key].trim()) bad(key, 'must not be empty')
  if (pack.origin && !['original', 'derived'].includes(pack.origin)) bad('origin', 'is either original or derived')
  if (pack.credit !== undefined && typeof pack.credit !== 'string') bad('credit', 'is a text')
  if (pack.origin === 'derived' && !pack.credit && pack.license !== 'UNLICENSED') bad('credit', 'a derived pack says what it is based on')
  if (pack.needs !== undefined && !(Array.isArray(pack.needs) && pack.needs.every(id))) bad('needs', 'is a list of pack names, like ["wild"]')
  if (pack.shelf !== undefined && !(typeof pack.shelf === 'string' && WORD.test(pack.shelf))) bad('shelf', 'is one word')
  if (pack.extras !== undefined && !Array.isArray(pack.extras)) bad('extras', 'must be a list')
  if (!Array.isArray(pack.figures)) bad('figures', 'must be a list')
  else if (!pack.figures.length && !list(pack.extras).length) bad('figures', 'is empty')

  function body(b, at, kinds) {
    if (!mapping(b)) return bad(at, 'is missing')
    if (!id(b.id)) bad(at + '.id', 'use lower case letters, digits and single hyphens')
    else if (ids.has(b.id)) bad(at + '.id', `"${b.id}" is used twice`)
    ids.add(b.id)
    if (!both(say(b.name))) bad(at + '.name', 'needs { "zh": …, "en": … }')
    for (const [key, ends] of [['file', /\.(?:gltf|glb)$/i], ['portrait', /\.(webp|png)$/i]]) {
      if (!path(b[key], ends)) bad(`${at}.${key}`, 'is a path inside the pack ending in ' + (key === 'file' ? '.gltf or .glb' : '.webp or .png'))
      else if (dir && lacks(dir, b[key])) bad(`${at}.${key}`, lacks(dir, b[key]))
    }
    if (!(typeof b.height === 'number' && b.height > 0 && b.height < 4)) bad(at + '.height', 'is a number, see the table of heights')
    if (typeof b.color !== 'string' || !COLOR.test(b.color)) bad(at + '.color', 'looks like #57cccc')
    if (b.emitter !== undefined && !(typeof b.emitter === 'string' && WORD.test(b.emitter))) bad(at + '.emitter', 'is the name of a bone')
    if (!kinds.includes(b.rig)) return bad(at + '.rig', 'is one of ' + kinds.join(', '))
    const rig = RIGS[b.rig]
    if (b.gait !== undefined && !rig.gaits.includes(b.gait)) bad(at + '.gait', 'is one of ' + rig.gaits.join(', '))
    if (b.style !== undefined && !rig.styles?.includes(b.style)) bad(at + '.style', rig.styles ? 'is one of ' + rig.styles.join(', ') : 'only works with a humanoid rig')
  }
  for (const [i, f] of list(pack.figures).entries()) {
    const at = `figures[${i}]`
    if (!mapping(f)) { bad(at, 'must be an object with a lead and a helper'); continue }
    body(f.lead, at + '.lead', ['animal', 'buddy', 'humanoid', 'walker'])
    if (!mapping(f.lead)) continue
    if (f.helper && f.helperId) bad(at + '.helperId', 'use either helper or helperId')
    if (f.helperId) {
      if (!id(f.helperId)) bad(at + '.helperId', 'is the id of a helper')
      else if (!list(pack.needs).length && !pack.figures.some((g) => g?.helper?.id === f.helperId)) bad(at + '.helperId', `"${f.helperId}" is not in this pack, name its pack in "needs"`)
    } else body(f.helper, at + '.helper', ['helper', 'animal', 'buddy'])
    const s = f.skill
    if (!mapping(s)) bad(at + '.skill', 'is missing')
    else {
      if (!Object.hasOwn(MOTIONS, s.motion)) bad(at + '.skill.motion', 'is one of ' + Object.keys(MOTIONS).join(', '))
      if (!both(say(s.name))) bad(at + '.skill.name', 'needs { "zh": …, "en": … }')
      if (!steps(s.steps?.zh) || !steps(s.steps?.en)) bad(at + '.skill.steps', 'needs five short captions in zh and in en')
    }
    if (f.photo !== undefined && (!path(f.photo, /\.(webp|png)$/i) || (dir && lacks(dir, f.photo)))) bad(at + '.photo', 'is an image inside the pack, or left out')
    if (f.engine !== undefined && !(typeof f.engine === 'string' && WORD.test(f.engine))) bad(at + '.engine', 'is one word, like claude')
    if (f.keywords !== undefined && !(Array.isArray(f.keywords) && f.keywords.every((s) => typeof s === 'string' && s))) bad(at + '.keywords', 'is a list of words')
    if (f.auto !== undefined && typeof f.auto !== 'boolean') bad(at + '.auto', 'is true or false')
    if (f.stage !== undefined && !mapping(f.stage)) bad(at + '.stage', 'use ink, rim, floor, paper and glow with colors like #57cccc')
    if (!Object.hasOwn(DESKS, f.desk ?? '')) bad(at + '.desk', 'is one of ' + Object.keys(DESKS).join(', '))
    if (!Object.hasOwn(SEATS, f.seat ?? '')) bad(at + '.seat', 'is one of ' + Object.keys(SEATS).join(', '))
    else for (const [k, v] of Object.entries(f.stage ?? {})) if (typeof v !== 'string' || !COLOR.test(v)) bad(`${at}.stage.${k}`, 'is a color like #57cccc')
  }
  for (const [i, b] of list(pack.extras).entries()) {
    const at = 'extras[' + i + ']'
    body(b, at, own ? Object.keys(RIGS) : ['walker', 'animal'])
    if (own || !mapping(b)) continue
    if (typeof b.desk !== 'string' || !Object.hasOwn(DESKS, b.desk) || typeof b.seat !== 'string' || !Object.hasOwn(SEATS, b.seat)) bad(at, 'unknown desk or seat')
    if (!Number.isInteger(b.shape) || ![b.gear, b.signature].every(v => typeof v === 'string' && WORD.test(v))) bad(at, 'invalid outfit')
    if (b.aliases !== undefined && !(Array.isArray(b.aliases) && b.aliases.every(id))) bad(at, 'invalid aliases')
  }
  return out
}

/** The file as it is. `review` says whether it can be used. */
export const readPack = (dir) => readJson(join(dir, 'cast.json'), basename(dir) + '/cast.json')

/** Every pack under casts/ that has a cast.json. */
export const packs = (root) => {
  const dir = join(root, 'casts')
  return existsSync(dir) ? readdirSync(dir).filter((n) => existsSync(join(dir, n, 'cast.json')) && statSync(join(dir, n)).isDirectory()).sort() : []
}

const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** Colors of the display stand when a pack does not name them. */
export const stageFor = (color) => ({ ink: mix(color, '#14263a', 0.78), rim: mix(color, '#ffc268', 0.45), floor: mix(color, '#eef2ee', 0.82), paper: mix(color, '#8fa9b8', 0.55), glow: mix(color, '#fff8e6', 0.9) })

/**
 * `casts` are packs people are cast from, in order. `closet` packs only add outfits. A pack
 * brings the helpers it borrows along from the packs it `needs`. One that cannot be used is left
 * out and reported, and with nobody left to cast the office opens with its own figures.
 */
export function compose(root, { casts = DEFAULTS.casts, closet = [], dirs = {} } = {}, { spare = true } = {}) {
  const models = new Map(), skills = {}, solos = [], warnings = [], loaded = []
  const warn = (zh, en) => warnings.push(note(zh, en))
  function load(name, kind, by) {
    if (loaded.some((p) => p.name === name)) return
    const known = typeof name === 'string' && ID.test(name), dir = known && (Object.hasOwn(dirs, name) ? dirs[name] : resolve(root, 'casts', name))
    if (!known || !existsSync(join(dir, 'cast.json'))) {
      const has = packs(root).join(', ')
      return by ? warn(`形象包 ${by} 要用到 ${word(name)}，casts/ 里没有这个包`, `${by} needs the pack ${word(name)}, which is not in casts/`)
        : warn(`casts/ 里没有叫 ${word(name)} 的形象包。现有：${has}`, `${word(name)} is not a pack in casts/. There are: ${has}`)
    }
    try {
      const pack = readPack(dir), problems = review(pack, dir)
      if (problems.length) return warn(`形象包 ${name} 有 ${problems.length} 处要改，先不用它。运行 npm run figure:check -- casts/${name} --static 看位置`, `${name}: ${problems.map((p) => `${p.at} ${p.text}`).slice(0, 4).join('; ')}`)
      loaded.push({ name, pack: tidy(pack), kind })
    } catch (error) {
      if (!error.note) throw error
      warnings.push(error.note)
    }
  }
  for (const name of new Set(casts)) load(name, 'main')
  for (const name of new Set(closet)) load(name, 'closet')
  for (const { name, pack } of [...loaded]) for (const need of pack.needs ?? []) load(need, 'needed', name)
  const borrowed = new Set(loaded.flatMap(({ pack }) => pack.figures.map((f) => f.helperId)))
  function add(name, b, more) {
    if (models.has(b.id)) return warn(`形象包 ${name} 里的 ${word(b.id)} 和别的包重名，用了前面那个`, `${name}: "${b.id}" already exists in another pack`)
    const { file, portrait, name: label, shelf, ...rest } = b, words = say(label)
    const spec = { ...rest, name: words.zh, en: words.en, collection: shelf ?? more.collection, file: `casts/${name}/${file}`, portrait: `casts/${name}/${portrait}`, pack: name, ...more.fields }
    if (b.rig === 'walker') spec.sharedWalk = true
    if (b.engine) {
      spec.agent = b.engine
      delete spec.engine
    }
    models.set(b.id, spec)
  }
  for (const { name, pack, kind } of loaded) {
    const main = kind === 'main'
    for (const f of pack.figures) {
      const key = f.key ?? f.lead.id, title = say(f.label ?? f.lead.name)
      const seat = { desk: f.desk, seat: f.seat }
      const helper = () => add(name, f.helper, { collection: f.helper.rig === 'helper' ? 'summon' : 'pup', fields: { role: key, title: title.zh, titleEn: title.en, junior: true } })
      if (kind === 'needed') {
        if (f.helper && borrowed.has(f.helper.id)) helper()
        continue
      }
      add(name, f.lead, { collection: pack.shelf ?? 'cast', fields: { role: key, title: title.zh, titleEn: title.en, auto: f.auto ?? pack.auto ?? main, ...seat, ...(f.photo && { photo: `casts/${name}/${f.photo}` }), ...(f.engine && { agent: f.engine }), ...(f.keywords && { keywords: f.keywords }) } })
      if (f.helper) helper()
      if (!main && f.engine && models.get(f.lead.id)?.pack === name) solos.push({ key: f.engine, lead: f.lead.id, name: say(f.lead.name), stage: { ...stageFor(f.lead.color), ...f.stage } })
      if (!main || models.get(f.lead.id)?.pack !== name) continue
      const act = say(f.skill.name), old = f.earlier
      skills[key] = {
        lead: f.lead.id, helper: f.helper?.id ?? f.helperId, motion: f.skill.motion, action: act.zh, actionEn: act.en, steps: f.skill.steps,
        actor: f.actor ?? title.zh, actorEn: title.en, stage: { ...stageFor(f.lead.color), ...f.stage }, ...seat,
        ...(f.engine && { engine: f.engine }),
        ...(old && { classic: old.lead, ...(old.helper !== f.helper?.id && { legacyHelper: old.helper }) }),
      }
    }
    if (kind !== 'needed') for (const b of pack.extras ?? []) add(name, b, { collection: own ? 'cast' : pack.shelf, fields: { auto: !!b.auto } })
  }
  const shown = own?.arrange({ models, loaded, skills }) ?? [...models.values()], there = new Set(shown.map((m) => m.id))
  if (spare && !shown.some((m) => m.auto)) {
    const whole = compose(root, { casts: [...new Set([...casts, ...DEFAULTS.casts])], closet, dirs }, { spare: false })
    whole.warnings.push(note('设置里的形象包都用不上，先用自带的形象', 'None of the packs in the settings can be used, so the office shows its own figures'))
    return whole
  }
  for (const s of solos) s.actor = { zh: models.get(s.lead).en, en: models.get(s.lead).en }
  for (const [key, s] of Object.entries(skills))
    if (!there.has(s.lead) || !there.has(s.helper)) {
      if (there.has(s.lead)) warn(`${word(s.lead)} 找不到助手 ${word(s.helper)}，先不派活给它演示`, `"${s.lead}" has no helper "${s.helper}", its pack is missing`)
      else warn(`形象 ${word(s.lead)} 没有显示出来`, `the figure "${s.lead}" is missing, its skill is left out`)
      delete skills[key]
    }
  return {
    walk: existsSync(join(root,'assets/models/animations/walk-armature.gltf')) ? 'assets/models/animations/walk-armature.gltf' : 'assets/models/animations/walk-armature.glb', skills, solos, models: shown,
    hiddenSkins: own?.hiddenSkins ?? shown.filter(m=>m.junior).map(m=>m.id),
    packs: loaded.map(({ name, pack: p }) => ({ id: name, name: say(p.name), author: p.author, license: p.license, origin: p.origin, ...(p.credit && { credit: p.credit }) })), warnings,
  }
}
