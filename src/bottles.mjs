import { deviceLabel, sourceParts } from './relations.mjs'
import { fitsMessage, messageLimit } from './message-size.mjs'
// Desktop-only mailbox. Sending, opening and checking a receipt are separate
// actions. A scene change never calls the send endpoint.
export const privateBot = (p) => !!p?.private
export function pickerDevice(p) {
  return deviceLabel(p.computer ?? p.host, p.private)
}
export function pickerCaption(p) {
  const name = p?.display || p?.name || 'Bot'
  const parts = sourceParts(p, name)
  if (!parts) return { name, suffix: '' }
  return { name: parts.name, suffix: ' ' + pickerDevice(p) + parts.number.replace(' ', ' #') }
}
export function pickerName(p) {
  const { name, suffix } = pickerCaption(p)
  return name + suffix
}
const normalized = text => text.trim().replaceAll('\r\n', '\n')
export const repeatsUnknown = draft => draft.blockedUntil > Date.now()
const needsReview = state => state === 'unknown' || state === 'checking'
const continuation = draft => (draft.canStartNew || draft.state === 'checking') && draft.text !== draft.synced
export const messageCount = length => length >= messageLimit - 500 ? length + ' / ' + messageLimit : ''
export function reviewHint({ conflict, state }, tr, invalid) {
  if (state === 'changed') return conflict
    ? tr('草稿已变更，主聊天已变化。', 'Draft and home chat changed.')
    : tr('主聊天已变化。', 'Home chat changed.')
  if (state === 'expired') {
    const status = conflict
      ? tr('草稿已变更，回执已过期。', 'Draft changed and receipt expired.')
      : tr('回执已过期。', 'Receipt expired.')
    return invalid ? status + tr('超出投递长度或字符无效。', ' Message too long or invalid.') : status
  }
  return tr('草稿已变更。', 'Draft changed.')
}
export function deliveryHint(draft, tr) {
  const separate = continuation(draft) && draft.text.trim() && normalized(draft.text) !== normalized(draft.synced)
  if (draft.state === 'checking') return separate
    ? tr('正在核对回执，当前草稿未保存。', 'Checking delivery. Current draft not saved.')
    : tr('正在核对回执…', 'Checking delivery…')
  if (draft.state === 'unknown') return separate
    ? tr('上一条结果不明，请核对聊天。当前草稿未保存。', 'Previous delivery uncertain. Check chat. Draft not saved.')
    : tr('结果不明，请核对原聊天。', 'Delivery uncertain. Check the original chat.')
}
// Most keystrokes cannot match. Compare only candidates of the same length,
// without keeping any prior message text in the page.
export function checkText(draft, refresh) {
  draft.check = draft.blockedUntil = undefined
  if (!draft.guards?.length || needsReview(draft.state)) return
  const text = normalized(draft.text)
  const candidates = draft.guards.filter(g => g.length === text.length && g.until > Date.now())
  if (!candidates.length) return
  const check = draft.check = crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(bytes => {
    if (draft.check !== check) return
    const digest = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
    draft.blockedUntil = candidates.find(g => g.digest === digest)?.until
  }).finally(() => {
    if (draft.check !== check) return
    draft.check = undefined
    refresh()
  })
}
export function bottleBox({ tr, el, button, request, jump, stage, person, choose, close, notify, shown }) {
  const desktop = !!document.documentElement.dataset.desktop
  const drafts = new Map(), threads = new Map(), signals = new Map()
  const rechecks = new Set()
  const saves = new Set()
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
  function refresh(draft) {
    desk?.changed()
    if (editor?.draft === draft && editor.box.isConnected) editor.update()
  }
  function updateGuards(draft, result) {
    if (result.guards) draft.guards = result.guards
    checkText(draft, () => refresh(draft))
  }
  // Receipt review takes precedence over restarting a draft conflict.
  // Keep a different local edit in the field, never in the worker's slot.
  function holdDelivery(draft, result, keep) {
    if (!keep) draft.text = result.draft.text
    draft.synced = result.draft.text
    draft.version = result.draft.version
    draft.state = result.delivery
    draft.canStartNew = result.delivery === 'unknown'
    if (draft.canStartNew) draft.conflict = false
    draft.sentEdits = draft.edits
    if (!draft.previous) {
      draft.previous = result.previous
      draft.sessionVersion = result.sessionVersion
    }
    updateGuards(draft, result)
    return false
  }
  async function hydrate(who, restart = false) {
    const draft = draftFor(who), start = draft.text, version = draft.version, edits = draft.edits
    // Two openings can see the same draft version but different last receipts.
    const load = draft.load = (draft.load || 0) + 1
    const verify = restart || draft.state === 'changed'
    let result = await request('bottleContext', verify ? { ...who, verify } : who)
    // An old receipt can outlive a switch to a verified home with no turns.
    const recheck = !verify && !draft.previous && draft.sessionVersion && result?.previous &&
      result.sessionVersion !== draft.sessionVersion && load === draft.load
    if (recheck) result = await request('bottleContext', { ...who, verify: true })
    if (!result || load !== draft.load) return false
    for (const item of result.turns) getTurn(who, item)
    if (draft.version !== version || draft.saving || draft.state === 'pending' || result.draft.version < version) return false
    const saved = result.draft.reviewed ? '' : result.draft.text
    const locked = needsReview(draft.state)
    if (draft.state === 'unknown' && !draft.canStartNew) {
      // A transport error is not proof. Only a receipt for this request
      // can reconcile it, even if a second window has already moved on.
      const ours = row => row.token === draft.requestId
      if (!result.guards?.some(ours) && !result.turns.some(ours)) return false
    }
    // Typing and then erasing is still an edit, even when the field started empty.
    const edited = draft.edits !== edits || draft.text !== draft.synced
    const keep = locked ? continuation(draft) || draft.edits !== draft.sentEdits : edited || draft.conflict || restart
    if (needsReview(result.delivery)) return holdDelivery(draft, result, keep)
    if (draft.state === 'unknown' && restart) return false
    // The action can only acknowledge a change that was already presented.
    if ((restart || recheck) && draft.sessionVersion && result.sessionVersion !== draft.sessionVersion &&
        (draft.state !== 'changed' || draft.reviewSession !== result.sessionVersion)) {
      draft.state = 'changed'
      draft.reviewSession = result.sessionVersion
      return false
    }
    if (restart) {
      // A competing draft can arrive while the review button is visible.
      // Further receipt checks are not edits and must not lift the save guard.
      if (draft.text !== saved && (draft.conflict || result.draft.version > version))
        draft.reviewedEdit = draft.edits ?? 0
      draft.synced = saved
      draft.version = result.draft.version
      draft.conflict = false
      draft.state = ''
    } else if (locked && keep) {
      // holdDelivery already adopted the claimed version. A refusal keeps
      // that version and its text, so protect a different edit before the
      // next await. Only a review or successful send clears the slot.
      const cleared = !saved && result.draft.version === version + 1 && (result.draft.reviewed || draft.state === 'checking')
      draft.conflict = !cleared && (result.draft.version > version || draft.text !== saved)
      if (!draft.conflict) {
        draft.synced = saved
        draft.version = result.draft.version
      }
      draft.state = ''
      draft.canStartNew = false
    } else if (locked || !draft.conflict && draft.text === start && !edited && !draft.state) {
      draft.text = draft.synced = saved
      draft.version = result.draft.version
      draft.state = ''
      draft.conflict = draft.canStartNew = false
    } else if (result.draft.version > version) {
      draft.conflict = true
    }
    updateGuards(draft, result)
    // A newer receipt may belong to a different home than the one being composed against.
    if (!restart && keep && draft.previous && result.previous && draft.sessionVersion !== result.sessionVersion) {
      draft.state = 'changed'
      draft.reviewSession = result.sessionVersion
      return false
    }
    if (!restart && draft.previous && !result.previous) {
      const checkedVersion = draft.version
      const current = verify ? result : await request('bottleContext', { ...who, verify: true })
      if (!current || load !== draft.load || draft.version !== checkedVersion || draft.saving || ['pending', 'unknown'].includes(draft.state)) return false
      if (needsReview(current.delivery)) return holdDelivery(draft, current, draft.conflict || draft.text !== draft.synced || draft.edits !== edits)
      draft.state = current.sessionVersion === draft.sessionVersion ? 'expired' : 'changed'
      draft.reviewSession = current.sessionVersion
      return false
    }
    if (draft.state === 'changed') {
      if (result.sessionVersion !== draft.sessionVersion) return false
      draft.state = ''
    }
    draft.previous = result.previous
    draft.sessionVersion = result.sessionVersion
    draft.reviewSession = undefined
    return true
  }
  // A closing editor may already be detached when the next view starts.
  function keepDraft(who, flush = false) {
    const saving = writeDraft(who, flush).finally(() => saves.delete(saving))
    saves.add(saving)
    return saving
  }
  async function flushDraft() {
    await Promise.all([desk?.flushDraft?.(), editor?.save(true), ...saves])
  }
  async function writeDraft(who, flush) {
    const draft = draftFor(who)
    // Blur, panel close and page hide may all be waiting on the same write.
    // Only one can take the next version after it resolves.
    while (draft.saving || draft.check) await (draft.saving || draft.check)
    if (draft.reviewedEdit === (draft.edits ?? 0)) return
    if (draft.text === draft.synced || draft.conflict || ['pending', 'checking', 'unknown'].includes(draft.state)) return
    const text = draft.text
    if (text.length > messageLimit || text.includes('\0') || repeatsUnknown(draft)) return
    if (person && !writable(who)) return
    draft.saving = request('bottleContext', { ...who, draft: text, version: draft.version }).then(result => {
      if (needsReview(result?.delivery)) {
        draft.conflict = true
        return true
      }
      if (result?.duplicate) {
        updateGuards(draft, result)
        refresh(draft)
      }
      if (result?.conflict) {
        draft.conflict = true
        refresh(draft)
      }
      if (!Number.isSafeInteger(result?.version)) return
      draft.version = result.version
      draft.synced = text
    }).catch(() => {}).finally(() => { delete draft.saving })
    if (await draft.saving) return reload(who).catch(() => refresh(draft))
    // Finish a newer edit made while this revision was being saved.
    if (flush && draft.synced === text && draft.text !== text) await writeDraft(who, true)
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
    editor,
    mailList,
    submitted = 0
  const name = (id) => pickerName(person(id))
  const allowed = (p) => p?.kind === 'bot' && !p.paused && !p.offline && !p.unknown && !p.lost
  const writable = who => {
    const p = person(who.id)
    return !!who.host && allowed(p) && !privateBot(p) && who.host === (p.computer ?? p.host)
  }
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
    const route = person(id)?.contact
    if (route && route !== 'direct') return null
    return button(tr('查看任务', 'Demo task'), e => jump.open('bottleOpen', { id, ...(who?.host ? { host: who.host } : {}), ...(token ? { token } : {}) }, e.currentTarget), 'bottle-chat')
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
  let subscription, retry, draftRevision, returning = true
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
      if (result.draftRevision !== draftRevision) {
        draftRevision = result.draftRevision
        for (const who of [editor?.who, desk?.recipient]) {
          if (who && writable(who)) void reload(who).catch(() => {})
        }
      }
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
    if (!item || !owns(target(item.id), item)) return
    if (item.desk && desk) return desk.open(item.id, dock, item)
    if (item.desk && finished(item)) return choose(item.id, item)
    choose(item.id)
    if (!finished(item)) return
    const editor = document.querySelector('#menu .bottle-editor')
    if (!editor) return
    const message = el('p', tr('正在拆信…', 'Opening…'), 'bottle-reply')
    const line = el('strong', name(item.id) + ' · ' + label(item.state))
    const chat = chatButton(item.id, item.token)
    editor.replaceChildren(line, message)
    if (chat) editor.append(chat)
    editor.scrollIntoView({ block: 'nearest' })
    request('bottleRead', { token: item.token })
      .then((reply) => {
        if (reply?.text) message.textContent = reply.text + (reply.truncated ? '…' : '')
        else message.remove()
        if (reply) {
          if (owns(target(item.id), item)) getTurn(target(item.id), item).read = true
          readDone(item.token)
        }
      })
      .catch(() => {
        message.textContent = tr('暂时无法读回信。', 'Reply unavailable.')
      })
  }
  // The simple view has no desk controller. Read a desk receipt without
  // creating a composer or consuming a preview before the full reply arrives.
  function readReply(item) {
    const who = target(item.id)
    const box = el('div', '', 'bottle-editor')
    const body = el('p', '', 'bottle-reply')
    body.tabIndex = 0
    body.setAttribute('role', 'status')
    const retry = button(tr('重试', 'Retry'), read)
    const dismiss = button(tr('标为已读', 'Mark read'), mark)
    const current = () => box.isConnected && !box.closest('dialog:not([open])') &&
      shown() && writable(who) && owns(who, item)
    async function mark() {
      if (!current() || dismiss.disabled) return
      dismiss.disabled = true
      const turn = getTurn(who, item)
      await acknowledge(turn).catch(() => {})
      dismiss.disabled = false
      dismiss.hidden = turn.read === true
    }
    async function read() {
      if (retry.disabled) return
      if (!current()) {
        body.textContent = tr('暂时无法读回信。', 'Reply unavailable.')
        retry.hidden = false
        return
      }
      retry.disabled = true
      retry.hidden = dismiss.hidden = true
      body.textContent = tr('正在拆信…', 'Opening…')
      const reply = await peek(item, true).catch(() => null)
      retry.disabled = false
      if (!current()) {
        body.textContent = tr('暂时无法读回信。', 'Reply unavailable.')
        retry.hidden = false
        return
      }
      if (reply?.full && reply.text) body.textContent = reply.text
      else if (reply?.chat && item.state !== 'done') body.textContent = label(item.state)
      else {
        body.textContent = tr('暂时无法读回信。', 'Reply unavailable.')
        retry.hidden = false
        dismiss.hidden = !reply?.chat
        return
      }
      await mark()
    }
    retry.hidden = dismiss.hidden = true
    box.append(body, retry, dismiss)
    const chat = chatButton(item.id, item.token, who)
    if (chat) box.append(chat)
    queueMicrotask(read)
    return box
  }
  async function reload(who) {
    if (!writable(who)) return
    const draft = draftFor(who), start = draft.text
    await hydrate(who)
    if (!writable(who)) return
    if (editor?.draft === draft && editor.area.value === start) editor.area.value = draft.text
    refresh(draft)
  }
  async function newMessage(who) {
    const draft = draftFor(who)
    if (draft.state !== 'unknown' || !draft.canStartNew || !writable(who) || draft.saving) return false
    draft.load++
    const saving = draft.saving = request('bottleContext', { ...who, review: draft.version }).then(result => {
      if (!Number.isSafeInteger(result?.version)) return false
      draft.version = result.version
      if (draft.text === draft.synced) draft.text = ''
      draft.synced = draft.state = ''
      draft.canStartNew = false
      updateGuards(draft, result)
      return true
    }).catch(() => false).finally(() => {
      delete draft.saving
      saves.delete(saving)
    })
    saves.add(saving)
    if (await saving) return true
    await reload(who).catch(() => {})
    return false
  }
  async function sendShared(who, viaDesk) {
    const { id } = who
    const draft = draftFor(who)
    if (!shown() || who.host !== target(id).host || !allowed(person(id)) || privateBot(person(id)) ||
      ['pending', 'checking', 'unknown', 'changed', 'expired'].includes(draft.state) || draft.conflict || draft.check || repeatsUnknown(draft) || !fitsMessage(draft.text)) return
    const { text, previous, sessionVersion } = draft
    if (draft.saving) {
      await draft.saving
      // A click authorizes only the text visible at that instant.
      if (draft.text !== text || viaDesk &&
          (draft.previous !== previous || draft.sessionVersion !== sessionVersion)) return
      return sendShared(who, viaDesk)
    }
    const token = 'v2-' + Date.now() + '-' + crypto.randomUUID()
    draft.load = (draft.load || 0) + 1
    draft.sentEdits = draft.edits
    draft.state = 'pending'
    desk?.changed()
    const result = await request('bottleSend', {
      ...who, text, requestId: token, draftVersion: draft.version,
      ...(viaDesk ? { desk: true, ...(previous ? { previous } : {}), ...(sessionVersion ? { sessionVersion } : {}) } : {}),
    }).catch(() => ({ state: 'unknown' }))
    const state = result?.state || 'unknown'
    if (needsReview(result?.delivery)) {
      draft.state = ''
      draft.conflict = true
      await reload(who).catch(() => refresh(draft))
      return state
    }
    if (result?.duplicate) {
      // A duplicate was rejected before claiming a version. Keep any local
      // edit and the old CAS version; never adopt a newer window's version.
      draft.state = ''
      updateGuards(draft, result)
      refresh(draft)
      return state
    }
    if (Number.isSafeInteger(result?.draftVersion)) {
      draft.version = result.draftVersion
      draft.synced = text
    }
    // Transport loss alone does not prove that the worker claimed this draft.
    draft.canStartNew = result?.state === 'unknown' && Number.isSafeInteger(result?.draftVersion)
    draft.requestId = token
    draft.conflict = state === 'conflict'
    draft.state = draft.conflict ? '' : state
    if (state === 'changed') draft.reviewSession = result.sessionVersion
    if (result?.guards) updateGuards(draft, result)
    if (state === 'accepted' || state === 'sent') {
      if (draft.text === text) draft.text = ''
      draft.synced = draft.state = ''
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
  function closeEditor(container) {
    if (!editor || container && !container.contains(editor.box)) return
    editor.headingSize?.disconnect()
    editor.visibility?.disconnect()
    void editor.save()
    editor = undefined
  }
  function compose(id, onSent, heading) {
    closeEditor()
    const box = el('div', '', 'bottle-editor')
    if (!desktop) {
      box.append(el('p', tr('网页只读', 'Read only')))
      return box
    }
    if (!id) {
      box.hidden = true
      return box
    }
    const who = target(id), draft = draftFor(who)
    const area = el('textarea'),
      count = el('small'),
      send = button(tr('发出', 'Send'), null, 'send')
    const scope = el('div', '', 'bottle-scope'),
      message = el('div', '', 'bottle-status')
    // An ellipsis can hide the computer suffix that distinguishes namesakes.
    let hint, visibleName, visible = true
    const showScope = () => {
      const recipient = name(id)
      scope.textContent = [(!visible || recipient !== visibleName) && recipient, hint].filter(Boolean).join(' · ')
    }
    const watch = label => {
      const text = label.querySelector?.('.mate-name') || label
      editor.headingSize = new ResizeObserver(() => {
        visibleName = text.clientWidth && text.scrollWidth <= text.clientWidth ? label.textContent : ''
        showScope()
      })
      editor.headingSize.observe(text)
      editor.visibility = new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= 0.99
        showScope()
      }, { threshold: 0.99 })
      editor.visibility.observe(label)
    }
    message.setAttribute('role', 'status')
    area.rows = 3
    area.setAttribute('aria-label', tr('消息', 'Message'))
    const save = flush => {
      if (writable(who) && (draft.saving || draft.text !== draft.synced)) return keepDraft(who, flush)
    }
    area.value = draft.text
    area.onblur = () => save()
    const update = () => {
      const p = person(id),
        moved = p && who.host !== (p.computer ?? p.host),
        ok = allowed(p) && !moved,
        restricted = privateBot(p)
      const waiting = draft.posting || ['pending', 'checking', 'unknown'].includes(draft.state)
      const hidden = restricted || moved || !p
      if (hidden) area.value = ''
      else if (area.value !== draft.text && (area.readOnly || document.activeElement !== area)) area.value = draft.text
      const n = area.value.trim().length
      count.textContent = hidden ? '' : messageCount(n)
      count.hidden = !count.textContent
      const review = !waiting && (draft.conflict || ['expired', 'changed'].includes(draft.state))
      const duplicate = repeatsUnknown(draft)
      const device = restricted && pickerDevice(p)
      hint = restricted
        ? tr('在 '+device+' 上查看', 'View on '+device)
        : moved ? tr('收件人所在电脑已变化，请重新选择', 'Recipient moved. Select again.')
          : !ok ? tr('当前无法发送', 'Sending unavailable') : ''
      showScope()
      area.hidden = send.hidden = hidden
      area.readOnly = hidden || waiting || !ok
      const valid = fitsMessage(area.value)
      send.disabled = restricted || waiting || review || !ok || !!draft.check || duplicate || !valid
      const state = duplicate ? tr('此消息结果不明，已拦截重发。', 'Delivery uncertain. Resend blocked.') : deliveryHint(draft, tr) || {
        pending: tr('正在发送…', 'Sending…'),
        unavailable: tr('未发出，草稿已保留。', 'Not sent. Draft kept.'),
        invalid: tr('消息无效，未发送。', 'Invalid message. Not sent.'),
      }[draft.state] || (n > 0 && !valid
        ? tr('超出投递长度或含不支持的字符。', 'Message too long for delivery or contains unsupported characters.') : '')
      message.replaceChildren()
      if (!hidden && review) {
        message.append(reviewHint(draft, tr, n > 0 && !valid))
        const restart = button(tr('核对后重新开始', 'Review and restart'), async () => {
          if (editor?.box !== box || !box.isConnected || !Array.from(message.children).includes(restart)) return
          await hydrate(who, true).catch(() => false)
          if (editor?.box === box && box.isConnected) update()
        })
        message.append(restart)
      }
      if (!hidden && state && !review) {
        if (['unavailable', 'unknown'].includes(draft.state)) {
          const stranded = img()
          stranded.className = 'bottle-stranded'
          message.append(stranded)
        }
        message.append(el('span', state))
      }
      if (ok && !restricted && needsReview(draft.state)) {
        const { version, canStartNew } = draft
        const label = canStartNew ? tr('已核对，写新消息', 'Checked chat, write a new message') : tr('重新核对回执', 'Check receipt again')
        message.append(button(label, async () => {
          if (editor?.box !== box || !box.isConnected) return
          if (!canStartNew) return reload(who).catch(() => {})
          if (version !== draft.version) return
          if (await newMessage(who) && editor?.box === box && box.isConnected) {
            update()
            area.focus()
          }
        }))
      }
      if (restricted || waiting || items.some(i => i.id === id)) {
        const chat = chatButton(id)
        if (chat) message.append(chat)
      }
    }
    area.oninput = () => {
      if (editor?.box !== box || !writable(who)) return
      draft.edits = (draft.edits || 0) + 1
      draft.text = area.value
      if (['unavailable', 'invalid'].includes(draft.state)) draft.state = ''
      checkText(draft, update)
      update()
    }
    send.onclick = async () => {
      if (send.disabled || editor?.box !== box || !box.isConnected) return
      // Keep this editor and any reopened copy locked through the blur save too.
      draft.posting = true
      update()
      let outcome
      try {
        outcome = await sendShared(who, false)
      } finally {
        draft.posting = false
        if (editor?.draft === draft && editor.box.isConnected) editor.update()
      }
      if (outcome === 'accepted' || outcome === 'sent') {
        if (onSent && box.isConnected) onSent()
        if (document.querySelector('#menu[data-open=true] .bottle-editor') === box) close()
      } else if (outcome && (editor?.box !== box || !box.isConnected || area.hidden)) {
        notify(outcome === 'unavailable'
          ? tr('未发出，草稿已保留。', 'Not sent. Draft kept.')
          : tr('请核对漂流瓶回执', 'Check bottle status'))
      }
    }
    box.append(scope, area, count, send, message)
    editor = { box, update, save, draft, area, who }
    if (heading) watch(heading)
    else queueMicrotask(() => {
      // The picker installs its selected radio alongside the new editor.
      if (editor?.box !== box) return
      const choice = box.previousElementSibling?.querySelector('.mate[aria-checked="true"] > span')
      if (choice) watch(choice)
    })
    update()
    // A different window may already have saved a desk draft. Hydrate once
    // per opening, without replacing input typed while the read was in flight.
    if (writable(who) && !draft.posting) void reload(who).catch(() => {})
    return box
  }
  function rows() {
    mailList = el('div', '', 'bottle-list')
    queueMicrotask(drawItems)
    return mailList
  }
  return {
    compose,
    readReply,
    closeEditor,
    flushDraft,
    rows,
    sync,
    place,
    resume,
    target,
    hydrate,
    newMessage,
    reload,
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
      if (editor?.box.isConnected) editor.update()
    },
    pause() {
      void flushDraft()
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
