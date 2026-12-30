import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

test('desk Markdown renders using safe DOM nodes', { skip: process.platform !== 'win32' }, async t => {
  const { chromium } = await import('playwright-core')
  const browser = await chromium.launch({ channel: 'msedge' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.route('http://markdown.test/**', route => {
    if (route.request().url().endsWith('/markdown.mjs')) {
      return route.fulfill({
        path: fileURLToPath(new URL('../src/markdown.mjs', import.meta.url)),
        contentType: 'text/javascript',
      })
    }
    return route.fulfill({ contentType: 'text/html', body: '<main></main>' })
  })
  await page.goto('http://markdown.test/')
  const render = (source, options) => page.evaluate(async ({ source, options }) => {
    const { renderMarkdown } = await import('/markdown.mjs')
    document.querySelector('main').replaceChildren(renderMarkdown(source, options))
  }, { source, options })
  const main = page.locator('main')

  await t.test('headings, paragraphs, inline formatting and line breaks', async () => {
    await render('# One\r\n## Two\n### Three\n#### Four\n\n**bold** and *em* or `a < b`\nsecond line\n\nLast')
    assert.deepEqual(await main.locator('h1,h2,h3,h4').allTextContents(), ['One', 'Two', 'Three', 'Four'])
    assert.deepEqual(await main.locator('p').allTextContents(), ['bold and em or a < bsecond line', 'Last'])
    assert.equal(await main.locator('p > br').count(), 1)
    assert.equal(await main.locator('strong').textContent(), 'bold')
    assert.equal(await main.locator('em').textContent(), 'em')
    assert.equal(await main.locator('p code').textContent(), 'a < b')
  })

  await t.test('fences, lists, quotes and both separators', async () => {
    await render('```js\n  ### <b>literal</b>\n\t**code**\n```\n\n- alpha\n* beta\n3. gamma\n4. delta\n> **quoted**\n> continued\n---\n***')
    assert.equal(await main.locator('pre code').textContent(), '  ### <b>literal</b>\n\t**code**')
    assert.equal(await main.locator('pre b').count(), 0)
    assert.deepEqual(await main.locator('ul > li').allTextContents(), ['alpha', 'beta'])
    assert.deepEqual(await main.locator('ol > li').allTextContents(), ['gamma', 'delta'])
    assert.equal(await main.locator('ol').getAttribute('start'), '3')
    assert.equal(await main.locator('blockquote strong').textContent(), 'quoted')
    assert.equal(await main.locator('blockquote').innerText(), 'quoted\ncontinued')
    assert.equal(await main.locator('hr').count(), 2)
  })

  await t.test('only absolute HTTP(S) links create anchors and markup stays inert', async () => {
    const unsafe = [
      '[script](javascript:alert(1))', '[mixed](JaVaScRiPt:alert(1))',
      '[data](data:text/html;base64,PHNjcmlwdD4=)', '[encoded](java&#115;cript:alert(1))',
      '[relative](/path)', '[protocol-relative](//example.com)', '[invalid](https://)',
      '<img src=x onerror=alert(1)>', '<script>alert(1)</script>', '<svg onload=alert(1)>',
    ]
    await render(['[**web**](https://example.com/a_(b))', '[http](http://example.com)', ...unsafe].join('\n'))
    const anchors = main.locator('a')
    assert.equal(await anchors.count(), 2)
    assert.equal(await anchors.first().getAttribute('href'), 'https://example.com/a_(b)')
    assert.equal(await anchors.first().getAttribute('rel'), 'noopener noreferrer')
    assert.equal(await anchors.first().getAttribute('target'), '_blank')
    assert.equal(await anchors.first().locator('strong').textContent(), 'web')
    assert.equal(await anchors.last().getAttribute('href'), 'http://example.com/')
    assert.equal(await main.locator('img,script,svg,[onerror],[onload]').count(), 0)
    for (const value of unsafe) assert.ok((await main.textContent()).includes(value), value)
  })

  await t.test('preview preserves formatting and an incomplete code block', async () => {
    await render('### Preview\n**Reply**\n```\nconst x = …', { preview: true })
    assert.equal(await main.locator('h3').textContent(), 'Preview')
    assert.equal(await main.locator('span strong').textContent(), 'Reply')
    assert.equal(await main.locator('pre code').textContent(), 'const x = …')
  })
})
