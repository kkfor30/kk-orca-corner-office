import { SPACE, exitOf } from './plan.mjs'
import { shorten, house } from './house.mjs'
import { tr } from './language.mjs'
import { sceneEscape } from './topbar.mjs'
import * as T from '../assets/vendor/three.mjs'
import {
  TALK_WINDOWS,
  WINDOWS,
  buildEligibleRoster,
  describeInteraction,
  dialogue,
  eligibleMember,
  shortPersonName,
} from './bay-dialogue.mjs'
import { smooth, clamp } from './bay-motion.mjs'

// Run the staged sequence through the same classifier as the activity feed.
export function rehearsal(members, step, now) {
  const [a, b, c] = members.map((m) => m.id)
  const events = [
    [a, b, 'handoff'],
    [a, b, 'question'],
    [b, a, 'reply'],
    [b, c, 'question'],
    [c, b, 'reply'],
  ]
    .slice(0, step === 'note' ? 1 : step === 'pair' ? 3 : 5)
    .map(([from, to, kind], i) => ({
      id: 'scene-' + i,
      topic: 'bay.rehearsal',
      at: now - (5 - i) * 620,
      from,
      to,
      kind,
    }))
  return dialogue(events, members, now)
}

const ASK_TALK_SECONDS = 15
const ASK_MAX_SECONDS = 25
const REPLY_SECONDS = 10
const REPLY_FLIGHT_SECONDS = 3.8
const HANDOFF_SECONDS = 4.2
const WALK_REPLY_MAX_DIST = 14
const QUEUE_FRESH_MS = 25_000
const SVG_NS = 'http://www.w3.org/2000/svg'

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const clampRange = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const handOf = (a) => a?.mesh?.trim?.anchor ?? a?.mesh?.emitter ?? null

function createEnvelope(scene, layers, tone = 'handoff') {
  const root = new T.Group()
  const card = new T.Group()
  root.add(card)
  const geometries = []
  const materials = []
  const isReply = tone === 'reply'
  const palette = isReply
    ? { rim: '#0b5a51', body: '#f0fffb', flap: '#6de5ce', seal: '#0d8d78', gem: '#e4fff8', trail: '#55e8cb', spark: '#98ffea' }
    : { rim: '#7b461d', body: '#fff6d8', flap: '#ffbe52', seal: '#e04832', gem: '#ffecbf', trail: '#ffd264', spark: '#fff0a6' }

  const part = (parent, g, col, z = 0, order = 41) => {
    // depthTest: false lets still.mjs skip houseDeep discard (same pattern as skill-art.mjs paper),
    // so flying envelopes never vanish behind the 2F floor overhang or desk monitors.
    const m = new T.MeshBasicMaterial({
      color: col,
      side: 2,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    })
    geometries.push(g)
    materials.push(m)
    const o = new T.Mesh(g, m)
    o.position.z = z
    o.renderOrder = order
    parent.add(o)
    return o
  }

  // Crisp silhouette border + envelope body + folded flap + wax seal. Never uses AdditiveBlending.
  part(card, new T.RoundedBoxGeometry(1.12, 0.76, 0.05, 2, 0.06), palette.rim, -0.02, 40)
  part(card, new T.RoundedBoxGeometry(1.0, 0.65, 0.06, 2, 0.045), palette.body, 0, 41)
  const fold = new T.Shape()
  fold.moveTo(-0.49, 0.305)
  fold.lineTo(0.49, 0.305)
  fold.lineTo(0, -0.07)
  fold.closePath()
  part(
    card,
    new T.ExtrudeGeometry(fold, {
      depth: 0.018,
      bevelEnabled: false,
    }),
    palette.flap,
    0.04,
    42,
  )
  const pin = part(card, new T.CylinderGeometry(0.125, 0.125, 0.036, 14), palette.seal, 0.08, 43)
  pin.rotation.x = Math.PI / 2
  pin.position.y = -0.035
  const tip = part(card, new T.BoxGeometry(0.086, 0.086, 0.016), palette.gem, 0.11, 44)
  tip.rotation.z = 0.785
  tip.position.y = -0.035

  const trailGeo = new T.SphereGeometry(0.085, 8, 6)
  const trailMat = new T.MeshBasicMaterial({ color: palette.trail, toneMapped: false, depthTest: false, depthWrite: false })
  geometries.push(trailGeo)
  materials.push(trailMat)
  const trail = Array.from({ length: 5 }, () => {
    const dot = new T.Mesh(trailGeo, trailMat)
    dot.visible = false
    dot.renderOrder = 39
    root.add(dot)
    return dot
  })

  const sparkGeo = new T.BoxGeometry(0.12, 0.12, 0.12)
  const sparkMat = new T.MeshBasicMaterial({ color: palette.spark, toneMapped: false, depthTest: false, depthWrite: false })
  geometries.push(sparkGeo)
  materials.push(sparkMat)
  const sparks = Array.from({ length: 4 }, () => {
    const s = new T.Mesh(sparkGeo, sparkMat)
    s.visible = false
    s.renderOrder = 45
    root.add(s)
    return s
  })

  root.visible = false
  scene.add(root)
  layers?.prepare(root)

  const a = new T.Vector3()
  const b = new T.Vector3()
  const pt = new T.Vector3()

  function pointAlong(out, f) {
    const dist = a.distanceTo(b)
    const arcY = 1.45 + Math.min(1.35, dist * 0.12)
    out.lerpVectors(a, b, f)
    out.y += Math.sin(f * Math.PI) * arcY
    out.z += 0.56 * Math.sin(f * Math.PI)
    return out
  }

  function draw(first, last, u, camera, viewScale = 36) {
    const hA = handOf(first)
    const hB = handOf(last)
    const show = u > 0.01 && u < 0.99 && !!hA && !!hB
    root.visible = show
    if (!show) return
    hA.getWorldPosition(a)
    hB.getWorldPosition(b)
    a.y += 0.2
    b.y += 0.22

    const phase = smooth(u, 0.12, 0.82)
    const pop = smooth(u, 0.02, 0.14) * (1 - smooth(u, 0.86, 0.98))
    const adaptive = clampRange(48 / Math.max(16, viewScale), 1.25, 2.2)

    card.visible = pop > 0.002
    if (card.visible) {
      pointAlong(card.position, phase)
      card.scale.setScalar(adaptive * pop)
      card.rotation.set(
        -0.18 + 0.08 * Math.cos(u * 12),
        camera,
        0.22 * Math.sin(phase * 6),
        'YXZ',
      )
    }

    const flying = phase > 0.02 && phase < 0.99 && pop > 0.08
    for (let i = 0; i < trail.length; i++) {
      const f = phase - (i + 1) * 0.055
      const ok = flying && f > 0.01
      trail[i].visible = ok
      if (!ok) continue
      pointAlong(pt, f)
      trail[i].position.copy(pt)
      const sc = adaptive * (0.95 - i * 0.14) * Math.sin(f * Math.PI) * pop
      trail[i].scale.setScalar(Math.max(0.01, sc))
    }

    const burst = u >= 0.78 && u <= 0.98
    const k = burst ? (u - 0.78) / 0.2 : 0
    for (let i = 0; i < sparks.length; i++) {
      sparks[i].visible = burst
      if (!burst) continue
      const ang = (i / sparks.length) * Math.PI * 2 + 0.45
      const rad = adaptive * (0.2 + 0.56 * k)
      sparks[i].position.set(
        b.x + Math.cos(ang) * rad,
        b.y + 0.18 + Math.sin(ang) * rad * 0.75 + 0.25 * Math.sin(k * Math.PI),
        b.z + 0.16,
      )
      sparks[i].scale.setScalar(Math.max(0.01, adaptive * (1 - k) * Math.sin(k * Math.PI) * 1.15))
      sparks[i].rotation.set(k * 3, camera, ang)
    }
  }

  return {
    root,
    tone,
    draw,
    hide() {
      root.visible = false
    },
    dispose() {
      root.removeFromParent()
      geometries.forEach((v) => v.dispose())
      materials.forEach((v) => v.dispose())
    },
  }
}

function estimateTagSize(text, compact, wide = false) {
  const font = compact ? 10.5 : wide ? 13 : 12
  let units = 0
  for (const ch of text) units += ch.charCodeAt(0) > 127 ? 1 : 0.62
  const maxW = compact ? 128 : wide ? 212 : 188
  const padW = compact ? 22 : wide ? 34 : 28
  const width = Math.min(maxW, Math.ceil(units * font + padW))
  const height = compact ? 20 : wide ? 27 : 24
  return { width, height }
}

function boxesOverlap(a, b, pad = 4) {
  return (
    a.left < b.right + pad &&
    a.right > b.left - pad &&
    a.top < b.bottom + pad &&
    a.bottom > b.top - pad
  )
}

/**
 * Place a floating interaction tag clear of all reserved rects (floor signs,
 * member bodies in `faces`, pending/ordinary nameplates, and previously placed tags).
 * Since 1.16.0 `stage.mjs` stores rectangular bodies `{a, x, left, right, top, bottom}`
 * in `faces` and appends them into `occupied`, deduplicate by object reference so no
 * body rectangle is ever double-penalized.
 */
export function placeTalkTag(candidates, tw, th, occupied, faces, w, h) {
  const halfW = tw / 2
  const halfH = th / 2
  const gap = 4
  const minX = halfW + 6
  const maxX = Math.max(minX, w - halfW - 6)
  const minY = (w <= 540 ? 52 : 58) + halfH
  const maxY = Math.max(minY, h - (w <= 540 ? 86 : 56) - halfH)

  // Deduplicate obstacles: `occupied` already contains `faces` in 1.16.0+.
  // Include any face rectangle not already referenced in `occupied` once.
  const seen = new Set(occupied)
  const obstacles = [...occupied]
  if (Array.isArray(faces)) {
    for (const f of faces) {
      if (!f || seen.has(f)) continue
      if (
        Number.isFinite(f.left) &&
        Number.isFinite(f.right) &&
        Number.isFinite(f.top) &&
        Number.isFinite(f.bottom)
      ) {
        seen.add(f)
        obstacles.push(f)
      }
    }
  }

  const clampPt = (x, y) => [clampRange(x, minX, maxX), clampRange(y, minY, maxY)]
  const [idealX, idealY] = clampPt(candidates[0][0], candidates[0][1])

  let bestCost = Infinity
  let best = [idealX, idealY]

  const evaluate = (rx, ry, extraPenalty = 0) => {
    const [cx, cy] = clampPt(rx, ry)
    const box = { left: cx - halfW, right: cx + halfW, top: cy - halfH, bottom: cy + halfH }
    let cost = Math.hypot(cx - idealX, cy - idealY) * 1.1 + extraPenalty
    if (cost >= bestCost) return
    for (const b of obstacles) {
      if (boxesOverlap(box, b, gap)) {
        cost += 20_000
        if (cost >= bestCost) return
      }
    }
    if (cost < bestCost) {
      bestCost = cost
      best = [cx, cy]
    }
  }

  for (let i = 0; i < candidates.length; i++) {
    evaluate(candidates[i][0], candidates[i][1], i * 4)
    if (bestCost < 20) break
  }

  // If every primary anchor overlaps an obstacle (e.g. a pending nameplate placed above the head
  // or a body rectangle in a tight 420px column), snap along obstacle edges to find the closest
  // strictly collision-free gap.
  if (bestCost >= 20_000) {
    const step = gap + 1
    const yRows = new Set([idealY])
    for (const b of obstacles) {
      const above = b.top - halfH - step
      const below = b.bottom + halfH + step
      if (above >= minY && above <= maxY) yRows.add(above)
      if (below >= minY && below <= maxY) yRows.add(below)
    }
    for (const ry of yRows) {
      evaluate(idealX, ry, 18)
      for (const b of obstacles) {
        if (ry + halfH > b.top - gap && ry - halfH < b.bottom + gap) {
          evaluate(b.left - halfW - step, ry, 18)
          evaluate(b.right + halfW + step, ry, 18)
        }
      }
    }
  }

  // Last-resort ring scan if screen is completely packed.
  if (bestCost >= 20_000) {
    for (const dy of [-24, 24, -48, 48, -72, 72, -96, 96]) {
      for (const dx of [0, -36, 36, -72, 72, -108, 108]) {
        evaluate(idealX + dx, idealY + dy, 35)
      }
      if (bestCost < 20_000) break
    }
  }

  const box = {
    left: best[0] - halfW,
    right: best[0] + halfW,
    top: best[1] - halfH,
    bottom: best[1] + halfH,
  }
  occupied.push(box)
  return best
}

// Keep a clear strip for both bodies and the space between them. Reserve
// real stations through the director, so visitors and later pairs see them.
export function huddleSlots({plan, navigation}, members, holders) {
  const occupied = [...holders.keys(), ...plan.desks, ...plan.meeting]
  const anchors = [plan.coffee[1], ...plan.views, ...(plan.briefing ?? []), plan.coffee[2]]
  for (const anchor of anchors.filter(Boolean)) {
    const {x, z, y, floor} = anchor
    const clear = dx => !navigation.hit(x + dx, z, floor) &&
      !occupied.some(s => s.floor === floor && Math.hypot(s.x - x - dx, s.z - z) < SPACE)
    if (![-.93, -.46, 0, .46, .93].every(clear)) continue
    const slots = [-1, 1].map(side => ({
      kind: 'huddle', floor, y, x: x + side * .93, z, yaw: -side * Math.PI / 2,
    }))
    if (members[0].x > members[1].x) slots.reverse()
    if (slots.every((slot,i) => navigation.route(exitOf(members[i].at),slot))) return slots
  }
}

export function gathering(scene, canvas, drive, layers = null, request = () => {}, notify = () => {}) {
  const board = document.createElement('section')
  board.id = 'bay-board'
  board.hidden = true
  board.innerHTML =
    '<span></span><strong></strong><button class="forward">下一步</button><button aria-label="结束协作演示" class="dismiss">×</button>'
  document.body.append(board)
  const stamp = board.querySelector('span')
  const status = board.querySelector('strong')
  const forward = board.querySelector('.forward')
  const dismiss = board.querySelector('.dismiss')
  status.setAttribute('role', 'status')

  const liveDot = document.createElement('div')
  liveDot.id = 'bay-live'
  liveDot.hidden = true
  liveDot.setAttribute('role', 'status')
  document.body.append(liveDot)

  // Overlay SVG (lines below #pins) and floating tag host (inside #pins, strictly below .pin.ask).
  const surface = canvas.parentElement
  const pins = surface?.querySelector('#pins')
  const linkSvg = document.createElementNS(SVG_NS, 'svg')
  linkSvg.id = 'talk-links'
  linkSvg.setAttribute('aria-hidden', 'true')
  if (surface && pins) surface.insertBefore(linkSvg, pins)
  else surface?.append(linkSvg)

  const tagLayer = document.createElement('div')
  tagLayer.id = 'talk-tags'
  tagLayer.setAttribute('aria-hidden', 'true')
  if (pins) pins.append(tagLayer)
  else surface?.append(tagLayer)

  const linkPool = []
  const tagPool = []
  const envelopePool = []

  function borrowLink(index) {
    while (linkPool.length <= index) {
      const g = document.createElementNS(SVG_NS, 'g')
      g.classList.add('talk-link')
      const halo = document.createElementNS(SVG_NS, 'path')
      halo.classList.add('talk-halo')
      const line = document.createElementNS(SVG_NS, 'path')
      line.classList.add('talk-line')
      const dot = document.createElementNS(SVG_NS, 'circle')
      dot.classList.add('talk-dot')
      dot.setAttribute('r', '2.8')
      const arrow = document.createElementNS(SVG_NS, 'path')
      arrow.classList.add('talk-arrow')
      g.append(halo, line, dot, arrow)
      g.style.display = 'none'
      linkSvg.append(g)
      linkPool.push({ g, halo, line, dot, arrow, key: '' })
    }
    return linkPool[index]
  }

  function borrowTag(index) {
    while (tagPool.length <= index) {
      const el = document.createElement('span')
      el.className = 'talk-tag'
      el.hidden = true
      tagLayer.append(el)
      tagPool.push({ el, text: '', tone: '', transform: '' })
    }
    return tagPool[index]
  }

  function borrowEnvelope(tone) {
    let slot = envelopePool.find((e) => !e.busy && e.fx.tone === tone)
    if (!slot) {
      slot = { busy: false, fx: createEnvelope(scene, layers, tone) }
      envelopePool.push(slot)
    }
    slot.busy = true
    return slot
  }

  function releaseEnvelope(slot) {
    if (!slot) return
    slot.fx.hide()
    slot.busy = false
  }

  let example = null
  let demoSession = null
  let demoOpened = false
  let demoLetter = null

  let incomingItems = []
  let dismissedAt = 0
  let allMembers = new Map()
  let tracks = new Map()
  let locks = new Map() // actorId -> trackId
  const finishedAsks = new Map() // questionId -> wallMs
  const finishedOneshot = new Map() // replyId / handoffId -> wallMs
  let stillTimer = 0, wakeAt = 0
  let lastT = 0
  let director = null
  let roster = []
  let view = null
  let lastLiveText = ''

  const present = a => a && !a.dead && !a.leaving && a.mesh && !a.transfer
  const online = a => present(a) && !a.p.paused && !a.p.offline && !a.p.unknown
  const langOf = () => (document.documentElement.lang?.startsWith('en') ? 'en' : 'zh')

  function nameOf(id) {
    const a = roster.find((x) => x.p.id === id)
    if (a) return shortPersonName(a.p, shorten)
    const p = allMembers.get(id)
    return shortPersonName(p, shorten) || id
  }

  function clearActorTalk(a) {
    if (!a || a.dead) return
    a.conversation = null
    delete a.pin.dataset.discussion
    delete a.pin.dataset.speaker
  }

  function sendBack(a, now, immediate = false) {
    if (!a || a.dead || a.leaving || !a.base || !director) return
    if (a.at === a.base && a.phase === 'settled' && !a.next) return
    if (immediate) director.settle(a, a.base)
    else {
      director.send(a, a.base, false)
      director.redirect(a, a.base, now)
    }
    a.riding = false
    a.until = 0
  }

  function unlockTrack(track) {
    for (const [actorId, owner] of locks) {
      if (owner === track.id) locks.delete(actorId)
    }
  }

  function clearDemo(immediate = false, retained = null) {
    if (demoSession) {
      for (const a of demoSession.members) {
        clearActorTalk(a)
        if (a.dead || a.leaving || !a.base || !director) continue
        if (demoSession.kind === 'table' && demoSession.physical && !retained?.has(a)) {
          sendBack(a, lastT, immediate)
        }
      }
    }
    if (demoLetter) demoLetter.hide()
    demoSession = null
    demoOpened = false
    delete canvas.dataset.dialogue
  }

  function clearAllLive(immediate = false) {
    clearTimeout(stillTimer)
    stillTimer = 0
    for (const track of tracks.values()) teardownTrack(track, lastT, immediate)
    tracks.clear()
    locks.clear()
    for (const a of roster) {
      a.awaitingReply = false
      a.mailCue = null
    }
    hideOverlays()
    liveDot.hidden = true
    lastLiveText = ''
    delete canvas.dataset.dialogue
    delete canvas.dataset.talks
  }

  function hideOverlays() {
    for (const slot of linkPool) {
      if (slot.g.style.display !== 'none') slot.g.style.display = 'none'
    }
    for (const slot of tagPool) {
      if (!slot.el.hidden) slot.el.hidden = true
    }
  }

  function settleTrack(track, now) {
    if (!['pair', 'pair_init', 'table', 'table_init', 'ask_walk', 'ask_talk',
      'queued_ask', 'reply_walk', 'reply_note', 'handoff_fly'].includes(track.stage)) return
    teardownTrack(track, now, true)
    track.physical = false
    if (track.item.kind === 'question') {
      finishedAsks.set(track.id, Date.now())
      track.stage = 'wait'
    } else track.stage = 'static_' + track.item.kind
  }

  function teardownTrack(track, now, immediate = false, retained = null) {
    unlockTrack(track)
    if (track.envelope) {
      releaseEnvelope(track.envelope)
      track.envelope = null
    }
    if (track.stage === 'table' || track.stage === 'pair') {
      for (const a of track.members ?? []) {
        clearActorTalk(a)
        if (track.physical && !retained?.has(a)) sendBack(a, now, immediate)
      }
      track.members = []
      track.assignment = []
      track.opened = false
    } else if (track.stage === 'ask_walk' || track.stage === 'ask_talk') {
      const from = roster.find((a) => a.p.id === track.item.from)
      const to = roster.find((a) => a.p.id === track.item.to)
      clearActorTalk(from)
      clearActorTalk(to)
      if (from) sendBack(from, now, immediate)
    } else if (track.stage === 'reply_walk') {
      const from = roster.find((a) => a.p.id === track.item.from)
      const to = roster.find((a) => a.p.id === track.item.to)
      clearActorTalk(from)
      clearActorTalk(to)
      if (from) sendBack(from, now, immediate)
    }
  }

  // ---- Rehearsed 3-step demo ("协作演示") ---------------------------------
  function stop(immediate = false) {
    if (!example) return
    example = null
    clearDemo(immediate)
    delete canvas.dataset.conversation
    board.hidden = true
    drive('restore')
  }

  function caption(step, text, button) {
    if (status.textContent !== text) status.textContent = text
    stamp.textContent = tr('演示　','Demo  ') + step + ' / 3'
    forward.textContent = button
  }

  function takeDemo(kind, members, now, at = 0) {
    const physical =
      kind === 'table' && view.plan.meeting.length >= members.length
    const retained = new Map()
    clearDemo(true, retained)
    if (members.length < 2) return
    demoSession = { members, kind, start: now, at, physical, landed: 0, assignment: [] }
    canvas.dataset.dialogue = kind
    if (physical) director.yieldTable?.(members, retained, view.still, now)
    const held = new Set(retained.values())
    const seats = [0, 2, 4, 3, 1, 5].map((i) => view.plan.meeting[i]).filter((s) => s && !held.has(s))
    seats.sort((a, b) => Number(director.holders.has(a)) - Number(director.holders.has(b)))
    members.forEach((a, i) => {
      a.partner = null
      a.until = 0
      a.duty = false
      a.conversation = { kind, example: true, index: i, peer: null, speak: false }
      a.pin.dataset.discussion = kind
      if (physical) {
        const seat = retained.get(a) ?? seats.shift()
        demoSession.assignment.push(seat)
        director.send(a, seat, false)
      } else if (a.at !== a.base || a.phase !== 'settled' || a.next) {
        director.settle(a, a.base)
        a.riding = false
      }
    })
    if (kind === 'note') demoLetter ??= createEnvelope(scene, layers, 'handoff')
  }

  // A conversation recalls an idle resident from town. Departing actors cannot return.
  const onStage = a => present(a) && a.base && a.at && !a.demonstrating
  const castChanged = () => example.members.some(a =>
    !roster.includes(a) || !onStage(a) || a.p.kind !== 'bot' || !eligibleMember(a.p))

  function cancelDemo() {
    stop(true)
    notify(tr('成员状态已变化，协作演示已结束。请重试。', 'The team changed. Demo stopped. Try again.'))
    return false
  }

  function atTable(session) {
    // Returning from town can put a guest back at their desk after the first send.
    session.members.forEach((a, i) => {
      const seat = session.assignment[i]
      if ((a.next ?? a.to ?? a.at) !== seat) director.send(a, seat, view.still)
    })
    return session.members.every((a, i) => a.at === session.assignment[i] && a.phase === 'settled' && !a.next)
  }

  function goto(step, now, opening) {
    if (castChanged()) return cancelDemo()
    const members = example.members
    example.step = step
    example.since = now
    if (step !== 'table') {
      const cue = opening ?? rehearsal(
        members.map((a) => a.p),
        step,
        Date.now(),
      )
      if (cue.kind !== (step === 'walk' ? 'table' : step)) return cancelDemo()
      takeDemo(
        cue.kind,
        members.filter((a) => cue.ids.includes(a.p.id)),
        now,
        cue.at,
      )
    }
    if (step === 'note') {
      caption(1, tr('一张便笺','A note'), tr('看对话','See a talk'))
      drive('pair', members)
    } else if (step === 'pair') {
      caption(2, tr('两人问答','Question and answer'), tr('去海图桌','To the chart table'))
    } else if (step === 'walk') {
      caption(3, tr('走向海图桌','On the way to the table'), tr('跳到围桌','Skip the walk'))
      drive('overview', members)
    } else if (step === 'table') {
      if (!demoSession?.physical) return cancelDemo()
      demoSession.members.forEach((a, i) => {
        if (a.at !== demoSession.assignment[i] || a.phase !== 'settled' || a.next) {
          director.settle(a, demoSession.assignment[i])
        }
        a.riding = false
      })
      demoOpened = true
      demoSession.landed = now
      caption(3, tr('三人围桌','Round the table'), tr('再看一次','Watch again'))
      drive('table', members)
    }
    canvas.dataset.conversation = step
    return true
  }

  function enough(count) {
    if (count >= 3) return true
    notify(tr(`协作演示需要三位可参与的 Bot（${count}/3），请稍后重试。`,
      `Teamwork needs three available bots (${count}/3). Try again later.`))
    return false
  }

  function start(now, list, layout, d, beforeStart) {
    if (example) return true
    const available = buildEligibleRoster(list.map(a => a.p))
    // Consume each ID once, including when two entries share a fixed role.
    const pool = list.filter(a => onStage(a) && a.p.kind === 'bot' && available.delete(a.p.id))
    const actors = []
    for (const key of house.fixedRoles ? ['coil', 'atlas', 'frame'] : []) {
      const a = pool.find((x) => x.p.roleKey === key)
      if (a) actors.push(a)
    }
    for (const a of pool) if (actors.length < 3 && !actors.includes(a)) actors.push(a)
    if (!enough(actors.length)) return false
    // Don't disturb a live discussion or its camera until the first cue is valid.
    const opening = rehearsal(actors.map(a => a.p), 'note', Date.now())
    if (opening.kind !== 'note') {
      notify(tr('协作演示未能启动，请重试。', 'Teamwork could not start. Try again.'))
      return false
    }
    beforeStart?.()
    clearAllLive(true)
    view = layout
    director = d
    roster = list
    lastT = now
    example = { members: actors }
    drive('save')
    dismiss.setAttribute('aria-label', tr('结束协作演示', 'End demo'))
    board.hidden = false
    return goto('note', now, opening)
  }

  function next() {
    if (!example) return
    goto({ note: 'pair', pair: 'walk', walk: 'table', table: 'note' }[example.step], lastT)
  }
  forward.onclick = next
  dismiss.onclick = () => stop(true)
  const escape = (e) => {
    if ((!example && !tracks.size) || !sceneEscape(e)) return
    e.preventDefault?.()
    if (example) stop(true)
    else dismissLive()
  }
  window.addEventListener('keydown', escape)

  // ---- Live multi-group engine --------------------------------------------
  function pruneHistory(wallNow) {
    for (const [id, at] of finishedAsks) if (wallNow - at > 1_200_000) finishedAsks.delete(id)
    for (const [id, at] of finishedOneshot) if (wallNow - at > 300_000) finishedOneshot.delete(id)
  }

  function canLock(actor) {
    return (
      online(actor) &&
      !!actor.at &&
      !!actor.base &&
      !actor.outside &&
      !actor.road &&
      !locks.has(actor.p.id)
    )
  }

  function activeTableCount() {
    let n = 0
    for (const tr of tracks.values()) if (tr.stage === 'table' && tr.physical) n++
    return n
  }

  function seatTable(track, members, now) {
    const physical =
      !view.still &&
      !view.compact &&
      !view.plan.focused &&
      view.plan.meeting.length >= members.length &&
      (track.physical || activeTableCount() === 0)
    const retained = new Map()
    if (physical && track.physical && track.members?.length) {
      track.members.forEach((a, i) => {
        if (members.includes(a) && track.assignment?.[i]) retained.set(a, track.assignment[i])
      })
    }
    for (const a of track.members ?? []) {
      if (!members.includes(a)) {
        clearActorTalk(a)
        if (track.physical) sendBack(a, now, view.still)
      }
    }
    unlockTrack(track)
    for (const a of members) locks.set(a.p.id, track.id)
    track.members = members
    track.physical = physical
    track.assignment = []
    track.opened = false
    if (physical) director.yieldTable?.(members, retained, view.still, now)
    const held = new Set(retained.values())
    const seats = [0, 2, 4, 3, 1, 5].map((i) => view.plan.meeting[i]).filter((s) => s && !held.has(s))
    seats.sort((a, b) => Number(director.holders.has(a)) - Number(director.holders.has(b)))
    members.forEach((a, i) => {
      a.partner = null
      a.until = 0
      a.duty = false
      a.conversation = { kind: 'table', example: false, index: i, peer: null, speak: false }
      a.pin.dataset.discussion = 'table'
      if (physical) {
        const seat = retained.get(a) ?? seats.shift()
        track.assignment.push(seat)
        director.send(a, seat, false)
      } else if (!view.still && (a.at !== a.base || a.next || a.to)) {
        director.send(a, a.base, false)
      }
    })
  }

  function dismissLive() {
    dismissedAt = Date.now()
    clearAllLive(false)
    request()
  }

  function reconcileLive(now, cameraYaw) {
    const wallNow = Date.now()
    pruneHistory(wallNow)

    const byId = new Map(roster.map((a) => [a.p.id, a]))
    const desired = new Map()
    const claimed = new Set()

    for (const item of incomingItems) {
      if (!item || !item.id || !item.kind) continue
      if (item.at <= dismissedAt) continue
      const ageMs = wallNow - item.at
      if (!Number.isFinite(ageMs) || ageMs < -5000) continue
      if (item.kind === 'question' && ageMs > TALK_WINDOWS.questionMs) continue
      if (item.kind === 'reply' && (ageMs > TALK_WINDOWS.replyShowMs || finishedOneshot.has(item.id))) continue
      if (item.kind === 'handoff' && (ageMs > TALK_WINDOWS.handoffShowMs || finishedOneshot.has(item.id))) continue
      if (item.kind === 'table' && ageMs > WINDOWS.idleMs) continue
      if (item.kind === 'pair' && ageMs > WINDOWS.idleMs) continue

      const visibleActors = item.ids.map((id) => byId.get(id)).filter(online)
      if (!visibleActors.length) continue
      if (item.kind === 'table' || item.kind === 'pair') {
        const minimum = item.kind === 'table' && !item.room ? 3 : 2
        if (visibleActors.length < minimum ||
            visibleActors.some(a => !eligibleMember(a.p) || claimed.has(a.p.id))) continue
        for (const a of visibleActors) claimed.add(a.p.id)
      }
      desired.set(item.id, item)
    }

    // 1. Remove tracks that disappeared, expired, or lost all visible actors.
    for (const [id, track] of tracks) {
      if (!desired.has(id)) {
        teardownTrack(track, now, view.still)
        tracks.delete(id)
        continue
      }
      const nextItem = desired.get(id)
      track.item = nextItem
      if (view.still) settleTrack(track, now)
      else if (track.stage === 'static_pair' || track.stage === 'static_table') {
        track.stage = nextItem.kind + '_init'
        track.retryAt = 0
      }
    }

    // 2. Create tracks for newly observed items.
    for (const [id, item] of desired) {
      if (tracks.has(id)) continue
      const ageMs = Math.max(0, wallNow - item.at)
      const track = {
        id,
        item,
        stage: 'wait',
        start: now,
        startWallAge: ageMs,
        arrived: 0,
        slot: null,
        envelope: null,
        wasQueued: false,
        returning: null,
        members: [],
        assignment: [],
        physical: false,
        opened: false,
      }
      if (item.kind === 'question') {
        if (view.still || ageMs > TALK_WINDOWS.askVisitMs || finishedAsks.has(id)) {
          track.stage = 'wait'
        } else {
          track.stage = 'queued_ask'
        }
      } else if (item.kind === 'reply') {
        track.stage = view.still ? 'static_reply' : 'reply_init'
      } else if (item.kind === 'handoff') {
        track.stage = view.still ? 'static_handoff' : 'handoff_init'
      } else if (item.kind === 'table') {
        track.stage = view.still ? 'static_table' : 'table_init'
      } else if (item.kind === 'pair') {
        track.stage = view.still ? 'static_pair' : 'pair_init'
      }
      tracks.set(id, track)
    }

    // 3. Initialize tables first (highest priority on the meeting table).
    for (const track of tracks.values()) {
      if (track.stage !== 'table_init') continue
      const members = track.item.ids.map((id) => byId.get(id)).filter(online).slice(0, 6)
      if (members.length < (track.item.room ? 2 : 3)) continue
      if (members.some((a) => locks.has(a.p.id))) continue
      track.stage = 'table'
      track.start = now
      seatTable(track, members, now)
    }

    // 4. Initialize replies (walk over if same-floor, free & close; else fly mint-teal note).
    const initReplies = [...tracks.values()]
      .filter((tr) => tr.stage === 'reply_init')
      .sort((a, b) => a.item.at - b.item.at || cmp(a.id, b.id))
    for (const track of initReplies) {
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      track.start = now
      track.startWallAge = Math.max(0, wallNow - track.item.at)
      if (online(from) && online(to)) {
        const sameFloor = from.base && to.base && from.base.floor === to.base.floor
        let spot = null
        if (sameFloor && canLock(from) && canLock(to)) {
          const found = director.visitSpot?.(to.base, from, cameraYaw)
          if (found && found.distance <= WALK_REPLY_MAX_DIST) spot = found.slot
        }
        if (spot) {
          locks.set(from.p.id, track.id)
          locks.set(to.p.id, track.id)
          track.stage = 'reply_walk'
          track.slot = spot
          from.partner = null
          from.until = 0
          from.conversation = { kind: 'reply', example: false, peer: to, gathered: false, speak: false }
          to.conversation = { kind: 'reply', example: false, peer: from, gathered: false, speak: false }
          from.pin.dataset.discussion = 'reply'
          to.pin.dataset.discussion = 'reply'
          director.send(from, spot, false)
          if (to.at !== to.base || to.next || to.to) director.send(to, to.base, false)
        } else {
          track.stage = 'reply_note'
          track.envelope = borrowEnvelope('reply')
        }
      } else {
        track.stage = 'static_reply'
      }
    }

    // 5. Initialize handoffs (visible 3D envelope from sender's hand to receiver's hand).
    for (const track of tracks.values()) {
      if (track.stage !== 'handoff_init') continue
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      track.start = now
      if (online(from) && online(to)) {
        track.stage = 'handoff_fly'
        track.envelope = borrowEnvelope('handoff')
      } else {
        track.stage = 'static_handoff'
      }
    }

    // 6. Assign physical locks to queued_ask tracks (FIFO by question time; never teleport!).
    const queuedAsks = [...tracks.values()]
      .filter((tr) => tr.stage === 'queued_ask')
      .sort((a, b) => a.item.at - b.item.at || cmp(a.id, b.id))
    for (const track of queuedAsks) {
      const ageMs = Math.max(0, wallNow - track.item.at)
      if (ageMs > QUEUE_FRESH_MS) {
        finishedAsks.set(track.id, wallNow)
        track.stage = 'wait'
        continue
      }
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      if (!online(from) || !online(to)) {
        // Cross-deck filtered view: show clean single-sided tag without walking.
        continue
      }
      if (!canLock(from) || !canLock(to)) {
        track.wasQueued = true
        continue
      }
      const found = director.visitSpot?.(to.base, from, cameraYaw)
      if (!found) {
        finishedAsks.set(track.id, wallNow)
        track.stage = 'wait'
        continue
      }
      locks.set(from.p.id, track.id)
      locks.set(to.p.id, track.id)
      track.stage = 'ask_walk'
      track.slot = found.slot
      track.start = now
      track.startWallAge = ageMs
      track.arrived = 0
      from.partner = null
      from.until = 0
      from.conversation = { kind: 'ask', example: false, peer: to, gathered: false, speak: false }
      to.conversation = { kind: 'ask', example: false, peer: from, gathered: false, speak: false }
      from.pin.dataset.discussion = 'ask'
      from.pin.dataset.speaker = 'yes'
      to.pin.dataset.discussion = 'ask'
      to.pin.dataset.speaker = 'no'
      director.send(from, found.slot, false)
      if (to.at !== to.base || to.next || to.to) director.send(to, to.base, false)
    }

    // 7. Initialize pure chat pairs.
    for (const track of tracks.values()) {
      if (track.stage !== 'pair_init' || now < track.retryAt) continue
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      if (!canLock(from) || !canLock(to)) continue
      const members = [from, to]
      const slots = huddleSlots(view, members, director.holders)
      if (!slots) { track.retryAt = now + 1; continue }
      if (!director.send(from, slots[0], false)) continue
      if (!director.send(to, slots[1], false)) {
        sendBack(from, now)
        continue
      }
      Object.assign(track, { members, assignment: slots, physical: true, stage: 'pair', start: now })
      for (const a of members) {
        locks.set(a.p.id, track.id)
        a.partner = null
        a.until = 0
        a.duty = false
        a.conversation = { kind: 'pair', example: false, gathered: false }
        a.pin.dataset.discussion = 'pair'
      }
    }

    // 8. Clear per-frame ephemeral cues before ticking tracks.
    for (const a of roster) {
      a.awaitingReply = false
      a.mailCue = null
    }

    // 9. Advance every active track.
    for (const [id, track] of [...tracks]) {
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      const ageMs = Math.max(0, wallNow - track.item.at)

      if (track.stage === 'ask_walk' || track.stage === 'ask_talk') {
        if (!online(from) || !online(to)) {
          teardownTrack(track, now, view.still)
          track.stage = 'wait'
          continue
        }
        // After a layout resize, slot is cleared and needs re-acquisition on the new plan.
        if (!track.slot) {
          const found = director.visitSpot?.(to.base, from, cameraYaw)
          if (found) {
            track.slot = found.slot
            director.send(from, track.slot, false)
          } else {
            teardownTrack(track, now, view.still)
            finishedAsks.set(id, wallNow)
            track.stage = 'wait'
            continue
          }
        }
        if ((from.next ?? from.to ?? from.at) !== track.slot) {
          director.send(from, track.slot, false)
        }
        if (to.at !== to.base && !to.next && !to.to) director.send(to, to.base, false)
        const arrived = from.at === track.slot && from.phase === 'settled' && !from.next
        if (arrived && !track.arrived) {
          track.arrived = now
          track.stage = 'ask_talk'
        }
        const gathered = !!track.arrived
        from.conversation = { kind: 'ask', example: false, peer: to, gathered, speak: gathered }
        to.conversation = { kind: 'ask', example: false, peer: from, gathered, speak: false }
        from.pin.dataset.speaker = gathered ? 'yes' : 'no'
        to.pin.dataset.speaker = 'no'

        const elapsed = now - track.start
        const talkElapsed = track.arrived ? now - track.arrived : 0
        const clockJumped = ageMs - (track.startWallAge + elapsed * 1000) > 3_500
        const done =
          (track.arrived && talkElapsed >= ASK_TALK_SECONDS) ||
          elapsed >= ASK_MAX_SECONDS ||
          (clockJumped && ageMs > TALK_WINDOWS.askVisitMs) ||
          (!track.wasQueued && ageMs >= 28_000)

        if (done) {
          finishedAsks.set(id, wallNow)
          unlockTrack(track)
          clearActorTalk(from)
          clearActorTalk(to)
          sendBack(from, now, view.still)
          track.slot = null
          track.returning = from.p.id
          track.stage = 'wait'
          from.awaitingReply = true
          to.awaitingReply = true
        }
      } else if (track.stage === 'wait' || track.stage === 'queued_ask') {
        if (online(from)) from.awaitingReply = true
        if (online(to)) to.awaitingReply = true
        if (track.returning) {
          const r = byId.get(track.returning)
          if (!r || (r.at === r.base && r.phase === 'settled' && !r.next)) track.returning = null
        }
      } else if (track.stage === 'reply_walk') {
        if (!online(from) || !online(to)) {
          teardownTrack(track, now, view.still)
          finishedOneshot.set(id, wallNow)
          tracks.delete(id)
          continue
        }
        if (!track.slot) {
          const found = director.visitSpot?.(to.base, from, cameraYaw)
          if (found) {
            track.slot = found.slot
            director.send(from, track.slot, false)
          } else {
            teardownTrack(track, now, view.still)
            track.stage = 'reply_note'
            track.envelope = borrowEnvelope('reply')
            continue
          }
        }
        if ((from.next ?? from.to ?? from.at) !== track.slot) {
          director.send(from, track.slot, false)
        }
        const arrived = from.at === track.slot && from.phase === 'settled' && !from.next
        if (arrived && !track.arrived) track.arrived = now
        const gathered = !!track.arrived
        from.conversation = { kind: 'reply', example: false, peer: to, gathered, speak: gathered }
        to.conversation = { kind: 'reply', example: false, peer: from, gathered, speak: false }
        from.pin.dataset.speaker = gathered ? 'yes' : 'no'
        to.pin.dataset.speaker = 'no'

        const elapsed = now - track.start
        if (elapsed >= REPLY_SECONDS || ageMs > TALK_WINDOWS.replyShowMs) {
          teardownTrack(track, now, view.still)
          finishedOneshot.set(id, wallNow)
          tracks.delete(id)
        }
      } else if (track.stage === 'reply_note') {
        const elapsed = now - track.start
        const u = clamp(elapsed / REPLY_FLIGHT_SECONDS, 0, 1)
        if (u < 1 && online(from) && online(to)) {
          if (!locks.has(from.p.id)) from.mailCue = { role: 'send', peer: to, u }
          if (!locks.has(to.p.id)) to.mailCue = { role: 'catch', peer: from, u }
        } else if (track.envelope) {
          releaseEnvelope(track.envelope)
          track.envelope = null
        }
        if (elapsed >= REPLY_SECONDS || ageMs > TALK_WINDOWS.replyShowMs) {
          teardownTrack(track, now, view.still)
          finishedOneshot.set(id, wallNow)
          tracks.delete(id)
        }
      } else if (track.stage === 'handoff_fly') {
        const elapsed = now - track.start
        const u = clamp(elapsed / HANDOFF_SECONDS, 0, 1)
        if (online(from) && online(to)) {
          if (!locks.has(from.p.id)) from.mailCue = { role: 'send', peer: to, u }
          if (!locks.has(to.p.id)) to.mailCue = { role: 'catch', peer: from, u }
        }
        if (elapsed >= HANDOFF_SECONDS || ageMs > TALK_WINDOWS.handoffShowMs) {
          teardownTrack(track, now, view.still)
          finishedOneshot.set(id, wallNow)
          tracks.delete(id)
        }
      } else if (track.stage === 'table') {
        const members = track.item.ids.map((mid) => byId.get(mid)).filter(online).slice(0, 6)
        if (members.length < (track.item.room ? 2 : 3)) {
          teardownTrack(track, now, view.still)
          tracks.delete(id)
          continue
        }
        if (
          members.length !== track.members.length ||
          members.some((a) => !track.members.includes(a))
        ) {
          seatTable(track, members, now)
        }
        if (track.physical) track.opened = atTable(track)
        settleDiscussion(track, track.opened || !track.physical, now)
        const cur = track.members.findIndex((a) => a.p.id === track.item.speaker)
        track.members.forEach((a, i) => {
          const v = a.conversation
          if (!v) return
          v.peer = track.members[i === cur || cur < 0 ? (i + 1) % track.members.length : cur]
          v.gathered = track.opened || !track.physical
          v.speak = v.gathered && i === cur
          const active = v.speak ? 'yes' : 'no'
          if (a.pin.dataset.speaker !== active) a.pin.dataset.speaker = active
        })
      } else if (track.stage === 'pair') {
        if (!online(from) || !online(to)) {
          teardownTrack(track, now, view.still)
          tracks.delete(id)
          continue
        }
        const gathered = track.members.every((a,i) =>
          a.at === track.assignment[i] && a.phase === 'settled' && !a.next)
        settleDiscussion(track, gathered, now)
        track.members.forEach((a,i) => {
          const speak = gathered && track.item.speaker === a.p.id
          const cue = a.conversation
          cue.peer = track.members[1-i]
          cue.gathered = gathered
          cue.speak = speak
          const active = speak ? 'yes' : 'no'
          if (a.pin.dataset.speaker !== active) a.pin.dataset.speaker = active
        })
      }
    }

    // 10. Update #bay-live summary pill & dataset attributes (only on change).
    updateLiveSummary(wallNow)
    scheduleStillTimer(wallNow)
  }

  function effectivePhase(track) {
    if (track.item.kind === 'question') {
      if (track.stage === 'ask_walk' || track.stage === 'ask_talk') return 'ask'
      return 'wait'
    }
    return null
  }

  function updateLiveSummary() {
    if (!tracks.size) {
      if (!liveDot.hidden) liveDot.hidden = true
      lastLiveText = ''
      delete canvas.dataset.dialogue
      delete canvas.dataset.talks
      return
    }
    const lang = langOf()
    const list = [...tracks.values()]
    const parts = list.slice(0, 2).map((tr) => describeInteraction(tr.item, nameOf, lang, effectivePhase(tr)).line)
    let text = parts.join(' · ')
    if (list.length > 2) text += lang === 'en' ? ` +${list.length - 2}` : ` 等 ${list.length} 组`
    if (lastLiveText !== text) {
      liveDot.textContent = lastLiveText = text
    }
    if (liveDot.hidden) liveDot.hidden = false
    const primary = list[0]
    const kindTag = primary.item.kind === 'question' ? effectivePhase(primary) : primary.item.kind
    if (canvas.dataset.dialogue !== kindTag) canvas.dataset.dialogue = kindTag
    const countStr = String(list.length)
    if (canvas.dataset.talks !== countStr) canvas.dataset.talks = countStr
  }

  // Leave time for the last turn of a chair and a change of speaker. Keep
  // the reservations after motion stops, until the next header or expiry.
  function settleDiscussion(track, gathered, now) {
    if (!gathered) track.restAt = 0
    else if (!track.restAt || track.lastAt !== track.item.at) track.restAt = now + 1.25
    track.lastAt = track.item.at
  }

  function scheduleStillTimer(wallNow) {
    if (!tracks.size || isAnimating(true)) {
      if (stillTimer) clearTimeout(stillTimer)
      stillTimer = 0
      return
    }
    let soonest = Infinity
    for (const tr of tracks.values()) {
      const it = tr.item
      if (it.kind === 'reply') soonest = Math.min(soonest, it.at + TALK_WINDOWS.replyShowMs)
      else if (it.kind === 'handoff') soonest = Math.min(soonest, it.at + TALK_WINDOWS.handoffShowMs)
      else if (it.kind === 'question') soonest = Math.min(soonest, it.at + TALK_WINDOWS.questionMs)
      else soonest = Math.min(soonest, it.at + WINDOWS.idleMs)
    }
    if (!Number.isFinite(soonest) || stillTimer && wakeAt === soonest) return
    clearTimeout(stillTimer)
    wakeAt = soonest
    const delay = Math.max(50, soonest - wallNow + 40)
    stillTimer = setTimeout(() => {
      stillTimer = 0
      request()
    }, delay)
  }

  function update(now, list, layout, d, cameraYaw = 0) {
    lastT = now
    director = d
    view = layout
    roster = list
    if (example) {
      hideOverlays()
      if (castChanged()) return cancelDemo()
      const elapsed = now - example.since
      if (example.step === 'note' && elapsed > 3.01) goto('pair', now)
      else if (example.step === 'pair' && elapsed > 4.57) goto('walk', now)
      else if (
        example.step === 'walk' &&
        (!demoSession.physical || atTable(demoSession) || elapsed > 18)
      ) {
        goto('table', now)
      } else if (example.step === 'table' && elapsed > 7.08) return stop(false)
      if (!demoSession) return
      const { members, kind, start: s0, physical } = demoSession
      const since = now - (demoSession.landed || s0)
      const cur = Math.floor(since / 1.44) % members.length
      members.forEach((a, i) => {
        const v = a.conversation
        if (!v) return
        v.peer = members[i === cur ? (i + 1) % members.length : cur]
        v.gathered = kind !== 'table' || demoOpened || !physical
        v.speak = v.gathered && (kind === 'note' ? i === (since > 1.7 ? 1 : 0) : i === cur)
        const active = v.speak ? 'yes' : 'no'
        if (a.pin.dataset.speaker !== active) a.pin.dataset.speaker = active
      })
      return
    }
    reconcileLive(now, cameraYaw)
  }

  function props(t, camera, viewScale = 36) {
    if (example) {
      if (demoLetter) {
        if (demoSession?.kind === 'note') {
          demoLetter.draw(...demoSession.members.slice(0, 2), clamp((t - demoSession.start) / 2.9, 0, 1), camera, viewScale)
        } else {
          demoLetter.hide()
        }
      }
      return
    }
    if (demoLetter) demoLetter.hide()
    const byId = new Map(roster.map((a) => [a.p.id, a]))
    for (const track of tracks.values()) {
      if (!track.envelope) continue
      const from = byId.get(track.item.from)
      const to = byId.get(track.item.to)
      const span = track.stage === 'reply_note' ? REPLY_FLIGHT_SECONDS : HANDOFF_SECONDS
      const u = clamp((t - track.start) / span, 0, 1)
      track.envelope.fx.draw(from, to, u, camera, viewScale)
    }
  }

  // Called once per frame right after stage.mjs label(), using already-projected coordinates
  // and already-placed occupied boxes (including all 待确认 badges). Zero DOM layout reads!
  function overlay(project, w, h, scale, occupied, faces) {
    if (example || !tracks.size || !w || !h) {
      hideOverlays()
      return
    }
    const byId = new Map(roster.map((a) => [a.p.id, a]))
    const lang = langOf()
    const compact = w <= 540 || scale < 24
    let linkIdx = 0
    let tagIdx = 0

    // Track pair multiplicity to separate curves sharing endpoints.
    const endpointCounts = new Map()
    const bump = (id) => {
      const n = endpointCounts.get(id) ?? 0
      endpointCounts.set(id, n + 1)
      return n
    }

    for (const track of tracks.values()) {
      const { item, stage } = track
      if (stage === 'table' || stage === 'static_table' || stage === 'pair' || stage === 'static_pair') continue

      const from = byId.get(item.from)
      const to = byId.get(item.to)
      const hasFrom = online(from) && from.sx !== undefined && !from.away
      const hasTo = online(to) && to.sx !== undefined && !to.away
      if (!hasFrom && !hasTo) continue

      const phase = effectivePhase(track)
      const { tag } = describeInteraction(item, nameOf, lang, phase)
      const tone =
        item.kind === 'question'
          ? phase === 'ask'
            ? 'ask'
            : 'wait'
          : item.kind === 'reply'
            ? 'reply'
            : 'handoff'

      const showLine =
        hasFrom &&
        hasTo &&
        (stage === 'wait' ||
          stage === 'queued_ask' ||
          stage === 'static_reply' ||
          stage === 'reply_note' ||
          stage === 'static_handoff' ||
          stage === 'handoff_fly')

      let midX = 0
      let midY = 0
      let hasCurve = false

      if (showLine) {
        const ax = from.sx
        const ay = from.sy + (from.foot - from.sy) * 0.32
        const bx = to.sx
        const by = to.sy + (to.foot - to.sy) * 0.32
        const dx = bx - ax
        const dy = by - ay
        const dist = Math.hypot(dx, dy)
        if (dist > 14) {
          hasCurve = true
          const fan = Math.max(bump(item.from), bump(item.to))
          const sign = fan % 2 === 0 ? 1 : -1
          const lift = Math.min(62, Math.max(20, dist * 0.19)) + Math.floor(fan / 2) * 16
          const cx = (ax + bx) * 0.5 + (Math.abs(dx) < 36 ? sign * (22 + fan * 10) : 0)
          const cy = Math.min(ay, by) - lift
          // Point on quadratic Bezier at t = 0.5
          midX = 0.25 * ax + 0.5 * cx + 0.25 * bx
          midY = 0.25 * ay + 0.5 * cy + 0.25 * by

          const slot = borrowLink(linkIdx++)
          const rAx = ax.toFixed(1)
          const rAy = ay.toFixed(1)
          const rCx = cx.toFixed(1)
          const rCy = cy.toFixed(1)
          const rBx = bx.toFixed(1)
          const rBy = by.toFixed(1)
          const key = `${tone}|${rAx},${rAy},${rCx},${rCy},${rBx},${rBy}`
          if (slot.g.style.display !== '') slot.g.style.display = ''
          if (slot.g.dataset.kind !== tone) slot.g.dataset.kind = tone
          if (slot.key !== key) {
            slot.key = key
            const d = `M${rAx},${rAy} Q${rCx},${rCy} ${rBx},${rBy}`
            slot.halo.setAttribute('d', d)
            slot.line.setAttribute('d', d)
            slot.dot.setAttribute('cx', rAx)
            slot.dot.setAttribute('cy', rAy)
            // Small arrowhead pointing into target along tangent at t = 1 (bx - cx, by - cy)
            const ang = Math.atan2(by - cy, bx - cx)
            const len = compact ? 5.5 : 7
            const spread = 0.48
            const x1 = (bx - Math.cos(ang - spread) * len).toFixed(1)
            const y1 = (by - Math.sin(ang - spread) * len).toFixed(1)
            const x2 = (bx - Math.cos(ang + spread) * len).toFixed(1)
            const y2 = (by - Math.sin(ang + spread) * len).toFixed(1)
            slot.arrow.setAttribute('d', `M${x1},${y1} L${rBx},${rBy} L${x2},${y2}`)
          }
        }
      }

      // Compute preferred tag anchor candidates without overlapping 待确认 or faces.
      const { width: tw, height: th } = estimateTagSize(tag, compact, w >= 1200)
      const headClear = (actor) => {
        const base = actor.sy - th * 0.5 - 10
        if (actor.plateSlot === 'head' && Number.isFinite(actor.plateY)) {
          return Math.min(base, actor.plateY - th * 0.5 - 6)
        }
        return base
      }
      const candidates = []
      if (tone === 'ask' && hasFrom) {
        const ax = from.sx
        const ay = headClear(from)
        candidates.push([ax, ay], [ax + 30, ay - 4], [ax - 30, ay - 4], [ax, ay - th - 6])
        if (hasTo) candidates.push([(from.sx + to.sx) * 0.5, Math.min(headClear(from), headClear(to)) - 4])
      } else if (tone === 'wait') {
        if (hasCurve) {
          const ax = from.sx
          const ay = from.sy + (from.foot - from.sy) * 0.32
          const bx = to.sx
          const by = to.sy + (to.foot - to.sy) * 0.32
          candidates.push(
            [midX, midY - th * 0.65],
            [midX, midY + th * 0.85],
            [ax * 0.62 + bx * 0.38, Math.min(ay, by) - 20],
            [ax * 0.38 + bx * 0.62, Math.min(ay, by) - 20],
          )
        }
        const anchor = hasFrom ? from : to
        candidates.push([anchor.sx, headClear(anchor)], [anchor.sx + 30, headClear(anchor)])
      } else if (tone === 'reply') {
        const anchor = stage === 'reply_walk' && hasFrom ? from : hasTo ? to : from
        const ax = anchor.sx
        const ay = headClear(anchor)
        candidates.push([ax, ay], [ax + 30, ay - 4], [ax - 30, ay - 4])
        if (hasCurve) candidates.push([midX, midY - th * 0.65])
      } else {
        // handoff: place tag above receiver/sender so the mid-air 3D envelope arc stays unobstructed.
        const anchor = hasTo ? to : from
        const ay = headClear(anchor)
        candidates.push(
          [anchor.sx, ay - 4],
          [anchor.sx - 30, ay - 4],
          [anchor.sx + 30, ay - 4],
        )
        if (hasFrom && hasTo) candidates.push([from.sx, headClear(from) - 4])
      }

      const [px, py] = placeTalkTag(candidates, tw, th, occupied, faces, w, h)
      const slot = borrowTag(tagIdx++)
      if (slot.el.hidden) slot.el.hidden = false
      if (slot.text !== tag) slot.el.textContent = slot.text = tag
      if (slot.tone !== tone) slot.el.dataset.kind = slot.tone = tone
      const trStr = `translate(${Math.round(px)}px,${Math.round(py)}px) translate(-50%,-50%)`
      if (slot.transform !== trStr) slot.el.style.transform = slot.transform = trStr
    }

    for (let i = linkIdx; i < linkPool.length; i++) {
      if (linkPool[i].g.style.display !== 'none') linkPool[i].g.style.display = 'none'
    }
    for (let i = tagIdx; i < tagPool.length; i++) {
      if (!tagPool[i].el.hidden) tagPool[i].el.hidden = true
    }
  }

  function isAnimating(motionOnly = false) {
    if (example) return true
    if (view?.still) return false
    for (const tr of tracks.values()) {
      if (
        tr.stage === 'ask_walk' ||
        tr.stage === 'ask_talk' ||
        tr.stage === 'reply_walk' ||
        tr.stage === 'reply_note' ||
        tr.stage === 'handoff_fly' ||
        ((tr.stage === 'table' || tr.stage === 'pair') && (!motionOnly || !tr.restAt || lastT < tr.restAt)) ||
        tr.returning
      ) {
        return true
      }
    }
    return false
  }

  function reset() {
    if (example) stop(true)
    else clearAllLive(true)
  }

  return {
    start,
    canStart(people) {
      return enough([...buildEligibleRoster(people).values()].filter(p => p.kind === 'bot').length)
    },
    stop,
    update,
    props,
    overlay,
    next,
    reseat(layout, nextDirector) {
      if (demoSession?.physical) {
        demoSession.assignment = demoSession.assignment.map(
          (s) => layout.plan.meeting[view.plan.meeting.indexOf(s)],
        )
        demoSession.members.forEach((a, i) => {
          nextDirector.settle(a, demoSession.assignment[i])
          a.riding = false
          a.conversation.gathered = true
        })
      }
      for (const tr of tracks.values()) {
        if (tr.stage === 'table' && tr.physical) {
          tr.assignment = tr.assignment.map((s) => layout.plan.meeting[view.plan.meeting.indexOf(s)])
          tr.members.forEach((a, i) => {
            if (!tr.assignment[i]) return
            nextDirector.settle(a, tr.assignment[i])
            a.riding = false
            if (a.conversation) a.conversation.gathered = true
          })
        } else if (tr.stage === 'pair') {
          unlockTrack(tr)
          tr.members.forEach(clearActorTalk)
          tracks.delete(tr.id)
        } else if (tr.slot) {
          // Clear desk-side slot from old layout; next update() assigns a fresh one on the new plan.
          tr.slot = null
        }
      }
      view = layout
      director = nextDirector
    },
    get preview() {
      return !!example
    },
    get meeting() {
      if (example) return demoOpened
      for (const tr of tracks.values()) if (tr.stage === 'table' && tr.opened) return true
      return false
    },
    get count() {
      if (example) return demoOpened ? demoSession?.members.length : 0
      for (const tr of tracks.values()) if (tr.stage === 'table' && tr.opened) return tr.members.length
      return 0
    },
    get active() {
      return isAnimating()
    },
    get moving() {
      return isAnimating(true)
    },
    get hasLive() {
      return tracks.size > 0
    },
    get usesTable() {
      if (example) return !!demoSession?.physical
      for (const tr of tracks.values()) if (tr.stage === 'table' && tr.physical) return true
      return false
    },
    get snapshot() {
      return [...tracks.values()].map((tr) => ({
        id: tr.id,
        kind: tr.item.kind,
        stage: tr.stage,
        from: tr.item.from,
        to: tr.item.to,
        at: tr.item.at,
      }))
    },
    dismissLive,
    feed(items, members = []) {
      incomingItems = Array.isArray(items) ? items : []
      allMembers = new Map(members.map((p) => [p.id, p]))
    },
    settleStatic() {
      clearTimeout(stillTimer)
      stillTimer = 0
      for (const tr of tracks.values()) settleTrack(tr, lastT)
    },
    reset,
    close() {
      window.removeEventListener('keydown', escape)
      reset()
      demoLetter?.dispose()
      for (const slot of envelopePool) slot.fx.dispose()
      envelopePool.length = 0
      board.remove()
      liveDot.remove()
      linkSvg.remove()
      tagLayer.remove()
    },
  }
}
