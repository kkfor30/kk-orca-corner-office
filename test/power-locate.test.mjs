import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { frameRate, renderGear, REST } from '../src/meter.mjs'
import { reviewFocus, visibleOffice } from '../src/ask-card.mjs'

test('Live keeps the same budget at idle and stops when covered', () => {
  for (const idle of [0, 8000, 30000, 3600000]) {
    const rate = visible => frameRate('live', renderGear('live', visible, false, idle), 4, true, false)
    assert.equal(rate(true), 60)
    assert.equal(rate(false), 0)
    assert.ok(idle < REST.live.stop)
  }
  assert.equal(renderGear('live', false, true, 0), 'hidden')
})

test('Auto eases into 30 FPS at nine seconds and lets actions finish at thirty', () => {
  const rate = idle => frameRate('auto', renderGear('auto', true, false, idle), 0, true, false)
  assert.equal(rate(8999), 60)
  assert.equal(rate(9000), 30)
  assert.equal(rate(29999), 30)
  assert.equal(REST.auto.stop, 30000)
  assert.equal(renderGear('auto', true, true, 30000), 'live')
  assert.deepEqual(REST.eco, { quiet:1200, stop:4000 })
})

test('Locate projects the subject into the open area on each side of the dialog', () => {
  const target = { x:-8, y:4.2, z:3 }
  const scale = 28, pitch = .65, yaw = -.22
  for (const [w, h, left, top, right, bottom, side] of [
    [1280,800,466,200,814,600,'left'],
    [1280,800,910,160,1258,520,'left'],
    [1280,800,22,160,370,520,'right'],
    [360,620,7,280,353,613,'above'],
    [760,880,206,80,554,490,'below'],
  ]) {
    const area = visibleOffice({getBoundingClientRect:() => ({left,top,right,bottom})}, w, h)
    const goal = reviewFocus(area, w, h, scale, {pitch,yaw}, target)
    assert.ok(goal.zoom > 1 && goal.zoom <= 8)
    const dx = target.x-goal.x, dz = target.z-goal.z, pixels = scale*goal.zoom
    const x = w/2 + pixels*(Math.cos(yaw)*dx - Math.sin(yaw)*dz)
    const y = h/2 + pixels*(Math.sin(pitch)*(Math.sin(yaw)*dx + Math.cos(yaw)*dz) - Math.cos(pitch)*target.y)
    assert.ok(Math.abs(x-(area.left+area.right)/2) < .001)
    assert.ok(Math.abs(y-(area.top+area.bottom)/2) < .001)
    assert.ok(({left:x<left, right:x>right, above:y<top, below:y>bottom})[side])
  }
})

test('Locate freezes the scene review until it closes or gets a new anchor', { skip: process.platform !== 'win32' }, async t => {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel:'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport:{width:1280,height:800} })
  await page.route('http://review.test/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({ contentType:'text/html', body:
      '<html data-desktop="local"><link rel="stylesheet" href="office.css"><link rel="stylesheet" href="bay.css"><body></body></html>' })
    return route.fulfill({ path:fileURLToPath(new URL('../src'+path, import.meta.url)) })
  })
  await page.goto('http://review.test/')
  await page.evaluate(async () => {
    const { confirmPanel } = await import('/confirm.mjs')
    const el = (tag,text='',className='') => Object.assign(document.createElement(tag), {textContent:text,className})
    window.anchorX = 560
    window.panel = confirmPanel({
      el, tr:cn => cn, svg:() => '', button:(text,onclick,cls) => Object.assign(el('button',text,cls),{onclick}),
      totals:() => ({askCount:1}), syncNote:() => '', person:() => ({name:'Pilot',asks:1}), scope:() => true,
      request:async () => ({rows:[{kind:'tool',person:'pilot'}]}),
      event:e => { if (e.type === 'locate' && window.outside) return false },
      project:() => ({left:window.anchorX-20,right:window.anchorX+20,top:500,bottom:550}),
    })
    await panel.show(undefined,'scene')
  })
  const dialog = page.locator('#confirm')
  const locate = dialog.locator('.ask-locate')
  const move = x => page.evaluate(x => { window.anchorX=x; panel.follow() }, x)
  await page.waitForSelector('#confirm[data-arrow] .ask-locate')
  const fixed = await dialog.boundingBox()
  await locate.click()
  for (const x of [100,850,1050]) {
    await move(x)
    assert.deepEqual(await dialog.boundingBox(), fixed)
    assert.equal(await dialog.getAttribute('data-arrow'), null)
  }
  await page.setViewportSize({width:600,height:360})
  await page.waitForFunction(() => {
    const r = document.querySelector('#confirm').getBoundingClientRect()
    return r.left >= 12 && r.top >= 12 && r.right <= innerWidth-12 && r.bottom <= innerHeight-12
  })
  await page.setViewportSize({width:559,height:620})
  await page.waitForSelector('#confirm[data-bottom]')
  await page.setViewportSize({width:1280,height:800})
  await page.waitForSelector('#confirm:not([data-bottom])')
  await move(200)
  assert.deepEqual(await dialog.boundingBox(), fixed)
  await page.evaluate(() => { panel.close(); window.outside=true; return panel.show('pilot','scene') })
  await locate.click()
  const before = await dialog.boundingBox()
  await move(800)
  assert.notEqual((await dialog.boundingBox()).x, before.x)
  assert.ok(await dialog.getAttribute('data-arrow'))
  await page.evaluate(() => { window.outside=false })
  await locate.click()
  const person = await dialog.boundingBox()
  await move(150)
  assert.deepEqual(await dialog.boundingBox(), person)
  await page.evaluate(() => panel.show(undefined,'scene'))
  assert.ok(await dialog.getAttribute('data-arrow'))
})

test('Locate ring leaves the face hover bridge independent and clickable', () => {
  const office = readFileSync(new URL('../src/office.css', import.meta.url), 'utf8')
  const bay = readFileSync(new URL('../src/bay.css', import.meta.url), 'utf8')
  assert.match(office, /\.pin\.mark \.locate-ring\s*\{[^}]*pointer-events:\s*none/)
  assert.doesNotMatch(office, /\.pin\.mark\s+\.face::before/)
  assert.match(bay, /\.face\.hold-bubble::before\s*\{[^}]*var\(--bubble-place\)/)
})
