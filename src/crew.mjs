// Who sits where, when somebody gets up, and how they travel. A walk cycle only
// ever runs on ground actually covered, so nobody can march on the spot.
import * as T from '../assets/vendor/three.mjs'
import { group } from './geometry.mjs'
import { shadow } from './room.mjs'
import { model } from './models.mjs'
import { GAMES, ODDITIES } from './screens.mjs'
import { RISE, floorY, exitOf, fitChair, SPACE } from './plan.mjs'

const PACE = 2.3
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, m) => Math.max(-m, Math.min(m, v))
const ease = (k) => k * k * (3 - 2 * k)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const mix = (a, b, k) => a + (b - a) * k
const sits = (s) => s.kind === 'desk' || s.kind === 'table' || s.kind === 'sofa'

export function person(scene, manifest, p, done, prepare) {
  const anchor = group(scene)
  anchor.rotation.order = 'YXZ'
  const blob = shadow(anchor, 0, 0.012, 0, 1.6, 1.3, 0.5)
  blob.visible = false
  const a = {
    p,
    anchor,
    blob,
    at: null,
    to: null,
    next: null,
    phase: 'settled',
    k: 0,
    x: 0,
    z: 0,
    y: 0,
    yaw: 0,
    walk: 0,
    look: 0,
    until: 0,
    partner: null,
    trip: 0,
    mood: null,
    boss: 0,
    party: 0,
    say: '',
    sayUntil: 0,
    groove: 0,
    // Perks that move somebody: a turn in the light, reading a letter, the way home.
    star: null,
    cue: null,
    held: false,
    called: false, // The New Year audience owns this flag while watching.
    errand: false,
    // Somebody looks at them, and the touch of hands before a helper goes home.
    glance: null,
    five: null,
    note: '',
    seed: Math.random() * 40,
    grow: 0,
    height: 3,
    mesh: null,
  }
  // A costume changes this person's mesh, not their chair, walking
  // trajectory, conversation, or stable identity. Superseded loads are disposable.
  let outfit=0
  a.dress=(spec,prepared)=>{
    const ticket=++outfit
    a.load=(prepared ? Promise.resolve(prepared) : model(spec,manifest)).then(async mesh=>{
      if(a.dead||ticket!==outfit)return mesh.dispose()
      // A failed download can still supply the first figure, but should never
      // replace an already dressed member with a generic placeholder.
      if (a.mesh?.file && spec.file && !mesh.file) return mesh.dispose()
      if (!prepared && a.mesh && prepare) {
        try { await prepare(mesh.body) }
        catch { return mesh.dispose() }
        if (a.dead || ticket !== outfit) return mesh.dispose()
      }
      const previous = a.mesh
      anchor.add(mesh.body)
      a.mesh = mesh
      previous?.dispose()
      done(a)
    })
  }
  a.dress(p.model)
  a.dispose = () => {
    a.dead = true
    clearTimeout(a.receiptTimer)
    clearTimeout(a.pin?.rung)
    a.mesh?.dispose()
    anchor.removeFromParent()
  }
  return a
}

export function director(office, plan, nav, lines) {
  const seats = [...plan.desks, ...plan.meeting]
  const chairYaw = seats.map((s) => s.yaw)
  const holders = new Map()
  let outing = 2,
    recent = []
  const peeking = new Set(),
    guests = new Set()
  const indexOf = (s) => seats.indexOf(s)
  const release = (a) => {
    for (const [s, b] of holders)
      if (a === b && s !== a.at && s !== a.to && s !== a.next) holders.delete(s)
  }
  // A meeting can end mid-stride. Only a completed journey keeps a route
  // queued while moving. Explicit resets (offline, still, layout) cancel it.
  function arrive(a) {
    settle(a, a.to, a.next)
  }
  function settle(a, station, queued = null) {
    a.at = station
    a.to = null
    a.next = queued === station ? null : queued
    a.phase = 'settled'
    a.walk = 0
    Object.assign(a, { x: station.chairX ?? station.x, y: station.y, z: station.chairZ ?? station.z, yaw: station.yaw })
    holders.set(station, a)
    release(a)
  }
  function visitors(a) {
    const points = []
    for (const [s, b] of holders) {
      if (b === a || b.outside || b.dead || sits(s) || s.kind === 'door') continue
      if (s === b.at && b.phase === 'walk') continue
      points.push(s)
    }
    return points
  }
  function pathFor(a, from, to) {
    const occupied = visitors(a)
    // A narrow passage can temporarily be closed. Keep the original connected
    // route in that case and yield on approach instead of snapping to the end.
    return nav.route(from, to, occupied) ?? nav.route(from, to)
  }
  function send(a, station, still) {
    if (a.phase === 'settled' && a.at === station && a.next) {
      a.next = null
      release(a)
      return true
    }
    if ((a.next ?? a.to ?? a.at) === station) return true
    const holder = holders.get(station)
    if (holder && holder !== a) return false
    if (!sits(station) && station.kind !== 'door' && visitors(a).some(
      s => s.floor === station.floor && Math.hypot(s.x - station.x, s.z - station.z) < SPACE
    )) return false
    if (still || !a.at) settle(a, station)
    else {
      a.next = station
      holders.set(station, a)
      release(a)
    }
    return true
  }
  function chair(station, yaw) {
    const i = indexOf(station)
    if (i < 0) return
    if (station.kind === 'table') {
      const holder = holders.get(station)
      fitChair(station, holder?.p.model, holder?.phase === 'settled' ? 0 : wrap(yaw - station.yaw))
    }
    chairYaw[i] = yaw
    office.swivel(i, yaw)
  }
  function depart(a) {
    const from = a.at,
      exit = exitOf(from),
      goal = exitOf(a.to)
    a.path = pathFor(a, exit, goal)
    if (!a.path) return arrive(a)
    a.phase = 'walk'
    a.speed = 0
  }
  // Called home, or to the chart table, on the way somewhere else: turn on the spot
  // instead of finishing that trip and sitting down first. The lift is ridden to its
  // end, since there is no turning round on it.
  function redirect(a, station, t) {
    if (a.phase !== 'walk' || a.to === station || t < (a.turned ?? 0)) return
    const floor = Number(a.y > RISE / 2)
    if (a.riding || [a.y, a.path[0]?.[2]].some((y) => Math.abs(y - floor * RISE) > 0.02)) return
    a.turned = t + 0.4
    const path = pathFor(a, { x: a.x, z: a.z, floor }, exitOf(station))
    if (!path?.length) return
    Object.assign(a, { path, to: station, next: null, until: 0, partner: null, duty: false, trip: 0 })
    holders.set(station, a)
    release(a)
  }
  // Give whoever walks ahead some room, above all on the stairs.
  function follows(a, crew, grouped) {
    const dx = Math.sin(a.yaw),
      dz = Math.cos(a.yaw)
    return crew.some((b) => {
      if (b === a || b.outside || b.dead || Math.abs(b.y - a.y) > 1.6) return false
      const x = b.x - a.x, z = b.z - a.z
      if (x * dx + z * dz <= 0.25) return false
      if (b.phase === 'walk') {
        // At a merge both can be waiting for the other to take the same step.
        if (grouped && -x * Math.sin(b.yaw) - z * Math.cos(b.yaw) > 0.25 && a.p.id < b.p.id) return false
        return Math.cos(b.yaw - a.yaw) > 0.6 && Math.hypot(x, z) < 1.7
      }
      const blocked = b.phase === 'settled' && !sits(b.at) && !b.next && !b.star && !b.conversation &&
        b.until > 0 && Math.hypot(x, z) < SPACE - 0.05
      // Don't extend a break indefinitely in the only way through a narrow aisle.
      if (blocked && grouped && onBreak(b)) returnToDesk(b)
      return blocked
    })
  }
  function step(a, dt, crew, grouped) {
    // An outfit can change the distance from an occupied chair to the desk.
    if (a.phase === 'settled' && a.at.kind === 'table' && fitChair(a.at, a.p.model)) {
      const i = indexOf(a.at)
      if (i >= 0) office.swivel(i, chairYaw[i])
    }
    if (a.phase === 'settled' && a.at.chairX != null) {
      a.x = a.at.chairX
      a.z = a.at.chairZ
    }
    const x = a.x,
      z = a.z
    let walk = 0
    a.riding = false
    if (a.phase === 'settled' && a.next) {
      a.to = a.next
      a.next = null
      a.k = 0
      if (sits(a.at)) a.phase = a.at.out ? 'swivelOut' : 'rise'
      else depart(a)
    }
    if (a.phase === 'swivelOut' || a.phase === 'swivelIn') {
      const seat = a.phase === 'swivelOut' ? a.at : a.to
      a.k = Math.min(1, a.k + dt / 0.65)
      const k = a.phase === 'swivelOut' ? ease(a.k) : 1 - ease(a.k)
      a.yaw = seat.yaw + seat.out * k
      chair(seat, a.yaw)
      if (seat.kind === 'table') {
        a.x = seat.chairX
        a.z = seat.chairZ
      }
      if (a.k >= 1) {
        a.k = 0
        if (a.phase === 'swivelOut') a.phase = 'rise'
        else arrive(a)
      }
    } else if (a.phase === 'rise' || a.phase === 'lower') {
      const seat = a.phase === 'rise' ? a.at : a.to
      const exit = exitOf(seat)
      a.k = Math.min(1, a.k + dt / 0.7)
      const k = a.phase === 'rise' ? ease(a.k) : 1 - ease(a.k)
      a.x = mix(seat.chairX ?? seat.x, exit.x, k)
      a.z = mix(seat.chairZ ?? seat.z, exit.z, k)
      walk = 0.55 * Math.sin(Math.PI * a.k)
      if (a.k >= 1) {
        a.k = 0
        if (a.phase === 'rise') depart(a)
        else if (seat.out) a.phase = 'swivelIn'
        else arrive(a)
      }
    } else if (a.phase === 'walk') {
      const [tx, tz, ty] = a.path[0]
      const heading = Math.atan2(tx - a.x, tz - a.z),
        off = wrap(heading - a.yaw)
      a.yaw += clamp(off, dt * 6.5)
      const left = Math.hypot(tx - a.x, tz - a.z)
      const last = a.path.length === 1
      const climbing = Math.abs(ty - a.y) > 0.01
      a.riding = !!office.station && climbing
      const aim =
        (a.riding ? 1.23 : climbing ? 0.7 : 1) *
        (a.five ? 2.3 : a.hurry ? 1.6 : 1) *
        PACE *
        Math.max(0, Math.cos(off)) ** 2 *
        (last ? Math.min(1, 0.3 + left) : 1)
      a.speed += (aim - a.speed) * (1 - Math.exp(-dt * 8))
      if (follows(a, crew, grouped)) a.speed = 0
      const move = Math.min(left, a.speed * dt)
      if (left > 0.001) {
        a.x += ((tx - a.x) / left) * move
        a.z += ((tz - a.z) / left) * move
        a.y += ((ty - a.y) / left) * move
      }
      walk = a.riding ? 0 : Math.min(1, a.speed / 1.1)
      if (left - move < 0.04) {
        a.y = ty
        a.path.shift()
      }
      if (!a.path.length) a.phase = 'turn'
    } else if (a.phase === 'turn') {
      const exit = exitOf(a.to),
        off = wrap(exit.yaw - a.yaw)
      a.yaw += clamp(off, dt * 5)
      const i = indexOf(a.to)
      if (i >= 0) chair(a.to, chairYaw[i] + clamp(wrap(exit.yaw - chairYaw[i]), dt * 5))
      if (Math.abs(off) < 0.01 && (i < 0 || Math.abs(wrap(exit.yaw - chairYaw[i])) < 0.01)) {
        a.k = 0
        if (sits(a.to)) a.phase = 'lower'
        else arrive(a)
      }
    }
    a.walk += (walk - a.walk) * (1 - Math.exp(-dt * 11))
    a.distance = a.riding ? 0 : Math.hypot(a.x - x, a.z - z)
    if(a.riding)a.walk=0
    // Travel decides whether the stride plays, never the activity flag.
    if (a.distance < 1e-5) a.walk = a.walk < 0.05 ? 0 : a.walk * Math.exp(-dt * 14)
  }

  // Slacking follows the real status: anyone busy, waiting or paused stays put.
  const free = (a) => !a.perk && !a.skill && !a.listed && !a.outside && !a.p.waitingHelpers && !a.p.askUnknown && !a.p.busy && !a.p.asks && !a.p.paused && !a.p.offline && !a.p.unknown && !a.leaving && !a.demonstrating && !a.transfer && !a.conversation && !a.awaitingReply && !a.mailCue && !a.star && !a.held && !a.called
  const guestOf = (crew, host) =>
    crew.find((b) => b.partner === host && b.phase === 'settled' && b.at.kind === 'pair')
  // Desks belong to a device, its people do not. Upstairs comes down for coffee, the
  // sofa and the board. Downstairs goes up to the review screen and the counter.
  const { viewing = [], receiving = [], briefing = [] } = plan.studio ?? {}
  const spots = [
    plan.arcade, ...plan.coffee, ...plan.sofa, ...briefing,
    ...plan.views, ...plan.views, ...viewing, ...viewing, ...receiving,
  ]
  const crosses = (a) => {
    const goal = a.next ?? a.to
    return !!goal && a.phase !== 'settled' && goal.floor !== a.base.floor
  }
  // A visit uses the same outing budget and route reservations as a coffee
  // break. It cannot schedule frames or call a working teammate away.
  const holidaySeat = s => office.cabin?.visits.includes(s)
  function wander(a, crew, nearby = false) {
    if (office.station?.festival === 'newyear' && (!office.newyear || office.newyear.holdStroll(a))) return false
    const cabin=office.cabin
    if(cabin && !cabin.pause && !cabin.reserved && a.at===a.base && free(a) && !a.p.failed){
      const seat=cabin.visits.find(s=>s.floor===a.base.floor && !holders.has(s) && send(a,s))
      if(seat){
        Object.assign(a,{until:Infinity,stay:13+Math.random()*4,partner:null})
        return true
      }
    }
    const open = spots.filter((s) => !holders.has(s)),
      here = a.at.floor,
      home = a.base.floor
    // One deck on screen: nobody leaves it. Otherwise about every other trip takes the
    // lift, with at most two on their way, and whoever went across stays there a while.
    const across = !nearby && (here !== home || (crew.filter(crosses).length < 2 && Math.random() < 0.55))
    const floor = plan.focused || !across ? home : 1 - home
    const options = open.filter(s => s.floor === floor)
    let target = pick(options)
    if (!target) return false
    if (!send(a, target)) {
      if (!nearby) return false
      target = options.find(s => send(a, s))
      if (!target) return false
    }
    const linger = ({ sofa: 14, arcade: 12, coffee: 8, board: 8, handoff: 8 }[target.kind] ?? 5) + (floor === home ? 0 : 4)
    Object.assign(a, { until: Infinity, stay: linger + Math.random() * 5, partner: null })
    return true
  }
  const onBreak = a => !a.errand && a.until && free(a) && (spots.includes(a.at) || holidaySeat(a.at))
  function returnToDesk(a) {
    if (!send(a, a.base)) return false
    Object.assign(a, { until: 0, trip: 0, partner: null, duty: false })
    return true
  }
  // Before assigning a real table, keep diners who are actually invited.
  // Everybody else walks back. The meeting retries seats as they become free.
  function yieldTable(members, retained, still, now) {
    for (const s of plan.meeting) {
      const a=holders.get(s)
      if (!a || !a.until || a.conversation || a.to===a.base || a.next===a.base) continue
      if (members.includes(a) && !retained.has(a)) {
        retained.set(a,s)
      } else if (a.base) {
        if(still) settle(a,a.base)
        else { returnToDesk(a); redirect(a,a.base,now) }
        a.until=a.trip=0
      }
    }
  }
  // Swap a small group in one pass. Returning visitors can make room for a
  // colleague, but their spots stay reserved until they actually walk away.
  function together(crew, home, out, capacity) {
    let left = 2 + Math.floor(Math.random() * 2)
    const back = out.filter(a => a.phase === 'settled' && !a.next && onBreak(a))
    while (back.length && left > capacity && left > 0) {
      const [a] = back.splice(Math.floor(Math.random() * back.length), 1)
      if (!returnToDesk(a)) continue
      capacity++
      left--
    }
    while (home.length && left > 0 && capacity > 0) {
      const [a] = home.splice(Math.floor(Math.random() * home.length), 1)
      if (!wander(a, crew, true)) continue
      a.trip = 0
      capacity--
      left--
    }
  }
  function outings(crew, t, pace) {
    if (pace === 'pause') return
    if ((plan.focused && !plan.studio) || t < outing || crew.some((a) => a.party > t)) return
    outing = t + 2 + Math.random() * 2.5
    if (crew.filter((a) => a.phase !== 'settled' || a.next).length > 3) return
    const hosted = new Set(crew.map((b) => b.partner))
    const home = crew.filter(
      (a) =>
        a.mesh && !a.signal && !a.demonstrating && !a.transfer && !a.conversation &&
        a.phase === 'settled' &&
        !a.next &&
        !a.leaving &&
        a.at === a.base &&
        !hosted.has(a) &&
        t > a.boss,
    )
    // Half of the idle crowd may be out. The rest keep their chairs warm.
    const idle = crew.filter(free),
      out = idle.filter((a) => a.at !== a.base || a.next)
    const capacity = Math.ceil(idle.length * 0.55) - out.length
    if (pace === 'group') return together(crew, home.filter(free), out, capacity)
    if (capacity <= 0) return
    const a = pick(home.filter(free))
    if (a && wander(a, crew)) a.trip = 1 + Math.floor(Math.random() * 3)
  }

  // ---- A moment in the light: out of the chair, one turn, their own move, a jump.
  const TURN = 5.2
  function star(a, t, camera) {
    if (a.star) return
    a.star = { from: t, go: 0, camera }
    Object.assign(a, { errand: true, trip: 0, partner: null })
  }
  function shine(a, t, camera) {
    const s = a.star
    if (!s) return
    if (a.conversation || a.transfer || a.leaving || a.p.offline || a.p.unknown || a.p.paused || t - s.from > 14 || (s.go && t > s.go + TURN)) {
      a.star = null
      if (a.at !== a.base && a.until !== 0) a.until = Math.min(a.until, t + 0.2)
      return
    }
    if (s.go) return
    if (a.phase === 'walk' && !a.riding && a.to?.kind !== 'cheer' && Math.min(Math.abs(a.y), Math.abs(a.y - RISE)) < 0.02) {
      const floor = Number(a.y > RISE / 2)
      const here = { x: a.x, z: a.z, y: floor * RISE, yaw: camera, floor, kind: 'cheer' }
      Object.assign(a, { to: here, next: null, path: [], phase: 'turn', until: Infinity, stay: 60 })
      holders.set(here, a)
      release(a)
    } else if (a.phase === 'settled' && !a.next) {
      if (sits(a.at)) {
        const exit = exitOf(a.at)
        if (a.at.kind === 'sofa' && !a.at.scene) exit.z += 0.9
        send(a, { ...exit, yaw: camera, kind: 'cheer' })
        Object.assign(a, { until: Infinity, stay: 60 })
      } else Object.assign(s, { go: t, face: wrap(camera - a.yaw) })
    }
  }
  /** 0..1 of the signature move, the spin and the jump at this point of the turn. */
  function act(a, t) {
    const k = a.star?.go ? t - a.star.go : -1
    if (k < 0) return null
    const swell = (from, to) => ease(Math.max(0, Math.min(1, (k - from) / 0.3))) * (1 - ease(Math.max(0, Math.min(1, (k - to + 0.35) / 0.35))))
    const jump = Math.max(0, Math.min(1, (k - 3.3) / 0.55))
    return {
      spin: 2 * Math.PI * ease(Math.max(0, Math.min(1, (k - 0.1) / 0.85))) + a.star.face * swell(0, TURN),
      flair: swell(0.95, 3.05),
      beat: k > 1.35 && k < 2.6 ? Math.sin(((k - 1.35) / 1.25) * Math.PI) : 0,
      leap: 0.6 * Math.sin(Math.PI * jump),
      cheer: k > 3 && k < TURN - 0.35,
    }
  }

  // ---- Pointed at while idle: they look up at you, and now and then they wave.
  const LOOK = 2.4
  function glance(a, t, wave = false, brief = false) {
    if (!a.mesh || !free(a) || a.phase !== 'settled' || a.next || (!wave && t < (a.glanced ?? 0)) || t < a.boss || a.party > t) return 0
    const waves = !brief && (wave || (t > (a.waved ?? 0) && Math.random() < 0.34))
    if (waves) a.waved = t + 14
    a.glance = { from: t, until: t + (brief ? 1.15 : waves ? LOOK + 0.5 : LOOK), waves, brief }
    a.glanced = a.glance.until + 1.6
    return a.glance.until - t
  }
  /** 0..1 of the way round to whoever is looking. */
  const regard = (a, t) => {
    const g = a.glance
    if (!g) return 0
    if (t > g.until || !free(a) || a.phase !== 'settled') return ((a.glance = null), 0)
    return ease(Math.min(1, (t - g.from) / 0.4)) * ease(Math.min(1, (g.until - t) / 0.55))
  }

  function visitSpot(seat, asker, cameraYaw = 0) {
    if (!seat || !asker?.at) return null
    const exit = exitOf(seat)
    const back = Math.atan2(exit.x - seat.x, exit.z - seat.z)
    const others = visitors(asker)
    const freeSpot = (x, z) =>
      !nav.hit(x, z, seat.floor) &&
      !others.some((s) => s.floor === seat.floor && Math.hypot(s.x - x, s.z - z) < SPACE)
    let best = null, bestScore = -Infinity
    for (const r of [1.42, 1.72]) {
      for (let i = 0; i < 16; i++) {
        const at = (i / 16) * Math.PI * 2
        if (Math.cos(at - back) <= -0.2) continue
        const x = seat.x + Math.sin(at) * r, z = seat.z + Math.cos(at) * r
        if (!freeSpot(x, z)) continue
        const score = Math.abs(Math.sin(at - cameraYaw)) - 0.28 * Math.cos(at - cameraYaw) - (r > 1.5 ? 0.35 : 0)
        if (score > bestScore) { bestScore = score; best = { x, z } }
      }
      if (best) break
    }
    if (!best && freeSpot(exit.x, exit.z)) best = { x: exit.x, z: exit.z }
    if (!best) return null
    const slot = {
      x: best.x,
      z: best.z,
      y: seat.y,
      floor: seat.floor,
      yaw: Math.atan2(seat.x - best.x, seat.z - best.z),
      kind: 'talk',
    }
    const from = asker.phase === 'settled' ? exitOf(asker.at) : { x: asker.x, z: asker.z, floor: Number(asker.y > RISE / 2), y: asker.y }
    const route = pathFor(asker, from, slot)
    if (!route?.length) return null
    let distance = 0, px = from.x, pz = from.z
    for (const [qx, qz] of route) { distance += Math.hypot(qx - px, qz - pz); px = qx; pz = qz }
    return { slot, distance }
  }

  // ---- A helper that really finished drops by whoever sent it, for a touch of hands.
  // Returns false when that would be a detour: then it goes home the usual way.
  const CLAP = 1.35
  // Somebody right behind is met by turning round on the viewer's side.
  const beside = (to, viewer) => clamp(Math.abs(to) > 1.9 ? Math.abs(to) * Math.sign(viewer) : to, 1.15)
  function farewell(a, lead, t, camera) {
    const seat = lead?.at
    if (!seat || seat !== lead.base || !sits(seat) || lead.phase !== 'settled' || lead.next || lead.five || lead.conversation || lead.transfer || lead.star || lead.held || lead.demonstrating) return false
    if (!a.at || a.phase !== 'settled' || a.at.floor !== seat.floor || a.conversation) return false
    // Beside the seat as the viewer sees it, clear of the name tag at its feet, never across the desk.
    let spot = exitOf(seat), best = -Infinity
    const back = Math.atan2(spot.x - seat.x, spot.z - seat.z)
    for (let i = 0; i < 16; i++) {
      const at = (i / 16) * Math.PI * 2, x = seat.x + Math.sin(at) * 1.4, z = seat.z + Math.cos(at) * 1.4
      const score = Math.abs(Math.sin(at - camera)) - 0.3 * Math.cos(at - camera)
      if (score > best && Math.cos(at - back) > -0.1 && !nav.hit(x, z, seat.floor)) (best = score), (spot = { x, z })
    }
    const slot = { ...spot, y: seat.y, floor: seat.floor, yaw: Math.atan2(seat.x - spot.x, seat.z - spot.z), kind: 'five' }
    const from = exitOf(a.at), route = nav.route(from, slot)
    if (!route?.length) return false
    let long = 0, px = from.x, pz = from.z
    for (const [qx, qz] of route) (long += Math.hypot(qx - px, qz - pz)), (px = qx), (pz = qz)
    if (long > 13 || !send(a, slot)) return false
    a.five = { peer: lead, from: t, slot, met: 0, over: false }
    lead.five = { peer: a, met: 0 }
    return true
  }
  function meetUp(a, t) {
    const f = a.five, lead = f?.peer
    // Whoever was on the way got new work instead, or the scene was cleared.
    if (f && !f.slot && (f.peer.dead || f.peer.five?.peer !== a)) a.five = null
    if (!f?.slot || f.over) return
    const fine = !lead.dead && lead.five?.peer === a && lead.phase === 'settled' && lead.at === lead.base && !lead.next && !lead.conversation && !lead.transfer && !lead.star && !lead.leaving && !lead.p.offline && !lead.p.unknown && !lead.p.paused
    if (!f.met && a.phase === 'settled' && a.at === f.slot) f.met = lead.five.met = t
    if (fine && t < (f.met ? f.met + CLAP : f.from + 9)) return
    f.over = true
    if (lead.five?.peer === a) lead.five = null
  }

  // What an idle person has on screen, and the body language that goes with it.
  function mood(a, t, acts) {
    if (acts.lan > t && !GAMES.includes(a.mood?.channel))
      a.mood = { channel: pick(GAMES), pose: 'game', until: acts.lan }
    if (a.mood && t < a.mood.until) return a.mood
    const roll = Math.random(),
      channel = roll < 0.12 ? pick(GAMES) : 'saver'
    const pose = GAMES.includes(channel)
      ? 'game'
      : pick(['relax','relax','sip','stretch'])
    a.mood = { channel, pose, until: t + (channel === 'saver' ? 5 : 13 + Math.random() * 12) }
    return a.mood
  }
  function caught(a, t) {
    // Only somebody with something to hide reacts.
    if (!free(a) || (a.at === a.base && a.mood?.channel === 'saver')) return false
    Object.assign(a, { boss: t + 7, trip: 0, until: Math.min(a.until, t) })
    return true
  }

  function speak(a, t, kind, delay = 0, chance = 1, thanks = false) {
    if (Math.random() > chance) return
    // Neighbours never say the same thing twice in a row.
    const line = thanks ? lines[kind][0] : pick(lines[kind].filter((l) => !recent.includes(l)))
    recent = [line, ...recent].slice(0, 3)
    Object.assign(a, { say: line, sayFrom: t + delay, sayUntil: t + delay + 3.2 })
  }
  function treat(kind, crew, t, who) {
    const queue = crew
      .filter((a) => a.mesh && a.at && !a.leaving && !a.p.unknown && !a.p.offline && (!who || a.p.id === who))
      .filter((a) => a.p.kind !== 'agent' || !['coffee', 'pizza', 'whip', 'confetti'].includes(kind))
      .sort((a, b) => a.y - b.y || a.x - b.x)
    for (const [i, a] of queue.entries()) {
      if (kind === 'vinyl') speak(a, t, kind, 1.5 + i * 0.9, 0.7)
      else if (/^(christmas|cny|halloween|newyear)$/.test(kind))
        speak(a, t, kind, 0.4 + i * 0.4, 0.75, i === 0)
    }
    return queue
  }
  function pose(a, t, acts, crew) {
    const { p } = a,
      at = a.at,
      c = t + a.seed
    if(p.unknown||p.offline)return sits(at)?'doze':'stand'
    if(a.signal>0.02 && a.phase==='settled')return sits(at)?'relax':'stand'
    if(a.conversation?.gathered&&a.phase==='settled'){
      if(a.party>t)return sits(at)?'raise':'clap'
      if(a.conversation.speak)return sits(at)?'raise':'talk'
      return sits(at)?'relax':'stand'
    }
    if (a.mailCue && a.phase === 'settled') {
      if (a.mailCue.role === 'send' && a.mailCue.u < 0.34) return sits(at) ? 'raise' : 'talk'
      if (a.mailCue.role === 'catch' && a.mailCue.u > 0.32 && a.mailCue.u < 0.88) return sits(at) ? 'raise' : 'cheer'
    }
    if (a.five?.met && t < a.five.met + CLAP - 0.2) return sits(at) ? 'raise' : 'cheer'
    if (a.star?.go) return act(a, t)?.cheer ? 'cheer' : 'stand'
    if (a.cue && t >= a.cue.from && t < a.cue.until && a.phase === 'settled') return sits(at) ? a.cue.sit : a.cue.stand
    if (a.phase !== 'settled')
      return ['swivelOut', 'swivelIn', 'lower'].includes(a.phase) ? 'relax' : 'stand'
    if (a.party > t) return sits(at) ? 'stretch' : c % 5 < 2.4 ? 'cheer' : 'clap'
    if ((at.kind === 'desk' || at.kind === 'table') && t < a.boss) return 'type'
    if (a.glance?.waves && t > a.glance.from + 0.3) return sits(at) ? 'raise' : 'cheer'
    if (acts.wave > t && acts.who === p.id) return sits(at) ? 'raise' : 'cheer'
    if (at.kind === 'coffee') return c % 9 < 6 ? 'standSip' : 'talk'
    if (at.kind === 'pair') return c % 7.5 < 4 ? 'lean' : 'point'
    if (at.kind === 'arcade') return c % 9 > 7.8 ? 'cheer' : 'play'
    if (at.kind === 'board') return c % 9 < 5.5 ? 'stand' : 'point'
    if (at.kind === 'handoff') return c % 10 < 6 ? 'talk' : 'stand'
    if (at.kind === 'rail') return c % 8 < 4 ? 'standSip' : 'stand'
    if (!sits(at)) return 'stand'
    if (p.paused) return 'doze'
    if (p.asks && (!p.busy || c % 10 < 3)) return c % 10 < 5 ? 'raise' : 'think'
    if (guestOf(crew, a))return p.busy ? (c % 9 < 7 ? 'type' : 'think') : 'relax'
    if (at.kind === 'sofa') return c % 12 < 7 ? 'sip' : 'relax'
    if (p.busy) {
      if(p.task==='read'||p.task==='search') return c%9<6?'think':'mouse'
      if(p.task==='art'||p.task==='video') return c%7<6?'mouse':'think'
      if(p.task==='run'||p.task==='code') return c%13<12?'type':'mouse'
      return c % 17 < 14 ? 'type' : 'think'
    }
    const now = mood(a, t, acts)
    // Clearing a level deserves both hands in the air.
    return now.pose === 'game' && c % 11 > 9.9 ? 'stretch' : now.pose
  }

  function screen(a, t, crew) {
    const { p } = a,
      guest = guestOf(crew, a)
    if (p.paused || p.offline || p.unknown) return 'off'
    if (guest && p.busy) return 'review'
    if (t < a.boss) return 'work'
    if (p.asks && !p.busy) return 'ask'
    if (p.busy) return ({run:'terminal',code:'work',search:'review',read:'review',art:'canvas',video:'render',plan:'chart'})[p.task]??'work'
    return a.at.kind === 'desk' && GAMES.includes(a.mood?.channel) ? a.mood.channel : 'off'
  }

  function remark(a, t, channel) {
    if(a.conversation)return ''
    if (a.phase !== 'settled') return a.hurry ? 'boss' : ''
    if (a.at.kind === 'pair') return 'pair'
    if (!free(a)) return channel === 'review' ? 'pair' : ''
    if (t < a.boss) return 'boss'
    if (a.at.kind !== 'desk') return a.at.scene ?? a.at.kind
    return GAMES.includes(channel) ? 'game' : channel
  }

  function gaze(a, name, t, camera, crew) {
    if (a.phase !== 'settled') return 0
    if (a.star?.go) return 0
    const c = t + a.seed
    const towards = (b) => clamp(wrap(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw), 0.85)
    if (a.five?.met) return towards(a.five.peer) * 0.8
    // Called to the lobby: the eyes go to the bell out front until the legs follow.
    if (a.glance || a.listed) return clamp(wrap(camera - a.yaw) - (a.chairTurn ?? 0) - (a.faced ?? 0), 0.95)
    if(a.conversation?.gathered && a.conversation.peer){
      const d=a.conversation
      if(d.kind==='table'&&a.at?.kind==='table')return clamp(towards(d.peer),.215)-Math.sign(a.yaw)*.045+.045*Math.sin(2*t+a.seed)
      return clamp(towards(d.peer)-(a.chairTurn??0),.6)+.046*Math.sin(2*t+a.seed)
    }
    if (a.mailCue?.peer) return clamp(towards(a.mailCue.peer) - (a.chairTurn ?? 0), 0.72)
    // Both look at the screen, with a glance at each other between remarks.
    if (a.at.kind === 'pair') return c % 7.5 > 6.4 ? towards(a.partner) : 0
    const guest = guestOf(crew, a)
    if (guest) return c % 8 > 6.6 ? towards(guest) : 0
    if (name === 'game' || name === 'play' || t < a.boss) return 0
    if (a.at.kind === 'window' || a.at.kind === 'rail') return 0.5 * Math.sin(c * 0.45)
    const mate = crew.find(
      (b) =>
        b !== a &&
        b.phase === 'settled' &&
        b.at.kind === a.at.kind &&
        b.y === a.y &&
        Math.hypot(b.x - a.x, b.z - a.z) < 4,
    )
    if (['coffee', 'handoff'].includes(a.at.kind) && mate) return towards(mate)
    if (a.at.kind === 'table' && mate && c % 11 > 8) return towards(mate)
    const viewer = clamp(wrap(camera - a.yaw), 0.7)
    if (name === 'raise') return viewer * 0.9
    if (plan.harbor && a.at.kind === 'desk' && name !== 'doze') {
      if (name === 'type' || name === 'mouse') return viewer * (c % 16 > 11 ? 0.88 : 0.36) + 0.047 * Math.sin(c)
      return viewer * (0.87 + 0.21 * Math.sin(c * 0.5))
    }
    if (name === 'type') return c % 17 > 12 ? viewer * 0.5 : 0.05 * Math.sin(c * 0.9)
    if (name === 'mouse') return 0.12 * Math.sin(c * 0.7)
    return viewer * (0.55 + 0.35 * Math.sin(c * 0.5))
  }

  function update(crew, t, dt, acts, camera, still, pace = 'free') {
    crew = crew.filter((a) => a.at)
    if (!still&&!crew.some(a=>a.conversation?.example)) outings(crew, t, pace)
    const asking = new Set(),
      shown = new Map(),
      previews = []
    for (const a of crew) {
      if (!a.at || a.outside) continue
      shine(a, t, camera)
      meetUp(a, t)
      const seen = still ? 0 : regard(a, t)
      // A perk is played out in a still picture too, on foot and back to the chair.
      const errand = a.errand
      if (errand && a.at === a.base && a.phase === 'settled' && !a.next && !a.star && !a.called) a.errand = false
      if ((a.p.unknown || a.p.offline) && a.base && !a.leaving &&
          (a.phase!=='settled'||a.at!==a.base||a.next)) {
        settle(a,a.base)
        Object.assign(a,{riding:false,partner:null,duty:false,until:0,trip:0,speed:0})
      }
      if (a.p.busy && !a.wasBusy) a.mood = null
      if(a.p.offline||a.p.unknown||a.p.failed||a.p.paused)a.mood=null
      a.wasBusy = a.p.busy
      if (!a.p.busy) a.duty = false
      const away = a.phase === 'settled' && !a.next && !a.leaving && a.at !== a.base
      // Only extend ordinary breaks. The small stagger lets people resume
      // naturally on input. Real recalls below always take precedence.
      if (away && pace !== 'free' && onBreak(a))
        a.until = t + 0.25 + a.seed % 2.5
      else if (away && a.until === Infinity && !a.star && !a.called) a.until = t + (a.stay ?? 6)
      // Work, a decision or the boss ends any stroll. So does the host leaving.
      const recall = a.p.waitingHelpers || a.p.offline || a.p.unknown || a.p.asks || a.p.paused || t < a.boss || (a.p.busy && !a.duty)
      const alone =
        a.at.kind === 'pair' &&
        a.phase === 'settled' &&
        (a.partner?.at?.kind !== 'desk' || a.partner.dead)
      if (!a.conversation && !a.star && !a.held && away && a.until && (t > a.until || (recall && t > a.party) || alone)) {
        const more = !still && !recall && free(a) && a.trip-- > 0 && wander(a, crew)
        if (!more && send(a, a.base, still && !errand)) Object.assign(a, { until: 0, partner: null, duty: false })
      }
      // The rehearsed tour keeps its own pace. A real discussion does not wait for a stroll.
      const called = a.conversation && !a.conversation.example
      if (!still && !a.leaving && !a.transfer) {
        if (called && a.next) redirect(a, a.next, t)
        else if (recall && !a.star && !a.conversation && a.base) redirect(a, a.base, t)
      }
      a.hurry = t < a.boss || ((recall || called || a.called || a.five) && a.phase !== 'settled')
      step(a, a.conversation?.example?Math.min(.125,dt*1.65):dt, crew, pace !== 'free')
      const meet=a.conversation
      const peer=meet?.peer ?? a.mailCue?.peer
      if(a.phase==='settled'&&sits(a.at)){
        const bearing=peer?wrap(Math.atan2(peer.x-a.x,peer.z-a.z)-a.yaw):0
        const mate=a.five?.met?a.five.peer:null
        const want=mate?beside(wrap(Math.atan2(mate.x-a.x,mate.z-a.z)-a.yaw),wrap(camera-a.yaw))
          : seen&&!a.glance?.brief?clamp(wrap(camera-a.yaw),.62)*seen
          : meet?.gathered ? (meet.kind==='table'&&a.at.kind==='table'
            ? clamp(wrap(Math.sign(a.yaw)*1.019-a.yaw)+clamp(bearing,.32)*.36,.76)
            : clamp(bearing,meet.kind==='note'?.32:1.15))
          : a.mailCue ? clamp(bearing, .65)
          : 0
        if(want||a.chairTurn||Math.abs(chairYaw[indexOf(a.at)]-a.yaw)>.015){
          a.chairTurn=mix(a.chairTurn??0,want,still&&!meet?.example?1:1-Math.exp(-dt*6))
          if(Math.abs(a.chairTurn)<.001)a.chairTurn=0
          chair(a.at,a.yaw+a.chairTurn)
        }
      }else a.chairTurn=0
      const moment = act(a, t)
      const name = a.perk?.pose ?? pose(a, t, acts, crew)
      a.groove +=
        ((acts.vinyl > t && a.phase === 'settled' ? 1 : 0) - a.groove) * (1 - Math.exp(-dt * 2.5))
      a.line = !a.conversation && a.say && t > a.sayFrom && t < a.sayUntil ? a.say : ''
      const hop = a.party > t && !sits(a.at)
      a.look += (gaze(a, name, t, camera, crew) - a.look) * (1 - Math.exp(-dt * 4))
      a.anchor.position.set(a.x, floorY + a.y, a.z)
      a.faced = a.state === 'standing' && seen ? clamp(wrap(camera - a.yaw), 1) * 0.6 * seen : 0
      // Pivot toward a launched helper so the wrist and its thread stay in view.
      const direction=a.base?.yaw<0?1:-1, signal=a.perk?.turn ?? (a.signal||0)
      const casting=Math.max(a.perk?.arm??a.armCue??signal, moment?.flair??0)
      const turn=signal*wrap(camera+direction*.12-a.yaw)
      a.anchor.rotation.z = -direction*(a.perk?.lean??a.leanCue??0)
      a.anchor.rotation.y = a.yaw + turn + (a.chairTurn||0)*(1-signal) + (moment?.spin??0) + a.faced
      const upright = a.phase !== 'settled' ? !a.phase.startsWith('swivel') : !sits(a.at)
      a.state = a.riding ? 'riding' : a.walk > 0.05 ? 'walking' : upright ? 'standing' : 'seated'
      a.pose = name
      a.blob.visible = !!a.mesh && upright
      if (a.mesh) {
        a.grow = still ? 1 : Math.min(1, a.grow + dt * (a.atDeskBirth?1.05:2.6))
        const k = 1 - (1 - a.grow) ** 3
        a.mesh.body.scale.setScalar(Math.max(0.001, k))
        const nod = (name === 'type' && t > a.boss && (t + a.seed) % 17 > 12 ? -0.1 : 0)
          + (a.glance ? 0.13 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a.glance.from - 0.35) / 0.5))) : 0)
          - (plan.harbor && a.state === 'seated' && a.at.kind === 'desk' && name !== 'doze' ? 0.115 : 0)
        const mailNod = !a.mailCue ? 0
          : a.mailCue.role === 'catch'
            ? (a.mailCue.u < 0.82
              ? -0.36 * Math.sin(Math.PI * Math.max(0, Math.min(1, (a.mailCue.u - 0.28) / 0.54)))
              : 0.28 * Math.sin(Math.PI * Math.max(0, Math.min(1, (a.mailCue.u - 0.82) / 0.18))))
            : -0.1 * Math.sin(Math.PI * Math.min(1, a.mailCue.u / 0.34))
        if (!a.away || a.grow < 1 || a.transfer || signal)
          a.mesh.tick(t + a.seed, dt, {
            pose: name,
            signal:casting, mirror:direction>0, quip:Math.max(a.quip||0,moment?.beat??0), smash:Math.max(a.smash||0,moment?.beat??0),
            walk: a.perk?.walk ?? a.walk,
            distance: a.perk?.walk ? dt*3 : a.distance,
            look: mix(a.look,direction*.24,signal),
            nod:mix(nod,-.083,signal)+(a.perk?.nod??a.nodCue??0)+mailNod+(meet?.gathered?(meet.speak?.08:.05)*Math.sin(t*5.1+a.seed):0),
            hop,
            groove: a.groove,
            leap: a.five?.slot && a.five.met ? 0.34 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - a.five.met - 0.22) / 0.56))) : a.perk?.hop ?? a.leapCue ?? moment?.leap ?? 0,
          })
        const drop = upright ? 0 : a.mesh.seatDrop
        a.height += (a.mesh.height - drop - a.height) * (dt ? 1 - Math.exp(-dt * 8) : 1)
      }
      const here = a.phase === 'settled' ? indexOf(a.at) : -1
      const dining = a.at.kind === 'table' && !a.conversation && holidaySeat(a.at)
      const channel = here >= 0 && !dining ? screen(a, t, crew) : ''
      if (channel && !a.leaving && !a.transfer) shown.set(here, channel)
      a.note = remark(a, t, channel)
      a.channel = channel
      const host = a.at.kind === 'pair' && a.phase === 'settled' ? a.partner?.at : a.at
      a.picture = host && peeking.has(indexOf(host)) && a.phase === 'settled' ? Math.sign(host.yaw) : 0
      if (
        a.mesh &&
        plan.desks[here] &&
        (a.p.busy && channel === 'review' || acts.lan > t && GAMES.includes(channel))
      )
        previews.push([here, channel === 'review' ? 0 : GAMES.includes(channel) ? 1 : 2])
      if (a.p.asks && here >= 0 && a.mesh) asking.add(here)
    }
    for (const a of crew) {
      const i = indexOf(a.base)
      if (a.base && i >= 0 && !shown.has(i) && plan.desks[i]) shown.set(i, 'off')
    }
    guests.clear()
    for (const a of crew)
      if (a.partner && a.at?.kind === 'pair' && a.phase === 'settled') guests.add(indexOf(a.partner.at))
    // Two pictures at most, or the room turns into a video wall.
    previews.sort((a, b) => a[1] - b[1] || a[0] - b[0])
    // Desks 2n and 2n + 1 face each other, so an island shows one picture.
    const island = (i) => [...peeking].find((j) => j !== i && j >> 1 === i >> 1)
    for (const i of peeking) if (!previews.some((p) => p[0] === i)) peeking.delete(i)
    for (const [i, rank] of previews) {
      if (peeking.has(i)) continue
      const other = island(i)
      if (other !== undefined) {
        if (rank || previews.find((p) => p[0] === other)[1] === 0) continue
        peeking.delete(other)
      }
      if (peeking.size >= 2 && rank === 0)
        peeking.delete([...peeking].find((j) => previews.find((p) => p[0] === j)[1]))
      if (peeking.size < 2) peeking.add(i)
    }
    seats.forEach((s, i) => {
      office.beacon(i, asking.has(i))
      office.display(i, shown.get(i) ?? 'off')
      const held = holders.get(s)
      if (!held && s.kind === 'table' && s.chairX != null && s.chairX !== s.x) {
        fitChair(s)
        office.swivel(i, chairYaw[i])
      }
      if (office.cabin?.fest==='halloween' && !office.cabin.pause && !office.cabin.reserved &&
          s===plan.meeting[4] && pace==='free' && !held && !still) {
        const ghost=(t%37)-10
        if(ghost>0 && ghost<4.8){
          const turn = Math.min(1,ghost/1.8,(4.8-ghost)/1.8)
          chair(s,s.yaw+Math.PI*.5*(1-Math.cos(Math.PI*turn)))
          return
        }
      }
      if (
        (!held ||
          (held.at !== s &&
            held.phase !== 'turn' &&
            held.phase !== 'lower' &&
            held.phase !== 'swivelIn') ||
          (held.at === s && held.phase === 'walk')) &&
        Math.abs(wrap(s.yaw - chairYaw[i])) > 0.001
      )
        chair(s, chairYaw[i] + clamp(wrap(s.yaw - chairYaw[i]), dt * 2.5))
    })
  }
  /** Hand the same people a freshly finished room. */
  function redress(next) {
    office = next
    seats.forEach((_, i) => office.swivel(i, chairYaw[i]))
  }
  return {
    redress,
    yieldTable,
    visitSpot,
    treat,
    settle,
    send,
    redirect,
    update,
    caught,
    star,
    glance,
    farewell,
    speak,
    /** Everybody may go home: the scene around them has been taken down. */
    dismiss(crew, t) {
      for (const a of crew) {
        if ((a.star || a.held) && a.at !== a.base && a.until) a.until = Math.min(a.until, t)
        Object.assign(a, { star: null, cue: null, held: false, called: false, glance: null, five: null })
      }
    },
    peeking,
    guests,
    holders,
    leave: (a) => [...holders].forEach(([s, b]) => a === b && holders.delete(s)),
  }
}
