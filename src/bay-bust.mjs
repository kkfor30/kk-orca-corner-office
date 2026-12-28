// Crop the actual rest mesh. Keep the eyes, ears and headwear attached to the head bone.
// Swimmers without a separate head carry their eyes and mouth on the Hull bone.
import * as T from '../assets/vendor/three.mjs'
import { headPaint, readSculpt } from './models.mjs'
import { badgeOf, loadHouses } from './bay-addresses.mjs'

const headName = /(?:head|face|头部|脑袋)$/i
const busts = new WeakMap()
// Project the original sculpt down its viewing axis before reducing the mesh.
// A depth buffer keeps the eyes, their highlights, muzzle and eyebrows in front.
export const faceSize = 224
const linear = Float32Array.from({ length: 256 }, (_, i) => new T.Color().setRGB(i / 255, 0, 0, T.SRGBColorSpace).r)
// The wardrobe is interactive. Let the renderer present between expensive
// steps when baking a new portrait while the office is already on screen.
const breathe = () => new Promise(resolve => setTimeout(resolve, 0))
async function faceTile(xyz, rgb, normal, faces, coats, coords, live) {
  const size = faceSize,
    last = size - 1,
    pixels = new ImageData(size, size)
  const surface = new Uint32Array(size * size)
  const depth = new Float32Array(size * size).fill(-Infinity)
  const box = new T.Box3().setFromArray(xyz)
  const span = box.getSize(new T.Vector3())
  const u = new Float32Array(xyz.length / 3),
    v = new Float32Array(u.length)
  for (let i = 0; i < u.length; i++) {
    u[i] = ((xyz[i * 3] - box.min.x) / span.x) * last
    v[i] = ((box.max.y - xyz[i * 3 + 1]) / span.y) * last
  }
  const srgb = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
  let slice = performance.now()
  for (let k = 0; k < faces.length; k += 3) {
    if (live && !(k % 384) && performance.now() - slice > 6) {
      await breathe()
      slice = performance.now()
    }
    const a = faces[k],
      b = faces[k + 1],
      c = faces[k + 2]
    const ink = coats[a]
    const bx = u[b] - u[a],
      by = v[b] - v[a],
      cx = u[c] - u[a],
      cy = v[c] - v[a],
      det = bx * cy - by * cx
    if (Math.abs(det) < 0.00001) continue
    const x0 = Math.ceil(Math.min(u[a], u[b], u[c])),
      x1 = Math.max(u[a], u[b], u[c])
    const y0 = Math.ceil(Math.min(v[a], v[b], v[c])),
      y1 = Math.max(v[a], v[b], v[c])
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const l = ((x - u[a]) * cy - (y - v[a]) * cx) / det,
          r = ((y - v[a]) * bx - (x - u[a]) * by) / det,
          s = 1 - l - r
        if (Math.min(l, r, s) < -0.00001) continue
        const z = xyz[3 * a + 2] * s + xyz[3 * b + 2] * l + xyz[3 * c + 2] * r,
          i = y * size + x
        if (z < depth[i]) continue
        depth[i] = z
        surface[i] = s > l && s > r ? a : l > r ? b : c
        const light = normal[a] * s + normal[b] * l + normal[c] * r
        // Interpolate UVs before sampling, so a raccoon's eye mask keeps its
        // curved edge even where only a handful of vertices span the cheek.
        let row, next, dx, dy
        if (ink) {
          const tx = coords[2 * a] * s + coords[2 * b] * l + coords[2 * c] * r
          const ty = coords[2 * a + 1] * s + coords[2 * b + 1] * l + coords[2 * c + 1] * r
          const ix = Math.floor(tx),
            iy = Math.floor(ty)
          row = (iy * ink.width + ix) * 4
          next = row + ink.width * 4
          dx = tx - ix
          dy = ty - iy
        }
        for (let j = 0; j < 3; j++) {
          let channel = light * (rgb[3 * a + j] * s + rgb[3 * b + j] * l + rgb[3 * c + j] * r)
          if (ink) {
            const data = ink.data
            const top = linear[data[row + j]] * (1 - dx) + linear[data[row + j + 4]] * dx
            const bottom = linear[data[next + j]] * (1 - dx) + linear[data[next + j + 4]] * dx
            channel *= top * (1 - dy) + bottom * dy
          }
          pixels.data[i * 4 + j] = srgb(channel)
        }
        pixels.data[i * 4 + 3] = 255
      }
  }
  // Dilate the outline so the mipmaps don't grow a black fringe around ears.
  const packed = new Uint32Array(pixels.data.buffer)
  // Silhouette landmarks keep whiskers, ears and antennae attached.
  const locked = new Uint8Array(u.length)
  let edge = 0
  for (let i = 0; i < packed.length; i++)
    if (packed[i] && (!packed[i - 1] || !packed[i + 1] || !packed[i - size] || !packed[i + size])) {
      if (++edge % 16 === 0) locked[surface[i]] = 1
    }
  for (let pass = 0; pass < 4; pass++) {
    const from = packed.slice()
    for (let i = 0; i < packed.length; i++)
      if (!from[i])
        packed[i] =
          from[i - size] || from[i + size] || (i % size && from[i - 1]) || ((i + 1) % size && from[i + 1]) || 0
  }
  return { pixels, u, v, locked }
}
// A dressed person's material can differ from the shared rest mesh. Detail
// levels keep the same positions; match those, not the animated pose or props.
async function carve(root, worn, live) {
  const finishes = new Map()
  worn?.traverse((o) => {
    if (o.isMesh) finishes.set(o.geometry.attributes.position, o)
  })
  const paints = new Map(),
    key = []
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return
    const live = finishes.get(o.geometry.attributes.position) ?? o
    const m = live.material,
      color = m.vertexColors ? live.geometry.attributes.color : null
    paints.set(o, { m, color })
    key.push(
      m.color.getHexString(),
      m.map?.uuid ?? '',
      color?.array === o.geometry.attributes.color?.array ? 'original' : live.geometry.uuid,
      color?.version,
    )
  })
  const variant = key.join('/')
  let cache = busts.get(root)
  if (!cache) busts.set(root, (cache = new Map()))
  if (cache.has(variant)) return cache.get(variant)
  const parts = []
  root.updateMatrixWorld(true)
  let bottom = Infinity,
    top = -Infinity,
    hasHead = false
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return
    const { geometry: g } = o
    const { position, skinIndex, skinWeight, uv } = g.attributes
    const { m, color } = paints.get(o)
    const underHead = (node) => node && (headName.test(node.name) || underHead(node.parent))
    const bones = o.skeleton?.bones.map(underHead)
    const vertices = new Float32Array(position.count * 3),
      chosen = new Uint8Array(position.count)
    const v = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
        .applyMatrix4(o.matrixWorld)
        .toArray(vertices, 3 * i)
      top = Math.max(top, v.y)
      bottom = Math.min(bottom, v.y)
      if (bones && skinIndex) {
        for (let j = 0; j < 4; j++)
          if (skinWeight.getComponent(i, j) > 0.4 && bones[skinIndex.getComponent(i, j)]) chosen[i] = 1
      } else if (underHead(o)) chosen[i] = 1
      if (chosen[i]) hasHead = true
    }
    parts.push({ vertices, chosen, color, g, m, ink: uv && headPaint(m.map) })
  })
  if (live) await breathe()
  const whole = !hasHead && root.getObjectByName('Hull')
  const coats = [],
    coords = []
  const coord = (x, size) => Math.max(0, Math.min(size - 1.001, x * size - 0.5))
  const pos = [],
    shading = [],
    tint = [],
    faces = []
  for (const { vertices, chosen, color, g, m, ink } of parts) {
    const id = new Map()
    const add = (i) => {
      if (!id.has(i)) {
        id.set(i, pos.length / 3)
        pos.push(vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2])
        const n = g.attributes.normal
        shading.push(n?.count ? 0.88 - 0.17 * n.getX(i) + 0.27 * n.getY(i) + 0.18 * n.getZ(i) : 1)
        const paint = m.color
        if (ink) {
          const uv = g.attributes.uv,
            y = uv.getY(i),
            index = id.get(i)
          coats[index] = ink
          coords[2 * index] = coord(uv.getX(i), ink.width)
          coords[2 * index + 1] = coord(m.map.flipY ? 1 - y : y, ink.height)
        }
        if (color) tint.push(paint.r * color.getX(i), paint.g * color.getY(i), paint.b * color.getZ(i))
        else paint.toArray(tint, tint.length)
      }
      faces.push(id.get(i))
    }
    const keep = (i) => whole || (hasHead ? chosen[i] : vertices[3 * i + 1] >= bottom + (top - bottom) * 0.49)
    const index = g.index?.array
    for (let k = 0; k < (index?.length ?? chosen.length); k += 3) {
      const a = index?.[k] ?? k,
        b = index?.[k + 1] ?? k + 1,
        c = index?.[k + 2] ?? k + 2
      if (keep(a) && keep(b) && keep(c)) {
        add(a)
        add(b)
        add(c)
      }
    }
  }
  if (!faces.length) return
  const xyz = Float32Array.from(pos),
    rgb = Float32Array.from(tint),
    full = Uint32Array.from(faces)
  if (live) await breathe()
  const { pixels, u, v, locked } = await faceTile(xyz, rgb, shading, full, coats, coords, live)
  if (live) await breathe()
  const budget = 455 * 3
  let result = full
  if (full.length > budget) {
    ;[result] = T.MeshoptSimplifier.simplifyWithAttributes(
      full,
      xyz,
      3,
      rgb,
      3,
      [0.07, 0.07, 0.07],
      locked,
      budget,
      1,
      ['Permissive', 'Prune'],
    )
    if (!result.length || result.length > budget + 3)
      [result] = T.MeshoptSimplifier.simplifySloppy(full, xyz, 3, null, budget, 1)
  }
  // Keep a solid head. Only the colour is baked, not its silhouette.
  const small = new T.BufferGeometry()
  const array = new Float32Array(result.length * 3),
    uv = new Float32Array(result.length * 2)
  result.forEach((i, k) => {
    array.set(xyz.subarray(3 * i, 3 * i + 3), 3 * k)
    uv[2 * k] = (u[i] + 0.5) / faceSize
    uv[2 * k + 1] = 1 - (v[i] + 0.5) / faceSize
  })
  small.setAttribute('position', new T.BufferAttribute(array, 3))
  small.setAttribute('uv', new T.BufferAttribute(uv, 2))
  small.computeVertexNormals()
  small.center()
  const size = small.boundingBox.getSize(new T.Vector3())
  const scale = Math.min(1.25 / size.x, 1.22 / size.y, 1.11 / size.z)
  small.scale(scale, scale, scale)
  small.translate(0, size.y * 0.5 * scale, 0)
  const bust = { geometry: small, pixels }
  cache.set(variant, bust)
  return bust
}
export async function prepareHomes(people, crew) {
  await loadHouses()
  const heads = new Map()
  for (const p of people) {
    if (p.kind !== 'bot' || badgeOf(p) || !p.model?.file) continue
    const { file, alternate } = p.model
    const key = p.id ?? file
    const finish = async (live = false) => {
      await T.MeshoptSimplifier.ready
      const actor = crew?.get(p.id)?.mesh
      const read = (name) => readSculpt(name, (root) => carve(root, actor?.file === name ? actor.body : null, live))
      return (await read(file)) ?? (await read(alternate))
    }
    // The catalogue has no opening screen. In the office the town can be
    // picked immediately; localSigns swaps in the sculptures once it is visible.
    heads.set(key, crew ? { person: p, finish } : await finish())
  }
  return heads
}
