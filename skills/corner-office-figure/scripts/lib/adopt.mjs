// Way C: a finished model from anywhere becomes an office figure. Blender does the shaping in adopt.py.
import { readFileSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { filesFor, id } from './files.mjs'
import { enlist } from './home.mjs'
import { readRaw, writeFigure } from './glb.mjs'

export async function adopt(office, dir, file, flag, blend) {
  file = realpathSync(file)
  const spec = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')), { lead, helper, helperId, credit, license, mine, needs, ...rest } = spec
  if (!lead?.file || !lead.id) throw Error('The file needs "lead" with "file" and "id"')
  if (helper && (!helper.file || !helper.id)) throw Error('"helper" needs "file" and "id"')
  if (!helper && !helperId) throw Error('Every lead needs a helper: give "helper" its own model, or borrow one with "helperId", such as "call-polar"')
  if (!mine && !(credit && license)) throw Error('Say who made the model and what allows sharing it: "credit" and "license". If you made it yourself, write "mine": true')
  if (!rest.skill?.motion) throw Error('"skill" needs a "motion", a "name" and "steps". See references/adopt.md')
  const { fileInside } = await filesFor(office)
  for (const body of [lead, helper].filter(Boolean)) id(body.id)
  if (helperId !== undefined) id(helperId)
  if (needs !== undefined) id(needs)
  for (const body of [lead, helper].filter(Boolean)) {
    if (!/\.(glb|gltf|obj|fbx|stl|ply)$/i.test(body.file)) throw Error('Expected a model file')
    fileInside(dirname(file), body.file)
  }
  const out = blend('adopt.py', [file, '{out}'])
  try {
    const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')), body = (b, kind) => { const { file: _, turn, up, eyes, joints, bones, triangles, ...keep } = b; return { color: report[kind].color, name: b.id, ...keep } }
    const { models } = await enlist(office, dir, { lead: body(lead, 'lead'), ...(helper ? { helper: body(helper, 'helper') } : { helperId, needs: needs ?? 'wild' }), ...rest }, { ...flag, license: flag.license ?? license, origin: mine ? 'original' : 'derived', credit })
    for (const [kind, b] of [['lead', lead], ['helper', helper]]) if (b) { const r = await writeFigure(models[kind === 'lead' ? 0 : 1], readRaw(join(out, kind)), b.id); console.log(`${b.id}.gltf  ${r.triangles} triangles, ${Math.round(r.bytes / 1000)} KB`) }
    return lead.id
  } finally { rmSync(out, { recursive: true, force: true }) }
}
