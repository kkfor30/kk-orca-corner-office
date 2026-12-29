// One pending navigation per panel. A launch acknowledgement does not mean
// the desktop selected the requested tab, so keep every draft and card alive.
export function navigation({ request, tr, notify, button }) {
  const messageLabel=()=>tr('发消息给它','Send a message')
  const chatHint=()=>tr('要看完整聊天，在 Orca 左侧点它的头像。','For the full chat, click its avatar in the Orca sidebar.')
  let pending = false, trigger

  function say(origin, text) {
    const dialog = origin?.closest('dialog[open]')
    if (!dialog) return notify(text)
    let line = dialog.querySelector('.confirm-note, .jump-message')
    if (!line) {
      line = document.createElement('div')
      line.className = 'jump-message'
      line.setAttribute('role', 'status')
      dialog.append(line)
    }
    line.textContent = text
  }

  async function open(name, data, origin) {
    if (pending) return false
    pending = true
    const loading = tr('正在打开…', 'Opening…')
    const label = origin?.getAttribute('aria-label')
    const contents = origin && [...origin.childNodes]
    if (origin) {
      origin.closest('dialog')?.querySelector('.jump-message')?.remove()
      origin.disabled = true
      origin.setAttribute('aria-busy', 'true')
      origin.setAttribute('aria-label', loading)
      origin.textContent = loading
    }
    try {
      const result = await request(name, data)
      if (result === true || result?.state === 'opened') return true
      if (result?.state === 'sidebar') {
        say(origin,chatHint())
        return false
      }
      if (result?.state === 'requested') {
        say(origin, result.remote
          ? tr('未能确认对方电脑已打开。若窗口没切换，请在 Orca 侧栏选择这位成员。', 'The remote computer did not confirm. If the window did not switch, choose the bot in the Orca sidebar.')
          : result.target === 'item'
          ? tr('已请求打开事项，请在 Orca 中核对。', 'Item requested. Check Orca.')
          : tr('已请求打开成员主页，请在 Orca 中查看。', 'Bot home requested. Check Orca.'))
        return false
      }
      say(origin, result?.reason === 'unavailable'
        ? tr('成员离线或目标已变化，请刷新后重试。', 'Member or destination unavailable. Refresh and retry.')
        : tr('Orca 未能打开目标，请稍后重试。', 'Could not open in Orca. Try again.'))
    } catch {
      say(origin, tr('未收到 Orca 的回复，请先查看是否已打开。', 'No reply from Orca. Check the window before retrying.'))
    } finally {
      pending = false
      if (origin) {
        origin.replaceChildren(...contents)
        origin.disabled = false
        origin.removeAttribute('aria-busy')
        if (label == null) origin.removeAttribute('aria-label')
        else origin.setAttribute('aria-label', label)
      }
    }
    return false
  }

  // The confirmation panel supplies the address synchronously in its click
  // handler. Capture that button even for keyboard and programmatic clicks.
  const confirmation = {
    messageLabel,chatHint,
    button: (label, action, ...args) => button(label, function (event) {
      trigger = event.currentTarget
      try { return action?.call(this, event) }
      finally { trigger = undefined }
    }, ...args),
    // The card's return value means "handled". Both failure and an unconfirmed
    // handoff have already displayed their status, and must not launch twice.
    request: (name, data) => name === 'chat'
      ? open(name, data, trigger ?? document.activeElement?.closest('button')).then(() => true)
      : request(name, data),
    fallback: id => open('open', {id}, trigger ?? document.activeElement?.closest('button')).then(() => true),
  }
  return { open, confirmation, messageLabel, chatHint }
}
