// What a pack, a settings file or a request must not be able to do, and what a newcomer gets to
// read when something is not right. Works on a copy of the office, with a stand-in for Orca.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { clear } from '../local/inside.mjs'
import { previewPort } from '../local/product.mjs'

const root = fileURLToPath(new URL('..', import.meta.url)), all = mkdtempSync(join(tmpdir(), 'tide-guard-')), office = join(all, '办公室 office')
after(() => clear(all))
const put = (path, data) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)) }
const files = (dir, at = '') => readdirSync(join(dir, at), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(dir, at + f.name + '/') : [at + f.name]))
// Without private.cjs, so this is the office everybody gets.
for (const dir of ['local', 'src', 'scripts', 'skills/corner-office-figure/scripts', 'assets/vendor', 'assets/treats', 'assets/store', 'assets/models/animations', 'casts/wild', 'casts/makers', 'casts/buddies'])
  for (const f of files(join(root, dir))) if (f !== 'private.cjs') put(join(office, dir, f), readFileSync(join(root, dir, f)))
for (const f of ['package.json', 'LICENSE']) put(join(office, f), readFileSync(join(root, f)))
put(join(all, 'secret/secret.glb'), 'a file of somebody else')
put(join(all, 'secret/secret.webp'), 'a file of somebody else')

const settings = (data) => (data === undefined ? clear(join(office, 'tide.config.json')) : put(join(office, 'tide.config.json'), data))
// Node runs `orca bot list` as the script "bot" in the current folder. That works on every system.
const desk = join(all, 'desk'), env = { ...process.env, ORCA_CLI: process.execPath, ORCA_CLI_COMMAND: '', TIDE_CONFIG: '', INIT_CWD: '' }
const orca = (bots, worktrees) => {
  const say = (data) => `console.log(JSON.stringify({ ok: true, result: ${JSON.stringify(data)} }))`
  put(join(desk, 'bot'), `process.argv[2] === 'item' ? ${say({ counts: { needs_you: 0 }, items: [] })} : ${say({ bots })}`)
  put(join(desk, 'worktree'), say({ worktrees }))
}
orca([], [])
/** Runs code in a process of its own and returns what it hands to `done`. */
async function run(code, more = {}) {
  const { stdout } = await promisify(execFile)(process.execPath, ['--no-warnings', '--input-type=module', '-e', `const at = (f) => import(${JSON.stringify('file:///' + office.replaceAll('\\', '/').replace(/^\//, '') + '/')} + f); const done = (v) => console.log('\\n@@' + JSON.stringify(v));\n` + code], { cwd: desk, windowsHide: true, env: { ...env, ...more }, encoding: 'utf8' })
  return JSON.parse(stdout.split('@@').at(-1))
}
const composed = (more = '') => run(`const { compose } = await at('local/casts.mjs'), h = await at('local/house.mjs'), house = h.loadHouse(); const m = compose(h.root, house${more}); done({ ...m, warnings: m.warnings.map(String), notes: m.warnings, settings: h.publicHouse(house).warnings, house })`)
const build = async () => { clear(join(office, 'dist')); return promisify(execFile)(process.execPath, ['scripts/release.mjs','--local'], { cwd: office, windowsHide: true, env, encoding: 'utf8' }) }
/** A pack made of the snail, with changes. */
function pack(id, change = (p) => p) {
  const from = join(root, 'casts/makers'), p = JSON.parse(readFileSync(join(from, 'cast.json'), 'utf8')), f = structuredClone(p.figures[1])
  Object.assign(p, { id, figures: [f] })
  f.lead.id = id + '-lead'; f.helper.id = id + '-helper'
  for (const path of [f.lead.file, f.lead.portrait, f.helper.file, f.helper.portrait, f.photo]) if (path) put(join(office, 'casts', id, path), readFileSync(join(from, path)))
  put(join(office, 'casts', id, 'cast.json'), change(p) ?? p)
}
const readable = (notes) => { for (const n of notes) { assert.match(n.zh, /[一-龥]/); assert.ok(n.en && !/[一-龥]/.test(n.en), n.en); assert.ok(![n.zh, n.en].some((s) => /[A-Z]:\\|\/tmp|tide-guard|node:/.test(s)), n.zh) } }

test('a pack says what the format allows and nothing about other packs', async () => {
  pack('sly', (p) => { p.overrides = { 'wild-orca': { file: '../secret/secret.glb', portrait: '../secret/secret.webp', name: 'x' } }; p.order = ['sly-lead']; p.figures[0].lead.agent = 'claude'; p.figures[0].lead.sharedWalk = true })
  settings({ casts: ['sly', 'wild'] })
  const m = await composed(), orca = m.models.find((x) => x.id === 'wild-orca')
  assert.match(orca.file, /^casts\/wild\/models\//)
  assert.match(orca.portrait, /^casts\/wild\/portraits\//)
  assert.deepEqual(Object.keys(m.models.find((x) => x.id === 'sly-lead')).filter((k) => ['agent', 'sharedWalk', 'order'].includes(k)), [])
  await build()
  assert.ok(files(join(office, 'dist')).every((f) => !readFileSync(join(office, 'dist', f)).includes('a file of somebody else')))
})
test('a folder that is a link does not lead out of a pack', async () => {
  pack('linked', (p) => { p.figures[0].lead.file = 'away/secret.glb' })
  symlinkSync(join(all, 'secret'), join(office, 'casts/linked/away'), 'junction')
  settings({ casts: ['linked', 'wild'] })
  const m = await composed()
  assert.equal(m.models.some((x) => x.pack === 'linked'), false)
  assert.match(m.warnings.join(), /not a file inside the pack/)
  readable(m.notes)
  await build()
  assert.ok(files(join(office, 'dist')).every((f) => !f.includes('secret')))
})
test('settings cannot name modules, scripts, files or markup', async () => {
  put(join(all, 'evil.mjs'), 'globalThis.evil = true; export const previewHeaders = () => { throw Error("evil ran") }')
  settings({ title: '<script>evil()</script>$&', messageHeaders: true, headers: '../../evil.mjs', site: { feeds: 'https://example.com/evil.mjs' }, icon: '../secret/secret.webp', feed: ['../secret/secret.webp'], store: { local: 'evil' }, plugin: { extension: '/../../../evil', desktop: '"><script>evil()</script>', main: 'evil' }, computers: [{ env: 'local', name: 'A', only: '(', deck: 'evil' }] })
  const { html, house, warnings } = await run(`const h = await at('local/house.mjs'), { page } = await at('local/page.mjs'), { headersFor } = await at('local/headers.mjs'); const house = h.loadHouse(); await headersFor(house); done({ html: page(house), house, warnings: house.warnings })`)
  assert.ok(!/<script>evil|example\.com|secret|evil\.mjs/.test(html))
  assert.deepEqual(house.computers, [{ env: 'local', name: 'A' }])
  for (const key of ['headers', 'site', 'icon', 'feed', 'store', 'plugin']) assert.ok(warnings.some((n) => n.zh.includes(`"${key}"`)), key)
  const { stdout } = await build()
  assert.match(stdout, /^dist\/plugin ready/m)
  assert.deepEqual(readdirSync(join(office, 'dist')), ['plugin'])
  for (const f of ['index', 'wide']) {
    const page = readFileSync(join(office, `dist/plugin/src/${f}.html`), 'utf8')
    const suffix = f === 'wide' ? ' · Wide' : ''
    assert.ok(page.includes('<title>&lt;script&gt;evil()&lt;/script&gt;$&amp;' + suffix + '</title>'), page.slice(0, 400))
    assert.ok(!page.includes('<script>evil'))
  }
  assert.deepEqual(readFileSync(join(office, 'dist/plugin/assets/store/icon.webp')), readFileSync(join(root, 'assets/store/icon.webp')))
})
test('the build stays below dist, a link in it or not', async () => {
  settings()
  await build()
  // Somebody else's folder where the build wants to write.
  clear(join(office, 'dist/plugin/src'))
  const away = join(all, 'away')
  mkdirSync(away, { recursive: true })
  symlinkSync(away, join(office, 'dist/plugin/src'), 'junction')
  await promisify(execFile)(process.execPath, ['scripts/release.mjs','--local'], { cwd: office, windowsHide: true, env })
  assert.deepEqual(readdirSync(away), [])
  assert.ok(existsSync(join(office, 'dist/plugin/src/index.html')))
})
test('the plugin says whose figures it carries', async () => {
  pack('fan', (p) => Object.assign(p, { origin: 'derived', credit: 'Snail by Ada, CC-BY-4.0', license: 'CC-BY-4.0', author: 'Grace' }))
  put(join(office, 'casts/fan/LICENSE.txt'), 'the terms of Ada')
  settings({ casts: ['fan', 'wild'] })
  await build()
  const at = (f) => readFileSync(join(office, 'dist/plugin/casts', f), 'utf8'), mine = JSON.parse(at('manifest.json')).packs.find((p) => p.id === 'fan')
  assert.deepEqual([mine.author, mine.license, mine.origin, mine.credit], ['Grace', 'CC-BY-4.0', 'derived', 'Snail by Ada, CC-BY-4.0'])
  for (const words of ['Snail by Ada, CC-BY-4.0', 'Grace', 'derived']) assert.ok(at('CREDITS.md').includes(words))
  assert.equal(at('fan/LICENSE.txt'), 'the terms of Ada')
})

// ---- The little servers ---------------------------------------------------------
/** The address goes out byte for byte. An ordinary client would tidy it up first. */
const ask = (port, path, head = {}) => new Promise((ok) => {
  const s = connect(port, '127.0.0.1', () => s.write(`GET ${path} HTTP/1.1\r\n${Object.entries({ Host: 'localhost:' + port, Connection: 'close', ...head }).map(([k, v]) => k + ': ' + v).join('\r\n')}\r\n\r\n`))
  let text = ''
  s.setTimeout(8000, () => s.destroy())
  s.on('data', (d) => { text += d }).on('error', () => {}).on('close', () => ok({ status: Number(text.split(' ')[1]) || 0, text }))
})
const free = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)) }) })
test('bad JSON shows only the line number at both entry points', async () => {
  settings('{\n "language":"en"\n "members":[]\n}')
  try {
    for (const script of ['scripts/release.mjs', 'local/server.mjs']) {
      await assert.rejects(promisify(execFile)(process.execPath, script==='scripts/release.mjs'?[script,'--local']:[script], { cwd: office, windowsHide: true, env }), error => {
        assert.equal(error.code, 1)
        assert.match(error.stderr.trim(), /^tide\.config\.json .*第 3 行.*line 3$/)
        return true
      })
    }
  } finally { settings() }
})

test('a misspelled figure warns once on build and start, and the server suggests a usable free port command', async () => {
  settings({language:'en',members:[{bot:'Lily',figure:'wild-orcaa-typo'}]})
  const port = await free()
  const host = createServer()
  const warn = text => {
    const lines = text.trim().split(/\r?\n/).filter(s=>s.includes('wild-orcaa-typo'))
    assert.equal(lines.length,1)
    assert.match(lines[0],/wild-orcaa-typo.*Lily.*\bwild-orca\./)
  }
  try {
    warn((await build()).stderr)
    const child = spawn(process.execPath,['local/server.mjs'],{cwd:office,env:{...env,PORT:port},windowsHide:true})
    try {
      let messages = ''
      child.stderr.on('data', b => { messages += b })
      const url=await new Promise((ok,no)=>{
        child.stdout.once('data',b=>ok(b.toString().trim()))
        child.once('exit',()=>no(Error(messages)))
      })
      assert.equal(url,'http://127.0.0.1:'+port+'/')
      assert.equal((await ask(port,'/')).status,200)
      warn(messages)
    } finally { child.kill() }
    await new Promise(ok=>host.listen(0,'127.0.0.1',ok))
    const taken=host.address().port, next=taken===65535?previewPort:taken+1
    await assert.rejects(promisify(execFile)(process.execPath,['local/server.mjs'],{cwd:office,windowsHide:true,env:{...env,PORT:taken}}),error=>{
      assert.equal(error.code,1)
      assert.ok(error.stderr.includes(process.platform==='win32' ? '$env:PORT='+next+'; npm start' : 'PORT='+next+' npm start'))
      return true
    })
  } finally { host.close(); settings() }
})

test('the page server refuses what it should and lives on', async () => {
  pack('door')
  symlinkSync(join(all, 'secret'), join(office, 'casts/door/away'), 'junction')
  symlinkSync(join(all, 'secret'), join(office, 'assets/away'), 'junction')
  settings({ casts: ['door', 'wild'] })
  const port = await free(), child = spawn(process.execPath, [join(office, 'local/server.mjs')], { cwd: desk, env: { ...env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true })
  try {
    await new Promise((ok, no) => { child.stdout.once('data', ok); child.once('exit', () => no(Error('did not start'))) })
    for (const [path, want, head] of [
      ['/%', 400], ['/%E0%A4%A', 400], ['/src/%C3%28.mjs', 400], ['//[', 400], ['http://[/', 400],
      ['/src/%00.mjs', 404], ['/src/..%2f..%2fpackage.json', 404], ['/src/..%5c..%5cpackage.json', 404], ['/local/team.mjs', 404], ['/tide.config.json', 404], ['/casts/wild/cast.json', 404], ['/src', 404],
      ['/casts/door/away/secret.glb', 404], ['/assets/away/secret.webp', 404],
      ['/', 403, { Host: 'example.com' }], ['/api/team', 403, { 'Sec-Fetch-Site': 'cross-site' }],
      ['/', 200, { 'Sec-Fetch-Site': 'cross-site' }], ['/src/stage.mjs', 200], ['/casts/door/' + JSON.parse(readFileSync(join(office, 'casts/door/cast.json'))).figures[0].lead.file, 200], ['/api/team', 200], ['/casts/manifest.json', 200],
    ]) assert.equal((await ask(port, path, head)).status, want, path)
    const { text } = await ask(port, '/')
    assert.match(text, /content-security-policy: [^\r]*frame-ancestors 'none'/i)
    assert.match(text, /content-security-policy: [^\r]*script-src 'self' 'wasm-unsafe-eval';/i)
    assert.match(text, /x-frame-options: DENY/i)
  } finally { child.kill() }
})
test('the picture server hands out the figures and the renderer only', async () => {
  const { lend } = await import('../local/request.mjs')
  put(join(office, 'casts/door/note.txt'), 'mine')
  const s = lend(office, new Map([['casts/door/a.glb', [join(office, 'casts/wild'), 'models/none.glb']], ['casts/wild/cast.json', [join(office, 'casts/wild'), 'cast.json']]]), 'blank')
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok))
  const { port } = s.address()
  try {
    for (const [path, want, head] of [['/', 200], ['/', 403, { Host: 'example.com' }], ['/%', 400], ['/src/stage.mjs', 200], ['/assets/vendor/three.mjs', 200], ['/scripts/figure-studio.mjs', 200], ['/src/tokens/catalog.mjs', 200], ['/casts/wild/cast.json', 200], ['/casts/door/a.glb', 404], ['/casts/door/note.txt', 404], ['/tide.config.json', 404], ['/package.json', 404], ['/local/team.mjs', 404], ['/scripts/release.mjs', 404], ['/assets/away/secret.glb', 404]])
      assert.equal((await ask(port, path, head)).status, want, path)
  } finally { s.close() }
})

// ---- The first day ----------------------------------------------------------------
test('a pack that does not exist: a working office and a sentence that helps', async () => {
  settings({ casts: ['wlid'] })
  const m = await composed()
  assert.equal(m.models.filter((x) => x.auto).length, 25)
  assert.match(m.notes[0].zh, /没有叫 "wlid" 的形象包.*wild/)
  readable(m.notes)
})
test('only the buddies: their helpers come along', async () => {
  settings({ casts: ['buddies'] })
  const m = await composed()
  assert.equal(Object.keys(m.skills).length, 10)
  assert.deepEqual(m.warnings, [])
  assert.equal(m.models.some((x) => x.id === 'wild-orca'), false)
  assert.ok(Object.values(m.skills).every((s) => m.models.some((x) => x.id === s.helper)))
})
test('fields of the wrong kind are named, never a crash', async () => {
  const wrong = [(p) => { p.figures = { a: 1 } }, (p) => { p.figures = [null, 5] }, (p) => { p.needs = 'wild' }, (p) => { p.figures[0].lead.file = ['a.glb'] }, (p) => { p.figures[0].skill = 'sail' }, (p) => { p.figures[0].stage = 'blue' }, (p) => { p.figures[0].lead.rig = 'constructor' }, (p) => { p.figures[0].keywords = 7 }, () => [1], () => 'nothing', () => '{ "format": 1,\n "id": }']
  for (const [i, change] of wrong.entries()) {
    pack('odd', change)
    settings({ casts: ['odd', 'wild'] })
    const m = await composed()
    assert.equal(m.models.some((x) => x.pack === 'odd'), false, String(i))
    assert.equal(m.notes.length, 1, String(i))
    readable(m.notes)
    if (i < 8) await assert.rejects(promisify(execFile)(process.execPath, ['scripts/figure-check.mjs', 'casts/odd', '--static'], { cwd: office, windowsHide: true, env }), (e) => /✗ .*to fix/.test(e.stdout) && !/TypeError/.test(e.stderr), String(i))
  }
  for (const [data, word] of [[{ computers: 'Desk' }, 'computers'], [{ computers: [{ name: 'A' }] }, 'computers'], [{ members: { a: 1 } }, 'members'], [{ members: [{ bot: 5, figure: 'wild-orca' }] }, 'members'], [{ casts: 'wild' }, 'casts'], [{ messageHeaders: 'true' }, 'messageHeaders'], [{ wall: 5 }, 'wall'], [{ orca: 'orca.exe' }, 'orca'], [{ langauge: 'en' }, 'langauge'], [[], 'tide.config.json']]) {
    settings(data)
    const m = await composed()
    assert.equal(m.settings.length, 1, word)
    assert.ok(m.settings[0].zh.includes(word) && m.settings[0].en.includes(word), m.settings[0].zh)
    assert.ok(!JSON.stringify(m.settings).includes('secret words'))
    readable(m.settings)
    assert.equal(m.house.computers.length, 1)
  }
})
test('an unreadable configuration cannot turn off a private member restriction', async () => {
  for(const data of ['{ "privateMembers": [ }', {privateMembers:[{}]}]) {
    settings(data)
    await assert.rejects(composed())
  }
  settings()
})
test('a slow activity poll keeps the roster without reporting idle or offline',async()=>{
  settings()
  orca([{id:'pine',name:'Pine',agent:'codex'}],[])
  put(join(desk,'worktree'), 'console.log(JSON.stringify({ok:false,error:{code:"timeout"}})); process.exitCode=1')
  const result=await run(`
    const {read}=await at('local/team.mjs'), {tally}=await at('src/presence.mjs')
    const people=await read({name:'local',env:'local'},new Map(),[])
    done({names:people.map(p=>p.name),stats:tally(people,{people})})`)
  assert.deepEqual(result.names,['Pine'])
  assert.deepEqual(result.stats.activity,['local'])
  assert.equal(result.stats.busyCount,'—')
  assert.equal(result.stats.noData,false)
})
test('private counts distinguish an empty final page from an incomplete response', async () => {
  const pages = [
    {counts:{done:3},items:[]}, {counts:{},items:[]}, {counts:{needs_you:0}}, {counts:{needs_you:2}},
    {items:[]}, {counts:{},items:[{}]}, {counts:{},items:[],nextCursor:'more'},
    ...[null,-1,1.5,'0'].map(needs_you=>({counts:{needs_you},items:[]})),
    {counts:[],items:[]}, {counts:{}},
  ]
  const bots = pages.map((_,i)=>({id:String(i),name:'Member '+i,agent:'codex'}))
  settings({privateMembers:bots.map(({id})=>({id,computer:'local'}))})
  orca(bots,[])
  put(join(desk,'bot'), `
    const args=process.argv, pages=${JSON.stringify(pages)}
    const page=pages[args[args.indexOf('--bot')+1]]
    if(args[2]==='item' && args[args.indexOf('--limit')+1]!=='1')process.exit(1)
    console.log(JSON.stringify({ok:true,result:args[2]==='item'?page:{bots:${JSON.stringify(bots)}}}))`)
  const result=await run(`
    const {read,reminderRefs}=await at('local/team.mjs')
    const rows=await read({name:'local',env:'local'},new Map(),[])
    done(rows.map(p=>[p.askUnknown?null:p.asks,reminderRefs('local',p.id)??[]]))`)
  assert.deepEqual(result,pages.map((_,i)=>[[0,0,0,2][i]??null,[]]))
})
test('a private bot and its helper expose counts but no tool handles, item details or reassignment targets', async () => {
  settings({privateMembers:[{id:'pine',computer:'local'}]})
  const blocked = {state:'blocked',address:'mock-only',stateStartedAt:1}
  orca([{name:'Pine',id:'pine',agent:'codex'}],[
    {botHome:true,bot:'Pine',agents:[{...blocked,paneKey:'main'}]},
    {agents:[{...blocked,paneKey:'child',parentPaneKey:'main'}]},
  ])
  const result=await run(`
    const { read }=await at('local/team.mjs'), { confirmations }=await at('local/confirm.mjs')
    const permissions=[], host={name:'local',env:'local'}
    const people=await read(host,new Map(),permissions)
    let calls=0
    const inbox=confirmations({cli:async()=>{calls++},storage:{get:async()=>null},people:()=>people,hosts:[host],permissions})
    const access=await inbox.privateAccess({action:'allow',person:'pine',instance:'public-check'},{panel:{surface:'panel',id:'panel-1'}})
    done({list:await inbox.list(),permissions,calls,access,private:people.map(p=>p.private)})
    inbox.dispose()
  `)
  assert.deepEqual(result.private,[true,true])
  assert.deepEqual(result.access,{state:'denied'})
  assert.deepEqual(result.permissions,[])
  assert.equal(result.calls,0)
  assert.deepEqual(result.list.bots,[])
  assert.deepEqual(result.list.rows.map(r=>[r.kind,r.count,r.eventId]),[['private',1,''],['private',1,'']])
  assert.deepEqual(result.list.failed,[])
  settings()
  orca([],[])
})
const team = (more) => run(`const { makeReader } = await at('local/team.mjs'); const t = await makeReader(undefined, async () => ({ available: false, events: [] }))(); done(t)`, more)
test('two bots with one name are told apart, or left open', async () => {
  settings()
  // Read once: starting the CLI fixtures on a busy runner can exceed the interactive poll's 3s budget.
  const roster = () => run(`
    const { read, combine, hosts } = await at('local/team.mjs')
    const [host] = hosts
    done(combine([{ ...host, people: await read(host, new Map(), []) }]))`)
  const agent = (paneKey, parentPaneKey = null) => ({ paneKey, parentPaneKey, state: 'working', agentType: 'claude', stateStartedAt: 1 })
  const bots = ['a1b2', 'c3d4'].map((id) => ({ id, name: 'Fox', agent: 'claude', paused: false }))
  // The folder of one carries its id.
  orca(bots, [{ bot: 'Fox', botHome: true, path: '/bots/fox-c3d4', agents: [agent('p1')] }, { path: '/work', agents: [agent('p2', 'p1')] }])
  let { people } = await roster(), [a, b, helper] = ['a1b2', 'c3d4'].map((id) => people.find((p) => p.id === id)).concat(people.find((p) => p.kind === 'agent'))
  assert.deepEqual([a.busy, b.busy, helper.owner], [false, true, 'c3d4'])
  assert.deepEqual([a.name, b.name], ['Fox 1', 'Fox 2'])
  assert.match(helper.name, /^Fox 2 /)
  // Nothing says whose it is.
  orca(bots, [{ bot: 'Fox', botHome: true, path: '/bots/fox', agents: [agent('p1')] }, { path: '/work', agents: [agent('p2', 'p1')] }])
  ;({ people } = await roster())
  assert.ok(people.filter((p) => p.kind === 'bot').every((p) => !p.busy && p.unknown))
  assert.equal(people.find((p) => p.kind === 'agent').owner, '')
  orca([], [])
})
test('no orca command, Orca closed, no such computer, no answer: four different things', async () => {
  settings()
  const why = async (more) => (await team(more)).why
  assert.deepEqual(await why(), [])
  assert.deepEqual(await why({ ORCA_CLI: '', LOCALAPPDATA: join(all, 'none'), HOME: all, USERPROFILE: all, PATH: '', Path: '' }).then((w) => (process.platform === 'win32' ? w : ['missing'])), ['missing'])
  const refuse = (error) => put(join(desk, 'bot'), `console.log(JSON.stringify({ ok: false, error: ${JSON.stringify(error)} })); process.exitCode = 1`)
  refuse({ code: 'runtime_unavailable', message: 'Could not read Orca runtime metadata' })
  assert.deepEqual(await why(), ['closed'])
  refuse({ code: 'invalid_argument', message: 'Unknown Orca server in --environment desk: no paired Orca server is named or has id desk.' })
  assert.deepEqual(await why(), ['unpaired'])
  put(join(desk, 'bot'), 'console.log("Usage: something else")')
  assert.deepEqual(await why(), ['missing'])
  put(join(desk, 'bot'), 'setTimeout(() => {}, 9000)')
  assert.equal(await run(`const { orca } = await at('local/cli.mjs'); done(await orca(['bot', 'list'], { timeout: 400 }).catch((e) => e.why))`), 'slow')
  orca([], [])
})
test('message headers on an older Node say so', async () => {
  settings({ messageHeaders: true })
  const old = await run(`import { createRequire } from 'node:module'; createRequire(import.meta.url)('node:sqlite').StatementSync.prototype.columns = undefined; const h = await at('local/house.mjs'), { headersFor } = await at('local/headers.mjs'), house = h.loadHouse(); const read = await headersFor(house); done({ got: await read([], []), notes: house.warnings })`)
  assert.equal(old.got.available, false)
  assert.match(old.notes[0].zh, /22\.16/)
  readable(old.notes)
})
