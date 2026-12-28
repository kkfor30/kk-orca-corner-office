// A small server for this computer: the page, its files, and the live state of the bots.
// It only reads Orca, only answers this computer, and asks nothing while no page is open.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { meter } from './gpu.mjs'
import { headersFor } from './headers.mjs'
import { previewPort } from './product.mjs'
import { terminalHouse, root, unpairedSettings, own } from './house.mjs'
import { compose, printWarnings } from './casts.mjs'
import { fileInside } from './inside.mjs'
import { page } from './page.mjs'
import { HEADERS, TYPES, asked } from './request.mjs'

const defaultPort = own?.previewPort ?? previewPort
const PORT = Number(process.env.PORT) || defaultPort
const house = terminalHouse()
const { makeReader } = await import('./team.mjs')
const team = makeReader(undefined, await headersFor(house)), monitor = meter()
printWarnings(house, compose(root, house))
// A page in view asks every 6 seconds. Counting minutes instead of comparing clocks leaves out sleep.
const REST = Number(process.env.IDLE_MINUTES) || 30
let quiet = 0
setInterval(() => {
  if (++quiet < REST) return
  console.log(`No page was open for ${REST} minutes, so the office closed. npm start opens it again.`)
  monitor.stop()
  process.exit()
}, 60_000)
const json = (r, data) => r.writeHead(200, { ...HEADERS, 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(data))
/** The folder a path has to stay in, and the rest of the path. A pack may only show its own files. */
function shelf(path) {
  const pack = /^(casts\/[a-z0-9-]+)\/(.+\.(?:gltf|glb|webp|png))$/i.exec(path)
  if (pack) return [join(root, pack[1]), pack[2]]
  const own = /^(src|assets)\/(.+)$/.exec(path)
  if (own) return [join(root, own[1]), own[2]]
  if (/^local\/(host\.mjs|local\.css)$/.test(path)) return [join(root, 'local'), path.slice(6)]
}
createServer(async (q, r) => {
  try {
    const { path, status } = asked(q)
    if (status) return r.writeHead(status).end()
    if (path === '') {
      quiet = 0
      return r.writeHead(200, { ...HEADERS, 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(page(house))
    }
    if (path === 'api/perf') return json(r, monitor.read())
    if (path === 'api/team') {
      quiet = 0
      const data = await team()
      return json(r, { ...data, ...unpairedSettings(house, data) })
    }
    // Composed on every visit: a new figure shows up after a reload.
    if (path === 'casts/manifest.json') return json(r, compose(root, house))
    let file
    try { file = fileInside(...shelf(path)) } catch { return r.writeHead(404).end() }
    r.writeHead(200, { ...HEADERS, 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(await readFile(file))
  } catch (error) {
    console.error('! ' + error.message)
    if (!r.headersSent) r.writeHead(500)
    r.end()
  }
}).on('error', (e) => {
  const next = PORT === 65535 ? defaultPort : PORT + 1
  const command = process.platform === 'win32' ? `PowerShell → $env:PORT=${next}; npm start` : `PORT=${next} npm start`
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken. Try ${command}` : e.message)
  process.exit(1)
}).listen(PORT, '127.0.0.1', () => console.log('http://127.0.0.1:' + PORT + '/'))
