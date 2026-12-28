// npm run figure:check -- casts/my-pack [--static] [--only id] [--out folder] [--port number]
// Checks a figure pack the way the office will use it, then takes three pictures of every
// figure: sitting, walking and sending its helper. docs/figure-format.md has the rules.
import { mkdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { ID, compose, packs, readPack, review, tidy } from '../local/casts.mjs'
import { root } from '../local/house.mjs'
import { fileInside, spotInside } from '../local/inside.mjs'
import { lend } from '../local/request.mjs'
import {figureChecks} from '../local/figure-quality.mjs'
import { LIMITS } from '../src/templates.mjs'

const { values: flag, positionals } = parseArgs({
  allowPositionals: true,
  options: { static: { type: 'boolean' }, only: { type: 'string' }, out: { type: 'string' }, port: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' } },
})
if (flag.help || positionals.length !== 1) {
  console.log('Usage: npm run figure:check -- <folder with cast.json> [--static] [--only <lead id>] [--out <folder>] [--port <1-65535>] [--json]')
  process.exit(flag.help ? 0 : 2)
}
// Left out, the system picks a free one.
const port = flag.port === undefined ? 0 : /^\d{1,5}$/.test(flag.port) ? Number(flag.port) : NaN
if (flag.port !== undefined && !(port >= 1 && port <= 65535)) {
  console.error('✗ --port is a number from 1 to 65535')
  process.exit(2)
}
const dir = resolve(process.env.INIT_CWD || process.cwd(), positionals[0])
const findings = []
const note = (level, at, text) => findings.push({ level, at, text })
const fail = (at, text) => note('fail', at, text), warn = (at, text) => note('warn', at, text)

// ---- The file ---------------------------------------------------------------
let pack
try {
  pack = readPack(dir)
} catch (error) {
  console.error('✗ ' + error.message)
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
for (const [i, b] of outfits.entries()) body(b, 'lead', 'extras[' + i + '] ' + (b?.id ?? ''))
const near = packs(root).filter((name) => Array.isArray(pack.needs) && pack.needs.includes(name)).map((name) => readPack(join(root, 'casts', name))).filter((p) => !review(p).length)
const helperOf = (f) => f.helper ?? [...figures, ...near.flatMap((p) => p.figures)].find((g) => g.helper?.id === f.helperId)?.helper
for (const [i, f] of figures.entries()) {
  const at = `figures[${i}] ${f.lead?.id ?? ''}`
  body(f.lead, 'lead', at + '.lead')
  body(f.helper, 'helper', at + '.helper')
  const helper = helperOf(f)
  if (!helper) fail(at + '.helperId', `"${f.helperId}" was not found in this pack or in "needs"`)
  else if (f.lead && helper.height > f.lead.height * LIMITS.ratio) fail(at + '.helper.height', `${helper.height} next to ${f.lead.height}. A helper is at most ${LIMITS.ratio} of its lead`)
}

// ---- The office ---------------------------------------------------------------
const outDir = resolve(process.env.INIT_CWD || process.cwd(), flag.out ?? join(root, 'dist', 'figure-check', ID.test(pack.id) ? pack.id : 'pack'))
const shots = []
if (!flag.static && figures.length && !findings.some((f) => f.level === 'fail')) {
  const manifest = compose(root, { casts: [pack.id, ...(pack.needs ?? [])], dirs: { [pack.id]: dir } }, { spare: false })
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
      window.lab = await studio(document.getElementById('art'), manifest)
    }, manifest)
    mkdirSync(outDir, { recursive: true })
    for (const [i, f] of pack.figures.entries()) {
      if (flag.only && f.lead.id !== flag.only) continue
      const at = `figures[${i}] ${f.lead.id}`
      const seen = await page.evaluate((key) => window.lab.measure(key), f.key ?? f.lead.id)
      for (const [part, r] of Object.entries(seen)) {
        if (r.chair > 0.12) fail(`${at}.${part}`, `${Math.round(r.chair * 100)}% of the seated figure is inside the back of the chair. Try another "seat" or a shallower back`)
        else if (r.chair > 0.04) warn(`${at}.${part}`, `${Math.round(r.chair * 100)}% of the seated figure touches the back of the chair`)
        if (r.desk > 0.12) fail(`${at}.${part}`, `${Math.round(r.desk * 100)}% of the seated figure is inside the desk. Shorten the arms or the belly`)
        else if (r.desk > 0.04) warn(`${at}.${part}`, `${Math.round(r.desk * 100)}% of the seated figure touches the desk`)
        if (r.sunk < -0.06) warn(`${at}.${part}`, `sinks ${(-r.sunk).toFixed(2)} below the floor while walking`)
        if (r.wide > 2.1) warn(`${at}.${part}`, `is ${r.wide.toFixed(1)} wide while seated, neighbours are 2.1 apart`)
      }
      if (flag.json) findings.push({ level: 'data', at, text: seen })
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
if (flag.json) console.log(JSON.stringify({ ok: !failed, pack: pack.id, findings, shots }, null, 2))
else {
  for (const f of findings) console.log(`${f.level === 'fail' ? '✗' : '!'} ${f.at}  ${f.text}`)
  console.log(`${failed ? '✗' : '✓'} ${pack.id}: ${figures.length + outfits.length} figures, ${failed} to fix, ${warned} remarks`)
  if (shots.length) console.log(`  ${shots.length} pictures in ${outDir}`)
}
process.exitCode = failed ? 1 : 0
