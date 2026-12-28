import * as T from '../assets/vendor/three.mjs'
import { bake, mesh } from './geometry.mjs'

// The three lantern drums, the clock and the floats all share one live mesh.
// Only their small table of rigid transforms changes, on the existing stage beat.
export function motion() {
  const parts = []
  function move(node, animate, afloat = false) {
    parts.push({ node, animate, afloat })
  }
  function rock(node) {
    const phase = node.position.x * 0.59 + node.position.z * 0.41
    move(
      node,
      (time) => {
        const a = time * 1.34 + phase
        node.position.y = 0.072 * Math.sin(a)
        node.rotation.z = 0.038 * Math.cos(a * 0.83)
        node.rotation.x = 0.024 * Math.sin(a * 0.72)
      },
      true,
    )
  }
  function finish(model, own) {
    if (!parts.length) return
    const matrices = [],
      pieces = []
    let fixed = 0
    parts.sort((a, b) => Number(a.afloat) - Number(b.afloat))
    for (const [i, { node, afloat }] of parts.entries()) {
      const baked = bake(node, false).children.filter((o) => o.isMesh)
      for (const part of baked) {
        const geo = part.geometry
        const n = geo.attributes.position.count
        geo.setAttribute('piece', new T.BufferAttribute(new Uint8Array(n).fill(i), 1))
        pieces.push(geo)
        if (!afloat) fixed += n
        part.removeFromParent()
      }
      matrices.push(node.matrixWorld)
    }
    const material = new T.MeshBasicMaterial({ vertexColors: true })
    material.defines = { HARBOR_PARTS: parts.length }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.poses = { value: matrices }
      shader.vertexShader =
        'attribute float piece; uniform mat4 poses[HARBOR_PARTS];\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          'vec3 transformed = (poses[int(piece)] * vec4(position, 1.)).xyz;',
        )
    }
    own.push(material)
    const geo = T.mergeGeometries(pieces)
    const batch = mesh(model, geo, material, 0, 0, 0)
    batch.name = 'bay.harbor-motion'
    batch.userData.loose = true
    batch.frustumCulled = batch.castShadow = batch.receiveShadow = false
    let time = 0,
      previous
    return (t, date, quiet, show, clear) => {
      if (previous !== undefined && !quiet && !show) time += t - previous
      previous = t
      geo.setDrawRange(0, clear ? fixed : geo.attributes.position.count)
      batch.visible = !clear || fixed > 0
      for (const { node, animate, afloat } of parts) {
        if (!animate || (clear && afloat)) continue
        animate(time)
        node.updateWorldMatrix(true, false)
      }
    }
  }
  return { move, rock, finish }
}
