import {portraitURL} from './personal.mjs'
import * as T from '../assets/vendor/three.mjs'
import { group, box, mesh, cylinder } from './geometry.mjs'
import { faceSize } from './bay-bust.mjs'
import { called } from './house.mjs'
import { badgeOf } from './bay-addresses.mjs'
const plank = (p, x, y, z, w, h, d, c) => box(p, x, y, z, w, h, d, c, 0)

// Both ends of a street use the same tile. Wooden portraits only fill gaps in a model pack.
export function localSigns(kit, own, redraw) {
  const tiles = new Map()
  const local = kit.lots.find(lot => lot && !lot.person.house?.streetName &&
    (lot.person.computer ?? lot.person.host) === 'local')?.streetName
  for (const lot of kit.lots)
    if (lot) {
      const p = lot.person
      tiles.set(lot.streetName, null)
      if (!badgeOf(p)) {
        const head = kit.heads.get(p.id ?? p.model?.file)
        tiles.set(head || p, head || p)
      }
    }
  if (!tiles.size) return
  const sheet = document.createElement('canvas'),
    cell = [...tiles.keys()].some((key) => key.pixels || key.finish) ? faceSize : 160,
    side = Math.ceil(Math.sqrt(tiles.size))
  sheet.width = sheet.height = cell * side
  const ink = sheet.getContext('2d'),
    map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map })
  own.push(mat)
  const images = [],
    signs = []
  let closed = false,
    observer
  map.addEventListener('dispose', () => {
    closed = true
    observer?.disconnect()
    removeEventListener('tide:language', relabel)
    images.forEach((im) => (im.onload = null))
  })
  const entries = [...tiles.keys()]
  function draw(key, i) {
    const x = (i % side) * cell,
      y = Math.floor(i / side) * cell
    const owner = key.person ?? tiles.get(key)
    if (key.pixels) {
      ink.putImageData(key.pixels, x, y)
      if (kit.evening) {
        ink.fillStyle = 'rgba(23,45,77,.24)'
        ink.fillRect(x, y, cell, cell)
      }
      return
    }
    ink.save()
    ink.translate(x, y)
    ink.scale(cell / 160, cell / 160)
    ink.fillStyle = owner ? owner.model?.color || '#966741' : '#153f48'
    ink.fillRect(0, 0, 160, 160)
    ink.textAlign = 'center'
    ink.textBaseline = 'middle'
    ink.fillStyle = '#fff4d5'
    ink.font = owner ? 'bold 104px sans-serif' : 'bold 74px sans-serif'
    const label = key === local ? called('local') : key
    ink.fillText(owner ? Array.from(owner.name)[0] : label, 80, 85, 142)
    ink.restore()
    if (owner?.model?.id) {
      const im = new Image()
      images.push(im)
      im.onload = () => {
        if (key.pixels) return
        ink.save()
        ink.beginPath()
        ink.arc(x + cell / 2, y + cell / 2, cell * 0.49, 0, Math.PI * 2)
        ink.clip()
        ink.drawImage(im, x - cell * 0.1, y - cell * 0.1, cell * 1.2, cell * 1.2)
        ink.restore()
        map.needsUpdate = true
        redraw()
      }
      im.src = portraitURL(owner.model)
    }
  }
  function relabel() {
    draw(local, entries.indexOf(local))
    map.needsUpdate = true
    redraw()
  }
  if (local) addEventListener('tide:language', relabel)
  entries.forEach(draw)
  function tileFor(key, w, h) {
    const i = entries.indexOf(key)
    const tile = key.geometry?.clone() ?? new T.PlaneGeometry(w, h)
    if (key.finish && !key.geometry) tile.translate(0, 0.51, 0)
    const uv = tile.attributes.uv
    const edge = key.geometry ? 0 : 0.02
    for (let j = 0; j < uv.count; j++)
      uv.setXY(
        j,
        ((i % side) + edge + (1 - 2 * edge) * uv.getX(j)) / side,
        1 - (Math.floor(i / side) + 1 - edge - (1 - 2 * edge) * uv.getY(j)) / side,
      )
    return tile
  }
  // Only the sign batch changes. Keep its original objects for ray casts and
  // outlines, and keep the cached town, lights, camera and routes in place.
  async function install() {
    const ready = []
    for (const key of entries) {
      if (!key.finish) continue
      await new Promise((resolve) =>
        globalThis.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 100 }) : setTimeout(resolve, 16),
      )
      if (closed) return
      const bust = await key.finish()
      if (closed) return
      delete key.finish
      if (bust) ready.push([key, bust])
    }
    if (!ready.length) return
    for (const [key, bust] of ready) {
      Object.assign(key, bust)
      draw(key, entries.indexOf(key))
    }
    const batch = kit.p.children.find((o) => o.material === mat)
    const base = kit.p.matrixWorld.clone().invert()
    const parts = signs.map(({ key, object }) => {
      if (key.geometry) {
        object.geometry = tileFor(key)
        object.userData.bust = true
      }
      const geo = object.geometry
      return (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(
        new T.Matrix4().multiplyMatrices(base, object.matrixWorld),
      )
    })
    batch.geometry.dispose()
    batch.geometry = T.mergeGeometries(parts)
    kit.refreshMarks()
    map.needsUpdate = true
    redraw()
  }
  if (entries.some((key) => key.finish)) {
    const main = document.querySelector('main.loading')
    const start = () => requestAnimationFrame(() => requestAnimationFrame(install))
    if (main) {
      observer = new MutationObserver(() => {
        if (main.classList.contains('loading')) return
        observer.disconnect()
        start()
      })
      observer.observe(main, { attributes: true, attributeFilter: ['class'] })
    } else start()
  }
  return (g, key, w = 1.02, h = 1.02) => {
    const tile = tileFor(key, w, h)
    const bust = key.geometry || key.finish
    if (!bust) plank(g, 0, 0, 0, w + 0.115, h + 0.115, 0.132, '#ad7543')
    const object = mesh(g, tile, mat, 0, bust ? 0.105 : 0, bust ? 0 : 0.072)
    signs.push({ object, key })
    return object
  }
}
export function streetPosts(parent, kit) {
  const streets = new Set()
  const sites = kit.hills.sites
  const sorted = sites
    .map((site, i) => ({ ...site, site, lot: kit.lots[i] }))
    .filter((s) => s.lot)
    .sort((a, b) => a.tier - b.tier || a.x - b.x)
  for (const { x, y, z, tier, lot, site } of sorted) {
    const key = tier + '-' + lot.street
    if (streets.has(key)) continue
    streets.add(key)
    site.entry = true
    const post = group(parent, x - Math.max(2.1, kit.hills.stride * 0.49), y, z + 1.05)
    plank(post, 0, 0.59, 0, 0.12, 1.18, 0.12, '#745339')
    const plaque = group(post, 0, 1.05, 0.074)
    plaque.rotation.x = -0.32
    kit.sign(plaque, lot.streetName, Math.min(1.68, 0.75 + lot.streetName.length * 0.18), 0.74)
  }
}

export function crest(g, lot, w, h, f, kit) {
  const { person: p, form } = lot
  const badge = badgeOf(p)
  // Meet the front cornice rather than balancing portraits on top of a telescope.
  // Shift books slightly further left so the plaque clears the opened spine cleanly.
  const offset = -w * (form === 'books' ? 0.475 : 0.33)
  if (!badge?.chimney) {
    box(g, offset, h - 0.044, f + 0.203, 0.593, 0.131, 0.55, '#684835', 0.022)
    box(g, offset, h + 0.046, f + 0.298, 0.795, 0.082, 0.53, '#e4c18e', 0.024)
  }
  const start = g.children.length
  const mount = group(g, offset, h + 0.136, f + 0.446)
  if (form === 'books') mount.position.z += 0.112
  mount.rotation.x = -0.415
  if (badge) {
    mount.scale.setScalar(0.72)
    badge.model(mount, { g, w, h, f, form, evening: kit.evening })
  } else {
    mount.scale.setScalar(0.82)
    const head = kit.heads.get(p.id ?? p.model?.file)
    cylinder(mount, 0, 0.05, 0, 0.37, 0.16, p.model?.color || '#497364', 0.42, 16)
    if (head) {
      const copy = kit.sign(mount, head)
      copy.userData.bust = !!head.geometry
    } else kit.sign(group(mount, 0, 0.59, 0.06), p, 1.02, 1.02)
  }
  for (const symbol of g.children.slice(start))
    symbol.traverse((o) => {
      if (o.isMesh) o.userData.houseMark = true
    })
  return mount.localToWorld(new T.Vector3(-0.59, 1.4, 0.12)).toArray()
}
