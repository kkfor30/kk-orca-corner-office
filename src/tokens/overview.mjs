import * as T from '../../assets/vendor/three.mjs'
import { catalog, defaultStyle } from './catalog.mjs'

// At overview scale the desk pieces are only a few pixels wide. One sheet
// of renders of the actual toys replaces all the meshes and their lamps.
export function overview(world, own, places, redraw) {
  const ids = [...catalog.keys()]
  const map = new T.TextureLoader().load(new URL('./overview.webp', import.meta.url).href, redraw)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    alphaTest: 0.3,
    toneMapped: false,
    vertexColors: true,
  })
  own.push(material)
  const geo = new T.BufferGeometry(),
    indices = []
  const positions = new T.BufferAttribute(new Float32Array(places * 24), 3)
  const uv = new T.BufferAttribute(new Float32Array(places * 16), 2)
  const rgb = new T.BufferAttribute(new Float32Array(places * 24), 3)
  for (let i = 0; i < places * 8; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  geo.setIndex(indices)
  geo.setAttribute('position', positions)
  geo.setAttribute('uv', uv)
  geo.setAttribute('color', rgb)
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.visible = false
  world.add(mesh)
  const color = new T.Color(),
    v = new T.Vector3(),
    last = new T.Quaternion()
  function face(k, slot, tint) {
    color.set(tint)
    for (let j = 0; j < 4; j++) {
      uv.setXY(k + j, (slot + (j === 1 || j === 2 ? 1 : 0)) / (ids.length + 1), j < 2 ? 0 : 1)
      rgb.setXYZ(k + j, color.r, color.g, color.b)
    }
  }
  function lamp(k, [x, y, z], r, tint) {
    face(k, ids.length, tint)
    for (let j = 0; j < 4; j++)
      positions.setXYZ(k + j, x + (j === 1 || j === 2 ? r : -r), y + 0.015, z + (j < 2 ? r : -r))
  }
  let dirty = false
  return {
    mesh,
    get ready() {
      return !!map.image
    },
    set(items, overflow, tones) {
      items.forEach(({ at, mini, style = defaultStyle, tone }, i) => {
        lamp(i * 8, at, mini ? 0.123 : 0.22, tones[tone])
        if (!catalog.has(style)) {
          // The shared standee batch draws this face at both scales. Keep just the lamp.
          for (let j = 4; j < 8; j++) positions.setXYZ(i * 8 + j, 0, 0, 0)
          return
        }
        face(i * 8 + 4, ids.indexOf(style), '#ffffff')
      })
      if (overflow) lamp(items.length * 8, overflow, 0.22, '#baf3ff')
      geo.setDrawRange(0, items.length * 12 + (overflow ? 6 : 0))
      rgb.needsUpdate = uv.needsUpdate = dirty = true
    },
    tick(entries, camera, t, lift) {
      if (!entries.length) return
      const update = dirty || !last.equals(camera.quaternion)
      if (update) last.copy(camera.quaternion)
      dirty = false
      for (let i = 0; i < entries.length; i++) {
        const item = entries[i]
        const {
          at: [x, y, z],
          mini,
          k,
          tone,
        } = item
        if (!catalog.has(item.style)) continue
        if (!update && (mini || tone === 'failed' || tone === 'done')) continue
        const tilt = !mini && tone === 'failed' ? 0.57 : 0
        const c = Math.cos(tilt),
          s = Math.sin(tilt),
          r = 0.7 * k
        const h = y + (mini ? 0.036 : 0.024) + k * (0.51 + lift(item, t))
        for (let j = 0; j < 4; j++) {
          const a = j === 1 || j === 2 ? r : -r,
            b = j < 2 ? -r : r
          v.set(a * c - b * s, a * s + b * c, 0).applyQuaternion(last)
          positions.setXYZ(i * 8 + 4 + j, x + v.x, h + v.y, z + v.z)
        }
      }
      positions.needsUpdate = true
    },
  }
}
