// A false trackVisibility result also means "partially covered". Only stop for
// a single opaque rectangle that we can prove covers the entire host frame.
function covers(frame) {
  const doc = frame.ownerDocument
  const a = frame.getBoundingClientRect()
  if (!a.width || !a.height) return false
  let top = doc.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2)
  while (top && top.parentElement !== frame.parentElement) top = top.parentElement
  if (!top || top === frame || top.namespaceURI !== 'http://www.w3.org/1999/xhtml') return false
  const b = top.getBoundingClientRect()
  if (b.left > a.left || b.top > a.top || b.right < a.right || b.bottom < a.bottom) return false
  const s = doc.defaultView.getComputedStyle(top)
  if (
    !s.backgroundColor.startsWith('rgb(') ||
    s.backgroundClip !== 'border-box' ||
    s.borderRadius !== '0px' ||
    s.borderWidth !== '0px' ||
    s.opacity !== '1' ||
    s.clip !== 'auto' ||
    s.clipPath !== 'none' ||
    s.maskImage !== 'none' ||
    s.filter !== 'none' ||
    s.mixBlendMode !== 'normal' ||
    s.transform !== 'none' ||
    s.rotate !== 'none' ||
    s.scale !== 'none' ||
    s.translate !== 'none' ||
    !['absolute', 'fixed'].includes(s.position) ||
    top.getAnimations().length
  )
    return false
  for (let p = top.parentElement; p; p = p.parentElement) {
    const parent = doc.defaultView.getComputedStyle(p)
    if (parent.transform !== 'none' || parent.rotate !== 'none' || parent.perspective !== 'none') return false
  }
  return true
}

export function observePanel(canvas, change) {
  let inView = true,
    blocked = false,
    timer,
    host
  const view = new IntersectionObserver((entries) => {
    inView = entries.at(-1).isIntersecting
    change(inView && !blocked)
  })
  view.observe(canvas)
  // Never inspect the application's contents outside the panel's own origin.
  const frame = window.frameElement
  if (frame && 'isVisible' in IntersectionObserverEntry.prototype) {
    const test = (suspect = true) => {
      clearTimeout(timer)
      let full = false
      try {
        if (suspect && frame.isConnected && !document.hidden) {
          full = covers(frame)
          // Once partially revealed the observer may still say "not visible".
          timer = setTimeout(test, 250)
        }
      } catch {
        /* Host was detached or became inaccessible. Keep drawing. */
      }
      if (full !== blocked) {
        blocked = full
        change(inView && !blocked)
      }
    }
    host = new IntersectionObserver((entries) => test(!entries.at(-1).isVisible), {
      trackVisibility: true,
      delay: 150,
    })
    host.observe(document.documentElement)
    document.addEventListener('visibilitychange', test)
    return () => {
      clearTimeout(timer)
      host.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', test)
    }
  }
  return () => view.disconnect()
}
