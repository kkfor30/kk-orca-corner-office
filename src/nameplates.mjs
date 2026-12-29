// Read both sizes together, only when content or a CSS breakpoint changes.
// Measuring one button at a time forces a separate layout for every person.
export function measureNames(list, w, s) {
  const key = (s < 24 ? 'small' : s < 58 ? 'far' : 'near') +
    [420, 470, 540, 720, 800].findIndex(edge => w <= edge)
  const size = a => key + (a.pin.dataset.visit ?? '') + a.pin.dataset.label
  const changed = list.filter(a => a.dom.size !== size(a))
  if (!changed.length) return
  for (const a of changed) a.name.classList.remove('brief')
  for (const a of changed) a.full = a.name.getBoundingClientRect()
  for (const a of changed) a.name.classList.add('brief')
  for (const a of changed) {
    a.brief = a.name.getBoundingClientRect()
    a.dom.size = size(a)
  }
}

// Reserve the two real floor signs, including when the camera is rotated.
export function signRects(signs, project) {
  return signs.map(corners => {
    const xy = corners.map(p => project(...p))
    const x = xy.map(p => p[0]), y = xy.map(p => p[1])
    return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) }
  })
}

// Share a tight row's space between neighbours. Packing from just one side
// would push the last name onto the next person's face on a phone.
export function packNames(list, faces, w, s) {
  const rows = new Map()
  for (const a of list) {
    // Projected buttons on two successive rows can meet even when the
    // models are distinct. Split their shared strip at its midpoint so
    // the front button doesn't take the back person's torso.
    const top = a.sy - 4
    let hitTop = top, crowded = false
    for (const f of faces) {
      if (f.a === a) continue
      const dx = Math.abs(f.x - a.tagX)
      if (dx < a.hitHalf && f.bottom < a.tagY && f.bottom > top)
        hitTop = Math.max(hitTop, (top + f.bottom) / 2)
      // Only ordinary names yield to their neighbours in advance.
      if (!a.p.asks && !crowded && f.a.full.width && !f.a.bubble &&
        Math.abs(f.bottom - a.tagY) < a.full.height + 4 &&
        dx < (a.full.width + f.a.full.width) / 2 + 5) crowded = true
    }
    a.hitHeight = a.tagY - hitTop
    if (!a.full.width || a.bubble) { a.plate = a.full; a.shorten = false; continue }
    a.shorten = crowded && !a.expanded && a.brief.width < a.full.width
    a.plate = a.shorten ? a.brief : a.full
    a.center = a.tagX
    const lined = a.visit === 'muster' && !a.road
    // Pending buttons try their own head, shoulders and feet at full width
    // in placePlate. A tight row alone is no reason to shorten a label.
    if (a.p.asks && !lined) continue
    if (a.phase !== 'settled' || a.at?.kind !== 'desk' || a.transfer || a.tagX < 0 || a.tagX > w || (a.outside && !lined)) continue
    const row = lined ? 'line:' + a.slot.row : a.at.floor + ':' + a.at.z
    if (!rows.has(row)) rows.set(row, [])
    rows.get(row).push(a)
  }
  for (const row of rows.values()) {
    row.sort((a,b)=>a.tagX-b.tagX)
    // Keep each overlapping run centred on its members and merge it with
    // the previous run if that would leave less than five pixels between.
    const groups = []
    let offset = 0
    for (const a of row) {
      a.offset = offset + a.plate.width / 2
      offset += a.plate.width + 5
      const g = { origin:a.tagX-a.offset, members:[a] }
      while (groups.length && groups.at(-1).origin > g.origin) {
        const left = groups.pop()
        g.origin += (left.origin - g.origin) * left.members.length / (g.members.length + left.members.length)
        g.members.push(...left.members)
      }
      groups.push(g)
    }
    for (const g of groups) for (const a of g.members)
      if ((a.p.asks || !a.expanded) && Math.abs(g.origin + a.offset - a.tagX) < a.plate.width / 2)
        a.center = g.origin + a.offset
  }
}

export function positionName(a, occupied, faces, w, h, s) {
  const x = a.tagX, y = a.tagY
  const visible = !a.transfer && x >= 0 && x <= w && y >= 0 && a.sy < h && a.full.width
  if (a.dom.visible !== !!visible) {
    a.dom.visible = !!visible
    a.name.style.visibility = visible ? '' : 'hidden'
  }
  if (!visible) return
  const pad = s < 34 ? 2 : 5
  const [nx,ny] = a.bubble ? workBubble(a, occupied, faces, w, h, s)
    : placePlate(a, occupied, faces, w, h, s, a.lineTop != null ? a.lineTop - y : pad)
  const dx = nx - x, dy = ny - y
  a.plateX=nx
  a.plateY=ny
  if (a.bubble) a.name.classList.toggle('tail-right', dx < 0)
  const spot = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px),' + dy.toFixed(1) + 'px)'
  if (a.spot !== spot) a.name.style.transform = a.spot = spot
  a.name.classList.toggle('brief', a.shorten)
}

// Prefer the open side of a seated person, or the upper right of a helper.
// Try the opposite shoulder before moving above a neighbour or a desk screen.
function workBubble(a, occupied, faces, w, h, s) {
  const { width, height } = a.plate
  const helper = a.p.kind === 'agent', body = a.tagY - a.sy
  const side = !helper && a.at?.yaw > 0 ? -1 : 1
  const x = a.tagX, half = width / 2
  const offset = helper ? Math.max(half, body * .5) : body * .15
  const top = a.sy - height - 8
  const beside = half + Math.max(6, Math.min(body * .42, s * .68)) + 3
  const clear = (box) => {
    if (box.left < 2 || box.right > w - 2 || box.top < 2 || box.bottom > h - 2) return false
    for (const b of occupied) if (box.left < b.right + 3 && box.right > b.left - 3 &&
      box.top < b.bottom + 3 && box.bottom > b.top - 3) return false
    return true
  }
  for (const [dx,dy] of [[offset,0], [beside,height*.5], [beside,height], [0,0],
    [beside,height+body*.18], [beside,height+body*.34], [offset,-height-4]]) {
    for (const sign of [side, -side]) {
      const cx = x + sign * dx, y = top + dy
      const box = {left:cx-half, right:cx+half, top:y, bottom:y+height}
      if (clear(box)) {
        occupied.push(box)
        return [cx,y]
      }
    }
  }
  a.center = x + side * offset
  return placePlate(a, occupied, faces, w, h, s, top - a.tagY)
}

// Try the nearest positions without allocating rows. All bodies (including
// those without a name) are already reserved, down to the bottom of the hit
// button. Adjacent controls use a gutter so rounding never merges their edges.
export function placePlate(a, occupied, faces, w, h, s, pad) {
  const x = a.tagX, y = a.tagY
  const member = a.p && !a.bubble && a.lineTop == null
  const topEdge = member && h > 180 ? 50 : 3
  const gap = 4
  let half, height, nx, ny, blocker
  const size = () => {
    half = a.plate.width / 2
    height = a.plate.height
  }
  size()
  const fit = (cx, top, room = gap) => {
    blocker = null
    if (top < topEdge || top + height > h - 3) return false
    cx = Math.max(half + 3, Math.min(w - half - 3, cx))
    for (const b of occupied) {
      if (top + height > b.top - room && top < b.bottom + room &&
        cx + half > b.left - room && cx - half < b.right + room) {
        blocker = b
        return false
      }
    }
    nx = cx
    ny = top
    return true
  }
  const above = () => a.sy - 5 - Math.max(6, s * .22) - height
  const shoulder = a.sy + (y - a.sy) * .36
  const side = a.at?.yaw > 0 ? -1 : 1
  // The edge of a sign may clip a centred label. Slide just past the
  // obstacle while keeping part of the button directly over the person.
  function beside(b, top) {
    if (!b) return false
    const cx = x < (b.left + b.right) / 2 ? b.left - half - gap : b.right + half + gap
    return Math.abs(cx - x) < half + a.hitHalf * .8 && fit(cx, top)
  }
  function near() {
    const was = a.plateSlot
    const high = above()
    // A moving neighbour has to clear an extra few pixels to reclaim a
    // preferred spot. Never retain the old spot if it actually collides.
    if (fit(a.center, high, was && was !== 'head' ? 6 : gap)) return 'head'
    if (a.p.asks && !a.shorten && beside(blocker, high)) return 'head'
    const step = a.hitHalf + half + gap + .15
    const first = was === -side ? -side : side
    if (fit(x + first * step, shoulder - height / 2)) return first
    if (fit(x - first * step, shoulder - height / 2)) return -first
    const low = y + gap + 1
    if (fit(a.center, low)) return 'foot'
    if (a.p.asks && !a.shorten && beside(blocker, low)) return 'foot'
    if (was && was !== 'head' && fit(a.center, high)) return 'head'
  }
  let slot = member ? near() : fit(a.center, y + pad)
  if (!slot && member && a.brief.width < a.plate.width) {
    a.shorten = true
    a.plate = a.brief
    a.center = x
    size()
    slot = near()
  }
  if (!slot) {
    // In a dense group, search the gaps along obstacle edges. The nearest
    // free rectangle must touch an edge in each direction it was displaced.
    const high = member ? above() : y + pad
    const low = member ? y + gap + 1 : high
    let best = Infinity
    const row = top => {
      if (top < topEdge || top + height > h - 3) return
      const dy = Math.max(0, high - top, top - low)
      if (dy >= best) return
      const tryX = cx => {
        const cost = Math.abs(cx - x) + dy * 1.3
        if (cost < best && fit(cx, top)) best = cost
      }
      tryX(x)
      for (const b of occupied) if (top + height > b.top - gap && top < b.bottom + gap) {
        tryX(b.left - half - gap)
        tryX(b.right + half + gap)
      }
    }
    row(high)
    row(low)
    for (const b of occupied) {
      row(b.top - height - gap)
      row(b.bottom + gap)
    }
    if (nx == null) row(topEdge)
    if (nx == null) return [x, -height - 3]
  }
  a.plateSlot = slot || 'gap'
  occupied.push({left:nx-half, right:nx+half, top:ny, bottom:ny+height})
  return [nx,ny]
}
