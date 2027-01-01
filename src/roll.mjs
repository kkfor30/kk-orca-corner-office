import { memberKey } from './presence.mjs'
import { called, shorten } from './house.mjs'
import { duty, elapsed, idleText } from './whereabouts.mjs'
import { chime } from './chime.mjs'

const restricted = (p) => !!p.private
const canAssign = (p) => !!p.computer && !restricted(p) && !p.unknown && !p.offline && !p.lost && !p.paused
const message = {
  accepted: ['已模拟送达', 'Sent to chat'],
  sent: ['之前已送到聊天，没有重复发送', 'Already sent. No duplicate was sent.'],
  unknown: ['结果不明，请到聊天核对，未自动重发', 'Check the chat. Delivery is uncertain and will not be retried.'],
  pending: ['正在投递，请勿重复发送', 'Sending. Please wait.'],
  unavailable: ['暂时无法投递，未发送', 'Could not deliver. Nothing was sent.'],
  invalid: ['请检查收件人和内容', 'Check the recipient and message.'],
}
export function rollPanel({ el, button, tr, portrait, people, state, request, stage, notify, review, received, helperLink }) {
  const desktop = !!document.documentElement.dataset.desktop
  const banner = el('div', '', 'roll-banner'),
    dialog = el('dialog'),
    list = el('div', '', 'roll-list')
  const readOnly = desktop ? null : el('small'),
    head = el('div', '', 'roll-head'),
    titles = el('div')
  dialog.id = 'roll'
  const title = el('strong'), announcement = el('strong')
  const bell = el('img')
  bell.alt = ''
  bell.src = '../assets/treats/treat-bell.svg'
  titles.append(title)
  if (readOnly) titles.append(readOnly)
  const dismiss = button('散会', stop, 'roll-close')
  head.append(bell, titles, helperLink(stop), dismiss)
  dialog.append(head, list)
  banner.hidden = true
  banner.append(
    bell.cloneNode(),
    announcement,
    button('跳过', () => stage().skipRoll()),
  )
  document.body.append(banner, dialog)
  // Keep unsent text only while this gathering is open. A source may
  // temporarily disappear altogether while its paired device reconnects.
  const drafts = new Map()
  let generation = 0,
    details = new Map(),
    editor = null
  function compose(p, row) {
    if (editor?.busy) return
    if (editor?.id === memberKey(p)) {
      editor.node.querySelector('textarea')?.focus()
      return
    }
    if (editor?.node.querySelector('textarea')?.value.trim()) {
      notify(tr('请先发出或取消正在写的内容', 'Send or cancel your draft first.'))
      editor.node.querySelector('textarea').focus()
      return
    }
    editor?.node.remove()
    const node = el('div', '', 'roll-edit'),
      input = el('textarea'),
      receipt = el('small')
    const requestId = 'r1-' + Date.now() + '-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
      v.toString(16).padStart(8, '0'),
    ).join('')
    const draft = (editor = { node, id: memberKey(p), busy: false })
    input.value = drafts.get(draft.id) ?? ''
    drafts.delete(draft.id)
    input.rows = 2
    input.maxLength = 1000
    input.placeholder = tr('模拟派给' + p.name + '一句话', 'Give ' + p.name + ' a task')
    input.setAttribute('aria-label', input.placeholder)
    const cancel = button(tr('取消', 'Cancel'), () => {
      node.remove()
      editor = null
    })
    const send = button(
      tr('发到主聊天', 'Send to main chat'),
      async () => {
        const text = input.value.trim(),
          matches = people().filter((m) => m.kind === 'bot' && memberKey(m) === memberKey(p))
        if (!text || draft.busy || matches.length !== 1 || !canAssign(matches[0])) return
        dismiss.disabled = draft.busy = true
        send.disabled = cancel.disabled = input.disabled = true
        receipt.textContent = tr('投递中…', 'Sending…')
        const status = await request('assign', { id: p.id, computer: p.computer, text, requestId }).catch(() => 'unknown')
        dismiss.disabled = draft.busy = false
        receipt.textContent = tr(...(message[status] ?? message.unknown))
        if (status === 'invalid' || status === 'unavailable') {
          send.disabled = cancel.disabled = input.disabled = false
          fill()
          return
        }
        const origin = send.getBoundingClientRect()
        input.value = ''
        node.replaceChildren(receipt)
        row.dataset.sent = status
        const action = row.querySelector('.roll-write')
        action.disabled = true
        editor = null
        if (status === 'accepted' || status === 'sent') {
          action.textContent = tr('已交代', 'Sent')
          if (status === 'accepted') received(p.id, origin)
        }
      },
      'roll-send',
    )
    draft.update = current => {
      input.readOnly = !canAssign(current)
      send.disabled = input.readOnly || !input.value.trim()
    }
    draft.update(p)
    input.oninput = () => draft.update(people().find(m => memberKey(m) === draft.id) ?? {})
    receipt.setAttribute('role', 'status')
    node.append(input, receipt, cancel, send)
    row.append(node)
    input.focus()
    node.scrollIntoView({ block: 'nearest' })
  }
  function fill() {
    if (!dialog.open) return
    const bots = people().filter((p) => p.kind === 'bot')
    const now = Date.now()
    const rank = (p) =>
      duty(p) === 'idle' && !restricted(p) ? (details.get(memberKey(p))?.planned ? 0 : 1) : canAssign(p) ? 2 : 3
    const rows = bots.sort((a, b) => rank(a) - rank(b) || (elapsed(b, now) ?? -1) - (elapsed(a, now) ?? -1))
    if (readOnly) readOnly.textContent = tr('网页只读', 'Read only')
    const cache = new Map([...list.children].map((r) => [r.dataset.id, r]))
    for (const [i, p] of rows.entries()) {
      const data = details.get(memberKey(p))
      let row = cache.get(memberKey(p))
      if (!row) {
        row = el('div', '', 'roll-row')
        row.dataset.id = memberKey(p)
        row.append(portrait(p.model, 36), el('div', '', 'roll-words'))
      }
      if (desktop && !restricted(p) && !row.querySelector('.roll-write')) {
        row.append(button(tr('派一句话', 'Assign'), () => compose(p, row), 'roll-write'))
        row.append(button(tr('去确认', 'Review'), () => {
          if (editor?.busy) return
          review(p.id)
        }, 'roll-review'))
      }
      const words = row.children[1],
        name = el('strong', shorten(p.name))
      const status = el('span', idleText(p, now) || state(p), 'roll-state')
      row.dataset.duty = duty(p)
      words.replaceChildren(name, status)
      if (restricted(p)) words.append(el('small', tr('在 '+called(p.computer??p.host)+' 上查看', 'View on '+called(p.computer??p.host))))
      else if (desktop && canAssign(p)) {
        const info = [
          data?.done ? tr('上次完成 · ', 'Last done · ') + data.done : '',
          data?.planned ? tr('计划中 ' + data.planned + ' 项', data.planned + ' planned') : '',
        ]
          .filter(Boolean)
          .join('　')
        if (info) {
          const note = el('small', info)
          note.title = info
          words.append(note)
        }
      }
      const confirm = row.querySelector('.roll-review')
      if (confirm) confirm.hidden = restricted(p) || duty(p) !== 'review'
      const write = row.querySelector('.roll-write')
      if (write) {
        write.hidden = restricted(p)
        if (!row.dataset.sent) write.disabled = !canAssign(p)
      }
      row.hidden = false
      if (restricted(p)) drafts.delete(memberKey(p))
      if (editor?.id === memberKey(p)) {
        editor.node.hidden = restricted(p)
        if (!editor.busy) {
          if (restricted(p)) {
            editor.node.remove()
            editor = null
          } else editor.update(p)
        }
      }
      if (!editor && list.children[i] !== row) list.insertBefore(row, list.children[i] ?? null)
      else if (!row.isConnected) list.append(row)
      cache.delete(memberKey(p))
    }
    for (const row of cache.values()) {
      if (editor?.id === row.dataset.id) {
        if (editor.busy) { row.hidden = true; continue }
        const text = editor.node.querySelector('textarea').value
        if (text) drafts.set(editor.id, text)
        editor = null
      }
      row.remove()
    }
  }
  function ready() {
    banner.hidden = true
    dialog.showModal()
    fill()
    if (!desktop) return
    const session = ++generation
    request('roll')
      .then((rows) => {
        if (session !== generation || !dialog.open) return
        details = new Map(rows.map((row) => [memberKey(row), row]))
        fill()
      })
      .catch(() => {})
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    stop()
  }
  function stop() {
    if (editor?.busy) return false
    if (!dialog.open && banner.hidden) return true
    banner.hidden = true
    if (dialog.open) dialog.close()
    generation++
    details.clear()
    drafts.clear()
    editor = null
    list.replaceChildren()
    stage().dismissRoll()
    return true
  }
  return {
    stop,
    start() {
      if (dialog.open) return
      // Pulled again while they are still on their way: the bell answers, nobody starts over.
      if (!banner.hidden) {
        stage().strikeBell()
        return chime.strike()
      }
      title.textContent = tr('集合名单', 'Gather · Team')
      dialog.setAttribute('aria-label', title.textContent)
      announcement.textContent = tr('集合啦！', 'Gather up!')
      banner.querySelector('button').textContent = tr('跳过', 'Skip')
      dismiss.textContent = tr('散会', 'Dismiss')
      if (!stage().ring(ready)) return notify(tr('请等当前演示结束再集合', 'Wait for the preview to finish before gathering.'))
      chime.strike()
      banner.hidden = false
    },
    update: fill,
    get open() {
      return dialog.open
    },
  }
}
