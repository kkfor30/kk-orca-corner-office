import {portraitURL} from './personal.mjs'
import { bare, called, house } from './house.mjs'
import { tr } from './language.mjs'
import { stageEscape, restoreFocus } from './topbar.mjs'
// A house has its own focus and state. Only the second action follows the person.
import { duty, places } from './whereabouts.mjs'
import { outlineHouse } from './bay-sight.mjs'
import { answerAtWindow } from './bay-knock.mjs'

function describe(home, actor) {
  const p = home.resident,
    state = duty(p)
  const inside = tr('在家', 'Home'), away = tr('不在家', 'Away')
  if (state === 'absent') return [tr('未同步', 'Not synced'), p.offline ? tr('设备离线', 'Device offline') : tr('状态未知', 'Status unknown')]
  if (state === 'paused') return [inside, tr('已在 Orca 中暂停', 'Paused in Orca')]
  if (actor?.inside) return [inside, actor.visit === 'sleep' ? tr('在睡觉', 'Sleeping') : tr('在看电视', 'Watching TV')]
  if (actor?.visit === 'porch' && !actor.road) return [tr('在门口', 'On the porch'), places.porch]
  if (state === 'review') return [away, tr('等'+house.owner+'确认 '+p.asks+' 个问题', p.asks+' pending '+(p.asks===1?'question':'questions'))]
  if (state === 'working') return [away, p.taskTitle || tr('工作中', 'Working')]
  if (state === 'helpers') return [away, tr('等 '+p.waitingHelpers+' 位子 Worker', 'Waiting for '+p.waitingHelpers+(p.waitingHelpers===1?' worker':' workers'))]
  if (state === 'hold') return [away, p.failed ? tr('执行异常', 'Task failed') : tr('待确认状态未知', 'Approval status unknown')]
  if (!actor) return [tr('位置未知', 'Location unknown'), tr('空闲', 'Idle')]
  return [away, actor.road ? tr('在路上', 'On the way') : places[actor.visit] || tr('在工作室', 'In the studio')]
}
function element(tag, cls, text) {
  const e = document.createElement(tag)
  e.className = cls
  if (text) e.textContent = text
  return e
}
const name = (h) => bare(h).replace(/负责人$/, '') + tr('的家', '’s home')

export function visitors(surface, canvas, crew, project, openView, find, redraw, write) {
  const root = element('div', 'village-ui')
  const tip = element('span', 'village-tip')
  const outline = element('canvas', 'house-rim')
  outline.hidden = true
  let stamp, lastRim
  const card = element('section', 'house-call')
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-labelledby', 'house-title')
  const face = element('img', 'resident')
  face.alt = ''
  const body = element('div', 'house-copy')
  const title = element('strong', '')
  title.id = 'house-title'
  const host = element('span', 'address')
  const status = element('span', 'house-status')
  const subtitle = element('span', 'where')
  const close = element('button', 'close-house', '×')
  const knock = element('button', 'knock')
  const follow = element('button', 'follow')
  const actions = element('div', 'house-actions')
  const bottle = element('button', 'write-bottle')
  function translate() {
    close.setAttribute('aria-label', tr('关闭房卡', 'Close house card'))
    knock.textContent = tr('敲门', 'Knock')
    follow.textContent = tr('去找本人', 'Locate')
    bottle.textContent = tr('漂流瓶', 'Message')
  }
  translate()
  actions.append(knock, follow, bottle)
  body.append(title, host, status, subtitle)
  card.append(face, body, close, actions)
  const reply = element('div', 'window-reply')
  reply.setAttribute('role', 'status')
  const keys = element('div', 'home-keys')
  const homeKeys = new WeakMap()
  tip.hidden = card.hidden = reply.hidden = true
  root.append(outline, tip, card, reply, keys)
  surface.append(root)
  let town,
    pointed,
    active,
    restore,
    opener,
    timer,
    answer,
    reduced = false
  let signature = '',
    state = ''
  const at = (element, x, y) => {
    element.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
  }
  const cancelReply = () => {
    clearTimeout(timer)
    if (answer) {
      answer.close()
      answer = null
      town?.select(null)
      redraw(0)
    }
    delete reply.dataset.phase
    reply.hidden = true
    reply.replaceChildren()
  }
  function light(home) {
    if (pointed === home) return
    pointed = home
    town?.select(home)
    tip.hidden = true
    outline.hidden = true
    state = ''
  }
  function paint(w, h) {
    const home = pointed
    if (!home) return
    const actor = crew.get(home.id)
    const [where, activity] = describe(home, actor)
    const next = [home.id, home.name, home.resident.model.id, home.status, home.resident.host, where, activity, !!active].join('|')
    if (next !== state) {
      state = next
      if (active) {
        title.textContent = name(home)
        host.textContent = called(home.resident.computer??home.resident.host)
        status.hidden = !home.status
        status.textContent = home.status ? places.paused : ''
        subtitle.textContent = home.status ? activity : where + ' · ' + activity
        face.src = portraitURL(home.resident.model)
        knock.disabled = !!home.status || duty(home.resident) === 'absent' || !actor && duty(home.resident) === 'idle'
        bottle.hidden = knock.disabled || !write || home.resident.kind !== 'bot'
        if (knock.disabled && !reply.hidden) cancelReply()
      } else {
        tip.textContent = name(home) + ' · ' + activity
        tip.hidden = false
      }
    }
    if (active) {
      if (!reply.hidden) {
        const [x, y] = project(...home.door.elements.slice(12, 15))
        at(reply, x, y)
      }
      return
    }
    const [x, y] = project(...(home.badgeTip || home.ridge))
    if (outline.hidden || stamp !== lastRim) {
      outlineHouse(home, project, outline)
      outline.hidden = false
      lastRim = stamp
    }
    const wide = Math.min(145, w / 2 - 10)
    const top = y < (w < 700 ? 137 : 90) ? project(...home.threshold)[1] + 12 : y - 40
    at(tip, Math.max(wide, Math.min(w - wide, x)), Math.min(h - 45, top))
  }
  function dismiss(back = true, refocus = false) {
    let rest
    if (!active) {
      light(null)
      return
    }
    const homeKey = homeKeys.get(active)
    active = null
    cancelReply()
    card.hidden = true
    light(null)
    const undo = restore
    restore = null
    if (back) undo?.()
    else rest = undo
    if (refocus && opener) restoreFocus(opener, homeKey)
    opener = null
    return rest
  }
  function visit(home, key) {
    if (!town || !home?.name || document.querySelector('#confirm[open]')) return
    if (!active) restore = openView(home)
    else if (home !== active) {
      dismiss()
      restore = openView(home)
    }
    opener = key
    active = home
    light(home)
    if (!answer) town.select(null)
    outline.hidden = true
    tip.hidden = true
    card.hidden = false
    paint(canvas.clientWidth, canvas.clientHeight)
    const first = knock.disabled ? close : knock
    first.focus({ preventScroll: true })
  }
  function point(home) {
    if (active) return
    light(home || null)
    paint(canvas.clientWidth, canvas.clientHeight)
  }
  function sync(next) {
    if (town !== next) {
      dismiss(false)
      town = next
      signature = ''
      keys.replaceChildren()
    }
    const id = town?.homes.map((h) => h.name || '').join('|') || ''
    if (signature === id) return
    signature = id
    keys.replaceChildren()
    for (const home of town.homes) {
      if (!home.name) continue
      const b = element('button', 'home-key', name(home) + ' · ' + (called(home.resident.computer??home.resident.host)))
      b.onfocus = () => point(home)
      b.onblur = () => point(null)
      b.onclick = () => visit(home, b)
      homeKeys.set(home, b)
      keys.append(b)
    }
  }
  knock.onclick = () => {
    if (!active || knock.disabled) return
    cancelReply()
    const resident = crew.get(active.id)
    const here = resident?.inside || resident?.visit === 'porch'
    reply.dataset.home = here ? 'yes' : 'no'
    reply.classList.toggle('quiet', reduced)
    if (resident?.inside && resident.mesh) {
      answer = answerAtWindow(active, resident, reduced)
      town.select(active)
      reply.setAttribute('aria-label', name(active) + tr(' · 开窗挥手', ' · Waving at the window'))
      redraw(reduced ? 0 : answer.duration)
    } else {
      reply.removeAttribute('aria-label')
      reply.append(element('span', 'away-board', here ? tr('在门口', 'At the door') : tr('外出', 'Out')))
    }
    reply.hidden = false
    paint(canvas.clientWidth, canvas.clientHeight)
    if (!answer || reduced) timer = setTimeout(cancelReply, 2350)
  }
  close.onclick = () => dismiss(true, true)
  bottle.onclick = () => {
    if (!active || bottle.hidden) return
    const id = active.id
    dismiss()
    write(id)
  }
  follow.onclick = () => {
    const id = active?.id
    dismiss(false)
    if (id) find(id)
  }
  const abort = new AbortController()
  const options = { capture: true, signal: abort.signal }
  addEventListener('tide:language', () => {
    translate()
    if (!town) return
    state = signature = ''
    sync(town)
    if (active) {
      cancelReply()
      paint(canvas.clientWidth, canvas.clientHeight)
    }
  }, options)
  addEventListener(
    'keydown',
    (e) => {
      if (active && stageEscape(e)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        dismiss(true, true)
      }
    },
    options,
  )
  addEventListener(
    'pointerdown',
    (e) => {
      if (!root.contains(e.target) && e.target !== canvas) dismiss()
    },
    options,
  )
  card.onpointerdown = (e) => e.stopPropagation()
  card.onwheel = (e) => e.stopPropagation()
  card.ondblclick = (e) => e.stopPropagation()
  return {
    sync,
    point,
    visit,
    dismiss,
    tick(w, h, still, posture) {
      stamp = posture
      if (still && !reduced && answer) cancelReply()
      reduced = still
      if (answer) {
        const phase = answer.tick(still)
        if (!phase) cancelReply()
        else if (reply.dataset.phase !== phase) reply.dataset.phase = phase
      }
      paint(w, h)
    },
    moved() {
      restore = null
      point(null)
    },
    // The window uses wall time, while stage holds advance on frame time.
    get answering() {
      return !!answer && !reduced
    },
    get active() {
      return !!active
    },
    dispose() {
      abort.abort()
      cancelReply()
      root.remove()
    },
  }
}
