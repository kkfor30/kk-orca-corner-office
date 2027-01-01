import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { publicHouse, settle as settings } from '../local/house.mjs'
import { house, settle } from '../src/house.mjs'
import { learn, allot, memory, outfit } from '../src/identity.mjs'
import { memberKey } from '../src/presence.mjs'
import { assignModels } from '../src/registry.mjs'
import { partners, pets } from '../src/tokens/catalog.mjs'
import { countdownAt } from '../src/bay-eve.mjs'

const manifest = JSON.parse(readFileSync(new URL('../casts/manifest.json', import.meta.url)))
const bot = { id: 'b', name: 'Bob', kind: 'bot', host: 'local', busy: false }
const helpers = [...partners.keys(), ...pets.keys()]
const mains = manifest.models.filter(m => !m.junior && !['buddy','summon'].includes(m.collection))
test('P2-10: legacy picks and settings survive reset, automatic replacements keep their floor and explain the change', () => {
  assert.deepEqual([mains.length, helpers.length], [39, 24])
  const worn = p => assignModels(manifest.models, [{...p, skin: outfit(p, [p], manifest.models)}]).get(p.id).id
  for (const figure of [...helpers, ...mains.map(m => m.id)]) {
    settle(publicHouse(settings({ members: [{ id: bot.id, figure }] })))
    learn(manifest)
    allot([bot])
    assert.equal(worn({...bot, skin:figure}), figure)
    assert.equal(worn(bot), figure)
    assert.equal(house.figureNotes.length, 0)
  }
  settle(publicHouse(settings()))
  for (const id of helpers) {
    learn(manifest, { b:[id, 2] })
    allot([bot])
    assert.ok(mains.some(m => m.id === worn(bot)))
    assert.equal(memory.get('b')[1], 2)
    assert.ok(house.figureNotes[0].en.includes(id) && house.figureNotes[0].zh.includes(id))
  }
  assert.throws(() => settings({privateMembers:[{}]}), /privateMembers/)
})

test('P2-05: only New Year’s Eve has a local countdown deadline, and Stop suppresses it', () => {
  const day = new Date(2026,11,31,23,57,58)
  assert.equal(countdownAt(day) - day, 62_000)
  assert.equal(countdownAt(day, +new Date(2027,0,1)), 0)
  assert.equal(countdownAt(new Date(2027,0,1)), 0)
  assert.equal(countdownAt(new Date(2026,2,31)), 0)
})

const edge = { skip: process.platform !== 'win32' }
const start = Date.parse('2026-12-31T23:57:58+08:00')
async function panel(t, view, festival = 'off', locale = 'en', legacy = false) {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel:'msedge', args:['--enable-unsafe-swiftshader'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport:{width:320,height:520}, timezoneId:'Asia/Taipei' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  t.after(() => assert.deepEqual(errors, []))
  await page.clock.install({time:start - 60_000})
  await page.clock.pauseAt(start)
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (!/^\/(src|assets|casts)\//.test(path)) return route.abort()
    const file = new URL('..' + path, import.meta.url)
    // Observe the real stage and completed sky batches without adding a production debug API.
    const script = body => route.fulfill({contentType:'text/javascript', body})
    if (path === '/src/panel.mjs') return script(readFileSync(file, 'utf8') +
      '\nwindow.bay = () => office; window.openLook = wardrobe')
    if (path === '/src/stage.mjs') return script(readFileSync(file, 'utf8').replace(
      'house.lit = true', 'house.lit = true; window.show = house.newyear; window.parked = () => parked')
      .replace('const crisp = clarity()', `
        const crisp = clarity()
        window.lowerResolution = () => {
          for (let i = 0; i < 6; i++) crisp.weigh(26, 30, 'ambient', performance.now(), j => grain(j) ** 2)
          stats.clarity(crisp.step)
          sharpen()
        }
        window.lateFrame = early => {
          halt()
          lastInput = performance.now() - 30002
          due = lastInput + (early ? 30008 : 30002)
          draw(lastInput + (early ? 29991 : 29998))
        }`)
      .replace('return renderer.compileAsync(root, camera, scene)', `
        if (!window.breakCompile) return renderer.compileAsync(root, camera, scene)
        root.traverse(o => o.geometry?.addEventListener('dispose', () => { window.freed = true }))
        return Promise.reject(Error('shader unavailable'))`))
    if (path === '/src/bay-fireworks.mjs') return script(readFileSync(file, 'utf8').replace(
      'layer.end()', 'layer.end(); window.sky.push([cue.digit, cue.at, cue.burst, cue.length, cue.year])')
      .replace('if (hero && age >= 0) crown(', 'if (hero && age >= 0) window.goldAt = t; if (hero && age >= 0) crown('))
    if (path === '/src/bay-haunt.mjs') return script(readFileSync(file, 'utf8').replace(
      "import('./bay-ghost.mjs')", "window.loadShip(() => import('./bay-ghost.mjs'))"))
    return route.fulfill({path:fileURLToPath(file)})
  })
  await page.addInitScript(({house, bot, view, festival, locale}) => {
    localStorage.setItem('corner-office:tide.view', view)
    window.sky = []
    window.loads = window.houses = 0
    window.failures = view === 'plain' ? 1 : 0
    window.loadShip = load => {
      window.loads++
      if (window.defer) return new Promise((_, reject) => { window.failShip = reject })
      return window.onlineShip ? load() : Promise.reject(Error('ship unavailable'))
    }
    window.hide = hidden => {
      Object.defineProperty(document, 'hidden', {value:hidden, configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    }
    const people = view === 'plain' ? [bot, {...bot, id:'d', name:'Delta'}] : [bot]
    const events = [{id:'h', from:'b', to:'d', kind:'handoff', at:Date.now()}]
    const snapshot = () => structuredClone({people, events, eventsAvailable:true, theme:'harbor',
      scene:{festival,time:'night'}, lang:locale, lost:[]})
    window.orca = {locale, document:{onDidChange(){}}, plugin:{
      on(){},
      async request(name, input) {
        if (name === 'office.house') {
          if (++window.houses <= window.failures) throw Error('connection lost')
          return house
        }
        if (name === 'office.power') return 'eco'
        if (name === 'office.bottles') return []
        if (name === 'office.get') return snapshot()
        if (name === 'office.skin') { people[0].skin = input.skin; return snapshot() }
      },
    }}
  }, {house:publicHouse(settings(legacy ? {members:[{id:'b',figure:'call-breeze'}]} : {})),
    bot:legacy ? {...bot,skin:'call-polar'} : bot, view, festival, locale})
  await page.goto('http://localhost/src/wide.html', {waitUntil:'domcontentloaded'})
  return page
}

test('P1-06 / P2-06: first failure heals in place; resume expires stale handoffs without replacing rows', edge, async t => {
  const page = await panel(t, 'plain')
  const retry = page.getByRole('button', {name:'Retry'})
  await retry.waitFor()
  assert.equal(await page.locator('.pb-item').count(), 0)
  await page.clock.fastForward(1000)
  await page.waitForSelector('.pb-item')
  assert.equal(await page.evaluate(() => window.houses), 2)
  assert.equal(await page.locator('.pb-item').count(), 2)
  assert.match(await page.locator('.pb-talk').textContent(), /Bob → Delta/)
  await page.evaluate(() => { window.row = document.querySelector('.pb-item'); window.hide(true) })
  await page.clock.fastForward(25_000)
  assert.equal(await page.evaluate(() => { window.hide(false); return document.querySelector('.pb-talk').hidden }), true)
  assert.equal(await page.evaluate(() => window.row === document.querySelector('.pb-item') && window.houses === 2), true)
})

test('P1-06: manual retry after the bounded retries, no hidden requests', edge, async t => {
  const page = await panel(t, 'plain', 'off', 'zh')
  const retry = page.getByRole('button', {name:'重试'})
  await retry.waitFor()
  await page.evaluate(() => { window.failures = 5; window.hide(true) })
  await page.clock.fastForward(10_000)
  assert.equal(await page.evaluate(() => window.houses), 1)
  await page.evaluate(() => window.hide(false))
  await page.clock.runFor(61_000)
  assert.equal(await page.evaluate(() => window.houses), 5)
  await retry.evaluate(b => b.click())
  await page.waitForSelector('.pb-item')
  assert.equal(await page.evaluate(() => window.houses), 6)
})

const frame = page => page.evaluate(() => Number(document.querySelector('#art')?.dataset.frames))
async function advanceUntil(page, predicate) {
  for (let i = 0; i < 90; i++) {
    if (await page.evaluate(predicate)) return
    await page.clock.fastForward(300)
    await page.waitForTimeout(60) // allow network, shader compilation and idle work between virtual frames
  }
  assert.fail(await page.evaluate(() => JSON.stringify({
    text:document.body.innerText.slice(0,200), canvas:document.querySelector('#art')?.dataset,
    loads:window.loads, active:window.show?.active, playing:window.show?.playing,
  })))
}
async function parked(page) {
  await advanceUntil(page, () => window.show && !window.show.active &&
    window.parked() && document.querySelector('#art').dataset.mode === 'ambient' && document.querySelector('#metrics').dataset.fps === '0')
  const n = await frame(page)
  await page.clock.fastForward(3000)
  assert.equal(await frame(page), n)
  return n
}

test('Auto finishes at full resolution when the frame timestamp precedes the idle deadline', edge, async t => {
  const page = await panel(t, '3d')
  await advanceUntil(page, () => window.parked?.())
  const size = () => page.evaluate(() => {
    const a = document.querySelector('#art')
    return [a.width, a.height]
  })
  const full = await size()
  await page.evaluate(() => document.querySelector('[data-power=auto]').click())
  for (const [early, reduced] of [[true, true], [false, true], [true, false]]) {
    await page.keyboard.press('Shift')
    await page.clock.fastForward(10000)
    await advanceUntil(page, () => !window.parked() && document.querySelector('#art').dataset.mode === 'ambient')
    if (reduced) await page.evaluate(() => window.lowerResolution())
    const active = await frame(page)
    await page.clock.fastForward(300)
    await page.clock.fastForward(300)
    assert.ok(await frame(page) > active)
    assert.equal((await size())[0] < full[0], reduced)
    const before = await frame(page)
    // Both callbacks start after 30 s. Only the second passes the cadence check.
    await page.evaluate(early => window.lateFrame(early), early)
    assert.equal(await frame(page), before + (early ? 0 : 1))
    await advanceUntil(page, () => window.parked())
    assert.deepEqual(await size(), full)
    await page.clock.fastForward(3000)
    assert.equal(await frame(page), before + (early ? 0 : 1) + (reduced ? 1 : 0))
  }
})

test('P2-05: idle Edge eco stage wakes at local 23:59, paints 5–1 and the full midnight show', edge, async t => {
  const page = await panel(t, '3d', 'newyear')
  const until = async offset => page.clock.fastForward(start + offset - await page.evaluate(() => Date.now()))
  await parked(page)
  await until(60_000) // the relative heartbeat is two seconds too early
  await until(61_000)
  const n = await frame(page)
  await until(61_999)
  assert.equal(await frame(page), n)
  await until(62_000)
  await until(62_300)
  assert.ok(await frame(page) > n)
  assert.equal(await page.evaluate(() => Math.floor(window.show.cue.at)), -60)
  await until(115_500)
  for (let i = 0; i <= 5; i++) await until(117_200 + i * 1000)
  await until(122_900)
  assert.ok(await page.evaluate(() => window.goldAt >= .71 && window.goldAt < 1))
  const sky = await page.evaluate(() => window.sky)
  assert.deepEqual([...new Set(sky.map(c => c[0]).filter(Boolean))], [5,4,3,2,1])
  assert.ok(sky.some(([digit,at,burst,length,year]) => !digit && at >= 0 && at < 1 && burst && length === 40 && year === 2027))
  await until(166_000)
  await parked(page)
})

test('P2-04: failed warm-up and replay park Edge; a late failure after Stop leaves the next ship intact', edge, async t => {
  const page = await panel(t, '3d', 'halloween')
  await advanceUntil(page, () => window.loads > 0)
  await parked(page)
  const loads = await page.evaluate(() => { window.bay().replayNewYear(); return window.loads })
  await advanceUntil(page, () => window.loads > 1 && !window.bay().playingFestival)
  assert.ok(await page.evaluate(() => window.loads) > loads)
  await parked(page)
  await page.evaluate(() => {
    window.onlineShip = window.breakCompile = true
    window.bay().warmFestival()
  })
  await advanceUntil(page, () => !!window.freed)
  await parked(page)
  await page.evaluate(() => { window.defer = true; window.bay().replayNewYear() })
  await advanceUntil(page, () => !!window.failShip)
  await page.evaluate(() => {
    window.bay().stopFestival()
    window.defer = false
    window.onlineShip = true
    window.bay().replayNewYear()
  })
  await advanceUntil(page, () => window.show.playing)
  await page.evaluate(() => window.failShip(Error('stale load')))
  await page.clock.fastForward(500)
  assert.equal(await page.evaluate(() => window.show.playing && window.bay().playingFestival), 'halloween')
  await page.evaluate(() => window.bay().stopFestival())
  await parked(page)
})

test('P2-05: an obscured Auto stage resumes directly in the countdown; quiet settings suppress motion', edge, async t => {
  const page = await panel(t, '3d', 'newyear')
  await parked(page)
  await page.evaluate(() => {
    document.querySelector('button[data-power=auto]').click()
    window.hide(true)
  })
  const n = await frame(page)
  await page.clock.fastForward(start + 117_000 - await page.evaluate(() => Date.now()))
  assert.equal(await frame(page), n)
  await page.evaluate(() => window.hide(false))
  await page.clock.fastForward(250)
  assert.equal(await page.evaluate(() => window.show.cue.digit), 5)
  await page.emulateMedia({reducedMotion:'reduce'})
  await advanceUntil(page, () => window.show.cue.still === true)
  await page.evaluate(() => document.querySelector('button[data-power=still]').click())
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.clock.fastForward(1000)
  assert.equal(await page.evaluate(() => window.show.cue.still && !window.show.active), true)
})

test('P2-10: the wardrobe explains legacy Reset, keeps helpers off the shelf and allows Undo', edge, async t => {
  const page = await panel(t, '3d', 'newyear', 'en', true)
  await parked(page)
  await page.evaluate(id => window.openLook(id), memberKey(bot))
  assert.equal(await page.locator('#content > .slot-note').textContent(), 'Default · Cloud')
  assert.equal(await page.locator('#content .look-tabs:not(.filters) button').last().textContent(), 'Worker')
  const ids = await page.evaluate(() => {
    const visible = () => [...document.querySelectorAll('.racks .skin')].map(b => b.dataset.skin)
    if (!visible().length) return []
    return [...document.querySelectorAll('.filters button')].flatMap(b => { b.click(); return visible() })
  })
  assert.deepEqual(ids.sort(), mains.map(m => m.id).sort())
  const portrait = () => document.querySelector('#content .who img').src
  assert.match(await page.evaluate(portrait), /call-polar/)
  await page.getByRole('button', {name:'Reset', exact:true}).evaluate(b => b.click())
  await advanceUntil(page, () => document.querySelector('#content .who img').src.includes('call-breeze'))
  await page.locator('.look-tools .undo').evaluate(b => b.click())
  await advanceUntil(page, () => document.querySelector('#content .who img').src.includes('call-polar'))
})
