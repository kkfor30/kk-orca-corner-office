import { storageKey } from './storage-key.mjs'
import { showFrame } from './bay-show-frame.mjs'
import { officeAngle } from './panel-shape.mjs'
import { TOP } from './plan.mjs'

// Wall time decides which show is due. Rendering and background throttling
// must never delay midnight or restart a show when the room is rebuilt.
const clamp = (x) => Math.max(0, Math.min(1, x))
export const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
// The sidebar can be nearly square. Keep the full-width desktop composition
// while reserving proportionally more sky above the two smaller plans.
export const sidebar = (w, h) => 1 - ease((w / h - 1.06) / 0.44)

export const countdown = (at) => at >= -5 && at < 0 ? Math.ceil(-at) : 0

// Only arm a short, local wall-clock deadline. A manually selected New Year
// in another month must not create a timer longer than the platform limit.
export function countdownAt(date, skipEdge) {
  if (date.getMonth() !== 11 || date.getDate() !== 31) return 0
  const edge = +new Date(date.getFullYear() + 1, 0, 1)
  return edge === skipEdge ? 0 : edge - 60_000
}

export function evening(state, date, quiet, storage) {
  if (state.replay || !quiet) state.silenced = false
  if (state.silenced) return {}
  const ms = +date,
    y = date.getFullYear(),
    jan = date.getMonth() === 0
  const edge = new Date(jan ? y : y + 1, 0, 1).getTime()
  const elapsed = (ms - edge) / 1000
  if (state.replay) state.skipEdge = undefined
  if (state.skipEdge === edge && elapsed < 0) return {}
  const real = jan && date.getDate() <= 2
  const first = jan && date.getDate() === 1
  // Allow a manual show in the last minute, but never miss the real final five.
  const live = elapsed >= -60 && elapsed < 0 &&
    (elapsed >= -5 || (!state.replay && state.play?.lead !== 5))
  if (live) {
    state.present = edge
    state.last = ms
    state.play = null
    state.after = null
  }
  if (first && state.checked !== y) {
    // A queued replay can be stopped before the first clock tick of the visit.
    if (!state.replay && state.stoppedOn && state.stoppedOn.toDateString() === date.toDateString()) return {}
    state.checked = y
    const key = storageKey('tide.newyear.seen.1')
    let seen = false
    try {
      const store = storage ?? window.localStorage
      seen = store.getItem(key) === String(y)
      if (!seen) store.setItem(key, String(y))
    } catch {} // The page still remembers across changes of size or theme.
    if (state.skipEdge === edge) return {}
    if (state.present === edge && ms - state.last < 15000) state.play = { start: edge, length: 40, lead: 10 }
    else if (!seen && !quiet) state.play = { start: ms + 1800, length: 13, lead: 1.8 }
  }
  if (state.replay) {
    state.replay = false
    if (!quiet) state.play = { start: ms + 5000, length: 40, lead: 5 }
  }
  if (quiet) {
    state.play = null
    return { at: 1.5, length: 40, still: true, watch: true, burst: true }
  }
  if (live)
    return { start: edge, at: elapsed, lead: 10, length: 40, watch: elapsed >= -10, burst: elapsed >= -0.74 }
  if (state.play) {
    const { start, length, lead } = state.play,
      at = (ms - start) / 1000
    if (at >= -lead && at < length + 3.6)
      return {
        start,
        length,
        lead,
        at,
        watch: at < length,
        burst: at >= -0.92 && at < length,
        embers: at >= length && at < length + 2.65,
      }
    state.after = start + length * 1000
    state.play = null
  }
  // Deliberately quiet intervals. A lone shell has no whale, camera or gathering.
  const after = state.after ?? (real ? edge + 40000 : null)
  if (after && ms > after + 55000) {
    const since = (ms - after - 55000) / 1000
    const at = since % 77
    if (at < 4.5) return { at, single: 1 + (Math.floor(since / 77) % 3), burst: true }
  }
  return {}
}

// Doorstep spectators should remain above the rear parapet.
export function framing(room, plan, base, scale, w, h) {
  const { yaw } = officeAngle(plan),
    v = Math.cos(yaw)
  // A point can project inside the viewport yet be hidden by the back wall.
  // Clear the parapet along the camera ray from each occupied doorstep.
  let pitch = 0
  for (const home of room.town.homes) {
    if (!home.id || !home.threshold) continue
    const [x, y, z] = home.threshold
    if (Math.abs(x) > plan.width / 2 + 0.6) continue
    const run = (-plan.depth / 2 - z) / v
    pitch = Math.max(pitch, Math.atan2(TOP + 0.34 - y, run))
  }
  return showFrame(plan, scale, w, h, 'newyear', pitch)
}

export function cameraRide() {
  let id, saved, target
  function stop() {
    saved = target = null
  }
  return {
    stop,
    cancel(view, goal, quiet) {
      if (saved) {
        Object.assign(goal, saved)
        if (quiet) Object.assign(view, saved)
      }
      stop()
      id = undefined
    },
    get active() {
      return !!saved
    },
    move(cue, room, plan, view, goal, fit, w, h, blocked) {
      if (cue.still) {
        if (id !== 'still') {
          id = 'still'
          if (!blocked) {
            saved ??= { ...goal }
            Object.assign(view, framing(room, plan, goal, fit.scale, w, h))
            Object.assign(goal, view)
          }
        }
        return
      }
      if (!cue.start || cue.at < -cue.lead) {
        id = undefined
        // A tab may have slept through the entire return trip.
        if (saved && !blocked) Object.assign(goal, saved)
        stop()
        return
      }
      if (id !== cue.start) {
        id = cue.start
        stop()
        if (!blocked && cue.at < cue.length) {
          saved = { ...goal }
          target = framing(room, plan, goal, fit.scale, w, h)
        }
      }
      if (!saved || blocked) return stop()
      const k =
        cue.at < 0 ? ease((cue.at + cue.lead) / Math.min(7.8, cue.lead)) : 1 - ease((cue.at - cue.length) / 3.42)
      for (const key of Object.keys(target)) view[key] = goal[key] = saved[key] * (1 - k) + target[key] * k
      if (cue.at >= cue.length && !k) stop()
    },
  }
}
