import { RISE } from './plan.mjs'
import { ease } from './bay-eve.mjs'
import { tr } from './language.mjs'
import { duty } from './whereabouts.mjs'

// Use both decks, so the lift remains open for real work. Skip furniture, lift
// approaches and the end posts. Pick a neighbour before choosing a second row.
function deck(plan, nav, floor) {
  const edge = floor ? plan.edge : plan.depth / 2
  const half = plan.width / 2 - 1.48
  const gap = Math.min(2.8, Math.max(1.84, half / 4.3))
  const seats = []
  for (const row of [0, 1]) {
    const n = Math.floor((2 * half) / gap)
    for (let i = 0; i <= n; i++) {
      const x = (i - n * 0.5) * gap + row * 0.44
      const z = edge - 0.88 - row * 1.85 - 0.33 * (i % 3 === 1)
      if (Math.abs(x) > half || (floor && Math.abs(x - plan.stairs.x) < 1.23) || nav.hit(x, z, floor)) continue
      const sign = x > 0 ? -1 : 1
      seats.push({ kind: 'muster', floor, x, y: floor * RISE, z, yaw: sign * (1.53 + 0.26 * (i % 3)), row })
    }
  }
  return seats
}
function idle(a) {
  const p = a.p
  return (
    p.kind === 'bot' &&
    duty(p) === 'idle' &&
    !a.leaving &&
    !a.conversation &&
    !a.transfer &&
    !a.demonstrating &&
    !a.held &&
    !a.star &&
    !a.signal &&
    !a.five &&
    !a.dead &&
    a.mesh &&
    a.base
  )
}

// Seconds on the show's wall clock: midnight, parcel drops, the hull flash
// and candy volley, or each strike of the dragon lanterns' iron flowers.
const beats = {
  newyear: [0, 2.4, 7, 13.54, 21.86, 28.6, 34],
  christmas: [7.4, 12.8, 17.9, 21.2],
  halloween: [6.2, 11.7, 17.45, 20.3],
  cny: [6.3, 12.8, 19.3, 22.1],
}
function cheer(fest, second, year) {
  switch (fest) {
    case 'newyear': return second ? tr(year + ' 冲！', 'Go ' + year + '!') : tr('新年快乐！', 'Happy New Year!')
    case 'christmas': return second ? tr('圣诞快乐！', 'Merry Christmas!') : tr('收到礼物！', 'Got a gift!')
    case 'halloween': return second ? tr('不给糖就捣蛋！', 'Trick or treat!') : tr('哇幽灵船！', 'A ghost ship!')
    case 'cny': return second ? tr('新春大吉！', 'Happy Spring Festival!') : tr('接好运！', 'Good luck!')
  }
}
const hop = (u) => u > 0 && u < 1 ? 4 * u * (1 - u) : 0
function reaction(fest, t, age, index) {
  if (t >= 0 && !Number.isFinite(age)) return ['point', -.24, 0]
  const delay = (index % 4) * .084
  const u = age - delay
  if (fest === 'christmas') {
    const catchGift = u > .4 && u < 1.5
    return [catchGift ? 'cheer' : 'raise', -.43 + .12 * Math.sin(4 * t + index), .26 * hop(u - .2)]
  }
  if (fest === 'halloween') {
    const recoil = hop(u / .24)
    return [u < .55 ? 'point' : u < 2.5 ? 'raise' : 'stand', -.23 + recoil * .48,
      -.15 * recoil + .53 * hop((u - .24) / .5)]
  }
  if (fest === 'cny')
    return [u < 1.62 ? 'cheer' : 'clap', -.16 + .12 * Math.cos(7 * u),
      .64 * hop(u / .67) + .43 * hop((u - .78) / .59)]
  if (t < 0) {
    const crouch = ease((t + 1.4) / 1.4)
    return ['stand', -.32 + .48 * crouch, -.17 * crouch]
  }
  return [age < 1.4 ? 'cheer' : 'point', -.32, age < 1 && t < 1 ? .96 * hop(t / .9) : .36 * hop(u / .72)]
}

// Homes can keep their own visitors on the doorstep until they really reach
// the decks. A home-owned actor must not be moved by settle(), even in stills.
export function audience(plan, atDoor, fest) {
  let speaker, phrase, previous, beat, age, doors = []
  function hush() {
    if (!speaker) return
    if (speaker.line === phrase) speaker.line = ''
    if (speaker.speech.textContent === phrase) speaker.speech.textContent = ''
    speaker.speech.style.translate = ''
    previous = speaker
    speaker = null
  }
  function speak(cue) {
    if (age >= 2 || cue.still || (speaker && (speaker.mailCue || (speaker.line && speaker.line !== phrase)))) return hush()
    if (!speaker) {
      const pool = [...group.keys(), ...doors].filter(a => !a.away && !a.line && !a.mailCue && !a.road)
      const ready = pool.filter(a => arrived(a) || a.visit === 'porch')
      const choices = ready.length ? ready : pool
      if (choices.length > 1 && choices.includes(previous)) choices.splice(choices.indexOf(previous), 1)
      speaker = choices[Math.floor(Math.random() * choices.length)]
      if (!speaker) return
    }
    phrase = cheer(fest, beat % 2, cue.year)
    speaker.line = phrase
    speaker.speech.style.translate = '0 -' + (18 + age * 7).toFixed(1) + 'px'
  }
  const group = new Map()
  let places,
    passenger,
    carrier,
    lift = 0,
    together = []
  function leave(a, director, immediate) {
    const { spot, gesture } = group.get(a)
    group.delete(a)
    if (a.cue === gesture) a.cue = null
    a.called = false
    if (
      !a.dead &&
      !a.leaving &&
      a.base &&
      !atDoor(a) &&
      !a.conversation &&
      !a.transfer &&
      (a.next ?? a.to ?? a.at) === spot
    ) {
      if (immediate) director.settle(a, a.base)
      else director.send(a, a.base)
      a.until = 0
    }
  }
  function arrived(a) {
    return a && group.has(a) && a.phase === 'settled' && group.get(a).spot === a.at && !a.next
  }
  function gather(crew, director, nav, now, still) {
    places ??= [0, 1].map((f) => deck(plan, nav, f))
    for (const floor of [1, 0]) {
      const visitors = crew.filter(
        (a) =>
          idle(a) &&
          !atDoor(a) &&
          !a.called &&
          !group.has(a) &&
          a.base.floor === floor &&
          !a.riding &&
          a.at &&
          a.boss <= now &&
          (a.phase === 'settled' || a.phase === 'walk'),
      )
      if (!visitors.length) continue
      const free = places[floor].filter((s) => !director.holders.has(s))
      const score = (s) => s.row * plan.width + Math.abs(s.x - plan.width * 0.18)
      const spots = free
        .sort((a, b) => score(a) - score(b))
        .slice(0, visitors.length)
        .sort((a, b) => a.x - b.x)
      visitors.sort((a, b) => a.x - b.x)
      const strong = visitors.find((a) => a.p.model?.style === 'heavy')
      const sidekick = visitors.find((a) => a.p.model?.soles)
      if (strong && sidekick && spots.length >= 2) {
        const at = spots.findIndex((s, i) => i && Math.abs(s.z - spots[i - 1].z) < 0.7 && s.x - spots[i - 1].x < 3)
        if (at > 0) {
          visitors.splice(visitors.indexOf(strong), 1)
          visitors.splice(visitors.indexOf(sidekick), 1)
          visitors.splice(at - 1, 0, strong, sidekick)
          carrier = strong
          passenger = sidekick
        }
      }
      const friends = []
      for (const [i, spot] of spots.entries()) {
        const a = visitors[i]
        if (!still && a.phase === 'walk') director.redirect(a, spot, now)
        if (!director.send(a, spot, still)) continue
        Object.assign(a, { called: true, until: now + 65, partner: null, trip: 0, duty: false })
        const gesture = { from: now, until: now + 65, sit: 'relax', stand: 'stand' }
        group.set(a, { spot, gesture, index: i })
        if (a !== carrier && a !== passenger) friends.push(a)
      }
      if (!together.length)
        for (let i = 1; i < friends.length; i++) {
          const a = friends[i - 1],
            b = friends[i],
            u = group.get(a).spot,
            v = group.get(b).spot
          if (Math.abs(u.z - v.z) < 0.6 && v.x - u.x < 3) {
            together = [a, b]
            break
          }
        }
    }
  }
  return {
    group,
    hush,
    carried: (a) => (a === passenger && lift > 0) || !!group.get(a)?.jump || doors.includes(a),
    dismiss(director) {
      hush()
      doors = together = []
      previous = passenger = carrier = null
      for (const a of group.keys()) leave(a, director, true)
      lift = 0
    },
    pose(crew, director, nav, now, cue) {
      const watching = cue.watch && !plan.focused && !director.rally
      // A theme change may catch a helper's owner on an old coffee break.
      // End that break only. Live conversations and handoffs keep their route.
      for (const a of crew) {
        if (
          !a.p.waitingHelpers ||
          atDoor(a) ||
          !a.stay ||
          !a.until ||
          !a.base ||
          a.called ||
          a.conversation ||
          a.transfer ||
          a.star ||
          a.held ||
          a.leaving ||
          a.five ||
          a.demonstrating
        )
          continue
        if ((a.next ?? a.to ?? a.at) !== a.base) {
          director.settle(a, a.base)
          Object.assign(a, { until: 0, trip: 0, partner: null, riding: false })
        }
      }
      for (const a of group.keys()) {
        if (!watching || !crew.includes(a) || !idle(a) || atDoor(a))
          leave(a, director, !idle(a) || cue.still || !crew.includes(a))
      }
      doors = watching && !cue.still ? crew.filter(a => a.visit === 'porch' && a.porch === 1 && idle(a)) : []
      const next = watching ? beats[fest].findLastIndex(at => at <= cue.at) : -1
      if (next !== beat || cue.still || (speaker && !group.has(speaker) && !doors.includes(speaker))) hush()
      beat = next
      if (!watching) {
        previous = null
        passenger = carrier = null
        together = []
        lift = 0
        return
      }
      if (cue.still || cue.at < 3) gather(crew, director, nav, now, cue.still)
      lift = 0
      if (arrived(passenger) && arrived(carrier)) {
        const g = group.get(passenger)
        g.met ??= now
        lift = cue.still ? 1 : ease((now - g.met) / 1.32) * ease((cue.length - cue.at) / 1.4)
      }
      age = beat < 0 ? Infinity : cue.at - beats[fest][beat]
      for (const [a, entry] of group) {
        const { gesture, index } = entry
        entry.jump = 0
        // Distant desks can still be walking to the rail at midnight.
        if (!arrived(a) && (a.phase !== 'walk' || a.riding)) continue
        const [pose, nod, jump] = reaction(fest, cue.at, age, index)
        a.nodCue = nod
        entry.jump = cue.still ? 0 : jump
        gesture.stand = lift && a === carrier ? 'cheer' : lift && a === passenger ? 'relax' : pose
        a.cue = gesture
      }
    },
    // Visual offsets only. Navigation and status stay on the real floor and seat.
    react(cue) {
      if (!cue.watch) return hush()
      for (const [a, entry] of group)
        if (entry.jump) a.anchor.position.y += entry.jump
      for (const [i, a] of doors.entries())
        a.anchor.position.y += reaction(fest, cue.at, age, i)[2] * a.scale
      speak(cue)
      if (together.length && together.every(arrived)) {
        const [a, b] = together
        const step = Math.max(0, (b.x - a.x - 1.19) * 0.5)
        a.anchor.position.x += step
        b.anchor.position.x -= step
        a.anchor.rotation.y = 1.25
        b.anchor.rotation.y = -1.34
      }
      if (lift && arrived(carrier) && arrived(passenger)) {
        const p = passenger.anchor.position
        p.x += (carrier.x + 0.48 - p.x) * lift
        p.y +=
          lift * (carrier.mesh.height * 0.69 + passenger.mesh.seatDrop * 0.36) + 0.28 * Math.sin(Math.PI * lift)
        p.z += (carrier.z - 0.07 - p.z) * lift
        passenger.blob.visible = false
        passenger.anchor.rotation.y = 1.47
        carrier.anchor.rotation.y = 1.13
      }
    },
  }
}
