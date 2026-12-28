// The WebGL canvas has an alpha channel. Cut out only the visible pixels of the
// signs, keeping their depth. A passing head, railing or snowflake stays in front
// even if it covers just one letter. The ink below is independent of WebGL's scale.
import * as T from '../assets/vendor/three.mjs'
import { group, mesh, bake } from './geometry.mjs'

export function lettering(world, own) {
  const art = document.getElementById('art')
  const windows = group(world)
  const cut = new T.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  })
  own.push(cut)
  const pages = []
  let last, density, pending
  function add(x, y, z, width, height, pitch, draw) {
    const face = mesh(windows, new T.PlaneGeometry(width, height), cut, x, y, z)
    face.rotation.x = pitch
    face.castShadow = face.receiveShadow = false
    face.updateMatrix()
    const corners = [-1, 1].flatMap((i) =>
      [-1, 1].map((j) => new T.Vector3((i * width) / 2, (j * height) / 2, 0).applyMatrix4(face.matrix).toArray()),
    )
    const canvas = document.createElement('canvas')
    canvas.className = 'wall-ink'
    canvas.setAttribute('aria-hidden', 'true')
    art.before(canvas)
    const page = { canvas, corners, draw, dirty: true }
    pages.push(page)
    return page
  }
  return {
    add,
    seal() {
      bake(windows, false)
    },
    update(project, stance, w, h, settled) {
      const d = devicePixelRatio
      const moved = last !== stance || density !== d
      const finish = pending && settled
      pending = !settled
      last = stance
      density = d
      for (const page of pages) {
        if (!moved && !finish && !page.dirty) continue
        const { canvas, corners, draw } = page
        const rect = corners.map((p) => project(...p))
        const xs = rect.map((p) => p[0]),
          ys = rect.map((p) => p[1])
        const x = Math.floor(Math.min(...xs) * d) - 3
        const y = Math.floor(Math.min(...ys) * d) - 3
        const right = Math.ceil(Math.max(...xs) * d) + 3
        const bottom = Math.ceil(Math.max(...ys) * d) + 3
        if (x >= w * d || y >= h * d || right <= 0 || bottom <= 0) {
          canvas.hidden = true
          page.dirty = false
          continue
        }
        canvas.hidden = false
        const [[bx, by], [ax, ay], , [cx, cy]] = rect
        // While the camera glides, reuse the existing ink and move only its
        // three corners. Re-rasterise on the device pixel grid at rest.
        const toScreen = new DOMMatrix([cx - ax, cy - ay, bx - ax, by - ay, ax, ay])
        if (!settled && page.inverse && !page.dirty) {
          canvas.style.transform = toScreen.multiply(page.inverse).toString()
          continue
        }
        page.inverse = toScreen.inverse().translate(x / d, y / d)
        page.dirty = false
        // Round the backing store, not the origin of the letters. Reuse it during a drag.
        const width = Math.ceil((right - x) / 32) * 32,
          height = Math.ceil((bottom - y) / 32) * 32
        if (canvas.width !== width || canvas.height !== height || page.density !== d) {
          page.density = d
          canvas.width = width
          canvas.height = height
          canvas.style.width = width / d + 'px'
          canvas.style.height = height / d + 'px'
        }
        canvas.style.transform = 'translate(' + x / d + 'px,' + y / d + 'px)'
        const g = canvas.getContext('2d', { willReadFrequently: true })
        g.resetTransform()
        g.clearRect(0, 0, width, height)
        const u = Math.hypot(cx - ax, cy - ay),
          v = Math.hypot(bx - ax, by - ay)
        g.setTransform(
          ((cx - ax) * d) / u,
          ((cy - ay) * d) / u,
          ((bx - ax) * d) / v,
          ((by - ay) * d) / v,
          ax * d - x,
          ay * d - y,
        )
        g.save()
        draw(g, u, v, page.content)
        g.restore()
      }
    },
    dispose() {
      for (const p of pages) p.canvas.remove()
    },
  }
}

export function enamel(caption, color) {
  return (g, w, h) => {
    g.fillStyle = '#103d51'
    g.fillRect(-2, -2, w + 4, h + 4)
    g.lineWidth = Math.max(0.5, h * 0.04)
    g.strokeStyle = '#f2f9f3'
    g.beginPath()
    g.roundRect(0.5, 0.5, w - 1, h - 1, h * 0.19)
    g.stroke()
    g.font = 'bold ' + Math.min(h * 0.76, w * 0.24) + 'px Arial'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = color
    g.fillText(caption, w / 2, h * 0.535, w * 0.91)
  }
}
