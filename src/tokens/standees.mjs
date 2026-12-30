import * as T from '../../assets/vendor/three.mjs'
import { enginePets } from '../registry.mjs'
import { partners, tokenURL } from './catalog.mjs'
import { bake, cylinder } from '../geometry.mjs'
import { turn } from './kit.mjs'

export const standeeIds = [...enginePets.values(), ...partners.keys()]
const cell = 384, columns = 6, rows = Math.ceil(standeeIds.length / columns)

// Trim the transparent foot of each portrait so the cut edge meets its socket.
function print(ctx, image) {
  const r = cell - 24
  ctx.save()
  ctx.translate(12, 12)
  ctx.drawImage(image, 0, 0, r, r)
  const pixels = ctx.getImageData(12, 12, r, r).data
  let end = r * r - 1
  while (end > 0 && pixels[4 * end + 3] < 64) end--
  const foot = r - 1 - Math.floor(end / r)
  ctx.clearRect(0, 0, r, r)
  // Offset ice-blue backing, polished white lip and a diagonal glint.
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    ctx.drawImage(image, 6 * Math.cos(angle), foot + 6 * Math.sin(angle), r, r)
  }
  ctx.globalCompositeOperation = 'source-in'
  const rim = ctx.createLinearGradient(0, 0, r * .35, r)
  rim.addColorStop(0, '#fff')
  rim.addColorStop(.65, '#d5f8ff')
  rim.addColorStop(1, '#7cbacb')
  ctx.fillStyle = rim
  ctx.fillRect(-10, -10, cell - 4, cell - 4)
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(image, 0, foot - 2, r, r)
  ctx.globalCompositeOperation = 'source-atop'
  const gloss = ctx.createLinearGradient(0, 0, r, r * .55)
  gloss.addColorStop(.22, '#fff0')
  gloss.addColorStop(.32, '#ffffff36')
  gloss.addColorStop(.33, '#fff0')
  ctx.fillStyle = gloss
  ctx.fillRect(0, 0, r, r)
  ctx.restore()
}

export function portraitSheet(redraw, single = false) {
  const canvas = document.createElement('canvas')
  canvas.width = single ? cell : columns * cell
  canvas.height = single ? cell : rows * cell
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const pending = new Map()
  map.addEventListener('dispose', () => {
    for (const image of pending.values()) if (image) image.onload = null
    pending.clear()
  })
  function load(id) {
    const slot = single ? 0 : standeeIds.indexOf(id)
    if (!pending.has(id)) {
      const image = new Image()
      pending.set(id, image)
      image.onload = () => {
        image.onload = null
        pending.set(id, null)
        // Composite in isolation: source-in must not erase adjacent prints.
        const tile = document.createElement('canvas')
        tile.width = tile.height = cell
        print(tile.getContext('2d'), image)
        ctx.drawImage(tile, slot % columns * cell, Math.floor(slot / columns) * cell)
        map.needsUpdate = true
        redraw()
      }
      image.src = tokenURL(id)
    }
    return slot
  }
  return { map, load }
}

export function pedestal() {
  const g = new T.Group()
  turn(g, [[.39, -.08], [.44, -.05], [.44, .012]], '#86becb')
  turn(g, [[.44, .012], [.44, .038], [.40, .068]], '#edffff')
  cylinder(g, 0, .066, 0, .40, .008, '#c9edf1', .40, 16)
  bake(g, false)
  return g.children[0].geometry
}

// The gallery owns one rotating print at a time. Reuse its solo animation
// and cleanup contract without requiring the corresponding character pack.
export function mountPrint(main, id, redraw) {
  const sheet = portraitSheet(redraw, true)
  const base = new T.Mesh(pedestal(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .25 }))
  const face = new T.Mesh(new T.PlaneGeometry(1.32, 1.32),
    new T.MeshBasicMaterial({ map: sheet.map, side: 2, alphaTest: .34, toneMapped: false }))
  base.position.y = .08
  face.position.y = .76
  main.body.clear()
  main.body.add(base, face)
  main.body.scale.setScalar(1.52)
  const release = main.dispose
  main.dispose = () => {
    release()
    sheet.map.dispose()
    for (const part of [base, face]) {
      part.geometry.dispose()
      part.material.dispose()
    }
  }
  sheet.load(id)
}

export function standees(add, own, places, redraw) {
  const sheet = portraitSheet(redraw)
  const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: .25 })
  // DoubleSide (2) on one alpha-tested surface avoids transparent sorting seams.
  const film = new T.MeshBasicMaterial({ map: sheet.map, side: 2, alphaTest: .34, toneMapped: false })
  own.push(finish, film)
  const base = add(pedestal(), finish, places)
  const geo = new T.PlaneGeometry(1.32, 1.32).translate(0, .67, 0)
  const offsets = new T.InstancedBufferAttribute(new Float32Array(places * 2), 2)
  geo.setAttribute('tileOffset', offsets)
  film.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 tileOffset;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', `#include <uv_vertex>
      vMapUv = (vMapUv + tileOffset) / vec2(${columns}.0, ${rows}.0);`)
  }
  const faces = add(geo, film, places)
  const matrix = new T.Matrix4(), point = new T.Vector3(), scale = new T.Vector3()
  const rotation = new T.Group().rotation, spin = new T.Quaternion(), forward = new T.Vector3()
  let items = [], lastYaw
  return {
    set(next, far) {
      items = next
      lastYaw = undefined
      base.visible = !far && !!items.length
      faces.visible = !!items.length
      base.count = faces.count = items.length
      items.forEach(({ at: [x, y, z], k, style }, i) => {
        const slot = sheet.load(style)
        offsets.setXY(i, slot % columns, rows - 1 - Math.floor(slot / columns))
        base.setMatrixAt(i, matrix.makeScale(k, k, k).setPosition(x, y + k * .08, z))
      })
      offsets.needsUpdate = base.instanceMatrix.needsUpdate = true
    },
    tick(camera, t, lift) {
      if (!items.length) return
      forward.set(0, 0, 1).applyQuaternion(camera.quaternion)
      const yaw = Math.atan2(forward.x, forward.z)
      let changed = false
      items.forEach((item, i) => {
        const { at: [x, y, z], k, tone, mini } = item
        if (yaw === lastYaw && (mini || tone === 'done' || tone === 'failed')) return
        const tilt = !mini && tone === 'failed' ? .24 : 0
        spin.setFromEuler(rotation.set(-.14, yaw + .08, tilt, 'YXZ'))
        point.set(x, y + k * (.09 + .32 * lift(item, t)), z)
        faces.setMatrixAt(i, matrix.compose(point, spin, scale.setScalar(k)))
        changed = true
      })
      if (changed) faces.instanceMatrix.needsUpdate = true
      lastYaw = yaw
    },
  }
}
