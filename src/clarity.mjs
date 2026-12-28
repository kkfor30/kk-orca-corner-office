// How sharp the picture is drawn, from what a frame really costs on this machine.
// Down soon when it is too much. Up late, one step at a time, and only if the sharper
// picture would still fit. A step that did not hold is tried again later and later.
export const STEPS = [1, 0.85, 0.72, 0.6]
// The part of the graphics chip's time this page may take: more while somebody is
// using it, less while it only keeps them company.
const BUDGET = { live: 0.6, ambient: 0.5 }
const ENOUGH = 6, EASY = 12000, FIRST = 20000, LAST = 300000

export function clarity() {
  let step = 0, list = [], gear = '', since = 0, easy = 0, raised = -Infinity, wait = FIRST
  const clear = () => { list = []; easy = 0 }
  function move(to, now) {
    step = to
    since = now
    clear()
    return true
  }
  return {
    get step() {
      return step
    },
    /** One measured frame: `ms` of the graphics chip, at `rate` frames a second. `pixels(step)`
     * says how many there are to draw. True when the picture should change its size. */
    weigh(ms, rate, mode, now, pixels) {
      if (mode !== gear) {
        gear = mode
        clear()
      }
      list.push(ms)
      if (list.length > 9) list.shift()
      if (list.length < ENOUGH) return false
      const share = ([...list].sort((a, b) => a - b)[list.length >> 1] * rate) / 1000, most = BUDGET[mode] ?? BUDGET.live
      if (share > most) {
        easy = 0
        // Coarser only while that really means fewer pixels.
        const next = STEPS.findIndex((_, i) => i > step && pixels(i) < pixels(step) * 0.97)
        if (next < 0) return false
        // It came back too early: be more patient the next time.
        wait = now - raised < 60000 ? Math.min(LAST, wait * 2) : FIRST
        return move(next, now)
      }
      if (!step) return false
      let next = step - 1
      while (next && pixels(next) <= pixels(step)) next--
      if (share * (pixels(next) / pixels(step)) > most * 0.75) {
        easy = 0
        return false
      }
      easy ||= now
      if (now - easy < EASY || now - since < wait) return false
      raised = now
      return move(next, now)
    },
    /** Another mode was chosen by hand: full sharpness, and a clean start. */
    reset() {
      const was = step
      step = 0
      raised = -Infinity
      wait = FIRST
      clear()
      return was > 0
    },
  }
}
