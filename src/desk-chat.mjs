import { renderMarkdown } from './markdown.mjs'
import { fitsMessage, replyPreview } from './message-size.mjs'

const same = (a, b) => a?.id === b?.id && a?.host === b?.host
const bound = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
const pending = turn => turn && ['waiting', 'queued', 'running', 'question', 'disconnected'].includes(turn.state)
const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

function copyMessage(event, body, source) {
  const selection = document.getSelection()
  if (!event.clipboardData || !source || !selection?.rangeCount || selection.isCollapsed ||
      !body.contains(selection.anchorNode) || !body.contains(selection.focusNode)) return
  const contents = document.createRange()
  contents.selectNodeContents(body)
  if (selection.getRangeAt(0).toString() !== contents.toString()) return
  event.clipboardData.setData('text/plain', source)
  event.preventDefault()
}

export function deskChat({ tr, el, button, portrait, person, mailbox, stage, member, readOnly }) {
  let selected, origin, ui, lastPaint, lastText, lastPreview, receipt, composing = false, expanded = false
  let size, viewport, lastPosition, lastBounds, lastStyle, occupied, checked
  const wide = matchMedia('(min-width: 761px)')
  const node = (tag, className = '') => el(tag, '', className)
  const targets = new Map()
  // A viewport-rooted observer includes clipping by both the history and
  // the outer sheet. Observe the reply, never its (possibly long) prompt.
  const visible = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, intersectionRect } of entries) {
      const turn = targets.get(target)
      if (!turn || turn.read || !selected || document.hidden || !target.isConnected ||
          !isIntersecting || !intersectionRect.height || !intersectionRect.width ||
          !target.checkVisibility({ visibilityProperty: true })) continue
      visible.unobserve(target)
      void mailbox.acknowledge(turn).catch(() => {})
    }
  })

  function available(p) {
    return p?.kind === 'bot' && !p.private && !p.paused && !p.offline && !p.unknown && !p.lost
  }

  function create() {
    const root = node('section', 'desk-chat')
    root.hidden = true
    root.style.visibility = 'hidden'
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = new URL('./desk-chat.css', import.meta.url)
    css.onload = () => { root.style.removeProperty('visibility'); changed() }
    css.onerror = () => root.style.removeProperty('visibility')
    document.head.append(css)
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-labelledby', 'desk-chat-name')
    const heading = node('div', 'desk-chat-head'), avatar = node('span', 'desk-chat-avatar')
    const name = node('strong')
    name.id = 'desk-chat-name'
    const tools = node('div', 'desk-chat-tools')
    const toggle = button('', () => setExpanded(!expanded), 'desk-chat-toggle')
    const original = node('span', 'desk-chat-original')
    const menu = button('⋯', () => {
      const id = selected?.id
      if (id) { close(false); member(id) }
    }, 'desk-chat-icon')
    const dismiss = button('×', () => close(true), 'desk-chat-icon')
    tools.append(toggle, menu, dismiss)
    heading.append(avatar, name, tools)
    const summary = node('div', 'desk-chat-summary desk-chat-markdown')
    summary.hidden = true
    summary.addEventListener('copy', event => copyMessage(event, summary, lastPreview))
    const history = node('ol', 'desk-chat-history')
    history.tabIndex = 0
    const status = node('div', 'desk-chat-status')
    status.setAttribute('role', 'status')
    const error = node('p', 'desk-chat-error')
    error.setAttribute('aria-live', 'polite')
    const restart = button('', async () => {
      const who = selected
      restart.disabled = true
      const ok = await mailbox.hydrate(who, true).catch(() => false)
      restart.disabled = false
      if (!same(who, selected)) return
      paint()
      if (ok) area.focus()
      else error.textContent = tr('暂时无法核对，请稍后重试。', 'Cannot verify yet. Try again later.')
    }, 'desk-chat-action')
    const form = node('form', 'desk-chat-form')
    const area = node('textarea'), send = button('↑', null, 'desk-chat-send')
    area.rows = 1
    send.type = 'submit'
    area.addEventListener('compositionstart', () => { composing = true })
    area.addEventListener('compositionend', () => {
      composing = false
      saveDraft()
    })
    area.oninput = saveDraft
    area.onblur = () => { if (selected && !composing) void mailbox.keepDraft(selected) }
    area.onkeydown = event => {
      if (event.key !== 'Enter' || event.isComposing || composing || event.keyCode === 229 || event.shiftKey || event.altKey) return
      event.preventDefault()
      form.requestSubmit()
    }
    form.onsubmit = event => {
      event.preventDefault()
      if (!send.disabled && !composing && selected) {
        receipt = undefined
        void mailbox.send(selected, true)
      }
    }
    form.append(area, send)
    root.append(heading, summary, history, status, error, restart, original, form)
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !composing && !event.isComposing) {
        event.stopPropagation()
        close(true)
      }
    })
    document.body.append(root)
    return { root, avatar, name, toggle, original, menu, dismiss, summary, history, status, error, restart, area, send }
  }

  function saveDraft() {
    if (!selected) return
    const draft = mailbox.draftFor(selected)
    draft.text = ui.area.value
    if (['unavailable', 'invalid'].includes(draft.state)) draft.state = ''
    paintForm()
  }
  function paintForm() {
    const draft = mailbox.draftFor(selected)
    if (ui.area.value !== draft.text && !composing) ui.area.value = draft.text
    const availableNow = same(selected, mailbox.target(selected.id)) && available(person(selected.id))
    const review = draft.conflict || ['expired', 'changed'].includes(draft.state)
    ui.area.readOnly = !availableNow || ['pending', 'unknown'].includes(draft.state)
    ui.restart.hidden = !review || ui.area.readOnly
    ui.send.disabled = review || ui.area.readOnly || !fitsMessage(draft.text)
    const copy = ({
      pending: tr('正在投递…', 'Sending…'),
      unknown: tr('未能确认送达，请在原聊天核对。', 'Delivery uncertain. Check the original chat.'),
      unavailable: tr('未发出，草稿已保留。', 'Not sent. Draft kept.'),
      changed: tr('主聊天已变化，请在 Orca 核对。', 'The home chat changed. Check in Orca.'),
      expired: tr('回执已过期，草稿已保留。', 'Receipt expired. Draft kept.'),
      invalid: tr('这条消息无法投递。', 'This message could not be sent.'),
    })[draft.state] || (!availableNow ? tr('当前无法发送，草稿已保留。', 'Sending unavailable. Draft kept.')
      : draft.text.trim() && !fitsMessage(draft.text) ? tr('超出投递长度或含不支持的字符。', 'Message too long for delivery or contains unsupported characters.') : '')
    const message = draft.conflict ? tr('草稿已变更，请核对后再发。', 'Draft changed. Review before sending.') : copy
    if (ui.error.textContent !== message) ui.error.textContent = message
    ui.error.hidden = !message
  }
  function originalButton(turn) {
    return mailbox.chatButton(selected.id, ['expired', 'changed'].includes(mailbox.draftFor(selected).state) ? undefined : turn?.token, selected)
  }
  function resultCopy(turn) {
    if (turn.lookupFailed) return tr('暂时无法读回信', 'Reply unavailable')
    if (turn.chat || turn.state === 'chat') return tr('无法核对这轮回信，请看原聊天。', 'This reply could not be matched. Check the original chat.')
    return mailbox.label(turn.state)
  }
  function message(text, fromUser = false) {
    const body = node('div', 'desk-chat-message desk-chat-markdown' + (fromUser ? ' from-user' : ''))
    body.append(renderMarkdown(text))
    body.addEventListener('copy', event => copyMessage(event, body, text))
    return body
  }
  function paintHistory(turns, latest) {
    const atEnd = ui.history.scrollHeight - ui.history.scrollTop <= ui.history.clientHeight + 20
    const prior = ui.history.scrollTop
    const list = document.createDocumentFragment()
    for (const turn of turns) {
      const item = node('li')
      if (turn.prompt) item.append(message(turn.prompt, true))
      const text = turn.full || turn.preview
      if (text) item.append(message(text + (!turn.full && turn.truncated ? '…' : '')))
      if (turn.state === 'done' && !turn.full && (!turn.preview || turn.truncated) && !turn.chat) {
        const read = button(turn.reading ? tr('正在读…', 'Reading…') : tr('读取完整回信', 'Read full reply'),
          () => void readReply(turn, true), 'desk-chat-action')
        read.disabled = !!turn.reading
        item.append(read)
      }
      if (turn !== latest && (turn.chat || turn.state === 'chat' || turn.state === 'failed')) {
        item.append(el('small', resultCopy(turn)))
      }
      list.append(item)
    }
    ui.history.replaceChildren(list)
    ui.history.scrollTop = atEnd ? ui.history.scrollHeight : prior
    if (receipt) {
      const index = turns.indexOf(latest)
      const row = ui.history.children[index]
      if (row) ui.history.scrollTop = row.offsetTop - ui.history.offsetTop
    }
  }
  function paint() {
    if (!selected || ui.root.hidden) return
    const p = person(selected.id)
    if (!same(selected, mailbox.target(selected.id)) || p?.private) return close(false)
    const turns = mailbox.thread(selected)
    const latest = turns.find(turn => turn.token === receipt) ?? turns.at(-1)
    const title = p?.display || p?.name || 'Bot'
    const lookup = selected
    const words = tr('zh', 'en')
    const draftState = mailbox.draftFor(selected).state
    const heading = [title, p?.model?.id, p?.contact, latest?.token, words, draftState].join('/')
    if (lastText !== heading) {
      lastText = heading
      ui.name.textContent = title
      const image = portrait(p)
      ui.avatar.replaceChildren(...(image ? [image] : []))
      ui.original.replaceChildren(originalButton(latest))
      for (const [control, label] of [
        [ui.menu, tr('成员菜单', 'Member menu')],
        [ui.dismiss, tr('关闭对话', 'Close conversation')],
        [ui.send, tr('发送消息', 'Send message')],
        [ui.area, tr('发消息给 ', 'Message ') + title],
        [ui.history, tr('对话记录', 'Conversation')],
      ]) control.setAttribute('aria-label', label)
      ui.send.title = tr('发送（Enter，Shift + Enter 换行）', 'Send (Enter; Shift + Enter for new line)')
      ui.restart.textContent = tr('核对后重新开始', 'Review and restart')
    }
    const showReply = expanded || wide.matches
    const unread = !showReply && turns.some(turn => !turn.read && ['done', 'failed', 'chat'].includes(turn.state))
    ui.toggle.textContent = expanded ? tr('收起', 'Collapse')
      : unread ? tr('对话有更新', 'Unread update') : tr('展开对话', 'Expand')
    ui.toggle.setAttribute('aria-expanded', String(expanded))
    ui.area.placeholder = latest ? tr('接着问…', 'Ask a follow-up…') : tr('写一句话…', 'Write a message…')
    paintForm()
    if (!expanded && showReply) {
      const copy = (latest?.preview || '') + (latest?.truncated ? '…' : '')
      if (lastPreview !== copy) {
        lastPreview = copy
        ui.summary.replaceChildren(renderMarkdown(copy, { preview: true }))
        ui.summary.hidden = !copy
      }
    }
    const view = [words, expanded, showReply, draftState, latest?.token, ...turns.flatMap(turn => [
      turn.token, turn.state, turn.preview, turn.full, turn.truncated, turn.chat, turn.reading, turn.lookupFailed,
    ])]
    if (!lastPaint || view.length !== lastPaint.length || view.some((part, i) => part !== lastPaint[i])) {
      lastPaint = view
      if (expanded) paintHistory(turns, latest)
      const state = latest && (showReply ? latest.state !== 'done' || latest.chat || latest.lookupFailed : pending(latest))
      const showStatus = state && !['pending', 'unknown', 'changed'].includes(mailbox.draftFor(selected).state)
      ui.status.hidden = !showStatus
      ui.status.replaceChildren()
      if (showStatus) {
        ui.status.append(el('span', resultCopy(latest)))
        if (latest.state === 'failed' && latest.prompt) {
          ui.status.append(button(tr('放回输入框', 'Restore draft'), () => {
            if (!same(lookup, selected) || ui.area.value) {
              ui.area.focus()
              return
            }
            ui.area.value = latest.prompt
            saveDraft()
            ui.area.focus()
          }, 'desk-chat-action'))
        }
      }
    }
    visible.disconnect()
    targets.clear()
    if (showReply && !document.hidden) {
      for (const [index, turn] of turns.entries()) {
        if (turn.read || !expanded && turn !== latest) continue
        const row = ui.history.children[index]
        const target = turn.chat || ['failed', 'chat'].includes(turn.state)
          ? turn === latest ? ui.status.querySelector('span') : row?.querySelector(':scope > small')
          : expanded ? row?.querySelector('.desk-chat-message:not(.from-user)') : !ui.summary.hidden && ui.summary
        if (target) { targets.set(target, turn); visible.observe(target) }
      }
    }
    if (showReply && latest?.state === 'done' && !latest.chat && !latest.lookupFailed && !latest.reading &&
        (expanded ? !latest.full : !latest.preview) && !document.hidden) void readReply(latest, expanded)
  }

  async function readReply(turn, full) {
    if (!selected || turn.reading || document.hidden || document.body.classList.contains('on-plinth')) return
    const who = selected
    turn.reading = true
    turn.lookupFailed = false
    try {
      const result = await mailbox.peek(turn, full)
      if (result?.text) {
        if (result.full === true) turn.full = result.text
        const preview = result.full ? replyPreview(result.text) : result
        turn.preview = preview.text
        turn.truncated = preview.truncated
      } else if (result?.chat) turn.chat = true
      else turn.lookupFailed = true
    } catch {
      turn.lookupFailed = true
    } finally {
      turn.reading = false
      if (same(who, selected)) paint()
    }
  }
  const resize = new ResizeObserver(entries => {
    const box = entries[0]?.borderBoxSize?.[0]
    if (!box || !selected) return
    size = { width: box.inlineSize, height: box.blockSize }
    place()
  })
  function place(projected) {
    if (projected) occupied = projected
    if (!selected || expanded || !wide.matches || !size || !occupied || ui.root.hidden) return
    const area = stage()?.reviewBounds(selected.id)
    const [width, height] = viewport
    const maxX = width - size.width - 12, maxY = height - size.height - (width <= 950 ? 102 : 58)
    const visible = area && area.x > 8 && area.x < width - 8 && area.top > 44 && area.bottom < height - 45
    const key = visible ? [area.x, area.top, area.bottom, area.left, area.right, width, height, size.width, size.height]
      .map(Math.round).join('/') : 'edge/' + width + '/' + height + '/' + size.width + '/' + size.height
    const clear = box => !occupied.some(obstacle => intersects(obstacle, box))
    const sameObstacles = () => checked?.length === occupied.length && occupied.every((box, i) => {
      const old = checked[i]
      return Math.abs(box.left - old.left) < 1 && Math.abs(box.right - old.right) < 1 &&
        Math.abs(box.top - old.top) < 1 && Math.abs(box.bottom - old.bottom) < 1
    })
    if (key === lastPosition && (!visible || (lastBounds ? clear(lastBounds) : sameObstacles()))) return
    lastPosition = key
    checked = occupied
    const rect = (x, y) => ({ left: x, right: x + size.width, top: y, bottom: y + size.height })
    // Slide along each side only while the tail can still point to the actor.
    // Use projected obstacle edges to find a gap without measuring any DOM.
    function along(arrow, fixed, horizontal) {
      const fixedMin = horizontal ? 62 : 12, fixedMax = horizontal ? maxY : maxX
      if (fixed < fixedMin || fixed > fixedMax) return
      const anchor = horizontal ? area.x : area.y
      const length = horizontal ? size.width : size.height
      const min = Math.max(horizontal ? 12 : 62, anchor - length + 18)
      const max = Math.min(horizontal ? maxX : maxY, anchor - 18)
      if (min > max) return
      const ideal = bound(anchor - length / 2, min, max)
      const candidate = offset => horizontal ? rect(offset, fixed) : rect(fixed, offset)
      let offset = ideal
      if (!clear(candidate(ideal))) {
        const edges = occupied.flatMap(box => horizontal
          ? [box.left - length - 2, box.right + 2] : [box.top - length - 2, box.bottom + 2])
        offset = [min, max, ...edges].filter(edge => edge >= min && edge <= max)
          .sort((a, b) => Math.abs(ideal - a) - Math.abs(ideal - b)).find(edge => clear(candidate(edge)))
        if (offset === undefined) return
      }
      return { box: candidate(offset), arrow, tail: anchor - offset }
    }
    const match = visible && (
      along('down', area.top - size.height - 12, true) ||
      along('left', area.right + 12, false) ||
      along('right', area.left - size.width - 12, false) ||
      along('up', area.bottom + 12, true))
    lastBounds = match?.box
    const arrow = match?.arrow ?? ''
    const [leftPx, topPx, tailPx] = [lastBounds?.left ?? maxX, lastBounds?.top ?? 62, match?.tail ?? 0].map(Math.round)
    const style = [leftPx, topPx, tailPx, arrow].join('/')
    if (lastStyle === style) return
    lastStyle = style
    ui.root.dataset.arrow = arrow
    ui.root.style.setProperty('--desk-x', leftPx + 'px')
    ui.root.style.setProperty('--desk-y', topPx + 'px')
    ui.root.style.setProperty('--desk-tail', tailPx + 'px')
  }
  function position() {
    if (!selected) return
    viewport = [innerWidth, innerHeight]
    lastPosition = ''
    if (wide.matches && !expanded) {
      resize.observe(ui.root)
      place()
    } else resize.disconnect()
  }
  function setExpanded(value) {
    expanded = value
    if (!value) receipt = undefined
    if (value && !wide.matches) receipt ??= mailbox.thread(selected).find(turn => !turn.read &&
      ['done', 'failed', 'chat'].includes(turn.state))?.token
    ui.root.toggleAttribute('data-expanded', value)
    position()
    paint()
  }
  function open(id, from, item) {
    if (readOnly()) return false
    const p = person(id), who = mailbox.target(id)
    if (!p || p.kind !== 'bot' || p.private || item?.host && item.host !== who.host) return false
    if (!available(p) && !item && !mailbox.thread(who).length) return false
    if (!ui) ui = create()
    if (!same(selected, who)) {
      if (selected && !composing) void mailbox.keepDraft(selected)
      selected = who
      void mailbox.hydrate(who).then(() => { if (same(who, selected)) paint() }).catch(() => {})
      composing = false
      lastText = lastPaint = null
      lastPreview = undefined
      ui.summary.replaceChildren()
      ui.history.replaceChildren()
      ui.history.scrollTop = 0
    }
    receipt = item?.token
    origin = from
    ui.root.hidden = false
    stage()?.selectDesk(id)
    setExpanded(item ? true : expanded)
    mailbox.viewChanged()
    mailbox.watchCurrent()
    if (!item && matchMedia('(hover: hover)').matches) ui.area.focus({ preventScroll: true })
    else ui.toggle.focus({ preventScroll: true })
    return true
  }
  function close(restore) {
    if (!selected) return
    if (composing) saveDraft()
    void mailbox.keepDraft(selected)
    selected = null
    occupied = checked = undefined
    receipt = undefined
    composing = false
    expanded = false
    ui.root.hidden = true
    visible.disconnect()
    targets.clear()
    lastPreview = undefined
    ui.summary.replaceChildren()
    ui.history.replaceChildren()
    ui.status.replaceChildren()
    ui.original.replaceChildren()
    ui.area.value = ''
    resize.disconnect()
    stage()?.selectDesk(null)
    mailbox.viewChanged()
    if (restore && origin?.isConnected && !origin.hidden) origin.focus({ preventScroll: true })
    origin = null
  }
  addEventListener('resize', position)
  wide.addEventListener('change', changed)
  addEventListener('pagehide', () => close(false))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && selected) void mailbox.keepDraft(selected)
    else changed()
  })
  function changed() {
    if (selected) paint()
  }
  const controller = {
    open, place, changed, close,
    get active() { return !!selected },
    flushDraft: () => selected ? mailbox.keepDraft(selected) : undefined,
    showing: item => !!selected && selected.id === item.id && (!item.host || selected.host === item.host),
  }
  mailbox.attachDesk(controller)
  return controller
}
