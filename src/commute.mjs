import {portraitURL} from './personal.mjs'
import { shorten } from './house.mjs'
import { placePlate } from './nameplates.mjs'
import { Vector3 } from '../assets/vendor/three.mjs'
import { exitOf, floorY, RISE } from './plan.mjs'
import { duty, idleText, places, setPorchFestival, whereabouts } from './whereabouts.mjs'

const home = (name) => name === 'paused' || name === 'sleep' || name === 'tv' || name === 'porch'
const pos = (a) => [a.x, a.y + floorY, a.z]
const spot = new Vector3()
const shift = (node, x, y) => {
  const value = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)'
  if (node.lastPlacement !== value) node.style.transform = node.lastPlacement = value
}
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const point = ([x, y, z]) => ({ x, y: y - floorY, z, floor: 0 })
const officeRoute = (nav, from, to) => (nav.route(from, to) ?? []).map(([x, z, y]) => [x, y + floorY, z])
const node = (tag, css, parent) => {
  const el = document.createElement(tag)
  el.className = css
  parent.append(el)
  return el
}

// Paths use [x,y,z] in world space, including the quay steps and changing tide.
// The office navigator uses [x,z,height above deck] instead.
function route(where, house, stop) {
  if (home(where)) return house.route
  return [stop.anchor.getWorldPosition(spot).toArray(), ...stop.route]
}
function pathFor(a, target, ctx) {
  const { nav } = ctx
  const outside = (where) =>
    where === 'muster' ? [pos(a.slot)] : route(where, a.house, ctx.stops.get(where))
  const points = [pos(a)]
  let start
  if (a.road) {
    // A new job can arrive before the resident reaches the village. Retrace
    // only the traversed segment, never finish the old journey first.
    const { points: p, i, returnIndex } = a.road
    if (i <= returnIndex) points.push(...p.slice(i, returnIndex + 1))
    else points.push(...p.slice(returnIndex, i).reverse())
    start = point(points.at(-1))
  } else if (a.visit) {
    if (a.inside) points[0] = a.house.threshold
    points.push(...outside(a.visit).slice(1))
    start = point(points.at(-1))
  } else {
    start = a.phase === 'settled' ? exitOf(a.at) : { x: a.x, z: a.z, floor: Number(a.y > RISE / 2), y: a.y }
    points.push(pos(start))
  }
  const end = target === 'office' ? [] : outside(target)
  const goal = end.length ? point(end.at(-1)) : exitOf(a.base)
  points.push(...officeRoute(nav, start, goal), pos(goal))
  const returnIndex = points.length - 1
  if (end.length) points.push(...end.slice(0, -1).reverse())
  else points.push(pos(a.base))
  const length = points.slice(1).reduce((sum, p, i) => sum + distance(p, points[i]), 0)
  return {
    points,
    i: 1,
    returnIndex,
    target,
    length,
    speed: length / Math.min(target === 'office' ? 3.4 : 6, Math.max(1.1, length / 5)),
  }
}
function move(a, dt) {
  const r = a.road
  let left = r.speed * dt
  a.distance = 0
  while (r.i < r.points.length) {
    const [x, y, z] = r.points[r.i],
      d = distance(pos(a), r.points[r.i])
    const k = d < 0.001 ? 1 : Math.min(1, left / d)
    if (d > 0.001) a.yaw = Math.atan2(x - a.x, z - a.z)
    a.x += (x - a.x) * k
    a.y += (y - floorY - a.y) * k
    a.z += (z - a.z) * k
    a.distance += d * k
    if (k < 1) return false
    left -= d
    r.i++
  }
  return true
}

export function commutes(pins, find, visit) {
  let ctx,
    assignments = new Map(),
    first = true,
    snap = false,
    nextCheck = 0,
    stayUntil = 0
  const signs = new Map()
  let meeting = null
  const canJoin = (a) =>
    a.p.kind === 'bot' &&
    duty(a.p) === 'idle' &&
    !a.conversation &&
    !a.awaitingReply &&
    !a.mailCue &&
    !a.held &&
    !a.transfer &&
    !a.star &&
    !a.demonstrating
  function gather(done) {
    if (meeting) return false
    meeting = { done, start: 0, ready: false, skip: false }
    return true
  }
  // Pick a continuous free stretch on the deck. Stay clear of furniture and
  // the corner posts even when the number of desks changes.
  function rowSpace(inset) {
    const z = ctx.plan.depth / 2 - inset, edge = ctx.plan.width / 2
    let start = null, best = { left: 0, width: 0, z }
    for (let x = -edge; x <= edge; x += 0.08) {
      if (ctx.nav.hit(x, z, 0)) start = null
      else {
        start ??= x
        if (x - start > best.width) best = { left: start, width: x - start, z }
      }
    }
    return best
  }
  // Everybody hears the bell first. The heads go up together, then the first ones set off.
  const HEAR = 0.42
  function lineup(crew, t) {
    const list = [...crew.values()].filter(canJoin).sort((a, b) => a.x - b.x)
    const front = rowSpace(0.54)
    const capacity = Math.max(9, 1 + Math.floor(front.width / 2.12))
    const twoRows = list.length > capacity
    const count = twoRows ? Math.ceil(list.length / 2) : list.length
    const back = twoRows ? rowSpace(1.48) : null
    const waves = Math.max(1, Math.ceil(list.length / 3))
    for (const [i, a] of list.entries()) {
      const row = Number(i >= count)
      const { left, width, z } = row ? back : front
      const n = row ? list.length - count : count
      const gap = Math.min(2.48, width / Math.max(1, n - 1))
      const x = left + width / 2 + (i % count - (n - 1) * 0.5) * gap
      a.slot = { x, y: 0, z, row, scale: Math.min(twoRows ? 0.72 : 0.9, gap / 1.86) }
      a.listed = true
      a.delay = HEAR + (Math.floor(i / 3) * (4.55 - HEAR)) / waves
      a.duration = (4.55 - HEAR) / waves
      a.sleepy = a.visit === 'sleep'
    }
    let heard = 0
    for (const a of crew.values())
      if (a.p.busy && !a.p.offline && !a.p.unknown && a.p.kind === 'bot') {
        const from = t + 0.18 + (heard++ % 5) * 0.37
        Object.assign(a, {
          cue: { from, until: from + 1.18, sit: 'raise', stand: 'cheer' },
          say: '到！',
          sayFrom: from,
          sayUntil: from + 1.16,
        })
      }
    meeting.start = performance.now()
  }
  function dismiss(people, crew) {
    if (!meeting) return
    if (!meeting.ready) snap = true
    meeting = null
    stayUntil = Date.now() + 120000
    for (const a of crew.values()) {
      a.listed = false
      a.sleepy = false
      a.line = ''
      a.sayUntil = 0
    }
    sync(people, crew)
  }
  function reset(crew) {
    for (const a of crew) {
      if (a.visit || a.road) {
        if (a.base) ctx?.director.settle(a, a.base)
        clear(a)
      }
    }
    for (const s of signs.values()) {
      s.sign.remove()
      s.zzz.remove()
      s.pause?.remove()
    }
    signs.clear()
    ctx = null
    setPorchFestival(null)
    first = true
    if (meeting) Object.assign(meeting, { start: 0, skip: true })
  }
  function clear(a) {
    a.visit = ''
    a.porch = 0
    a.road = null
    a.slot = null
    a.listed = false
    a.inside = false
    a.outside = false
    a.scale = 1
    a.anchor.visible = true
    a.pin.hidden = !a.mesh
    a.anchor.scale.setScalar(1)
    delete a.pin.dataset.visit
    a.dom = {}
  }
  function setup(town, plan, nav, director, theme) {
    setPorchFestival(theme.festival)
    const { walks } = town
    ctx = { town, plan, nav, director, walks, theme, stops: new Map(walks.stops.map((s) => [s.name, s])) }
  }
  function sync(people, crew, instant = false) {
    if (!ctx) return
    const now = Date.now()
    nextCheck = now + 15000
    const previous = assignments
    assignments = whereabouts(people, { now, night: ctx.theme.phase === 'night', previous: assignments, stayUntil })
    snap ||= first || instant
    first = false
    for (const [id, s] of signs)
      if (!crew.has(id)) {
        s.sign.remove()
        s.zzz.remove()
        s.pause?.remove()
        signs.delete(id)
      }
    for (const house of ctx.walks.homes) {
      const a = crew.get(house.id), entry = assignments.get(house.id)
      if (a) {
        a.house = house
        // Town sync clears window overrides on missing data. No new arrival will restore them.
        if (a.inside && entry?.why === 'idle' && entry.where === a.visit && previous.get(house.id)?.why === 'uncertain')
          light(house, a.visit)
      } else light(house, entry?.where)
    }
    for (const [id, entry] of assignments)
      if (previous.get(id)?.where !== entry.where) return true
    return false
  }
  function light(house, where) {
    const value = where === 'tv' ? 'tv' : where === 'sleep' || where === 'paused' ? 'dark' : null
    if (house?.id && (house.override ?? null) !== value) ctx.town.setWindow(house.id, value)
  }
  function settle(a, where) {
    ctx.director.settle(a, a.base)
    a.road = null
    if (where === 'office') clear(a)
    else {
      a.visit = where
      a.inside = home(where) && where !== 'porch'
      a.outside = true
      if (a.inside) a.yaw = a.house.yaw
      if (where === 'muster') {
        Object.assign(a, { x: a.slot.x, y: 0, z: a.slot.z, yaw: 0, line: '', sleepy: false })
        a.pin.dataset.visit = 'muster'
        a.dom.size = null
      }
    }
    light(a.house, where)
  }
  function tick(people, crew, t, dt, still, fireworks = false) {
    if (!ctx) return
    if (Date.now() >= nextCheck || Date.now() < nextCheck - 15000) sync(people, crew)
    if (meeting && !meeting.start) lineup(crew, t)
    const now=Date.now()
    const age = meeting ? (performance.now() - meeting.start) / 1000 : 0
    const finish = meeting && (meeting.skip || still || age >= 4.85 || meeting.ready)
    let count = 0
    for (const a of crew.values()) if (a.road) count++
    for (const a of crew.values()) {
      if (a.p.kind !== 'bot' || !a.house || !a.base || !a.at) continue
      const entry = assignments.get(a.p.id)
      const summoned=a.skill||a.skillReturn>now
      if(a.flashUntil&&now>=a.flashUntil){delete a.flashUntil;light(a.house,a.visit)}
      if (a.listed && !canJoin(a)) a.listed = false
      const joining = meeting && a.listed
      const current = a.road?.target || a.visit || 'office'
      const uncertain = entry?.why === 'uncertain'
      let where = entry?.why === 'paused' ? 'paused' : joining
        ? 'muster'
        : meeting
          ? 'office'
          : summoned || a.conversation || a.awaitingReply || a.mailCue || a.transfer || a.star || a.called || a.held || a.demonstrating || a.five
            ? 'office'
            : (entry?.where ?? 'office')
      // Don't start a queued departure or reverse a recall on missing data.
      if (uncertain && current === 'office' && !snap) where = 'office'
      // At home the door opens onto the existing threshold. Do not interrupt
      // a journey to that door, or override a gathering or a change of duty.
      const watching = fireworks && !meeting && !a.five &&
        (canJoin(a) || (uncertain && current === 'porch' && home(where)))
      if (watching && !home(where)) {
        // Only three town paths run together. Wait for a route to clear
        // instead of invoking the instant recall reserved for real work.
        where = count >= 3 && !a.road && a.visit ? a.visit : 'office'
      }
      if (where !== 'paused' && home(where) && (snap || (home(current) && !a.road))) {
        const step = still || snap ? 1 : dt / 0.86
        a.porch = Math.min(1, Math.max(0, (a.porch || 0) + (watching ? step : -step)))
        if (watching || a.porch) where = 'porch'
      } else a.porch = 0
      if (joining && !a.road && a.visit !== 'muster' && !still)
        a.nodCue = -0.4 * Math.min(1, age / 0.16)
      const due = !joining || finish || age >= a.delay
      if (due && (current !== where || (a.road && (snap || still || finish)))) {
        if (
          finish ||
          snap ||
          still ||
          entry?.why === 'paused' ||
          entry?.why === 'absent' ||
          entry?.why === 'hold' ||
          entry?.why === 'helpers' ||
          (entry?.why === 'review' && !summoned) ||
          (home(where) && home(a.visit) && !a.road) ||
          a.conversation ||
          a.awaitingReply ||
          a.mailCue ||
          a.transfer ||
          a.demonstrating
        ) {
          if (a.road) count--
          settle(a, where)
        } else if (count < 3 || a.road) {
          const road = pathFor(a, where, ctx),
            [x, y, z] = road.points[0]
          if (!a.road) count++
          if (joining) road.speed = road.length / Math.max(0.38, a.duration - (a.sleepy ? 0.28 : 0))
          ctx.director.settle(a, a.base)
          Object.assign(a, {
            x,
            y: y - floorY,
            z,
            road,
            inside: false,
            outside: true,
            visit: where === 'office' ? '' : where,
            partner: null,
            trip: 0,
            until: 0,
            duty: false,
            riding: false,
            line: '',
            note: '',
            channel: '',
          })
          if (where === 'office') delete a.pin.dataset.visit
          if (joining && a.sleepy) {
            a.line = '嗯？'
            a.yaw = a.house.yaw
          }
          light(a.house, null)
        } else if (where === 'office' && a.visit !== 'muster') settle(a, where)
      }
      const waking = joining && a.sleepy && a.road && age < a.delay + 0.28
      if (a.road && !waking) {
        a.line = ''
        const step = joining ? Math.max(0, age - Math.max(a.delay + (a.sleepy ? 0.28 : 0), a.road.prev ?? 0)) : dt
        a.road.prev = age
        if (move(a, step)) {
          settle(a, a.road.target)
          count--
        }
      }
      if (a.outside) pose(a, t, dt, waking, age)
      const sign = signs.get(a.p.id)
      if (a.visit || sign) mark(a, sign)
    }
    snap = false
    if (meeting && !meeting.ready && (meeting.skip || still || age >= 5.35)) {
      meeting.ready = true
      meeting.done()
    }
  }
  function pose(a, t, dt, waking, age) {
    const stop = ctx.stops.get(a.visit)
    if (stop && !a.road) {
      const { x, y, z } = stop.anchor.getWorldPosition(spot)
      Object.assign(a, { x, y: y - floorY, z, yaw: stop.yaw })
      if (a.visit === 'gangway') {
        const door = ctx.walks.shared.at(-1)
        a.x += (door[0] - x) * 0.44
        a.z += (door[2] - z) * 0.44
      }
    }
    const lined = a.visit === 'muster' && !a.road
    const porch = a.visit === 'porch' && !a.road
    if (porch) {
      const { threshold, yaw } = a.house
      const d = (1 - a.porch) * 0.94
      Object.assign(a, point(threshold))
      a.x -= d * Math.sin(yaw)
      a.z -= d * Math.cos(yaw)
      a.yaw = yaw + (a.x > 0 ? -0.69 : 0.69) * a.porch
    }
    a.pose = waking
      ? 'rubEyes'
      : lined && age < 5.45
        ? 'cheer'
        : a.road
          ? 'stand'
          : a.visit === 'cafeSeat'
            ? 'standSip'
            : a.visit === 'fishingSpot'
              ? 'lean'
              : 'stand'
    const walking = (a.road && !waking) || (porch && a.porch < 1)
    if (porch && !walking) a.pose = 'point'
    a.state = walking ? 'walking' : 'standing'
    a.pin.hidden = a.inside || !a.mesh
    a.anchor.visible = !a.inside && !a.away
    a.grow = 1
    if (a.inside) {
      Object.assign(a, point(a.house.window))
      return
    }
    if (!a.mesh) return
    a.scale = lined ? a.slot.scale : a.road?.target === 'office' ? 0.88 : ctx.plan.narrow ? 0.77 : 0.74
    a.anchor.scale.setScalar(a.scale)
    a.anchor.position.set(a.x, a.y + floorY, a.z)
    a.anchor.rotation.y = a.yaw
    a.mesh.body.scale.setScalar(1)
    a.blob.visible = true
    if (!a.away)
      a.mesh.tick(t + a.seed, dt, {
        pose: a.pose,
        walk: walking ? 1 : 0,
        distance: walking ? Math.min(0.2, porch ? dt * 0.94 / 0.86 : a.distance) : 0,
        nod: waking ? 0.17 * Math.sin(20 * t) : porch ? -0.32 : a.nodCue || 0,
        leap: lined && age < 5.25 ? 0.12 * Math.max(0, Math.sin(t * 9 + a.seed)) : 0,
        prop: !a.road && a.visit === 'cafeSeat' ? 'cup' : '',
        look: 0.13 * Math.sin(t + a.seed),
        rush: !!a.road,
      })
  }
  function mark(a, s) {
    if (!s && !places[a.visit]) return
    if (!s) {
      const sign = node('button', 'desk-away', pins),
        note = node('span', 'desk-note', sign),
        portrait = node('img', '', note)
      const name = node('span', 'desk-name', note),
        text = node('span', 'desk-place', note)
      portrait.alt = ''
      const zzz = node('span', 'roof-nap', pins)
      zzz.textContent = 'Zᶻᶻ'
      zzz.setAttribute('aria-hidden', 'true')
      s = { sign, portrait, name, text, zzz }
      sign.onclick = () => find(a.p.id)
      signs.set(a.p.id, s)
    }
    const label = places[a.visit]
    if (s.pause && a.visit !== 'paused') {
      s.pause.remove()
      s.pause = null
    }
    if (!label) {
      if (!s.sign.hidden) {
        s.sign.hidden = true
        s.zzz.hidden = true
      }
      return
    }
    if (s.visit === a.visit && s.label === label && s.person === a.p && s.inside === a.inside && !s.sign.hidden) return
    s.visit = a.visit
    s.label = label
    s.person = a.p
    s.inside = a.inside
    const key = [a.visit, label, a.p.name, a.p.model.id, a.inside].join()
    if (s.key === key && !s.sign.hidden) return
    s.key = key
    s.plate = null
    s.sign.hidden = false
    if (a.visit === 'paused') {
      s.pause ??= node('button', 'pause-plate', pins)
      s.pause.textContent = label
      s.pause.title = a.p.name + ' · ' + s.pause.textContent
      s.pause.onclick = () => visit(a.house, s.pause)
    }
    a.pin.dataset.visit = a.visit
    s.sign.setAttribute('aria-label', [a.p.name, label, idleText(a.p)].filter(Boolean).join(' · '))
    s.portrait.src = portraitURL(a.p.model)
    const moon = ctx.theme.dark && a.visit === 'sleep'
    s.name.textContent = shorten(a.p.name) + ' ·'
    s.sign.classList.toggle('moon', moon)
    s.text.textContent = label
    s.zzz.hidden = !(a.inside && a.visit === 'sleep')
  }
  function labels(crew, project, still, occupied, faces, w, h, scale, quiet) {
    pins.classList.toggle('quiet-desks', quiet)
    for (const [id, s] of signs) {
      const a = crew.get(id)
      if (!a || s.sign.hidden) continue
      const { x, y, z } = a.base
      const [sx, sy] = project(x, floorY + y + 1.14, z)
      // Invisible targets stay with the chair. Only visible notices use free label space.
      if (quiet) {
        shift(s.sign, sx, sy)
      } else {
        if (!s.plate || s.viewport !== innerWidth) {
          s.viewport = innerWidth
          s.plate = s.sign.getBoundingClientRect()
        }
        const [cx, top] = placePlate({tagX:sx,tagY:sy,sy,center:sx,plate:s.plate},occupied,faces,w,h,scale,-s.plate.height/2)
        shift(s.sign, cx, top + s.plate.height / 2)
      }
      if (s.pause) shift(s.pause, ...project(...a.house.threshold))
      if (!s.zzz.hidden) {
        const b = a.house.bounds
        const [x, y] = a.house.badgeTip ? project(...a.house.badgeTip) : project((b.min.x + b.max.x) / 2, b.max.y - 0.22, (b.min.z + b.max.z) / 2)
        const behind = x > innerWidth / 2 - 150 && x < innerWidth / 2 + 150 && y < (innerWidth < 700 ? 101 : 60)
        const top = behind ? Math.min(project(...a.house.window)[1] - 6, y + 14) : y
        shift(s.zzz, x, top)
        s.zzz.style.visibility = behind && y + 14 < (innerWidth < 700 ? 99 : 58) ? 'hidden' : ''
        s.zzz.toggleAttribute('data-out', still || !!s.zzz.style.visibility || x < -18 || x > w + 18 || top < -12 || top > h + 12)
      }
    }
  }
  return {
    setup,
    flash(a, animate){
      // A short task can both start and finish between polls. Keep the
      // resident at home even though the reported idle clock has restarted.
      const entry=assignments.get(a.p.id)
      if(!entry||!a.inside||duty(a.p)!=='idle')return
      entry.where=a.visit
      entry.resting=true
      if(animate&&ctx?.town.setWindow(a.p.id,'window'))a.flashUntil=Date.now()+550
    },
    sync,
    get nextVisit() {
      // Keep the ordinary 15 s clock only while a resident can change destination.
      if (ctx && !meeting) for (const entry of assignments.values())
        if (entry.age != null && entry.where !== 'sleep') return nextCheck
      return 0
    },
    tick,
    reset,
    labels,
    gather,
    dismiss,
    skip() {
      if (meeting) meeting.skip = true
    },
    get calling() {
      return meeting && !meeting.ready
    },
    get active() {
      return !!meeting
    },
  }
}
