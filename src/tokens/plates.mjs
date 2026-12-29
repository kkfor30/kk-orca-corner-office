import * as T from '../../assets/vendor/three.mjs'
import { tones } from './models.mjs'

const glyph = { busy: '≈', ask: '!', failed: '×', done: '✓' }
const font = '"Microsoft YaHei",sans-serif'
// One atlas and one draw for owner plaques, desk totals and the overflow ticket.
export function plates(world, own, capacity) {
  const canvas = document.createElement('canvas')
  const cols = 4,
    w = 256,
    h = 128
  canvas.width = cols * w
  canvas.height = Math.ceil(capacity / cols) * h
  const ctx = canvas.getContext('2d'),
    map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
  })
  own.push(material)
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(12 * capacity), 3)
  const uv = [],
    indices = []
  for (let i = 0; i < capacity; i++) {
    const u = (i % cols) / cols,
      v = 1 - (Math.floor(i / cols) * h) / canvas.height,
      b = v - h / canvas.height
    uv.push(u, b, u + 1 / cols, b, u + 1 / cols, v, u, v)
    const a = i * 4
    indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }
  geo.setAttribute('position', positions)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.setDrawRange(0, 0)
  const panel = new T.Mesh(geo, material)
  panel.renderOrder = 4
  panel.frustumCulled = false
  world.add(panel)
  const corner = new T.Vector3(),
    last = new T.Quaternion()
  let rows = [],
    dirty = false
  return {
    set(list) {
      rows = list
      geo.setDrawRange(0, rows.length * 6)
      panel.visible = rows.length > 0
      if (!rows.length) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      rows.forEach(({ text, tone, color, count }, i) => {
        ctx.save()
        ctx.translate((i % cols) * w, Math.floor(i / cols) * h)
        ctx.beginPath()
        ctx.roundRect(5, 10, 246, 106, 40)
        ctx.fillStyle = '#102f46'
        ctx.fill()
        ctx.lineWidth = 7
        ctx.strokeStyle = color || '#abfff4'
        ctx.stroke()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (tone) {
          ctx.fillStyle = tones[tone]
          ctx.beginPath()
          ctx.arc(60, 63, 40, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#102f46'
          ctx.font = '900 75px Arial,' + font
          ctx.fillText(glyph[tone], 60, 67)
        }
        ctx.fillStyle = '#fffefa'
        ctx.font = 'bold ' + (tone ? 60 : 78) + 'px ' + font
        if (count > 1) {
          ctx.font = 'bold 46px ' + font
          ctx.fillText(text, 169, 39, 120)
          ctx.font = 'bold 51px Arial'
          ctx.fillStyle = color
          ctx.fillText('×' + count, 169, 88, 124)
        } else ctx.fillText(text, tone ? 169 : 128, 63, tone ? 125 : 209)
        ctx.restore()
      })
      map.needsUpdate = dirty = true
    },
    tick(camera) {
      if (!rows.length || (!dirty && last.equals(camera.quaternion))) return
      last.copy(camera.quaternion)
      dirty = false
      rows.forEach(({ at: [x, y, z], width }, i) => {
        for (let j = 0; j < 4; j++) {
          corner
            .set(j === 1 || j === 2 ? width / 2 : -width / 2, j < 2 ? -width / 4 : width / 4, 0)
            .applyQuaternion(last)
          positions.setXYZ(4 * i + j, x + corner.x, y + corner.y, z + corner.z)
        }
      })
      positions.needsUpdate = true
    },
  }
}
