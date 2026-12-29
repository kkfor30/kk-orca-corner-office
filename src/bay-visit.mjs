import {portraitURL} from './personal.mjs'
import { bare, called, house } from './house.mjs'
// A house has its own focus and state. Only the second action follows the person.
import { duty, places } from './whereabouts.mjs'
import { outlineHouse } from './bay-sight.mjs'
import { answerAtWindow } from './bay-knock.mjs'

function describe(home, actor) {
  const p = home.resident,
    state = duty(p)
  if (state === 'absent') return ['未同步', p.offline ? '设备离线' : '状态未知']
  if (state === 'paused') return ['在家', '你在 Orca 里暂停了 TA']
  if (actor?.inside) return ['在家', actor.visit === 'sleep' ? '在睡觉' : '在看电视']
  if (actor?.visit === 'porch' && !actor.road) return ['在门口', '看烟花']
  if (state === 'review') return ['不在家', '等 '+house.owner+' 确认 ' + p.asks + ' 个问题']
  if (state === 'working') return ['不在家', p.taskTitle || '工作中']
  if (state === 'helpers') return ['不在家', '等 ' + p.waitingHelpers + ' 位助手']
  if (state === 'hold') return ['不在家', p.failed ? '执行异常' : '待确认状态未知']
  if (!actor) return ['位置未知', '空闲']
  return ['不在家', actor.road ? '在路上' : places[actor.visit] || '在工作室']
}
function element(tag, cls, text) {
  const e = document.createElement(tag)
  e.className = cls
  if (text) e.textContent = text
  return e
}
const name = (h) => bare(h).replace(/负责人$/, '') + '的家'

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
  close.setAttribute('aria-label', '关闭房卡')
  const knock = element('button', 'knock', '敲门')
  const follow = element('button', 'follow', '去找本人')
  const actions = element('div', 'house-actions')
  const bottle = element('button', 'write-bottle', '漂流瓶')
  actions.append(knock, follow, bottle)
  body.append(title, host, status, subtitle)
  card.append(face, body, close, actions)
  const reply = element('div', 'window-reply')
  reply.setAttribute('role', 'status')
  const keys = element('div', 'home-keys')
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
    const [where, activity] = describe(home, crew.get(home.id))
    const next = [home.id, home.name, home.resident.model.id, where, activity, !!active].join('|')
    if (next !== state) {
      state = next
      if (active) {
        title.textContent = name(home)
        host.textContent = called(home.resident.computer??home.resident.host)
        status.hidden = !home.status
        status.textContent = home.status
        subtitle.textContent = home.status ? activity : where + ' · ' + activity
        face.src = portraitURL(home.resident.model)
        knock.disabled = !!home.status || where === '未同步' || where === '位置未知'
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
    active = null
    cancelReply()
    card.hidden = true
    light(null)
    const undo = restore
    restore = null
    if (back) undo?.()
    else rest = undo
    if (refocus && opener?.isConnected) opener.focus({ preventScroll: true })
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
      reply.setAttribute('aria-label', name(active) + ' · 开窗挥手')
      redraw(reduced ? 0 : answer.duration)
    } else {
      reply.removeAttribute('aria-label')
      reply.append(element('span', 'away-board', here ? '在门口' : '外出'))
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
    if (!town) return
    state = signature = ''
    sync(town)
  }, options)
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && active) {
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
