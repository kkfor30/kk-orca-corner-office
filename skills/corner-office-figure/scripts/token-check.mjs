#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { args, failure, figureCLI, problem } from './lib/diagnostics.mjs'
import { filesFor, id } from './lib/files.mjs'
import { findOffice } from './lib/home.mjs'

const TILE = 128
const LIMIT = { full: 3500, mini: 2800 }
const MAX_CENTER_OFFSET = 0.12
const HELP = 'node token-check.mjs <token folder> [--office <checkout>] | node token-check.mjs --registered'
const load = file => import(pathToFileURL(file).href)

export function tokenSpec(dir) {
  const spec = JSON.parse(readFileSync(join(dir, 'token.json'), 'utf8').replace(/^\uFEFF/, ''))
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw Error('token.json must be an object with id and name.')
  try { id(spec.id) } catch { throw Error('token.json id must be lowercase with single hyphens, e.g. desk-compass.') }
  if (![spec.name?.zh, spec.name?.en].every(name => typeof name === 'string' && name.trim())) {
    throw Error('token.json name must contain nonempty zh and en strings.')
  }
  return spec
}

function insist(ok, at, cause, fix) {
  if (!ok) throw problem(`${at} ${cause}`, fix)
}

export async function tokenMeshes(office, build) {
  const T = await load(join(office, 'assets/vendor/three.mjs'))
  const { bake, cylinder } = await load(join(office, 'src/geometry.mjs'))
  insist(typeof build === 'function' && build.constructor.name === 'Function', 'default export', 'must be a synchronous builder.', 'Export function build(g, mini) as default and add meshes to g.')
  const result = []
  for (const mini of [false, true]) {
    const mode = mini ? 'mini' : 'full'
    const group = new T.Group()
    const ret = build(group, mini)
    insist(ret === undefined && group.children.length, mode, 'builder must add meshes to g and return nothing.', 'Use box(g, ...), cylinder(g, ...) or other kit.mjs primitives.')
    group.updateMatrixWorld(true)
    group.traverse(o => {
      if (o === group) return
      const m = o.material
      insist((o.isGroup || o.isMesh) && !o.isSkinnedMesh && !o.isInstancedMesh && !o.userData.loose, mode, 'uses a non-bakeable object.', 'Use static Group and Mesh objects. Remove skins, instances, lights and userData.loose.')
      if (!o.isMesh) return
      insist(m?.isMeshStandardMaterial && m.roughness >= 0.5 && !m.transparent && m.opacity === 1 && !m.alphaTest &&
        m.color.toArray().every(c => Number.isFinite(c) && c >= 0 && c <= 1) &&
        !Object.values(m).some(value => value?.isTexture) && !m.userData.flat && m.emissive.getHex() === 0,
      mode, 'cannot share the standard vertex-color batch.', 'Use opaque kit.mjs primitives with hex colors. Remove textures, emission and custom materials.')
      const g = o.geometry
      const p = g?.attributes.position, n = g?.attributes.normal
      const count = g?.index?.count ?? p?.count
      insist(g?.isBufferGeometry && p?.itemSize === 3 && n?.itemSize === 3 && p.count === n.count &&
        count > 0 && count % 3 === 0 && !Object.keys(g.morphAttributes).length &&
        p.array?.every(Number.isFinite) && n.array?.every(Number.isFinite) &&
        (!g.index || g.index.array.every(i => Number.isInteger(i) && i >= 0 && i < p.count)) &&
        o.matrixWorld.elements.every(Number.isFinite) && o.matrixWorld.determinant() > 0,
      mode, 'has invalid triangles, normals or transform.', 'Use finite coordinates, positive scale and indexed/nonindexed triangles with finite normals. Remove morph targets.')
    })
    const bounds = new T.Box3().setFromObject(group, true)
    const { min, max } = bounds
    const size = bounds.getSize(new T.Vector3())
    const center = bounds.getCenter(new T.Vector3())
    insist(min.y >= -0.04 && min.y <= 0.08 && max.y <= 1.25 && size.y >= 0.45 &&
      Math.max(Math.abs(min.x), Math.abs(max.x), Math.abs(min.z), Math.abs(max.z)) <= 0.72 &&
      Math.abs(center.x) <= MAX_CENTER_OFFSET && Math.abs(center.z) <= MAX_CENTER_OFFSET &&
      size.x >= 0.18 && size.z >= 0.18, mode,
    `bounds ${min.toArray().map(x => x.toFixed(2)).join(',')} to ${max.toArray().map(x => x.toFixed(2)).join(',')} exceed the desk envelope.`,
    'Center X/Z at 0, put the bottom at y=0 and keep x/z within ±0.72, max Y ≤1.25 and height ≥0.45. Remove any handmade mini pedestal.')
    if (mini) {
      cylinder(group, 0, -0.06, 0, 0.53, 0.105, '#143353', 0.48)
      cylinder(group, 0, -0.009, 0, 0.46, 0.035, '#fff7de')
    }
    bake(group, false)
    const meshes = group.children.filter(o => o.isMesh)
    const geo = meshes[0]?.geometry
    const color = geo?.getAttribute('color')
    insist(meshes.length === 1 && group.getObjectsByProperty('isMesh', true).length === 1 &&
      color?.itemSize === 3 && color.count === geo.getAttribute('position').count &&
      color.array.every(c => Number.isFinite(c) && c >= 0 && c <= 1.002),
    mode, 'must bake into one mesh with valid vertex colors.', 'Use matching geometry attributes and opaque kit.mjs primitives throughout.')
    const triangles = (geo.index?.count ?? color.count) / 3
    insist(triangles <= LIMIT[mode], mode, `has ${triangles} triangles, limit ${LIMIT[mode]}.`, 'Lower segment counts or remove decorative geometry, especially when mini is true.')
    result.push({ geo, triangles, bounds, center, size })
  }
  insist(result[1].triangles <= result[0].triangles + 112, 'mini', 'adds geometry beyond its automatic base.', 'Use if (!mini) for detail meshes.')
  return result
}

export async function tokenAssets(office, dir, spec, registered = false) {
  const { catalog } = await load(join(office, 'src/tokens/catalog.mjs'))
  const { picture } = await load(join(office, 'local/figure-quality.mjs'))
  const check = (file, width) => {
    const data = readFileSync(join(dir, file))
    const pic = picture(data)
    const kind = data.toString('ascii', 12, 16)
    const alpha = kind === 'VP8X' ? data[20] & 16 : kind === 'VP8L' && data.readUInt32LE(21) & 0x10000000
    insist(data.toString('ascii', 8, 12) === 'WEBP' && pic.w === width && pic.h === TILE && alpha &&
      data.length <= 16_000 * width / TILE, file, `must be transparent WebP, ${width}×${TILE}, ≤${16 * width / TILE} KB.`,
    `Run ${figureCLI} token render <token-folder> to regenerate the icon, tile and overview.`)
    return data.length
  }
  const icons = registered ? [...catalog.keys()].map(id => id + '.webp') : [spec.id + '.webp', spec.id + '-tile.webp']
  const overviewSlots = catalog.size + (registered || catalog.has(spec.id) ? 1 : 2)
  return {
    ...Object.fromEntries(icons.map(file => [file, check(file, TILE)])),
    'overview.webp': check('overview.webp', overviewSlots * TILE),
  }
}

function dimensions({ bounds: { min, max }, center, size }) {
  const n = value => (Math.abs(value) < 0.0005 ? 0 : value).toFixed(3)
  return `X [${n(min.x)}, ${n(max.x)}], Z [${n(min.z)}, ${n(max.z)}], Y bottom/top [${n(min.y)}, ${n(max.y)}], ` +
    `center X/Z (${n(center.x)}, ${n(center.z)}) vs ±${MAX_CENTER_OFFSET}, box volume ${n(size.x * size.y * size.z)}`
}

export async function checkToken(office, dir, log = console.log) {
  const spec = tokenSpec(dir)
  await tokenSlot(office, spec.id)
  const { fileInside } = await filesFor(office)
  const source = await load(fileInside(dir, spec.id + '.mjs'))
  const meshes = await tokenMeshes(office, source.default)
  const assets = await tokenAssets(office, dir, spec)
  const [full, mini] = meshes
  log(`[OK] ${spec.id}: ${full.triangles} full / ${mini.triangles} mini triangles, WebP icon, tile and overview.\n` +
    `  full: ${dimensions(full)}\n  mini (without pedestal): ${dimensions(mini)}\n` +
    '  WebP: ' + Object.entries(assets).map(([name, bytes]) => `${name} ${bytes} B`).join(', '))
}

export async function tokenSlot(office, id) {
  if (['each', 'constructor', 'overview', 'kit'].includes(id)) throw Error(`Token id "${id}" is reserved. Use a different ID.`)
  const dir = join(office, 'src/tokens')
  const { catalog } = await load(join(dir, 'catalog.mjs'))
  const ids = [...catalog.keys()]
  const slot = ids.indexOf(id)
  if (slot < 0 && existsSync(join(dir, id + '.mjs'))) throw Error(`token.json id "${id}" collides with an office token module. Pick another id.`)
  return { dir, count: ids.length, slot: slot < 0 ? ids.length : slot }
}

export async function checkRegistered(office) {
  const dir = join(office, 'src/tokens')
  const { catalog } = await load(join(dir, 'catalog.mjs'))
  const { geometry } = await load(join(dir, 'models.mjs'))
  const assets = await tokenAssets(office, dir, null, true)
  for (const style of catalog.keys()) {
    const source = await load(join(dir, style + '.mjs'))
    const meshes = await tokenMeshes(office, source.default ?? source[style])
    for (const [i, { geo, triangles }] of meshes.entries()) {
      const actual = geometry(style, Boolean(i))
      const same = ['position', 'normal', 'color'].every(key => {
        const expected = geo.getAttribute(key).array
        const found = actual.getAttribute(key).array
        return found.length === expected.length && expected.every((value, k) => Math.abs(value - found[k]) < 1e-6)
      })
      insist(same, style, 'registered builder differs from the style module.', 'Import and add the named builder to builders in src/tokens/models.mjs.')
      console.log(`[OK] ${style} ${i ? 'mini (bounds without pedestal)' : 'full'}: ${triangles} triangles. ${dimensions(meshes[i])}`)
    }
    console.log(`  ${style}.webp ${assets[style + '.webp']} B`)
  }
  console.log(`  overview.webp ${assets['overview.webp']} B`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { values, positionals } = args({ office: { type: 'string' }, registered: { type: 'boolean' } })
    if (values.help) console.log(HELP)
    else {
      const office = findOffice(values.office)
      if (values.registered && !positionals.length) await checkRegistered(office)
      else if (positionals.length === 1 && !values.registered) await checkToken(office, resolve(positionals[0]))
      else throw Error('Pass a token folder or --registered.')
    }
  } catch (error) {
    failure(error, `Check token.json, <id>.mjs and the generated WebPs. Run ${figureCLI} token render <token-folder> or see references/token.md.`)
    process.exitCode = 1
  }
}
