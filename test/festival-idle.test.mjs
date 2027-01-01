import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { publicHouse, settle } from '../local/house.mjs'

test('a parked bay crosses a holiday, yields to input and releases its controls', {
  skip: process.platform !== 'win32',
}, async t => {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 330, height: 480 }, timezoneId: 'Asia/Taipei' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const start = Date.parse('2026-12-24T23:58:10+08:00')
  await page.clock.install({ time: start - 60000 })
  await page.clock.pauseAt(start)
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (!/^\/(src|assets|casts)\//.test(path)) return route.abort()
    const file = new URL('..' + path, import.meta.url)
    if (path === '/src/panel.mjs') return route.fulfill({
      contentType: 'text/javascript', body: readFileSync(file, 'utf8') + '\nwindow.bay = () => office',
    })
    return route.fulfill({ path: fileURLToPath(file) })
  })
  await page.addInitScript(house => {
    localStorage.setItem('corner-office:tide.view', '3d')
    const bot = { kind: 'bot', id: 'a', name: 'Pilot', host: 'local', busy: false, idleSince: Date.now() - 18000000 }
    window.orca = { locale: 'en', document: { onDidChange() {} }, plugin: {
      on() {},
      async request(name) {
        if (name === 'office.house') return house
        if (name === 'office.power') return 'eco'
        if (name === 'office.bottles') return []
        if (name === 'office.get') return { people: [{ ...bot }], events: [], lost: [],
          theme: 'harbor', scene: { festival: 'auto', time: 'night' }, lang: 'en' }
      },
    } }
  }, publicHouse(settle()))
  await page.goto('http://localhost/src/wide.html', { waitUntil: 'domcontentloaded' })
  const until = async predicate => {
    for (let i = 0; i < 90; i++) {
      if (await page.evaluate(predicate)) return
      await page.clock.fastForward(300)
      await page.waitForTimeout(60)
    }
    assert.fail(await page.evaluate(() => [document.body.innerText, window.bay?.()?.playingFestival].join('\n')))
  }
  await until(() => document.querySelector('.desk-away') && document.querySelector('#art')?.dataset.mode === 'ambient' &&
    document.querySelector('#metrics').dataset.fps === '0')
  const frames = () => page.evaluate(() => document.querySelector('#art').dataset.frames)
  const idle = await frames()
  await page.clock.fastForward(3000)
  assert.equal(await frames(), idle)
  // Neither the decorations nor the lighting change across this midnight.
  await page.clock.fastForward(start + 120000 - await page.evaluate(() => Date.now()))
  await until(() => window.bay().playingFestival === 'christmas')
  await page.evaluate(() => window.bay().stopFestival())
  await page.clock.fastForward(1000)
  assert.equal(await page.evaluate(() => window.bay().playingFestival), '')

  await page.mouse.move(100, 350)
  await page.mouse.down()
  await page.mouse.move(120, 350)
  const dragging = () => page.evaluate(() => document.querySelector('#art').parentElement.classList.contains('dragging'))
  assert.equal(await dragging(), true)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.move(130, 350)
  assert.equal(await dragging(), false)
  await page.mouse.up()
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(143, 350)
  await page.mouse.up({ button: 'right' })
  await page.evaluate(() => document.querySelector('#bay-beacon').focus())
  await page.keyboard.press('Enter')
  await page.clock.fastForward(300)
  assert.equal(await page.locator('#pins.scanning').count(), 1)

  await page.evaluate(() => { window.bay().close(); window.bay().close() })
  assert.equal(await page.locator('#pins > *, #bay-beacon, #inspect-homes, #metrics').count(), 0)
  assert.deepEqual(errors, [])
})
