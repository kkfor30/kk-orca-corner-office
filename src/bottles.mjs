import { called, shorten } from './house.mjs'
// Desktop-only mailbox. Sending, opening and checking a receipt are separate
// actions. A scene change never calls the send endpoint.
export const privateBot = (p) => !!p?.private
export function bottleBox({ tr, el, button, request, jump, stage, person, choose, close, notify, shown }) {
  const desktop = !!document.documentElement.dataset.desktop
  const drafts = new Map(),
    markers = new Map()
  const dock = button('', () => visit(first()), 'bottle-dock')
  const img = () => {
    const e = el('img')
    e.src = '../assets/treats/treat-bottle.svg'
    e.alt = ''
    return e
  }
  dock.hidden = true
  if (desktop) document.body.append(dock)
  let items = [],
    timer = 0,
    running = false,
    again = false,
    active = '',
    refreshEditor,
    mailList,
    submitted = 0
  const name = (id) => shorten((person(id)?.display || person(id)?.name || 'Bot'))
  const allowed = (p) => p?.kind === 'bot' && !p.paused && !p.offline && !p.unknown && !p.lost
  const finished = (item) => ['done', 'failed', 'chat'].includes(item.state)
  const first = () => items.find((i) => i.state === 'question') || items.find(finished) || items[0]
  const label = (state) =>
    ({
      waiting: tr('已送到，等 TA 开始', 'Delivered'),
      queued: tr('忙完就看', 'Queued'),
      running: tr('正在回应', 'Working on it'),
      question: tr('需要你回答', 'Needs your answer'),
      done: tr('回信到了', 'Reply ready'),
      failed: tr('这一轮没有完成', 'Turn did not finish'),
      chat: tr('打开聊天查看', 'Check the chat'),
      disconnected: tr('暂时查不到进度', 'Status unavailable'),
    })[state]
  function chatButton(id, token) {
    if(person(id)?.contact && person(id).contact!=='direct')return el('small',jump.chatHint(),'open-why')
    return button(tr('打开聊天', 'Open chat'), e => jump.open('bottleOpen', token ? { id, token } : { id }, e.currentTarget), 'bottle-chat')
  }
  function drawItems() {
    const top = first()
    dock.hidden = !top
    if (top) {
      dock.dataset.state = top.state
      dock.replaceChildren(
        img(),
        el(
          'span',
          name(top.id) + ' · ' + label(top.state) + (items.length > 1 ? '  +' + (items.length - 1) : ''),
        ),
      )
    }
    if (mailList?.isConnected) {
      mailList.replaceChildren()
      for (const item of items) {
        const b = button('', () => visit(item), 'bottle-row')
        b.append(img(), el('strong', name(item.id)), el('span', label(item.state) + '  ›'))
        mailList.append(b)
      }
    }
    const queued = new Set(
      items.filter((i) => i.state === 'queued' && Date.now() - i.at >= 4100).map((i) => i.id),
    )
    for (const [id, node] of markers)
      if (!queued.has(id)) {
        node.remove()
        markers.delete(id)
      }
    for (const id of queued)
      if (!markers.has(id)) {
        const b = button(
          '',
          () => visit(items.find((i) => i.id === id && i.state === 'queued')),
          'bottle-desk',
        )
        b.append(img(), el('span', label('queued')))
        b.title = name(id)
        markers.set(id, b)
        document.querySelector('#pins').append(b)
      }
    place()
  }
  function place() {
    for (const [id, node] of markers) {
      const a = stage()?.anchor(id)
      node.hidden = !a
      if (!a) continue
      const x = Math.max(4, Math.min(document.body.clientWidth - 78, a.x - 34))
      const y = Math.min(document.body.clientHeight - 35, a.foot + 19)
      node.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
    }
  }
  function fly(id, returning) {
    const a = stage()?.anchor(id)
    if (!a || !stage().bottleMotion || dock.hidden) return
    const r = dock.getBoundingClientRect(),
      x = r.left + 22,
      y = r.top + r.height / 2
    const bird = img()
    bird.className = 'bottle-surf'
    document.body.append(bird)
    const frames = [
      { left: a.x + 'px', top: a.y + 'px', rotate: '-28deg' },
      {
        left: (a.x + x) / 2 + 'px',
        top: Math.min(y - 58, (y + a.y) / 2 - 66) + 'px',
        rotate: '25deg',
      },
      { left: x + 'px', top: y + 'px', rotate: '-14deg' },
    ]
    const animation = bird.animate(returning ? frames : frames.reverse(), {
      duration: 1550,
      easing: 'ease-in-out',
    })
    animation.onfinish = animation.oncancel = () => bird.remove()
  }
  function later(ms) {
    clearTimeout(timer)
    if (shown() && items.length) timer = setTimeout(sync, ms)
  }
  async function sync() {
    if (!desktop || !shown()) return
    if (running) {
      again = true
      return
    }
    running = true
    const started = submitted
    try {
      const rows = await request('bottles')
      if (started !== submitted || !shown()) return
      const returned = rows.filter(
        (i) => i.state === 'done' && items.some((o) => o.token === i.token && !finished(o)),
      )
      items = rows
      drawItems()
      for (const item of returned) fly(item.id, true)
      later(
        items.some((i) => !finished(i))
          ? 6000
          : Math.max(1000, Math.min(...items.map((i) => i.at + 86400000 - Date.now()))),
      )
    } catch {
      later(9000)
    } finally {
      running = false
      if (again) {
        again = false
        void sync()
      }
    }
  }
  function visit(item) {
    if (!item) return
    choose(item.id)
    if (!finished(item)) return
    const target = document.querySelector('#menu .bottle-editor')
    if (!target) return
    const message = el('p', tr('正在拆信…', 'Opening…'), 'bottle-reply')
    const line = el('strong', name(item.id) + ' · ' + label(item.state))
    target.replaceChildren(line, message, chatButton(item.id, item.token))
    target.scrollIntoView({ block: 'nearest' })
    request('bottleRead', { token: item.token })
      .then((reply) => {
        if (reply?.text) message.textContent = reply.text
        else message.remove()
        if (reply) {
          submitted++
          items = items.filter((i) => i.token !== item.token)
          drawItems()
          if (items.length) void sync()
        }
      })
      .catch(() => {
        message.remove()
      })
  }
  function compose(id, onSent) {
    active = id
    const box = el('div', '', 'bottle-editor')
    if (!desktop) {
      box.append(el('p', tr('网页只能看，发消息请到电脑上的 Orca', 'Read only. Send messages in Orca.')))
      return box
    }
    const draft = drafts.get(id) || { text: '', state: '' }
    const area = el('textarea'),
      count = el('small'),
      send = button(tr('发出', 'Send'), null, 'send')
    const scope = el('div', '', 'bottle-scope'),
      message = el('div', '', 'bottle-status')
    message.setAttribute('role', 'status')
    area.rows = 3
    area.placeholder = tr('写一句话，可换行，最多 500 字', 'Write up to 500 characters')
    area.setAttribute('aria-label', area.placeholder)
    area.value = draft.text
    const update = () => {
      const p = person(id),
        ok = allowed(p),
        restricted = privateBot(p)
      const waiting = ['pending', 'unknown'].includes(draft.state)
      const n = Array.from(area.value).length
      count.textContent = n + ' / 500'
      const hint = restricted
        ? tr('在 '+called(p.computer??p.host)+' 上查看', 'View on '+called(p.computer??p.host))
        : !id
          ? tr('选一个收件人', 'Choose a recipient')
          : !ok
            ? tr('对方暂停、离线或状态不明，暂时不能发', 'Unavailable right now')
            : tr(
                '会真的发给 TA，TA 可能会回复或开始干活',
                'This sends a real message. They may reply or start work.',
              )
      scope.textContent = (id ? name(id) + ' · ' : '') + hint
      area.hidden = send.hidden = count.hidden = !!restricted
      area.readOnly = waiting || !ok
      send.disabled = waiting || !ok || !area.value.trim() || n > 500
      const state = {
        pending: tr('正在核对回执，请勿重发', 'Checking delivery. Do not resend.'),
        unavailable: tr('瓶子搁浅了，没有发出。原文已保留。', 'Not sent. Your draft is here.'),
        invalid: tr('没有发出，请检查内容和长度。', 'Not sent. Check your text and its length.'),
        unknown: tr(
          '瓶子搁浅了，结果不明。请打开聊天核对，不要重发。',
          'Delivery uncertain. Check chat and do not resend.',
        ),
      }[draft.state]
      message.replaceChildren()
      if (!restricted && state) {
        if (['unavailable', 'unknown'].includes(draft.state)) {
          const stranded = img()
          stranded.className = 'bottle-stranded'
          message.append(stranded)
        }
        message.append(el('span', state))
      }
      if (id && (restricted || waiting || items.some((i) => i.id === id))) message.append(chatButton(id))
    }
    area.oninput = () => {
      draft.text = area.value
      if (id) drafts.set(id, draft)
      update()
    }
    send.onclick = async () => {
      if (send.disabled || !allowed(person(id)) || privateBot(person(id))) return
      const token = crypto.randomUUID(),
        text = area.value
      draft.state = 'pending'
      drafts.set(id, draft)
      update()
      const result = await request('bottleSend', {
        id,
        text,
        requestId: token,
      }).catch(() => ({
        state: 'unknown',
      }))
      if (!['accepted', 'sent'].includes(result?.state)) {
        draft.state = result?.state || 'unknown'
        if (active === id) refreshEditor?.()
        notify(
          draft.state === 'unavailable'
            ? tr('没有发出，原文已保留', 'Not sent. Draft kept.')
            : tr('请核对漂流瓶回执', 'Check bottle status'),
        )
        return
      }
      drafts.delete(id)
      if(onSent&&box.isConnected)onSent()
      if (active === id && document.querySelector('#menu[data-open=true] .bottle-editor')) close()
      if (result.state === 'sent') {
        void sync()
        return
      }
      submitted++
      const item = {
        id,
        token,
        at: Date.now(),
        state: result.queued ? 'queued' : 'waiting',
      }
      items = [...items.filter((i) => i.token !== token), item]
      drawItems()
      if (!stage()?.bottleSent(id, result.queued)) fly(id, false)
      notify(name(id) + ' · ' + label(item.state))
      later(4800)
    }
    box.append(scope, area, count, send, message)
    refreshEditor = update
    update()
    return box
  }
  function rows() {
    mailList = el('div', '', 'bottle-list')
    queueMicrotask(drawItems)
    return mailList
  }
  return {
    compose,
    rows,
    sync,
    place,
    update() {
      if (desktop && document.querySelector('#menu[data-open=true] .bottle-editor')) refreshEditor?.()
    },
    pause() {
      clearTimeout(timer)
    },
  }
}
