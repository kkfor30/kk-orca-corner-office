import {parseModel} from './gltf.mjs'
import {FLOATS,LIMITS,RIGS} from '../src/templates.mjs'

const kb = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB')
function model(b) {
  const {json:j}=parseModel(b)
  if(!j.meshes?.length || !j.scenes?.length || !j.accessors?.length)throw Error('missing scene data')
  if(j.accessors.some(a=>!Number.isSafeInteger(a.count)||a.count<0||a.count>1e6))throw Error('invalid accessor size')
  const prims = (j.meshes ?? []).flatMap((m) => m.primitives)
  const joints = new Set((j.skins ?? []).flatMap((s) => s.joints))
  const at = prims.map((p) => j.accessors[p.attributes.POSITION]).filter((a) => a?.min)
  return {
    bytes: b.length, bones: new Set([...joints].map((i) => j.nodes[i].name)), skins: j.skins?.length ?? 0,
    triangles: prims.reduce((n, p) => n + (p.mode === undefined || p.mode === 4 ? (j.accessors[p.indices ?? p.attributes.POSITION]?.count ?? 0) / 3 : 0), 0),
    low: Math.min(...at.map((a) => a.min[1])), high: Math.max(...at.map((a) => a.max[1])),
    outside: [...(j.buffers ?? []), ...(j.images ?? [])].some((x) => x.uri && !x.uri.startsWith('data:')),
    textures: j.images?.length ?? 0, extensions: j.extensionsRequired ?? [], attributes: new Set(prims.flatMap((p) => Object.keys(p.attributes))),
  }
}
function picture(file) {
  const b = file
  if (b.length>=45 && b.readUInt32BE(0)===0x89504e47 && b.readUInt32BE(4)===0x0d0a1a0a &&
    b.toString('latin1',12,16)==='IHDR' && b.toString('latin1',b.length-8,b.length-4)==='IEND') return { bytes: b.length, w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
  if (b.length<30 || b.toString('latin1',0,4)!=='RIFF' || b.readUInt32LE(4)+8!==b.length || b.toString('latin1', 8, 12) !== 'WEBP') throw Error('is neither WebP nor PNG')
  const kind = b.toString('latin1', 12, 16)
  if (kind === 'VP8X') return { bytes: b.length, w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) }
  if (kind === 'VP8L') return { bytes: b.length, w: 1 + (b.readUInt32LE(21) & 16383), h: 1 + ((b.readUInt32LE(21) >> 14) & 16383) }
  if(kind!=='VP8 ')throw Error('unknown WebP encoding')
  return { bytes: b.length, w: b.readUInt16LE(26) & 16383, h: b.readUInt16LE(28) & 16383 }
}
export function figureChecks(fail,warn=()=>{}){
const over = (at, what, n, { good, most }, show = String) => {
  if (n > most) fail(at, `${what} is ${show(n)}, the limit is ${show(most)}`)
  else if (n > good) warn(at, `${what} is ${show(n)}, aim for ${show(good)} or less`)
}
function body(b, kind, at, mine) {
  if (!b || typeof b !== 'object') return
  const limit = LIMITS[kind], rig = Object.hasOwn(RIGS, b.rig) ? RIGS[b.rig] : undefined
  if (b.height < limit.height[0] || b.height > limit.height[1]) fail(at + '.height', `${b.height} is outside ${limit.height.join(' – ')} for a ${kind}`)
  const file = mine(b.file), face = mine(b.portrait)
  if (file) {
    let m
    try { m = model(file) } catch (error) { return fail(at + '.file', error.message) }
    if(!Number.isFinite(m.triangles)||m.triangles<=0||!(m.high>m.low))fail(at+'.file','invalid mesh dimensions')
    over(at + '.file', 'the file size', m.bytes, limit.bytes, kb)
    over(at + '.file', 'the triangle count', Math.round(m.triangles), limit.triangles, (n) => n.toLocaleString('en'))
    if (m.outside) fail(at + '.file', 'refers to files outside itself, export with everything embedded')
    if (m.textures) warn(at + '.file', `carries ${m.textures} textures, vertex colors are lighter`)
    const strange = m.extensions.filter((x) => !['EXT_meshopt_compression','KHR_draco_mesh_compression', 'KHR_mesh_quantization', 'KHR_materials_unlit'].includes(x))
    if (strange.length) fail(at + '.file', 'needs ' + strange.join(', ') + ', which the office does not load')
    if (m.skins !== 1) fail(at + '.file', `has ${m.skins} skins, it needs exactly one`)
    const missing = rig?.needs.filter((n) => !m.bones.has(n)) ?? []
    if (missing.length) fail(at + '.file', `a ${b.rig} rig needs the bones ${missing.join(', ')}`)
    if (!m.attributes.has('COLOR_0') && !m.textures) warn(at + '.file', 'has neither vertex colors nor a texture, it will be plain')
    const tall = m.high - m.low
    const off = Math.abs(m.low) / tall, { good, most, floating } = LIMITS.ground, line = `the lowest point is at y = ${m.low.toFixed(3)}. Put the soles on y = 0`
    if (off > (FLOATS.has(b.gait) ? floating : most)) fail(at + '.file', line)
    else if (off > good && !FLOATS.has(b.gait)) warn(at + '.file', line)
  }
  if (face) {
    try {
      const p = picture(face)
      if (!p.w || p.w !== p.h) fail(at + '.portrait', `is ${p.w} × ${p.h}, it must be square`)
      over(at + '.portrait', 'the side', Math.max(p.w, p.h), LIMITS.portrait.side, (n) => n + ' px')
      over(at + '.portrait', 'the file size', p.bytes, LIMITS.portrait.bytes, kb)
    } catch (error) { fail(at + '.portrait', error.message) }
  }
}

return body
}
export {picture}
