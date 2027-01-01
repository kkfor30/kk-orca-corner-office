// Make the decision before importing the scene, its assets or its render loop.
// Source installs use the template directly. Only the read-only server injects tide-house.
import { storageKey } from './storage-key.mjs'
if (window.cornerDemo?.plugin && !document.getElementById('tide-house') && !document.documentElement.dataset.desktop)
  document.documentElement.dataset.desktop = 'local'
const key = storageKey('tide.view')
let mode
try { mode = localStorage.getItem(key) } catch {}
const pending = history.state?.tideView
if (pending) history.replaceState({ ...history.state, tideView: null }, '')

// A fresh document also clears the module cache, decoded images and event handlers.
// pagehide closes the existing stage, cancels RAF and explicitly loses its GL context.
let flushDraft
export function beforeViewChange(save) { flushDraft = save }
async function restart(next) {
  if (flushDraft) await flushDraft()
  history.replaceState({ ...history.state, tideView: next }, '')
  location.reload()
}
export function chooseView(next) {
  try { localStorage.setItem(key, next) } catch {}
  return restart(next)
}
// Don't overwrite the user's preference on a temporary driver failure.
export function lostView() { return restart('lost') }

function detect() {
  if (pending === 'lost') return 'lost'
  if ((pending || mode) === 'plain') return 'plain'
  let gl
  try {
    gl = document.querySelector('#art').getContext('webgl2', {
      alpha: true, antialias: true, powerPreference: 'high-performance',
    })
  } catch {}
  if (!gl || gl.isContextLost()) return 'missing'
  // Use exactly the renderer's canvas and options. Hidden renderer info, a slow
  // GPU and integrated graphics are not evidence of a software rasterizer.
  if ((pending || mode) !== '3d') {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    if (/SwiftShader|\bWARP\b|Microsoft Basic Render Driver|llvmpipe|softpipe|lavapipe|software rasterizer/i.test(name)) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return 'software'
    }
  }
  return ''
}
const reason = detect()
if (reason) {
  document.querySelector('#art').remove()
  const css = document.createElement('link')
  css.rel = 'stylesheet'
  css.href = new URL('./plain.css', import.meta.url)
  const ready = new Promise(resolve => { css.onload = css.onerror = resolve })
  document.head.append(css)
  Promise.all([import('./plain.mjs'), ready]).then(([panel]) => panel.start(reason, chooseView, beforeViewChange))
} else {
  for (const path of ['../assets/vendor/three.mjs', './stage.mjs', './room.mjs']) {
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.href = new URL(path, import.meta.url)
    document.head.append(link)
  }
  import('./panel.mjs').catch(lostView)
}
