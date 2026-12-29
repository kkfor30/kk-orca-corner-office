// Keep just the original surfaces for hit tests. The GPU copy is merged and its
// vertex arrays are surrendered after upload, so it cannot answer later ray casts.
import * as T from '../assets/vendor/three.mjs'

export function surfaces(root, accept = () => true) {
  root.updateWorldMatrix(true, true)
  const items = []
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !accept(o)) return
    const g = o.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    const box = g.boundingBox.clone().applyMatrix4(o.matrixWorld)
    items.push({ box, object: o })
  })
  return items
}

export function townPicker(kit, office) {
  const targets = new Map()
  const candidates = []
  for (const home of kit.homes) {
    const body = surfaces(home.structure)
    home.surfaces = body
    const bounds = new T.Box3()
    for (const { box, object } of body) {
      bounds.union(box)
      targets.set(object, home)
    }
    // Used by the holiday camera and flights, including the taller towers.
    if (home.form) home.ridge[1] = bounds.max.y
    candidates.push({ bounds, body })
    delete home.structure
  }
  const clock = surfaces(kit.tower)
  // A flat portrait becomes a sculpt after the first frame. Refit both
  // levels of the picker without changing the objects used for hit tests.
  kit.refreshMarks = (index, front) => {
    if (front) {
      const home = kit.homes[index], body = home.surfaces
      for (let i = body.length - 1; i >= 0; i--) {
        if (!body[i].object.userData.front) continue
        targets.delete(body[i].object)
        body.splice(i, 1)
      }
      for (const part of surfaces(front)) {
        part.object.userData.front = true
        targets.set(part.object, home)
        body.push(part)
      }
    }
    for (const [i, home] of kit.homes.entries()) {
      if (!home.form || (front && i !== index)) continue
      const { body, bounds } = candidates[i]
      bounds.makeEmpty()
      for (const { box, object } of body) {
        if (object.userData.bust) {
          object.geometry.computeBoundingBox()
          box.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld)
        }
        bounds.union(box)
      }
      home.ridge[1] = bounds.max.y
    }
  }
  for (const { object } of clock) targets.set(object, 'clock')
  candidates.push({ bounds: kit.clock, body: clock })
  const land = surfaces(kit.p, (o) => !targets.has(o) && !o.material.transparent)
  const raycaster = new T.Raycaster()
  const hits = []
  return (ray) => {
    hits.length = 0
    raycaster.ray.copy(ray)
    function cast(list) {
      for (const { box, object } of list) if (ray.intersectsBox(box)) object.raycast(raycaster, hits)
    }
    for (const { bounds, body } of candidates) if (ray.intersectsBox(bounds)) cast(body)
    if (!hits.length) return null
    cast(office)
    cast(land)
    let closest = hits[0]
    for (const hit of hits) if (hit.distance < closest.distance) closest = hit
    const target = targets.get(closest.object)
    return target === 'clock' || target?.name ? target : null
  }
}

// Build the screen silhouette of just the pointed house from the very triangles
// we pick against. Nonzero winding unites the faces before we erase the inside.
export function outlineHouse(home, project, canvas) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  const path = new Path2D(),
    v = new T.Vector3()
  for (const { object } of home.surfaces) {
    const {
      index,
      attributes: { position },
    } = object.geometry
    const pts = []
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld)
      const [x, y] = project(v.x, v.y, v.z)
      pts.push([x, y])
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    const point = (i) => pts[index ? index.getX(i) : i]
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const [a, b] = point(i),
        [c, d] = point(i + 1),
        [e, f] = point(i + 2)
      if ((c - a) * (f - b) > (d - b) * (e - a)) continue
      path.moveTo(a, b)
      path.lineTo(c, d)
      path.lineTo(e, f)
      path.closePath()
    }
  }
  const x = Math.floor(left) - 4,
    y = Math.floor(top) - 4,
    w = Math.ceil(right) - x + 4,
    h = Math.ceil(bottom) - y + 4
  const ratio = Math.min(devicePixelRatio, 2)
  canvas.width = Math.ceil(w * ratio)
  canvas.height = Math.ceil(h * ratio)
  Object.assign(canvas.style, { width: w + 'px', height: h + 'px', transform: 'translate(' + x + 'px,' + y + 'px)' })
  const pen = canvas.getContext('2d')
  pen.scale(canvas.width / w, canvas.height / h)
  pen.translate(-x, -y)
  pen.lineJoin = 'round'
  pen.lineWidth = 3.5
  pen.strokeStyle = '#9ffde5'
  pen.stroke(path)
  pen.globalCompositeOperation = 'destination-out'
  pen.fill(path)
}
