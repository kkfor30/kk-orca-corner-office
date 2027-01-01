// Both views use the same device filters and activity counts. Never import the 3D scene here.
import { decks } from './house.mjs'
export const zone = key => 'at:' + key
const zones = new Map()

// The perks menu and its picker never coexist. Move the same small SVGs
// between them, including when the first read is still in flight.
export function treatPictures(treats) {
  const images = new Map()
  function picture(file) {
    if (images.has(file)) return images.get(file)
    const img = new Image(92, 92)
    const src = '../assets/treats/' + file
    img.alt = ''
    let retried = false
    img.onerror = () => {
      if (!retried && img.closest('#menu[data-open=true]')) {
        retried = true
        img.src = src
        return
      }
      img.style.visibility = 'hidden'
      images.delete(file)
    }
    images.set(file, img)
    img.src = src
    // Never wait for decoding to enable the controls. Load errors use onerror.
    img.decode?.().catch(() => {})
    return img
  }
  for (const {file} of treats) picture(file)
  return picture
}

// One physical Escape dismisses at most one layer. Some IMEs report only 229.
export function escapeKey(e) {
  return e.key === 'Escape' && !e.defaultPrevented && !e.repeat && !e.isComposing && e.keyCode !== 229
}

export function panelOpen() {
  return document.querySelector('#quick[data-open=true],#card[data-open=true],#drawer[data-open=true],' +
    '#slip[data-open=true],#menu[data-open=true],.desk-chat:not([hidden])')
}

// House cards and skill previews sit above the scene but below other controls.
export function stageEscape(e) {
  return escapeKey(e) && !panelOpen() &&
    !document.querySelector('dialog[open],#plinth:not([hidden]),#loadcard:not([hidden]),.spyglass')
}

export function sceneEscape(e) {
  return stageEscape(e) && !document.querySelector('.house-call:not([hidden]),#skill-preview:not([hidden])')
}

// A repaint can replace the opener, and a still-connected control may be hidden.
export function restoreFocus(...targets) {
  for (const target of targets) {
    if (!target?.isConnected || target.disabled || target.closest('[hidden],[inert]')) continue
    target.focus({preventScroll:true})
    if (document.activeElement === target) return
  }
}

// Refresh only the surface that owns focus. Several lists can show the same member.
const rosterActions = new WeakMap()
export function rosterFocus(active, surface) {
  const prior = rosterActions.get(active)
  const before = prior?.surface === surface && prior
  let next
  return {
    track(button, action, id) {
      rosterActions.set(button, { surface, action, id })
      if (before && before.action === action && before.id === id) next = button
    },
    restore(fallback) {
      if (before) (next ?? fallback).focus()
    },
  }
}

export function dialKey(event) {
  const { key, currentTarget, target } = event
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(key)) return
  const options = [...currentTarget.querySelectorAll('[role=radio]')]
  const index = options.indexOf(target)
  if (index < 0) return
  event.preventDefault()
  event.stopPropagation()
  const step = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1
  const next = key === 'Home' ? options[0] : key === 'End' ? options.at(-1)
    : options[(index + step + options.length) % options.length]
  next.focus()
  if (next !== target) next.click()
}

export function updateDistricts({all,stats,district,focusState,tr,el,button,choose}) {
  const nav=document.querySelector('#districts')
  let status=document.querySelector('#task-states')
  if(!status){
    status=el('nav')
    status.id='task-states'
    nav.after(status)
  }
  const {busyCount:busy,askCount:needs,laterCount}=stats
  const hostCount=host=>all.filter(p=>p.host===host).length||'—'
  const choices=[
    ['all',tr('全部','All'),all.length||'—',tr('查看全部设备','All devices')],
    ...decks.map(d=>[zone(d.id),d.short,hostCount(d.id),tr(d.zh,d.en)]),
    ['busy',tr('工作中','Busy'),busy,tr('只看正在工作的成员','Show active members')],
    ['asks',tr('待确认','Review'),needs,tr('打开待确认事项','Review pending items')],
  ]
  nav.setAttribute('aria-label',tr('查看范围','Devices'))
  status.setAttribute('aria-label',tr('工作状态','Activity'))
  for(const [key,node] of zones)if(!choices.some(([id])=>id===key)){node.remove();zones.delete(key)}
  for(const [key,name,count,hint] of choices){
    const group=key==='busy'||key==='asks'?status:nav
    let btn=zones.get(key)
    if(!btn){
      btn=button('',()=>choose(key))
      zones.set(key,btn)
      btn.dataset.zone=key.replace(/^at:/,'')
      btn.append(el('span'),el('b'))
      group.append(btn)
    }
    if(group===nav && nav.children[choices.findIndex(([id])=>id===key)]!==btn)group.append(btn)
    if(key==='asks')btn.classList.toggle('waiting',needs>0)
    btn.firstChild.textContent=name
    btn.lastChild.textContent=count
    if(key==='asks'&&laterCount){
      const later=el('small',tr('另有 '+laterCount+' 件稍后',laterCount+' later'),'later-count')
      btn.lastChild.append(later)
    }
    btn.title=hint+' · '+count+(key==='asks'&&laterCount?' · '+btn.querySelector('small').textContent:'')
    btn.setAttribute('aria-label',(key.startsWith('at:')?hint:name)+' '+count+(key==='asks'&&laterCount?' · '+btn.querySelector('small').textContent:''))
    if(key==='asks')btn.setAttribute('aria-haspopup','dialog')
    else btn.setAttribute('aria-pressed',key===district||key===focusState)
  }
}
