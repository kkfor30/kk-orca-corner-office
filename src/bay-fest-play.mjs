import { Group } from '../assets/vendor/three.mjs'
import { storageKey } from './storage-key.mjs'
import { springDay } from './calendar.mjs'
import { ease } from './bay-eve.mjs'
import { audience } from './bay-watch.mjs'
import { dress, frame, layout, designers } from './bay-fest.mjs'
import { paintChannel } from './bay-fest-water.mjs'

const nights = {
  cny: { holiday: springDay, enter: 3.3, exit: 3.35 },
  christmas: { holiday: (d) => d.getMonth() === 11 && d.getDate() === 25, enter: 4.15, exit: 3.1 },
  halloween: { holiday: (d) => d.getMonth() === 9 && d.getDate() === 31, enter: 5.2, exit: 3.8 },
}
const length = 30
const localDay = date => date.getFullYear() * 10000 + 100 * (date.getMonth() + 1) + date.getDate()
function firstOpen(state, fest, date) {
  const year = date.getFullYear(),
    day = localDay(date)
  const seen = (state.festivalDays ??= {})
  if (seen[fest] === day) return false
  seen[fest] = day
  if (!nights[fest].holiday(date)) return false
  const key = storageKey('tide.' + fest + '.seen.1')
  try {
    if (localStorage.getItem(key) === String(year)) return false
    localStorage.setItem(key, String(year))
  } catch {} // When storage is disabled, still remember a resize in the current session.
  return true
}

export const overview = (stage) => frame(stage, false)
export async function program(festival) {
  const designer = await designers[festival]()
  return { overview, backdrop: festival === 'christmas' ? paintChannel : null,
    performance: (stage, ...args) => play(designer, dress(stage, designer), stage, ...args) }
}
export function play(designer, harbor, stage, state, atDoor, redraw) {
  const { room, plan } = stage
  const fest = stage.theme.festival
  const { enter, exit } = nights[fest]
  // Keep an explicit stop local to this visit and date, outside the seen history.
  const stoppedToday = now => state.stoppedOn && localDay(state.stoppedOn) === localDay(now)
  const crowd = audience(plan, atDoor, fest)
  let cue = {},
    show,
    request,
    source,
    prepared,
    warming,
    saved,
    where,
    still = false,
    quietLast = false
  let stopped = false,
    start = 0
  function stopCamera() {
    stopped = true
    saved = null
  }
  function release() {
    crowd.hush()
    show?.dispose()
    show = null
    cue = {}
  }
  function build(mod, view, fit, w, h) {
    const target = layout({ ...stage, view, fit, w, h }, true)
    // Construct off-stage. Even a factory throwing partway through cannot
    // leave a half-built root attached to the live world.
    const model = mod.createShow({ ...room, world: new Group() }, target)
    model.root.removeFromParent()
    return { model, target, peak: mod.stillTime }
  }
  function discard() {
    warming?.scene?.model.dispose()
    prepared?.model.dispose()
    warming = prepared = null
  }
  function failed() {
    request = source = null
    stopCamera()
    release()
    redraw()
  }
  async function begin() {
    if (request) return
    stopped = false
    const pending = request = {}
    try {
      const mod = await designer.show()
      if (request !== pending) return
      source = mod
    } catch {
      if (request === pending) failed()
      return
    }
    redraw()
  }
  function restore(view, goal) {
    if (saved) {
      if (view) Object.assign(view, saved)
      Object.assign(goal, saved)
    }
    stopCamera()
  }
  return {
    get active() {
      return !!request || (!!show && !still)
    },
    get presenting() { return !!request || !!show },
    cancel(view, goal, quiet) {
      restore(quiet ? view : null, goal)
      request = source = null
      release()
      still = false
      state.silenced = quiet
    },
    get playing() {
      return !!show
    },
    get riding() {
      return !!saved || (!!request && !stopped)
    },
    get cue() {
      return cue
    },
    stopCamera,
    // Keep the prepared scene off the live graph. Never add it to the house cache.
    async prepare(valid, { view, fit, w, h }, compile) {
      if (warming || prepared || request || show) return
      const job = warming = {}
      try {
        const mod = await designer.show()
        if (warming !== job || !valid()) return
        const scene = job.scene = build(mod, view, fit, w, h)
        await compile(scene.model.root)
        if (warming !== job || !valid()) return
        prepared = scene
        warming = null
      } catch {
        // An optional warm-up must never prevent a fresh user-initiated load.
      } finally {
        if (warming === job) discard()
      }
    },
    holdStroll: (a) => a.p.waitingHelpers || !!show,
    carried: crowd.carried,
    // The decorations can stay the same overnight. Let the existing minute
    // heartbeat wake a parked room once, without consuming the show here.
    clockDue() {
      const now = new Date()
      return !stoppedToday(now) && nights[fest].holiday(now) && state.festivalDays?.[fest] !== localDay(now)
    },
    dismiss(director) {
      discard()
      request = null
      source = null
      // A replacement room keeps the camera. Give its goal back unless a
      // gesture already took control and cleared the saved view.
      restore(null, stage.goal)
      release()
      crowd.dismiss(director)
    },
    before(t, quiet, view, goal, fit, w, h, blocked, perkActive, changingTime) {
      const now = new Date()
      // Keep animating the old harbor, but let the incoming room start
      // the next show and mark the holiday as seen.
      const replay = !changingTime && state.replay
      const stoppedHere = stoppedToday(now)
      const first = !changingTime && !perkActive && !stoppedHere && firstOpen(state, fest, now)
      if (replay) state.replay = false
      if (replay || !quiet) state.silenced = false
      const pause = quiet && !quietLast && !state.silenced && !stoppedHere
      quietLast = quiet
      if (!quiet && still) {
        restore(view, goal)
        release()
        still = false
      }
      const enterShow = first || replay || pause
      if (enterShow) {
        if (show) {
          start = +now
          if (!quiet) cue.at = 0
        } else if (prepared && prepared.target.w === w && prepared.target.h === h) {
          stopped = false
        } else {
          discard()
          void begin()
        }
      }
      if (blocked) stopCamera()
      if (source || (enterShow && prepared)) {
        let scene
        try {
          scene = prepared ?? build(source, view, fit, w, h)
        } catch {
          failed()
          harbor(t, now, quiet, false)
          return
        }
        const { model, target, peak } = scene
        // Leave the festival tower inside the right edge without changing the boat paths.
        const margin = fest === 'christmas' ? 1 : w/h < .76 ? .78 : .84
        where = { ...target.view, zoom:target.view.zoom * margin }
        show = model
        room.world.add(model.root)
        cue = { length, at: 0, peak }
        prepared = source = request = null
        start = +now
        if (!stopped) saved = { ...goal }
      }
      harbor(t, now, quiet, !!show)
      if (!show) return
      still = quiet
      const elapsed = quiet ? cue.peak : (+now - start) / 1000
      if (elapsed >= length) {
        restore(view, goal)
        release()
        harbor(t, now, quiet, false)
        return
      }
      Object.assign(cue, { at: elapsed, still, watch: elapsed < 25.2 })
      if (saved) {
        const k = ease(elapsed / enter) * (1 - ease((elapsed - length + exit) / exit))
        for (const a of Object.keys(where)) view[a] = goal[a] = saved[a] + (where[a] - saved[a]) * k
      }
    },
    pose(crew, director, nav, time) {
      crowd.pose(crew, director, nav, time, cue)
    },
    tick() {
      if (!show) return
      crowd.react(cue)
      const viewers = [...crowd.group.keys()].sort((a, b) => a.y - b.y || a.x - b.x)
      show.paint(cue.at, viewers)
    },
  }
}
