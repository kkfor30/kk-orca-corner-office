// A private web server plus a headless browser, just long enough to take the pictures.
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { filesFor } from './files.mjs'
import { demand } from './home.mjs'
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const types = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.json': 'application/json' }

export async function browserFor(office) {
  const { chromium } = await import(pathToFileURL(createRequire(join(office, 'package.json')).resolve('playwright-core')).href).then((m) => m.chromium ? m : m.default)
  const args = ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])]; let last
  for (const t of process.env.CHROME ? [{ executablePath: process.env.CHROME }] : [{ channel: 'msedge' }, { channel: 'chrome' }, {}]) {
    const b = await chromium.launch({ ...t, headless: true, args }).catch((e) => { last = e }); if (b) return b
  }
  throw Error('No browser found. Install Edge or Chrome, or set CHROME to its program file. ' + String(last?.message).split('\n')[0])
}

// Serve only the modules the renderer imports and the exact models in this session.
const modules = new Set(['models', 'companions', 'bay-motion', 'bay-accents', 'figures', 'geometry', 'pose', 'plan', 'house', 'language', 'personal'].map(n => 'src/' + n + '.mjs'))
const vendor = new Set(['three.mjs','meshopt_decoder.mjs', 'draco/draco_decoder.js', 'draco/draco_decoder.wasm', 'draco/draco_wasm_wrapper.js'])

export function pictureServer(office, models, fileInside) {
  return createServer((q, r) => {
    if (q.headers.host !== '127.0.0.1:' + q.socket.localPort) return r.writeHead(403).end()
    if (q.method !== 'GET') return r.writeHead(405).end()
    try {
      const path = decodeURIComponent(new URL(q.url, 'http://localhost').pathname).slice(1)
      if (!path) return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8">')
      let file
      if (['_skill/page/look.mjs', '_skill/page/token.mjs'].includes(path)) file = fileInside(here, path.slice(7))
      else if (modules.has(path)) file = fileInside(office, path)
      else if (path.startsWith('assets/vendor/') && vendor.has(path.slice(14))) file = fileInside(office, path)
      else if (models.has(path)) file = fileInside(...models.get(path))
      else return r.writeHead(404).end()
      const bytes = readFileSync(file)
      r.writeHead(200, { 'content-type': types[extname(path).toLowerCase()] }).end(bytes)
    } catch { r.writeHead(404).end() }
  })
}

export async function stage(office, models, use, port = 0, pageFile = 'look') {
  demand(office)
  const { fileInside } = await filesFor(office)
  const server = pictureServer(office, models, fileInside)
  await new Promise((ok, fail) => server.once('error', e => fail(e.code === 'EADDRINUSE' ? Error('port ' + port + ' is taken') : e)).listen(port, '127.0.0.1', ok))
  let browser
  try {
    browser = await browserFor(office); const page = await browser.newPage({ viewport: { width: 640, height: 480 } }), errors = []
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /fallback/.test(m.text())) errors.push(m.text()) })
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    return await use(async (name, ...args) => {
      try {
        const data = await page.evaluate(async ([file, key, params]) => (await import('/_skill/page/' + file + '.mjs'))[key](...params), [pageFile, name, args])
        return typeof data === 'string' ? Buffer.from(data, 'base64') : data
      } catch (e) { throw Error([e.message, ...errors].join('\n')) }
    })
  } finally { await browser?.close(); await new Promise(ok => server.close(ok)) }
}
