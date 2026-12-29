import { layouts } from './panel-shape.mjs'
export function browserButton(tr, notify, close) {
  const b = document.createElement('button')
  b.className = 'open-browser'
  b.title = tr('在浏览器打开','Open in browser')
  b.setAttribute('aria-label',b.title)
  b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M3 9h18M6 6.6h.1M9 6.6h.1"/></svg>'
  if (close) b.append(b.title)
  b.onclick = async () => {
    b.disabled = true
    close?.()
    // Seed existing per-window preferences only on first use. Never overwrite
    // a more recent choice from another editor.
    for (const [shape,mode] of Object.entries(layouts().saved())) {
      await window.cornerDemo.plugin.request('office.layout',{shape,mode,seed:true}).catch(()=>{})
    }
    const ok = await window.cornerDemo.plugin.request('office.browser').catch(()=>false)
    if (!ok) notify(tr('未能打开本机网页，请稍后重试','Could not open the local page. Try again later.'))
    b.disabled = false
  }
  return b
}
