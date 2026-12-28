// Only real readiness notifications update the caption. The animation has no
// timer on the rendering path and never holds up the first office frame.
export function connection(tr) {
  const main = document.querySelector('main')
  const line = document.querySelector('#load')
  const note = document.querySelector('#note')
  const extra = document.querySelector('#delay')
  const retry = document.querySelector('#retry')
  let frame = 0, arrived = 0
  const slow = setTimeout(() => {
    extra.hidden = false
    extra.textContent = tr('连接较慢，请稍候', 'Taking longer than usual')
  }, 7000)

  function stop() {
    cancelAnimationFrame(frame)
    clearTimeout(slow)
    extra.hidden = true
  }
  function fail(message) {
    stop()
    line.classList.add('offline')
    note.textContent = message
    retry.hidden = false
    retry.textContent = tr('重试', 'Retry')
    retry.onclick = () => {
      line.classList.remove('offline')
      retry.hidden = true
      note.textContent = tr('正在重连', 'Reconnecting')
      location.reload()
    }
  }
  return {
    fail,
    stop,
    progress(count, total, complete) {
      if (!main.classList.contains('loading') || frame || !retry.hidden) return
      if (total) {
        note.textContent = tr('正在到岗', 'Arriving') + '  ' + count + ' / ' + total
        // Late joiners can change the denominator. Keep the wake already drawn.
        arrived = Math.max(arrived, Math.min(1, count / total))
        line.style.setProperty('--arrived', arrived)
      }
      if (count !== total) return
      clearTimeout(slow)
      // The office is ready on the next frame. Finish the trip and fade
      // inside the existing handoff, without gating the scene on animation.
      if (total) line.classList.add('complete')
      frame = requestAnimationFrame(() => {
        main.classList.add('arriving')
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        setTimeout(() => main.classList.remove('arriving'), reduced ? 140 : 460)
        complete()
      })
    },
  }
}
