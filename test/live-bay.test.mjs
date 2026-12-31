import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { publicHouse, settle } from '../local/house.mjs'

// Exercise the retained scene and local read-only host together. Only the roster
// is synthetic. No installed plugin, local account or running server is needed.
test('wide bay interactions', { skip: process.platform !== 'win32' }, async t => {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1024, height: 720 }, locale: 'zh-CN' })
  // On software WebGL even two stable frames for a click can take over 30s.
  page.setDefaultTimeout(120_000)
  await page.clock.install()
  const house = publicHouse(settle())
  const people = ['Captain', 'Pilot', 'Painter', 'Editor', 'Maker', 'Scout'].map((name, i) => ({
    id: 'b' + i, name, kind: 'bot', host: 'local', computer: 'local', busy: false,
    idleSince: Date.now() - (i ? 1000 : 18000000), asks: i === 1 || i === 2 ? 1 : 0,
  }))
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text())
  })
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/team') return route.fulfill({ json: { people, lost: [] } })
    if (path === '/api/perf') return route.fulfill({ json: {} })
    if (!/^\/(src|assets|casts|local)\//.test(path)) return route.abort()
    const file = new URL('..' + path, import.meta.url)
    if (path !== '/src/wide.html') return route.fulfill({ path: fileURLToPath(file) })
    const body = readFileSync(file, 'utf8').replace(' data-desktop="local"', '')
      .replace('<script src="./viewport.mjs">',
        '<script type="application/json" id="tide-house">' + JSON.stringify(house) +
        '</script><script type="module" src="/local/host.mjs"></script><script src="./viewport.mjs">')
    return route.fulfill({ contentType: 'text/html', body })
  })
  await page.addInitScript(key => {
    // Opt into 3D on software WebGL without masking a real context-loss fallback.
    localStorage.setItem('corner-office:tide.view', '3d')
    // Use the still 3D renderer for the pose and shader checks.
    localStorage.setItem('corner-office:tide-power', 'still')
    // Keep automatic holiday events from changing the sleep scene.
    localStorage.setItem(key, JSON.stringify({ scene: { festival: 'off' }, tokens: { all: 'boat', byBot: { b0: 'shell' } } }))
  }, house.store)
  await page.goto('http://localhost/src/wide.html', { waitUntil: 'domcontentloaded' })
  // DOMContentLoaded precedes the dynamic scene imports and first draw.
  async function waitForBay() {
    // A cold software renderer can lose its first context during startup.
    // Reopen once via the normal UI, then require the actual 3D canvas.
    const ready = 'main:not(.loading) #art'
    await page.waitForSelector(ready + ', .pb-3d')
    if (await page.locator('.pb-3d').isVisible()) {
      await page.click('.pb-3d')
      await page.waitForSelector(ready)
    }
  }
  await waitForBay()
  await t.test('dropping a preloaded show before its first draw releases both shaders', async () => {
    const result = await page.evaluate(async () => {
      const T = await import('/assets/vendor/three.mjs')
      const renderer = new T.WebGLRenderer()
      const gl = renderer.getContext()
      const scene = new T.Scene()
      const prop = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial())
      scene.add(prop)
      await renderer.compileAsync(scene, new T.OrthographicCamera())
      const shaders = gl.getAttachedShaders(renderer.info.programs[0].program)
      prop.material.dispose()
      prop.geometry.dispose()
      const alive = shaders.filter(shader => gl.isShader(shader)).length
      const error = gl.getError()
      renderer.dispose()
      return [shaders.length, alive, error]
    })
    assert.deepEqual(result, [2, 0, 0])
  })
  await t.test('handheld props move independently and live until the last holder leaves', async () => {
    const result = await page.evaluate(async () => {
      // Isolate the two holders from residents already drinking in the bay.
      const { model, registry } = await import('/src/models.mjs?hands')
      const manifest = await registry()
      const spec = manifest.models.find(m => m.id === 'wild-ink')
      const a = await model(spec, manifest), b = await model(spec, manifest)
      const pick = (actor, prop) => {
        actor.tick(1, 1 / 30, { prop })
        return actor.body.children.at(-1)
      }
      const cup = pick(a, 'cup'), other = pick(b, 'cup')
      const slice = pick(a, 'slice'), snack = pick(b, 'slice')
      const geometry = item => item.children[0].geometry
      let releases = 0
      for (const item of [cup, slice]) geometry(item).addEventListener('dispose', () => releases++)
      b.tick(2, 1 / 30, { prop: 'cup' })
      const independent = !cup.visible && other.visible && slice.visible && !snack.visible
      const shared = geometry(cup) === geometry(other) && geometry(slice) === geometry(snack)
      a.dispose()
      a.dispose()
      const first = releases
      b.dispose()
      return { independent, shared, first, releases }
    })
    assert.deepEqual(result, { independent: true, shared: true, first: 0, releases: 2 })
  })
  await t.test('the chart table clears paws, turning backpacks and a replacement outfit', async () => {
    const positions = await page.evaluate(async () => {
      const { director } = await import('/src/crew.mjs')
      const { Group } = await import('/assets/vendor/three.mjs')
      const { floorPlan, exitOf } = await import('/src/plan.mjs')
      const plan = floorPlan(8, false, true), seat = plan.meeting[2]
      const home = seat.x, exit = exitOf(seat)
      let chairX
      const crew = director({
        swivel() { chairX = seat.chairX }, display() {}, beacon() {},
      }, plan)
      const a = {
        p: {}, base: plan.desks[0], anchor: new Group(), blob: {}, seed: 0, look: 0, groove: 0,
        conversation: { kind: 'table', gathered: true },
      }
      crew.settle(a, seat)
      function pose(gait) {
        a.p.model = { rig: 'animal', gait }
        crew.update([a], 1, .1, {}, 0, true)
        return [chairX, a.x, Math.abs(a.x - plan.table.x)]
      }
      const fitted = [pose('walk'), pose('crawl'), pose('carry')]
      a.phase = 'swivelOut'
      a.k = .5
      fitted.push(pose('carry'))
      crew.leave(a)
      crew.update([], 2, .1, {}, 0, true)
      return { fitted, empty: chairX, home, exit, after: exitOf(seat) }
    })
    // Measured forward reaches at worktop height. The tabletop radius is 1.01.
    for (const [i, reach] of [.84, 1.16, .77, 1.16].entries()) {
      const [chair, person, distance] = positions.fitted[i]
      assert.equal(chair, person)
      assert.ok(distance - reach > 1.01)
    }
    assert.equal(positions.empty, positions.home)
    assert.deepEqual(positions.after, positions.exit)
  })
  await t.test('sleeping resident waves with a linked window shader', async () => {
    await page.locator('.home-key').filter({ hasText: 'Captain' }).first().evaluate(b => b.click())
    await page.waitForSelector('.house-call .where:text("在睡觉")')
    // The still pose dismisses itself after 2350 ms. A software draw can take
    // longer than that, so render several frames before letting the timer run.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 30_000)))
    try {
      await page.locator('.knock').evaluate(b => b.click())
      await page.clock.runFor(200)
      assert.equal(await page.locator('.window-reply').getAttribute('data-phase'), 'wave')
      assert.deepEqual(errors, [])
    } finally {
      await page.clock.resume()
    }
    await page.click('.close-house')
  })
  await t.test('read-only person and all-person views keep one entry each', async () => {
    await page.locator('.pin.ask .face[data-name="Pilot"]').evaluate(b => b.click())
    assert.equal(await page.locator('#confirm .ask-name').innerText(), 'Pilot')
    assert.equal(await page.locator('#confirm .ask-person').count(), 0)
    assert.match(await page.locator('#confirm .ask-hint').innerText(), /1 件待确认.*Orca/)
    await page.click('.confirm-count')
    assert.equal(await page.locator('#confirm .ask-person').count(), 2)
    await page.keyboard.press('Escape')
  })
  await t.test('stand restores individual and global automatic matching', async () => {
    await page.click('#bay-open')
    await page.click('.slot-switch button:nth-child(2)')
    await page.waitForSelector('.restore-auto')
    const restore = async owner => {
      await page.selectOption('.figure-tools select', owner)
      await page.click('.restore-auto')
      await page.waitForSelector('.figure-tools .undo:visible')
      return page.evaluate(key => JSON.parse(localStorage[key]).tokens, house.store)
    }
    assert.deepEqual(await restore('b0'), { all: 'boat', byBot: { b0: 'auto' } })
    assert.equal((await restore('')).all, 'auto')
    assert.deepEqual((await restore('b0')).byBot, {})
    await page.click('.figure-tools .undo')
    await page.waitForSelector('.figure-tools .undo', { state: 'hidden' })
    assert.equal(await page.evaluate(key => JSON.parse(localStorage[key]).tokens.byBot.b0, house.store), 'auto')
  })
  await t.test('model pets keep all five playable moves in the compact worker slot', async () => {
    await page.setViewportSize({ width: 360, height: 620 })
    await page.click('.catalogs [data-kind=pets]')
    await page.waitForSelector('.catalogs [data-kind=pets][aria-pressed=true]')
    assert.equal(await page.locator('.cast-tabs [data-cast]:visible').count(), 10)
    const moves = page.locator('.event-switch button:visible')
    assert.equal(await moves.count(), 5)
    for (const move of await moves.all()) {
      await move.click()
      assert.equal(await move.getAttribute('aria-pressed'), 'true')
    }
    await page.fill('.figure-tools input', 'absent-figure')
    assert.ok(await page.locator('.figure-tools .apply').isDisabled())
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
  })
  await t.test('desktop panels leave the draft intact and an unrelated reply accessible', async () => {
    // Run the desktop entry with a local, in-memory mailbox.
    await page.route('**/src/wide.html', route =>
      route.fulfill({ path: fileURLToPath(new URL('../src/wide.html', import.meta.url)) }))
    await page.addInitScript(({ house, people }) => {
      people[3].busy = true
      const draft = { text: '', version: 0 }
      const reply = { id: 'b4', host: 'local', token: 'notice', at: Date.now(), state: 'done', desk: true }
      window.replyReads = []
      window.orca = { locale: 'zh-CN', document: { onDidChange() {} }, plugin: {
        on() {},
        async request(name, input) {
          if (name === 'office.house') return house
          if (name === 'office.power') return 'still'
          if (name === 'office.get') return { people, theme: 'harbor', lang: 'zh', scene: { festival: 'off' }, lost: [] }
          if (name === 'office.bottles') return reply.read ? [] : [reply]
          if (name === 'office.bottleRead') {
            if (input.acknowledge) {
              reply.read = true
              return { read: true }
            }
            window.replyReads.push(input.full ? 'full' : 'preview')
            return { text: '读'.repeat(499) + '🐋消息', full: true }
          }
          if (name === 'office.bottleContext') {
            if (input.draft === undefined) return { draft: { ...draft }, turns: [] }
            draft.text = input.draft
            return { version: ++draft.version }
          }
        },
      } }
    }, { house, people })
    await page.setViewportSize({ width: 360, height: 620 })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForBay()
    const open = async () => {
      await page.locator('.pin.busy .face').first().evaluate(button => button.click())
      await page.waitForSelector('.desk-chat')
      await page.click('.desk-chat-toggle')
    }
    const area = page.locator('.desk-chat textarea')
    await open()
    const line = await area.evaluate(a => a.clientHeight)
    await area.fill('A note for the next shift.\n'.repeat(9))
    assert.ok(await area.evaluate(a => a.clientHeight) > line)
    const chat = await page.locator('.desk-chat').boundingBox()
    const dock = await page.locator('.bottle-dock').boundingBox()
    assert.ok(chat.y + chat.height < dock.y)
    for (const [button, close] of [['#theme', '#theme'], ['#readout', '#hideMeter'], ['#roster', '#drawer-close']]) {
      await page.click(button)
      assert.ok(await area.isHidden())
      await page.click(close)
      await open()
      assert.equal(await area.inputValue(), 'A note for the next shift.\n'.repeat(9))
    }
    await area.press('Escape')
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.click('.bottle-dock')
    await page.waitForSelector('.desk-chat-message')
    await page.click('.desk-chat-toggle')
    assert.equal(await page.locator('.desk-chat-summary span').textContent(), '读'.repeat(499) + '🐋…')
    assert.deepEqual(await page.evaluate(() => window.replyReads), ['full'])
    assert.deepEqual(errors, [])
  })
})
