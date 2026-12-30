// npm run figure:check -- casts/my-pack [--static] [--only id] [--out folder] [--port number]
// Checks a figure pack the way the office will use it, then photographs every
// figure at work, in motion and at home. docs/figure-format.md has the rules.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { ID, compose, readPack, review, tidy } from '../local/casts.mjs'
import { root } from '../local/house.mjs'
import { fileInside, spotInside } from '../local/inside.mjs'
import { lend } from '../local/request.mjs'
import {figureChecks} from '../local/figure-quality.mjs'
import { checkHelpers } from '../skills/corner-office-figure/scripts/helper-check.mjs'
import { args, failure, problem } from '../skills/corner-office-figure/scripts/lib/diagnostics.mjs'

const usage = 'npm run figure:check -- <folder with cast.json> [--static] [--only <lead id>] [--out <folder>] [--port <1-65535>] [--json]'
let flag, positionals
try {
  ({ values: flag, positionals } = args({ static: { type: 'boolean' }, only: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, json: { type: 'boolean' } }))
} catch (error) {
  failure(error, 'Run ' + usage)
  process.exit(2)
}
if (flag.help || positionals.length !== 1) {
  if (flag.help) console.log('Usage: ' + usage)
  else failure(Error('Provide one pack folder.'), 'Run ' + usage)
  process.exit(flag.help ? 0 : 2)
}
// Left out, the system picks a free one.
const port = flag.port === undefined ? 0 : /^\d{1,5}$/.test(flag.port) ? Number(flag.port) : NaN
if (flag.port !== undefined && !(port >= 1 && port <= 65535)) {
  failure(Error('--port must be a number from 1 to 65535.'), 'Remove --port to use a free loopback port.')
  process.exit(2)
}
const dir = resolve(process.env.INIT_CWD || process.cwd(), positionals[0])
const findings = []
const note = (level, at, text, fix) => findings.push({ level, at, text, ...(fix && { fix }) })
const fixFor = (at, text) => {
  if (at === 'page' || at === 'pictures') {
    if (/port.*taken/i.test(text)) return 'Remove --port to pick a free loopback port.'
    if (/browser|WebGL/i.test(text)) return 'Set CHROME to an Edge or Chrome executable with WebGL 2 and rerun figure:check.'
    return 'Run figure.mjs helper check --pack <pack>, fix the referenced model or pair, then rerun finish.'
  }
  if (at.endsWith('.file')) return 'Re-export the named model with one skin and one embedded buffer. For limits, see docs/figure-format.md.'
  if (at.endsWith('.portrait') || at.endsWith('.photo')) return 'Run figure.mjs finish --pack <pack> to generate the portrait or pair photo.'
  if (at.endsWith('.helperId')) return 'Set helperId to a real helper and add its provider to cast.json needs.'
  if (/inside the back of the chair/.test(text)) return 'Set cast.json seat to lily or make the back shallower.'
  if (/inside the desk/.test(text)) return 'Shorten the arms or belly in the recipe and rerun build.'
  return `Fix ${at} in cast.json using docs/figure-format.md.`
}
const fail = (at, text, fix = fixFor(at, text)) => note('fail', at, text, fix), warn = (at, text) => note('warn', at, text)

// ---- The file ---------------------------------------------------------------
let pack
try {
  pack = readPack(dir)
} catch (error) {
  failure(error, 'Provide a folder with a valid cast.json. Run figure.mjs build or dress to produce it.')
  process.exit(1)
}
for (const p of review(pack, dir)) fail(p.at, p.text)
const dropped = [], figures = Array.isArray(pack?.figures) ? pack.figures.filter((f) => f && typeof f === 'object') : []
pack = tidy(pack && typeof pack === 'object' ? pack : {}, dropped)
for (const at of dropped) warn(at, 'is not a field of the format, the office ignores it')
if (ID.test(pack.id) && pack.id !== basename(dir)) warn('id', `the folder is called "${basename(dir)}", the pack "${pack.id}". Keep them the same`)

// ---- The models ---------------------------------------------------------------
const validateBody=figureChecks(fail,warn)
function body(b,kind,at){
  validateBody(b,kind,at,name=>{
    try{return readFileSync(fileInside(dir,name))}catch{return null}
  })
}
const outfits = pack.id === 'roles' && Array.isArray(pack.extras) ? pack.extras : []
for (const [i, b] of outfits.entries()) {
  if (!flag.only || flag.only === b?.id) body(b, 'lead', 'extras[' + i + '] ' + (b?.id ?? ''))
}
if (flag.only && !figures.some(f => f.lead?.id === flag.only) && !outfits.some(b => b?.id === flag.only)) {
  fail('--only', `"${flag.only}" was not found in ${pack.id}.`, 'Pass an existing lead ID from cast.json or omit --only.')
}
for (const [i, f] of figures.entries()) {
  if (flag.only && f.lead?.id !== flag.only) continue
  const at = `figures[${i}] ${f.lead?.id ?? ''}`
  body(f.lead, 'lead', at + '.lead')
  body(f.helper, 'helper', at + '.helper')
}
if (figures.length && !findings.some(f => f.level === 'fail')) {
  try { await checkHelpers(root, dir, flag.only, () => {}) }
  catch (error) { fail('pair', error.message, error.fix ?? 'Run figure.mjs helper check --pack <pack> and fix the reported pair or dependency.') }
}

// ---- The office ---------------------------------------------------------------
const outDir = resolve(process.env.INIT_CWD || process.cwd(), flag.out ?? join(root, 'dist', 'figure-check', ID.test(pack.id) ? pack.id : 'pack'))
const shots = []
let checked = 0

// Exercise the real animated skin, opening shutters and carved sign in house coordinates.
async function checkHome(id) {
  const T = await import('/assets/vendor/three.mjs')
  const { model } = await import('/src/models.mjs')
  const { buildHome } = await import('/src/bay-houses.mjs')
  const { localSigns } = await import('/src/bay-crests.mjs')
  const { prepareHomes } = await import('/src/bay-bust.mjs')
  const { answerAtWindow } = await import('/src/bay-knock.mjs')
  const spec = window.pack.models.find(m => m.id === id)
  const person = { id, kind: 'bot', model: spec, name: id }
  const mesh = await model(spec, window.pack)
  const heads = await prepareHomes([person])
  if (!heads.get(id)?.geometry || !mesh.file) throw Error(id + ': missing sculpture or skin')
  const lot = { person, form: 'greenhouse', street: 0, streetName: 'Bay' }
  const kit = { heads, lots: [lot], fronts: new Map() }, own = []
  kit.sign = localSigns(kit, own, () => {})
  const scene = new T.Scene(), house = new T.Group(), anchor = new T.Group()
  scene.add(house, anchor)
  const scale = 1.3
  house.scale.setScalar(scale)
  house.rotation.y = 0.31
  house.position.set(3, 1, -2)
  anchor.add(mesh.body)
  const { w, f, h, windows } = buildHome(house, lot, kit)
  const { width, height } = windows[0].geometry.parameters
  const home = { window: house.localToWorld(new T.Vector3(w * 0.205, 0.62, f + 0.08)).toArray(),
    lights: [new T.Matrix4().makeScale(width * scale, height * scale, 0.02)], yaw: house.rotation.y }
  const mount = kit.fronts.get(lot).front.children.at(-1)
  const [tray, bust] = mount.children
  const box = o => {
    o.geometry.computeBoundingBox()
    o.updateMatrix()
    return o.geometry.boundingBox.clone().applyMatrix4(o.matrix)
  }
  const gap = box(bust).min.y - box(tray).max.y
  const skin = mesh.body.getObjectByProperty('isSkinnedMesh', true)
  const rest = new T.Box3().setFromObject(mesh.body, true).getSize(new T.Vector3())
  const coat = skin.material, source = skin.geometry
  const renderer = window.homeRenderer ??= new T.WebGLRenderer({ antialias: true })
  renderer.setSize(640, 512)
  scene.background = new T.Color('#d4e6ec')
  scene.add(new T.HemisphereLight(0xfff6e7, 0xb7c8d6, 2))
  const sun = new T.DirectionalLight(0xffefd8, 2.6)
  sun.position.set(-4, 7, 5)
  scene.add(sun)
  const pictures = {}
  function shot(name, center, size, angle) {
    const camera = new T.OrthographicCamera(-size*1.25, size*1.25, size, -size, 0.01, 20)
    camera.position.set(4*Math.sin(angle + home.yaw), 0.56, 4*Math.cos(angle + home.yaw)).add(center)
    camera.lookAt(center)
    renderer.render(scene, camera)
    pictures[name] = renderer.domElement.toDataURL().split(',')[1]
  }
  const actor = { mesh, anchor, blob: {}, inside: true, visit: 'sleep', p: person }
  const reply = answerAtWindow(home, actor, false)
  const start = performance.now()
  const triangles = skin.geometry.index.count / 3
  const frame = scene.getObjectByName('bay.open-window')
  const v = new T.Vector3(), mat = new T.Matrix4(), bounds = new T.Box3()
  let shutter = Infinity, eave = Infinity, sill = Infinity
  try {
    for (const age of [0.82, 1.1, 1.42, 1.79, 2.05, 2.31, 2.62, 2.96, 3.32]) {
      reply.tick(false, start + age * 1000)
      scene.updateMatrixWorld(true)
      const inverse = frame.matrixWorld.clone().invert()
      mat.multiplyMatrices(inverse, skin.matrixWorld)
      bounds.makeEmpty()
      for (const i of skin.geometry.index.array) bounds.expandByPoint(skin.getVertexPosition(i, v).applyMatrix4(mat))
      const plane = skin.material.clippingPlanes?.[0]
      if (plane?.normal.y !== 1 || skin.material === coat) throw Error(id + ': missing isolated sill plane')
      const tile = i => {
        frame.getMatrixAt(i, mat)
        return new T.Box3(new T.Vector3(-.5,-.5,-.5), new T.Vector3(.5,.5,.5)).applyMatrix4(mat)
      }
      sill = Math.min(sill, -plane.constant - home.window[1] - tile(1).max.y)
      eave = Math.min(eave, (h - 0.1475 - 0.62) * scale - bounds.max.y)
      for (let i = 2; i < 14; i++) {
        const panel = tile(i)
        shutter = Math.min(shutter, i < 8 ? bounds.min.x - panel.max.x : panel.min.x - bounds.max.x)
      }
      if (age === 2.31) {
        if (bounds.max.y <= 0) throw Error(id + ': empty window')
        const center = new T.Vector3(...home.window)
        shot('front', center, .49 * scale, 0)
        shot('side', center, .49 * scale, .67)
        shot('crest', mount.localToWorld(new T.Vector3(0,.52,0)), .85 * scale, -.26)
      }
    }
  } finally {
    reply.close()
    mesh.dispose()
    own.forEach(m => { m.map.dispose(); m.dispose() })
  }
  if (skin.material !== coat || skin.geometry !== source || renderer.localClippingEnabled)
    throw Error(id + ': window state leaked')
  return { gap, sill, shutter, eave, triangles, height: rest.y, width: rest.x, pictures }
}
const roles = outfits.filter(b => b.rig === 'animal' && (!flag.only || flag.only === b.id))
if (!flag.static && (figures.length || roles.length) && !findings.some((f) => f.level === 'fail')) {
  const casts = [pack.id, ...(pack.needs ?? [])]
  if (roles.length) casts.push('wild')
  const manifest = compose(root, { casts, dirs: { [pack.id]: dir } }, { spare: false })
  // An outfit can be worn by any bot. Borrow a real helper only in this preview.
  const subjects = [...pack.figures]
  for (const lead of roles) {
    const pair = Object.values(manifest.skills).find(s => s.helper === 'call-beat')
    if (!pair) throw Error('The wild pack is required to preview specialist outfits')
    manifest.skills[lead.id] = { ...pair, lead: lead.id, seat: lead.seat }
    subjects.push({ lead })
  }
  for (const w of manifest.warnings) warn('pack', String(w))
  const own = `casts/${pack.id}/`, files = new Map()
  for (const path of manifest.models.flatMap((m) => [m.file, m.portrait, m.photo]).filter(Boolean)) {
    const [, name, file] = /^casts\/([^/]+)\/(.+)$/.exec(path)
    files.set(path, [path.startsWith(own) ? dir : join(root, 'casts', name), file])
  }
  const server = lend(root, files, '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><canvas id="art"></canvas>')
  let browser
  try {
    await new Promise((ok, no) => server.once('error', (e) => no(e.code === 'EADDRINUSE' ? Error(`port ${port} is taken`) : e)).listen(port, '127.0.0.1', ok))
    const { chromium } = await import('playwright-core')
    const args = ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])]
    const tries = process.env.CHROME ? [{ executablePath: process.env.CHROME }] : [{ channel: 'msedge' }, { channel: 'chrome' }, {}]
    let last
    for (const t of tries) if (!browser) browser = await chromium.launch({ ...t, headless: true, args }).catch((error) => { last = error })
    if (!browser) throw Error('No browser. Install Edge or Chrome, or set CHROME to one (' + String(last?.message).split('\n')[0] + ')')
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } })
    page.on('pageerror', (e) => fail('page', e.message))
    page.on('console', (m) => /Orca model fallback/.test(m.text()) && fail('page', m.text()))
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    await page.evaluate(async (manifest) => {
      const { studio } = await import('/scripts/figure-studio.mjs')
      window.pack = manifest
      window.lab = await studio(document.getElementById('art'), manifest)
    }, manifest)
    mkdirSync(outDir, { recursive: true })
    for (const [i, f] of subjects.entries()) {
      if (flag.only && f.lead.id !== flag.only) continue
      const at = i < pack.figures.length ? `figures[${i}] ${f.lead.id}` : `extras[${outfits.indexOf(f.lead)}] ${f.lead.id}`
      const { pictures, ...home } = await page.evaluate(checkHome, f.lead.id)
      for (const [name, png] of Object.entries(pictures)) {
        const file = spotInside(outDir, f.lead.id + '-' + name + '.png')
        writeFileSync(file, Buffer.from(png, 'base64'))
        shots.push(file)
      }
      if (!(home.sill >= 0 && home.shutter >= 0 && home.eave >= 0 && home.gap >= 0 && home.gap < 0.001))
        fail(at + '.home', JSON.stringify(home), 'Check the window pose, clipping plane and crest mount.')
      else checked++
      const seen = await page.evaluate((key) => window.lab.measure(key), f.key ?? f.lead.id)
      const motion = await page.evaluate((key) => window.lab.motion(key), f.key ?? f.lead.id)
      if (!motion.ok) fail(at + '.skill.motion', motion.reason, 'Check the lead emitter and helper skin. Rerun figure.mjs helper check --pack <pack>.')
      for (const [part, r] of Object.entries(seen)) {
        if (r.chair > 0.12) fail(`${at}.${part}`, `${Math.round(r.chair * 100)}% of the seated figure is inside the back of the chair. Try another "seat" or a shallower back`)
        else if (r.chair > 0.04) warn(`${at}.${part}`, `${Math.round(r.chair * 100)}% of the seated figure touches the back of the chair`)
        if (r.desk > 0.12) fail(`${at}.${part}`, `${Math.round(r.desk * 100)}% of the seated figure is inside the desk. Shorten the arms or the belly`)
        else if (r.desk > 0.04) warn(`${at}.${part}`, `${Math.round(r.desk * 100)}% of the seated figure touches the desk`)
        if (r.sunk < -0.06) warn(`${at}.${part}`, `sinks ${(-r.sunk).toFixed(2)} below the floor while walking`)
        if (r.wide > 2.1) warn(`${at}.${part}`, `is ${r.wide.toFixed(1)} wide while seated, neighbours are 2.1 apart`)
      }
      if (flag.json) findings.push({ level: 'data', at, text: seen, home, motion: motion.states })
      for (const scene of ['sit', 'walk', 'dispatch']) {
        await page.evaluate(([key, scene]) => window.lab.pose(key, scene), [f.key ?? f.lead.id, scene])
        const file = spotInside(outDir, `${f.lead.id}-${scene}.png`)
        await page.locator('#art').screenshot({ path: file })
        shots.push(file)
      }
    }
  } catch (error) {
    fail('pictures', error.message)
  } finally {
    await browser?.close()
    server.close()
  }
}

// ---- The verdict ----------------------------------------------------------------
const failed = findings.filter((f) => f.level === 'fail').length, warned = findings.filter((f) => f.level === 'warn').length
for (const f of findings.filter(f => f.level === 'fail')) failure(problem(`${f.at} ${f.text}`, f.fix))
if (flag.json) console.log(JSON.stringify({ ok: !failed, pack: pack.id, findings, shots }, null, 2))
else {
  for (const f of findings) if (f.level === 'warn') console.log(`! ${f.at}  ${f.text}`)
  console.log(`${failed ? '✗' : '✓'} ${pack.id}: ${figures.length + outfits.length} figures, ${failed} to fix, ${warned} remarks`)
  if (checked) console.log('  Window and crest: ' + checked + ' passed')
  if (shots.length) console.log(`  ${shots.length} pictures in ${outDir}`)
}
process.exitCode = failed ? 1 : 0
