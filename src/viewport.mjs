// Run before the first paint. Native page zoom changes the layout viewport and
// leaves scale at 1. A trackpad pinch can instead survive reload as a smaller
// visual viewport panned within the page.
;(() => {
  const body = document.body
  if (!document.getElementById('tide-house')) document.documentElement.dataset.desktop ||= 'local'
  const vv = window.visualViewport
  const fit = () => {
    const zoom = vv.scale > 1.001
    body.toggleAttribute('data-pinched', zoom)
    for (const [key, value] of Object.entries({
      left: vv.offsetLeft,
      top: vv.offsetTop,
      width: vv.width,
      height: vv.height,
    }))
      body.style[key] = zoom ? value + 'px' : ''
  }
  if (vv) {
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    fit()
  }
  const prevent = (e) => {
    if (!e.target.closest?.('main') && (e.type !== 'wheel' || e.ctrlKey)) e.preventDefault()
  }
  for (const type of ['wheel', 'gesturestart', 'gesturechange', 'gestureend'])
    document.addEventListener(type, prevent, { passive: false, capture: true })

  // The first worker result can arrive after the scene's dependencies.
  // Reuse just the time selection saved on this device until then.
  let time
  try {
    const setup = document.getElementById('tide-house')
    const house = setup && JSON.parse(setup.textContent)
    // A loopback port may later serve a different installation. Keep all original
    // keys for existing users and isolate the public edition before modules load.
    const data = document.documentElement.dataset
    const prefix = (house ? house.welcome : data.desktop === 'local') ? 'corner-office:' : ''
    data.storagePrefix = prefix
    time =
      document.documentElement.dataset.desktop
        ? localStorage.getItem(prefix + 'tide-loading-time')
        : JSON.parse(localStorage.getItem(house.store))?.scene?.time
  } catch {}
  const date = new Date(),
    hour = date.getHours() + date.getMinutes() / 60
  body.dataset.night = String(time === 'night' || ((!time || time === 'auto') && (hour < 6.25 || hour >= 19.2)))
})()
