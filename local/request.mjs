// What every little server here checks before it answers: this computer, by a name of its own,
// and an address that can be read. A page anywhere else may not embed or load any of it.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { fileInside } from './inside.mjs'

export const TYPES = {
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.gltf': 'model/gltf+json',
  '.glb': 'model/gltf-binary',
}
// Models are unpacked by a worker the page builds itself, that is what blob: and wasm are for.
export const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: data:; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
}
/** `{ path }` without the leading slash, or the `{ status }` to refuse with. */
export function asked(q) {
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host ?? '')) return { status: 403 }
  if (q.method !== 'GET' && q.method !== 'HEAD') return { status: 405 }
  let path
  try { path = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/+/, '') } catch { return { status: 400 } }
  // A link on another page may open the office. Nothing else of it is for other pages.
  if (path && q.headers['sec-fetch-site'] === 'cross-site') return { status: 403 }
  return { path }
}
/**
 * A short-lived server for taking pictures: one blank page, the renderer below `root`, and
 * `files`, a Map of an address to `[folder, file inside it]`. Nothing else is handed out.
 */
export const lend = (root, files, blank) => createServer((q, r) => {
  const { path, status } = asked(q)
  if (status) return r.writeHead(status).end()
  if (!path) return r.writeHead(200, { ...HEADERS, 'content-type': TYPES['.html'] }).end(blank)
  let data
  try {
    const [, folder, file] = /^(src|assets|scripts)\/(.+)$/.exec(path) ?? []
    const fits = folder === 'assets' || (folder === 'src' && /^[a-z0-9-]+\.mjs$/.test(file)) || path === 'src/tokens/catalog.mjs' || path === 'scripts/figure-studio.mjs'
    data = readFileSync(files.has(path) ? fileInside(...files.get(path)) : fits ? fileInside(join(root, folder), file) : '')
  } catch { return r.writeHead(404).end() }
  r.writeHead(200, { ...HEADERS, 'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream' }).end(data)
})
