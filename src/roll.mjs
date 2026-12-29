import { called, shorten } from './house.mjs'
import { duty, elapsed, idleText } from './whereabouts.mjs'
import { chime } from './chime.mjs'

const restricted = (p) => !!p.private
const canAssign = (p) => !restricted(p) && !p.unknown && !p.offline && !p.paused
const message = {
  accepted: '已模拟送达',
  sent: '之前已送到聊天，没有重复发送',
  unknown: '结果不明，请到聊天核对，未自动重发',
  pending: '正在投递，请勿重复发送',
  unavailable: '暂时无法投递，未发送',
  invalid: '请检查收件人和内容',
}
export function rollPanel({ el, button, tr, portrait, people, state, request, stage, notify, review, received, helperLink }) {
  const desktop = !!document.documentElement.dataset.desktop
  const banner = el('div', '', 'roll-banner'),
    dialog = el('dialog'),
    list = el('div', '', 'roll-list')
  const subtitle = el('small'),
    head = el('div', '', 'roll-head'),
    titles = el('div')
  dialog.id = 'roll'
  const title = el('strong'), announcement = el('strong')
  const bell = el('img')
  bell.alt = ''
  bell.src = '../assets/treats/treat-bell.svg'
  titles.append(title, subtitle)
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
  let generation = 0,
    details = new Map(),
    editor = null
  function compose(p, row) {
    if (editor?.busy) return
    if (editor?.id === p.id) {
      editor.node.querySelector('textarea')?.focus()
      return
    }
    if (editor?.node.querySelector('textarea')?.value.trim()) {
      notify('请先发出或取消正在写的内容')
      editor.node.querySelector('textarea').focus()
      return
    }
    editor?.node.remove()
    const node = el('div', '', 'roll-edit'),
      input = el('textarea'),
      receipt = el('small')
    const requestId = Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
      v.toString(16).padStart(8, '0'),
    ).join('')
    const draft = (editor = { node, id: p.id, busy: false })
    input.rows = 2
    input.maxLength = 1000
    input.placeholder = '模拟派给' + p.name + '一句话'
    input.setAttribute('aria-label', input.placeholder)
    const cancel = button('取消', () => {
      node.remove()
      editor = null
    })
    const send = button(
      '发出',
      async () => {
        const text = input.value.trim(),
          recipient = people().find((m) => m.id === p.id)
        if (!text || draft.busy || !recipient || !canAssign(recipient)) return
        dismiss.disabled = draft.busy = true
        send.disabled = cancel.disabled = input.disabled = true
        receipt.textContent = '投递中…'
        const status = await request('assign', { id: p.id, text, requestId }).catch(() => 'unknown')
        dismiss.disabled = draft.busy = false
        receipt.textContent = message[status] ?? message.unknown
        if (status === 'invalid' || status === 'unavailable') {
          send.disabled = cancel.disabled = input.disabled = false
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
          action.textContent = '已交代'
          if (status === 'accepted') received(p.id, origin)
        }
      },
      'roll-send',
    )
    send.disabled = true
    input.oninput = () => {
      send.disabled = !input.value.trim()
    }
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
      duty(p) === 'idle' && !restricted(p) ? (details.get(p.id)?.planned ? 0 : 1) : canAssign(p) ? 2 : 3
    const rows = bots.sort((a, b) => rank(a) - rank(b) || (elapsed(b, now) ?? -1) - (elapsed(a, now) ?? -1))
    const free = rows.filter((p) => duty(p) === 'idle').length
    subtitle.textContent = rows.length + ' 位模拟成员 · ' + free + ' 位空闲' + (desktop ? '' : ' · 网页只读')
    const cache = new Map([...list.children].map((r) => [r.dataset.id, r]))
    for (const [i, p] of rows.entries()) {
      const data = details.get(p.id)
      let row = cache.get(p.id)
      if (!row) {
        row = el('div', '', 'roll-row')
        row.dataset.id = p.id
        row.append(portrait(p.model, 36), el('div', '', 'roll-words'))
        if (desktop && !restricted(p)) {
          row.append(button('派一句话', () => compose(p, row), 'roll-write'))
          row.append(button('去确认', () => {
            if (editor?.busy) return
            review(p.id)
          }, 'roll-review'))
        }
      }
      const words = row.children[1],
        name = el('strong', shorten(p.name))
      const status = el('span', idleText(p, now) || state(p), 'roll-state')
      row.dataset.duty = duty(p)
      words.replaceChildren(name, status)
      if (restricted(p)) words.append(el('small', '在 '+called(p.computer??p.host)+' 上查看'))
      else if (desktop && canAssign(p)) {
        const info = [
          data?.done ? '上次完成 · ' + data.done : '',
          data?.planned ? '计划中 ' + data.planned + ' 项' : '',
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
      if (confirm) confirm.hidden = duty(p) !== 'review'
      const write = row.querySelector('.roll-write')
      if (write && !row.dataset.sent) write.disabled = !canAssign(p)
      if (editor?.id === p.id && !canAssign(p) && !editor.busy) {
        editor.node.remove()
        editor = null
      }
      if (!editor && list.children[i] !== row) list.insertBefore(row, list.children[i] ?? null)
      else if (!row.isConnected) list.append(row)
      cache.delete(p.id)
    }
    for (const row of cache.values()) {
      if (editor?.id === row.dataset.id && !editor.busy) editor = null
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
        details = new Map(rows.map((row) => [row.id, row]))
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
