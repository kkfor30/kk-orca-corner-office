import { called, shorten } from './house.mjs'
import { fitsMessage, messageLimit } from './message-size.mjs'
// Desktop-only mailbox. Sending, opening and checking a receipt are separate
// actions. A scene change never calls the send endpoint.
export const privateBot = (p) => !!p?.private
export function bottleBox({ tr, el, button, request, jump, stage, person, choose, close, notify, shown }) {
  const desktop = !!document.documentElement.dataset.desktop
  const drafts = new Map(), threads = new Map(), signals = new Map()
  const rechecks = new Set()
  // A desk can close before its first receipt, without any roster signal changing.
  const firstChecks = new Map()
  function cancelFirst(token) {
    clearTimeout(firstChecks.get(token))
    firstChecks.delete(token)
  }
  const markers = new Map()
  let desk
  const target = id => {
    const p = person(id)
    return p ? { id, host: p.computer ?? p.host } : { id }
  }
  const keyOf = ({ id, host }) => JSON.stringify([id, host])
  function thread(who) {
    const key = keyOf(who)
    if (!threads.has(key)) threads.set(key, [])
    return threads.get(key)
  }
  function draftFor(who) {
    const key = keyOf(who)
    if (!drafts.has(key)) drafts.set(key, { text: '', state: '', version: 0, synced: '' })
    return drafts.get(key)
  }
  function getTurn(who, item) {
    const turns = thread(who)
    let turn = turns.find(turn => turn.token === item.token)
    if (!turn) {
      turn = { token: item.token, at: item.at }
      turns.push(turn)
      turns.sort((a, b) => a.at - b.at)
    }
    if (!finished(turn) || finished(item)) turn.state = item.state
    if (item.prompt !== undefined) turn.prompt = item.prompt
    if (item.read) turn.read = true
    if (turns.length > 12) turns.shift()
    return turn
  }
  async function hydrate(who, restart = false) {
    const draft = draftFor(who), start = draft.text, version = draft.version
    const verify = restart || draft.state === 'changed'
    const result = await request('bottleContext', verify ? { ...who, verify } : who)
    if (!result) return false
    for (const item of result.turns) getTurn(who, item)
    if (draft.version !== version || draft.saving || ['pending', 'unknown'].includes(draft.state)) return false
    if (restart) {
      // The explicit review button never sends. Keep the local edit until
      // the user chooses to send or save it against this revision.
      draft.synced = result.draft.text
      draft.version = result.draft.version
      draft.conflict = false
      draft.state = ''
    } else if (draft.text === start && draft.text === draft.synced && !draft.state && !draft.conflict) {
      draft.text = draft.synced = result.draft.text
      draft.version = result.draft.version
    } else if (draft.text !== draft.synced && result.draft.version > version) {
      draft.conflict = true
    }
    if (!restart && draft.previous && !result.previous) {
      const current = verify ? result : await request('bottleContext', { ...who, verify: true })
      if (!current || draft.version !== version || draft.state === 'pending') return false
      draft.state = current.sessionVersion === draft.sessionVersion ? 'expired' : 'changed'
      return false
    }
    if (draft.state === 'changed') {
      if (result.sessionVersion !== draft.sessionVersion) return false
      draft.state = ''
    }
    draft.previous = result.previous
    draft.sessionVersion = result.sessionVersion
    return true
  }
  async function keepDraft(who) {
    const draft = draftFor(who)
    // Blur, panel close and page hide may all be waiting on the same write.
    // Only one can take the next version after it resolves.
    while (draft.saving) await draft.saving
    if (draft.text === draft.synced || draft.conflict || ['pending', 'unknown'].includes(draft.state)) return
    const text = draft.text
    draft.saving = request('bottleContext', { ...who, draft: text, version: draft.version }).then(result => {
      if (result?.conflict) {
        draft.conflict = true
        desk?.changed()
      }
      if (!Number.isSafeInteger(result?.version)) return
      draft.version = result.version
      draft.synced = text
    }).catch(() => {}).finally(() => { delete draft.saving })
    await draft.saving
  }
  const owns = (who, item) => who.id === item.id &&
    (item.host === undefined || item.host === who.host)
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
    again,
    active = '',
    refreshEditor,
    mailList,
    submitted = 0
  const name = (id) => shorten((person(id)?.display || person(id)?.name || 'Bot'))
  const allowed = (p) => p?.kind === 'bot' && !p.paused && !p.offline && !p.unknown && !p.lost
  const finished = (item) => ['done', 'failed', 'chat'].includes(item.state)
  const visibleRows = () => items.filter(item => !item.desk || finished(item) && !desk?.showing(item))
  const first = () => {
    const rows = visibleRows()
    return rows.find(i => i.state === 'question') || rows.find(finished) || rows[0]
  }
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
  function chatButton(id, token, who) {
    if(person(id)?.contact && person(id).contact!=='direct')return el('small',jump.chatHint(),'open-why')
    return button(tr('打开聊天', 'Open chat'), e => jump.open('bottleOpen', { id, ...(who?.host ? { host: who.host } : {}), ...(token ? { token } : {}) }, e.currentTarget), 'bottle-chat')
  }
  function drawItems() {
    const top = first()
    dock.hidden = !top
    if (top) {
      dock.dataset.state = top.state
      dock.toggleAttribute('data-desk', !!top.desk)
      const count = visibleRows().length
      dock.replaceChildren(
        img(),
        el(
          'span',
          name(top.id) + ' · ' + label(top.state) + (count > 1 ? '  +' + (count - 1) : ''),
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
      items.filter((i) => !i.desk && i.state === 'queued' && Date.now() - i.at >= 4100).map((i) => i.id),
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
  function watched() {
    return items.find(item => item.desk && !finished(item) && desk?.showing(item))?.token
  }
  const legacyPending = () => items.some(item => !item.desk && !finished(item))
  const needsPoll = () => watched() || legacyPending()
  let subscription, retry, returning = true
  function subscribe(revision) {
    if (!revision || subscription || !shown()) return
    const view = subscription = crypto.randomUUID()
    // The worker wakes all visible views on a change. Renew an idle lease
    // without querying any receipt or repainting the mailbox.
    void (async () => {
      while (shown() && subscription === view) {
        const result = await request('bottles', { view, since: revision })
        if (subscription !== view) return
        if (result?.revision !== revision) {
          subscription = null
          return sync()
        }
      }
    })().catch(() => {
      if (subscription !== view) return
      subscription = null
      retry = setTimeout(sync, 9000)
    })
  }
  function later(ms) {
    clearTimeout(timer)
    timer = 0
    if (shown() && needsPoll()) timer = setTimeout(sync, ms)
  }
  async function sync(once) {
    if (!desktop || !shown()) return
    if (typeof once === 'string') rechecks.add(once)
    if (running) {
      again = true
      return
    }
    running = true
    const started = submitted
    // Drain the finite roster-change queue before polling the open desk. A
    // reply in a different conversation must not be starved by an open one.
    const watch = rechecks.values().next().value || watched()
    rechecks.delete(watch)
    try {
      const result = await request('bottles', { snapshot: true, ...(watch ? { watch } : {}), ...((returning || once === true) ? { resume: true } : {}) })
      const rows = Array.isArray(result) ? result : result.rows
      if (!shown()) return
      returning = false
      subscribe(result.revision)
      if (started !== submitted) {
        if (watch && items.some(item => item.token === watch)) rechecks.add(watch)
        again = true
        return
      }
      const returned = rows.filter(item => !item.desk && item.state === 'done' &&
        items.some(old => old.token === item.token && !finished(old)))
      const tokens = new Set(rows.map(row => row.token))
      const removed = new Set(items.filter(old => old.desk && !tokens.has(old.token) && owns(target(old.id),old)).map(old => old.id))
      items = rows
      const pending = new Set(items.filter(item => item.desk && !finished(item)).map(item => item.token))
      for (const token of firstChecks.keys()) if (token === watch || !pending.has(token)) cancelFirst(token)
      for (const token of signals.keys()) if (!pending.has(token)) signals.delete(token)
      for (const token of rechecks) if (!pending.has(token)) rechecks.delete(token)
      for (const item of items) {
        const who = target(item.id)
        if (owns(who, item)) getTurn(who, item)
      }
      for (const id of removed) void hydrate(target(id)).then(() => desk?.changed()).catch(() => {})
      rememberSignals()
      drawItems()
      desk?.changed()
      for (const item of returned) fly(item.id, true)
      later(6000)
    } catch {
      clearTimeout(retry)
      retry = setTimeout(sync, 9000)
    } finally {
      running = false
      if (again || rechecks.size) {
        again = false
        void sync()
      }
    }
  }
  async function resume() {
    return sync(true)
  }
  function rememberSignals() {
    for (const item of items) {
      if (!item.desk || finished(item)) {
        signals.delete(item.token)
        continue
      }
      const p = person(item.id)
      if (!p || !owns(target(item.id), item)) continue
      const signal = [p.busy, p.idleSince, p.asks, p.offline, p.paused, p.unknown].join('/')
      const old = signals.get(item.token)
      signals.set(item.token, signal)
      if (old !== undefined && old !== signal) rechecks.add(item.token)
    }
  }
  function rosterChanged() {
    if (!shown()) return
    rememberSignals()
    // A change in activity can bring a scheduled check forward.
    if (rechecks.size && !running) void sync()
  }
  function readDone(token) {
    submitted++
    cancelFirst(token)
    signals.delete(token)
    rechecks.delete(token)
    items = items.filter(item => item.token !== token)
    drawItems()
    later(6000)
  }
  async function peek(turn, full) {
    return request('bottleRead', { token: turn.token, peek: true, ...(full ? { full: true } : {}) })
  }
  async function acknowledge(turn) {
    if (turn.read || turn.acknowledging) return
    turn.acknowledging = true
    try {
      const result = await request('bottleRead', { token: turn.token, acknowledge: true })
      if (result?.read) {
        turn.read = true
        readDone(turn.token)
      }
    } finally { turn.acknowledging = false }
  }
  function visit(item) {
    if (!item) return
    if (item.desk && desk) return desk.open(item.id, dock, item)
    choose(item.id)
    if (!finished(item)) return
    const editor = document.querySelector('#menu .bottle-editor')
    if (!editor) return
    const message = el('p', tr('正在拆信…', 'Opening…'), 'bottle-reply')
    const line = el('strong', name(item.id) + ' · ' + label(item.state))
    editor.replaceChildren(line, message, chatButton(item.id, item.token))
    editor.scrollIntoView({ block: 'nearest' })
    request('bottleRead', { token: item.token })
      .then((reply) => {
        if (reply?.text) message.textContent = reply.text + (reply.truncated ? '…' : '')
        else message.remove()
        if (reply) {
          getTurn(target(item.id), item).read = true
          readDone(item.token)
        }
      })
      .catch(() => {
        message.textContent = tr('暂时无法读回信，可打开原聊天。', 'Reply unavailable. You can open the original chat.')
      })
  }
  async function sendShared(who, viaDesk) {
    const { id } = who
    const draft = draftFor(who)
    if (!shown() || who.host !== target(id).host || !allowed(person(id)) || privateBot(person(id)) ||
      ['pending', 'unknown', 'changed', 'expired'].includes(draft.state) || draft.conflict || !fitsMessage(draft.text)) return
    if (draft.saving) {
      await draft.saving
      return sendShared(who, viaDesk)
    }
    const token = 'v2-' + Date.now() + '-' + crypto.randomUUID()
    const text = draft.text
    const { previous, sessionVersion } = draft
    draft.state = 'pending'
    desk?.changed()
    const result = await request('bottleSend', {
      ...who, text, requestId: token, draftVersion: draft.version,
      ...(viaDesk ? { desk: true, ...(previous ? { previous } : {}), ...(sessionVersion ? { sessionVersion } : {}) } : {}),
    }).catch(() => ({ state: 'unknown' }))
    const state = result?.state || 'unknown'
    if (Number.isSafeInteger(result?.draftVersion)) {
      draft.version = result.draftVersion
      draft.synced = text
    }
    draft.conflict = state === 'conflict'
    draft.state = draft.conflict ? '' : state
    if (state === 'accepted' || state === 'sent') {
      draft.text = draft.synced = draft.state = ''
      draft.previous = token
      draft.sessionVersion = result.sessionVersion
      if (state === 'accepted') {
        const item = { ...who, token, at: Date.now(), state: result.queued ? 'queued' : 'waiting', desk: viaDesk }
        submitted++
        items = [...items.filter(i => i.token !== token), item]
        const turn = getTurn(who, item)
        turn.prompt = text.trim()
        if (viaDesk && shown()) {
          firstChecks.set(token, setTimeout(() => {
            firstChecks.delete(token)
            void sync(token)
          }, 4800))
        } else if (!viaDesk) {
          if (!stage()?.bottleSent(id, result.queued)) fly(id, false)
          notify(name(id) + ' · ' + label(item.state))
        }
      } else void sync()
      drawItems()
      rosterChanged()
      if (!viaDesk) later(4800)
    }
    desk?.changed()
    return state
  }
  function compose(id, onSent) {
    active = id
    const box = el('div', '', 'bottle-editor')
    if (!desktop) {
      box.append(el('p', tr('网页只能看，发消息请到电脑上的 Orca', 'Read only. Send messages in Orca.')))
      return box
    }
    const who = target(id), draft = draftFor(who)
    const area = el('textarea'),
      count = el('small'),
      send = button(tr('发出', 'Send'), null, 'send')
    const scope = el('div', '', 'bottle-scope'),
      message = el('div', '', 'bottle-status')
    message.setAttribute('role', 'status')
    area.rows = 3
    area.placeholder = tr('写给这位成员，可换行', 'Write a message to this member')
    area.setAttribute('aria-label', area.placeholder)
    area.value = draft.text
    const update = () => {
      const p = person(id),
        ok = allowed(p),
        restricted = privateBot(p)
      const waiting = ['pending', 'unknown'].includes(draft.state)
      if (area.value !== draft.text && document.activeElement !== area) area.value = draft.text
      const n = area.value.trim().length
      count.textContent = n + ' / ' + messageLimit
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
      const review = draft.conflict || ['expired', 'changed'].includes(draft.state)
      send.disabled = waiting || review || !ok || !fitsMessage(area.value)
      const state = {
        changed: tr('主聊天已变化，请到 Orca 核对。', 'The home chat changed. Check in Orca.'),
        pending: tr('正在核对回执，请勿重发', 'Checking delivery. Do not resend.'),
        unavailable: tr('瓶子搁浅了，没有发出。原文已保留。', 'Not sent. Your draft is here.'),
        invalid: tr('没有发出，请检查内容和长度。', 'Not sent. Check your text and its length.'),
        unknown: tr(
          '瓶子搁浅了，结果不明。请打开聊天核对，不要重发。',
          'Delivery uncertain. Check chat and do not resend.',
        ),
      }[draft.state] || (n > 0 && !fitsMessage(area.value)
        ? tr('超出投递长度或含不支持的字符。', 'Message too long for delivery or contains unsupported characters.') : '')
      message.replaceChildren()
      if (!restricted && review) {
        if (draft.conflict) message.append(tr('草稿已变更，请核对后再发。', 'Draft changed. Review before sending.'))
        if (draft.state === 'expired') message.append(tr('回执已过期。', 'Receipt expired.'))
        message.append(button(tr('核对后重新开始', 'Review and restart'), async () => {
          if (await hydrate(who, true).catch(() => false)) update()
        }))
      }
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
      update()
    }
    send.onclick = async () => {
      const outcome = await postBottle()
      if (outcome === 'accepted' || outcome === 'sent') {
        if (onSent && box.isConnected) onSent()
        if (active === id && document.querySelector('#menu[data-open=true] .bottle-editor')) close()
      } else if (outcome) {
        if (active === id) refreshEditor?.()
        notify(outcome === 'unavailable'
          ? tr('没有发出，原文已保留', 'Not sent. Draft kept.')
          : tr('请核对漂流瓶回执', 'Check bottle status'))
      }
    }
    async function postBottle() {
      if (send.disabled) return
      const pending = sendShared(who, false)
      update()
      return pending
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
    resume,
    target,
    hydrate,
    keepDraft,
    thread,
    draftFor,
    label,
    send: sendShared,
    chatButton,
    peek,
    acknowledge,
    attachDesk(controller) { desk = controller },
    viewChanged() { drawItems(); later(6000) },
    watchCurrent() {
      if (watched()) void sync()
      else later(6000)
    },
    update() {
      rosterChanged()
      desk?.changed()
      if (desktop && document.querySelector('#menu[data-open=true] .bottle-editor')) refreshEditor?.()
    },
    pause() {
      void desk?.flushDraft?.()
      returning = true
      clearTimeout(retry)
      if (subscription) {
        void request('bottles', { view: subscription, pause: true }).catch(() => {})
        subscription = null
      }
      for (const token of firstChecks.keys()) cancelFirst(token)
      clearTimeout(timer)
      timer = 0
    },
  }
}
