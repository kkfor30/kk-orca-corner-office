#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { pairedHelper, roster } from './lib/cast.mjs'
import { args, failure, figureCLI, problem } from './lib/diagnostics.mjs'
import { filesFor, id, packDir } from './lib/files.mjs'
import { findOffice } from './lib/home.mjs'

const HELP = 'node helper-check.mjs <pack folder> [--only <lead-id>] [--office <checkout>]'
const load = (office, file) => import(pathToFileURL(join(office, file)).href)

export async function checkHelpers(office, dir, only, log = console.log) {
  const { readPack, fileInside } = await filesFor(office)
  const pack = readPack(dir)
  if (only !== undefined) id(only)
  const figures = pack.figures.filter(f => !only || f.lead.id === only)
  if (!figures.length) throw problem(`No paired figure matches ${only ?? pack.id}.`, 'Use the lead.id from cast.json with --only and choose a pack with figures[].')
  const rows = await roster(office, dir)
  const { LIMITS, MOTIONS, RIGS } = await load(office, 'src/templates.mjs')
  const { figureChecks } = await load(office, 'local/figure-quality.mjs')
  const { parseModel } = await load(office, 'local/gltf.mjs')
  const { cue, poseAt, duration } = await load(office, 'src/bay-motion.mjs')
  const checked = new Map()
  function skeleton(file) {
    if (!checked.has(file)) {
      const bytes = readFileSync(file)
      const { json } = parseModel(bytes)
      const joints = json.skins?.[0]?.joints ?? []
      const names = joints.map(i => json.nodes?.[i]?.name)
      checked.set(file, { bytes, json, names, joints })
    }
    return checked.get(file)
  }

  for (const figure of figures) {
    const lead = figure.lead
    const at = `${lead.id}.helper`
    const { body: helper, file, name: provider } = pairedHelper(rows, dir, pack, figure)
    const { bytes, json, names, joints } = skeleton(file)
    const fail = (field, message) => {
      throw problem(`${field} ${message}`, `Edit ${field} in cast.json or in the recipe/export supplying it. See references/helper.md.`)
    }
    const check = figureChecks(fail)
    check(helper, 'helper', at, path => path === helper.file ? bytes : null)
    if (helper.height > lead.height * LIMITS.ratio) fail(at + '.height', `must be ≤ ${(lead.height * LIMITS.ratio).toFixed(3)} for ${lead.id}.`)
    const gaits = RIGS[helper.rig].gaits
    if (helper.gait !== undefined && !gaits.includes(helper.gait)) fail(at + '.gait', `choose ${gaits.join(', ')}.`)
    if (names.some(name => typeof name !== 'string' || !name.trim()) || new Set(names).size !== names.length) {
      fail(at + '.file', 'each skin joint needs a unique, nonempty name.')
    }
    const { needs, may } = RIGS[helper.rig]
    const known = [...needs, ...may, 'Thread'].flatMap(name => name.endsWith('0-5')
      ? Array.from({ length: 6 }, (_, i) => name.slice(0, -3) + i)
      : name)
    const casing = names.find(name => !known.includes(name) && known.some(key => name.toLowerCase() === key.toLowerCase()))
    if (casing) fail(at + '.file', `rename joint "${casing}" to "${known.find(key => key.toLowerCase() === casing.toLowerCase())}".`)
    const hull = joints[names.indexOf('Hull')]
    const below = new Set()
    function visit(node) {
      if (below.has(node)) return
      below.add(node)
      if (!json.nodes[node]) fail(at + '.file', 'a skin node points to a missing node.')
      for (const child of json.nodes[node].children ?? []) visit(child)
    }
    visit(hull)
    for (const name of ['PawL', 'PawR']) {
      if (!below.has(joints[names.indexOf(name)])) fail(at + '.file', `parent ${name} under Hull.`)
    }
    const primitives = json.meshes.flatMap(mesh => mesh.primitives)
    if (primitives.some(p => !['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'].every(key => Number.isInteger(p.attributes?.[key])))) {
      fail(at + '.file', 'each primitive needs POSITION, NORMAL, JOINTS_0 and WEIGHTS_0.')
    }
    for (const { attributes } of primitives) {
      const position = json.accessors[attributes.POSITION]
      const same = (key, type) => json.accessors[attributes[key]]?.type === type &&
        json.accessors[attributes[key]].count === position?.count
      if (!same('POSITION', 'VEC3') || !same('NORMAL', 'VEC3') || !same('JOINTS_0', 'VEC4') || !same('WEIGHTS_0', 'VEC4')) {
        fail(at + '.file', 'mesh attributes mismatch. Export one normal, four joint indices and four weights per vertex.')
      }
      if (!['min', 'max'].every(key => position[key]?.length === 3 && position[key].every(Number.isFinite)) ||
        !position.min.every((value, axis) => position.max[axis] >= value)) {
        fail(at + '.file', 'POSITION needs finite XYZ bounds. Recalculate mesh bounds before exporting.')
      }
    }
    const { names: hostNames } = skeleton(fileInside(dir, lead.file))
    if (lead.emitter && (lead.rig === 'walker' || !hostNames.includes(lead.emitter))) {
      fail(`${lead.id}.lead.emitter`, `"${lead.emitter}" must name a joint on a non-walker lead. Remove emitter for the default attachment.`)
    }
    const motion = figure.skill.motion
    const states = new Set()
    for (let i = 0; i <= 72; i++) {
      const time = duration * i / 72
      const { stage, back, u } = cue(motion, time)
      const pose = poseAt({}, motion, back, u, time, 1, stage === 'work')
      if (Object.values(pose).some(value => value != null && !Number.isFinite(value))) {
        fail(`${lead.id}.skill.motion`, `${motion} has an invalid ${stage} transform.`)
      }
      states.add(stage)
    }
    if (states.size !== 5) fail(`${lead.id}.skill.motion`, 'must cover ready, dispatch, work, return and rest.')
    log(`[OK] ${lead.id} → ${helper.id} (${provider}), ${helper.gait ?? helper.rig} / ${motion} (${MOTIONS[motion].at}), ${[...states].join(' → ')}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { values, positionals } = args({ only: { type: 'string' }, office: { type: 'string' } })
    if (values.help) console.log(HELP)
    else {
      if (positionals.length !== 1) throw Error('Provide one pack folder.')
      const office = findOffice(values.office)
      await checkHelpers(office, packDir(office, positionals[0]), values.only)
    }
  } catch (error) {
    failure(error, `Run ${figureCLI} helper check --pack <pack>; fix the indicated field in cast.json or rebuild the missing model.`)
    process.exitCode = 1
  }
}
