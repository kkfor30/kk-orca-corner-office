// The clock tower keeps its original hands and the countdown uses local time.
import * as T from '../assets/vendor/three.mjs'
import { dress, frame } from './bay-fest.mjs'
import { group, rod } from './geometry.mjs'
import { festivalSky } from './bay-fireworks.mjs'
import { cameraRide, countdown, countdownAt, evening } from './bay-eve.mjs'
import { audience } from './bay-watch.mjs'

const tau = Math.PI * 2
function decorate(room, plan) {
  const { anchors } = room.town
  const { narrow } = plan
  const k = narrow ? 0.78 : 0.93
  const face = group(anchors.clock, 0, -2.52 * k, 0.86 * k)
  face.scale.setScalar(k)
  const ink = new T.MeshBasicMaterial({ color: '#132641', toneMapped: false })
  room.townMaterials.push(ink)
  const hand = (length, width) => {
    const pivot = group(face)
    const m = rod(pivot, [0, -0.06, 0], [0, length, 0], width, ink)
    m.castShadow = m.receiveShadow = false
    return pivot
  }
  const hour = hand(0.285, 0.062),
    minute = hand(0.44, 0.041)
  return (date) => {
    minute.rotation.z = (-tau * date.getMinutes()) / 60
    hour.rotation.z = (-tau * (date.getHours() + date.getMinutes() / 60)) / 12
  }
}

export const overview = (stage) => frame(stage, false)
export function performance(stage, state, atDoor) {
  const { room, plan } = stage
  const harbor = dress(stage, { windows: () => ['#ffc65b', 1.06] })

  const clock = decorate(room, plan)
  const camera = cameraRide(),
    crowd = audience(plan, atDoor, 'newyear')
  let sky,
    // The incoming room can receive Stop before its first clock tick.
    cue = state.cue ?? {},
    minute = -1
  function release() {
    sky?.dispose()
    sky = null
    crowd.hush()
    room.station.countdown(null)
  }
  return {
    get active() {
      return !cue.still && !!(cue.watch || cue.burst || cue.embers || camera.active)
    },
    get riding() {
      return camera.active
    },
    get presenting() { return !!(cue.still || cue.start || cue.single) },
    cancel(view, goal, quiet) {
      release()
      camera.cancel(view, goal, quiet)
      if (cue.at < 0 && cue.lead === 10) state.skipEdge = cue.start
      state.play = null
      state.after = 0
      state.silenced = quiet
      state.cue = cue = {}
    },
    get playing() {
      return !!sky
    },
    get cue() {
      return cue
    },
    stopCamera: camera.stop,
    holdStroll: (a) => a.p.waitingHelpers || cue.at < 0,
    clockDue: () => minute !== new Date().getMinutes(),
    countdownAt: () => countdownAt(new Date(), state.skipEdge),
    carried: crowd.carried,
    dismiss(director) {
      release()
      crowd.dismiss(director)
    },
    launch(x, y) {
      return sky?.launch(x, y)
    },
    before(t, quiet, view, goal, fit, w, h, blocked) {
      const date = new Date()
      if (quiet && !cue.still) release()
      state.cue = cue = evening(state, date, quiet)
      cue.year = stage.theme.year
      cue.digit = countdown(cue.at)
      harbor(t, date, quiet, !!(cue.watch || cue.embers))
      if (minute !== date.getMinutes()) {
        clock(date)
        minute = date.getMinutes()
      }
      camera.move(cue, room, plan, view, goal, fit, w, h, blocked)
      cue.framed = camera.active
    },
    pose(crew, director, nav, t) {
      crowd.pose(crew, director, nav, t, cue)
    },
    tick(camera, w, h, zoom, light) {
      const f = cue.at - Math.floor(cue.at)
      room.station.countdown(cue.at < 0 ? Math.exp(-6 * f) : null)
      crowd.react(cue)
      if (cue.digit || cue.burst || cue.embers) {
        sky ??= festivalSky(room, plan)
        sky.paint(camera, w, h, zoom, cue.at, cue, crowd.group, light)
      } else if (sky) {
        sky.dispose()
        sky = null
      }
    },
  }
}
