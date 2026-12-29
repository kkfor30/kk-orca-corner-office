// Reads GLB and glTF. Writes one skinned mesh with inline Meshopt streams. No Blender involved.
// A figure in memory: { bones: [{ name, parent, at: [x,y,z] }], count, position, normal, color (linear rgb),
// finish, lids, joints (4 per vertex), weights (4 per vertex), index }, all in the office's axes.
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import {MeshoptDecoder} from '../../../../assets/vendor/meshopt_decoder.mjs'
import {encodeFigure} from './streams.mjs'
import {parseModel as parse} from '../../../../local/gltf.mjs'
export {parse}
const need = createRequire(import.meta.url)
let decoder
function decode() {
  // Read packs with the browser's JavaScript decoder, including old GLB files.
  const base = existsSync(new URL('../../../../open/assets/vendor/draco/draco_decoder.js',import.meta.url)) ? '../../../../open/' : '../../../../'
  const load=need.resolve(base+'assets/vendor/draco/draco_decoder.js')
  return decoder ??= need(load)({})
}
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
function local(n) {
  if (n.matrix) return n.matrix
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b, c] = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0]
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1]
}

/** Read a figure the office can already load. Its bones keep their places and lose any tiny rest rotation. */
export async function readFigure(file) {
  const { json: g, bin } = parse(readFileSync(file))
  if (g.skins?.length !== 1) throw Error(`${file} has no single skeleton. Bring it in with "adopt" first`)
  const skin = g.skins[0], parent = new Map(); g.nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)))
  const world = (i) => (parent.has(i) ? mul(world(parent.get(i)), local(g.nodes[i])) : local(g.nodes[i]))
  const bones = skin.joints.map((j) => ({ name: g.nodes[j].name, parent: skin.joints.indexOf(parent.get(j)), at: world(j).slice(12, 15) }))
  const parts = []
  for (const p of g.meshes.flatMap((m) => m.primitives)) {
    const read = {}, view = (i) => { const v = g.bufferViews[i]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }
    let index, count
    const x = p.extensions?.KHR_draco_mesh_compression
    if (x) {
      const dec=await decode()
      const d = new dec.Decoder(), b = new dec.DecoderBuffer(), data = view(x.bufferView), mesh = new dec.Mesh()
      b.Init(new Int8Array(data), data.length)
      const ok = d.DecodeBufferToMesh(b, mesh); if (!ok.ok()) throw Error('Draco: ' + ok.error_msg())
      count = mesh.num_points(); index = new Uint32Array(mesh.num_faces() * 3)
      const tri = new dec.DracoInt32Array(); for (let i = 0; i < mesh.num_faces(); i++) { d.GetFaceFromMesh(mesh, i, tri); for (let k = 0; k < 3; k++) index[i * 3 + k] = tri.GetValue(k) }
      for (const [name, id] of Object.entries(x.attributes)) {
        const a = d.GetAttributeByUniqueId(mesh, id), out = new dec.DracoFloat32Array(); d.GetAttributeFloatForAllPoints(mesh, a, out)
        const size = a.num_components(), v = new Float32Array(count * size), acc = g.accessors[p.attributes[name]]
        const s = acc.normalized ? { 5121: 1 / 255, 5123: 1 / 65535 }[acc.componentType] ?? 1 : 1
        for (let i = 0; i < v.length; i++) v[i] = out.GetValue(i) * s
        // Draco already turns normalized integers into 0..1
        if (s !== 1 && !v.some((q) => q > 1 / 255)) for (let i = 0; i < v.length; i++) v[i] /= s
        read[name] = { v, size }
      }
    } else {
      const get = (i) => {
        const a = g.accessors[i], v = g.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [bytes, fn, max] = { 5120: [1, 'readInt8', 127], 5121: [1, 'readUInt8', 255], 5122: [2, 'readInt16LE', 32767], 5123: [2, 'readUInt16LE', 65535], 5125: [4, 'readUInt32LE', 1], 5126: [4, 'readFloatLE', 1] }[a.componentType]
        const stride = v.byteStride ?? size * bytes, out = new Float32Array(a.count * size)
        const stream=v.extensions?.EXT_meshopt_compression
        let data=view(a.bufferView)
        if(stream){
          const at=stream.byteOffset??0
          data=Buffer.alloc(v.byteLength)
          // The decoder uses slice() for mutable scratch data. Buffer.slice()
          // aliases the source and corrupts the next primitive sharing this view.
          const source = new Uint8Array(bin.buffer, bin.byteOffset + at, stream.byteLength)
          MeshoptDecoder.decodeGltfBuffer(data,stream.count,stream.byteStride,source,stream.mode,stream.filter)
        }
        const start=a.byteOffset??0
        for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) out[k * size + c] = data[fn](start + k * stride + c * bytes) / (a.normalized ? max : 1)
        return { v: out, size }
      }
      for (const [name, i] of Object.entries(p.attributes)) read[name] = get(i)
      count = read.POSITION.v.length / 3; index = p.indices === undefined ? Uint32Array.from({ length: count }, (_, i) => i) : Uint32Array.from(get(p.indices).v)
    }
    const three = (a, fallback) => { const o = new Float32Array(count * 3); for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a ? a.v[i * a.size + k] : fallback[k]; return o }
    parts.push({ count, index, position: read.POSITION.v, normal: read.NORMAL.v, color: three(read.COLOR_0, [0.6, 0.6, 0.6]), finish: three(read._FINISH, [0.6, 0, 0]), lids: three(read._LIDS, [0, 0, 0]), slot: read._SLOT?.v, joints: Uint16Array.from(read.JOINTS_0.v), weights: read.WEIGHTS_0.v })
  }
  return { bones, ...merge(parts) }
}

export function merge(parts) {
  const out = { count: 0 }, keys = ['position', 'normal', 'color', 'finish', 'lids', 'joints', 'weights']
  for (const k of keys) out[k] = new (parts[0][k].constructor)(parts.reduce((n, p) => n + p[k].length, 0))
  out.index = new Uint32Array(parts.reduce((n, p) => n + p.index.length, 0)); if (parts.length === 1 && parts[0].slot) out.slot = parts[0].slot
  const at = Object.fromEntries([...keys, 'index'].map((k) => [k, 0]))
  for (const p of parts) {
    for (const k of keys) { out[k].set(p[k], at[k]); at[k] += p[k].length }
    for (let i = 0; i < p.index.length; i++) out.index[at.index++] = p.index[i] + out.count
    out.count += p.count
  }
  return out
}

/** The raw arrays Blender leaves behind. */
export function readRaw(path) {
  const head = JSON.parse(readFileSync(path + '.json', 'utf8')), file = readFileSync(path + '.bin'), a = {}
  const kinds = { '<f4': Float32Array, '<u2': Uint16Array, '<u4': Uint32Array }
  for (const [k, [at, n, type]] of Object.entries(head.arrays)) a[k] = new kinds[type](file.buffer.slice(file.byteOffset + at, file.byteOffset + at + n * kinds[type].BYTES_PER_ELEMENT))
  const count = a.position.length / 3, joints = a.joints ?? new Uint16Array(count * 4), weights = a.weights ?? new Float32Array(count * 4)
  if (a.joint) for (let i = 0; i < count; i++) { joints[i * 4] = a.joint[i]; weights[i * 4] = 1 }
  return { bones: head.bones, count, position: a.position, normal: a.normal, color: a.color, finish: a.finish, lids: a.lids, ...(a.slot && { slot: a.slot }), joints, weights, index: a.index }
}

export async function writeFigure(file, fig, name = 'Figure') {
  const inverse = Buffer.alloc(fig.bones.length * 64)
  fig.bones.forEach((bone, i) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...bone.at.map((v) => -v), 1].forEach((v, k) => inverse.writeFloatLE(v, i * 64 + k * 4)))
  const N = fig.bones.length, roots = fig.bones.flatMap((bone,i)=>bone.parent<0?[i]:[])
  const json = {
    asset: { version: '2.0', generator: 'corner-office-figure' }, scene: 0, scenes: [{ nodes: [N + 1] }],
    nodes: [...fig.bones.map((bone, i) => { const children = fig.bones.flatMap((c, j) => (c.parent === i ? [j] : [])), up = bone.parent < 0 ? [0, 0, 0] : fig.bones[bone.parent].at; return { name: bone.name, translation: bone.at.map((v, k) => v - up[k]), ...(children.length && { children }) } }), { name, mesh: 0, skin: 0 }, { name: name + ' rig', children: [N, ...roots] }],
    meshes: [{ name, primitives: [{ material:0, mode:4 }] }],
    skins: [{ joints: fig.bones.map((_, i) => i) }], materials: [{ name: 'Pigment', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.55 } }],
  }
  const text=await encodeFigure(json,fig,inverse)
  writeFileSync(file,text)
  return {triangles:fig.index.length/3,vertices:json.accessors[0].count,bytes:text.length,low:json.accessors[0].min,high:json.accessors[0].max}
}
