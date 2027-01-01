import {portraitURL,collection} from './personal.mjs'
import {seating} from './seating.mjs'
import { storageKey } from './storage-key.mjs'
import { browserButton } from './browser-button.mjs'
import { bottleBox, privateBot } from './bottles.mjs'
import { navigation } from './jump.mjs'
import { confirmPanel } from './confirm.mjs'
import { moment } from './calendar.mjs'
import { spoken } from './language.mjs'
import { assignModels } from './registry.mjs'
import { outfit, learn, restoreCast } from './identity.mjs'
import { arrive, castStorage, translate } from './roster.mjs'
import { shorten, house, settle, applySeating, decks, envWarning, called } from './house.mjs'
import { tally, unknown, memberRoutes } from './presence.mjs'
import { zone, updateDistricts } from './topbar.mjs'
import { bay, studio } from './plain-bay.mjs'
import { welcome } from './welcome.mjs'
import { TALK_WINDOWS, WINDOWS, describeInteraction, interactions, shortPersonName } from './bay-dialogue.mjs'

const $ = selector => document.querySelector(selector)
const paths = {
  check:'M5 12.5l4.5 4.5L19 7.5', close:'M6 6l12 12M6 18 18 6', go:'M7 17 17 7M9 7h8v8',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  moon:'M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
  floor:'M2 8l10-5 10 5-10 5ZM2 13l10 5 10-5M2 17l10 5 10-5',
  bottle:'M10 3h4m-3.5 0v4L8 10v9a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-9l-2.5-3V3M8 15q2-2 4 0t4 0',
  next:'M9 6l6 6-6 6', helper:'M9 11a4 4 0 1 1 0-8 4 4 0 1 1 0 8ZM2 21v-2a7 5 0 0 1 14 0v2M19 7v6m-3-3h6',
  bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 2 4 0M12 2v1',
}
const svg = icon => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[icon] + '"/></svg>'
function el(tag, text = '', css = '') {
  const node = document.createElement(tag)
  if (css) node.className = css
  node.textContent = text
  return node
}
function button(text, action, css, icon) {
  const b = el('button', text, css)
  b.onclick = action
  if (icon) b.insertAdjacentHTML('afterbegin', svg(icon))
  return b
}
function portrait(model, size) {
  const img = el('img', '', 'portrait')
  img.width = img.height = size
  img.alt = ''
  img.loading = 'lazy'
  const icon = new URL('../assets/store/icon.webp', import.meta.url)
  img.src = model?.portrait ? new URL(portraitURL(model), import.meta.url) : icon
  img.onerror = () => { img.onerror = null; img.src = icon }
  return img
}
const online = p => p && !p.offline && !p.unknown && !p.lost
const helping = p => p.kind === 'agent' && p.owner && online(p) && p.busy && !p.finished && !p.paused
const computer = name => decks.find(d=>d.id===name)?.short ?? called(name)

export function missingSources(stats) {
  return [...new Set([...stats.missing,...stats.uncertain,...stats.activity])]
}
export function plainPortraits(models, people, snapshot) {
  return assignModels(models,people.map(p=>({...p,skin:outfit(p,people,models,snapshot.tokens)})))
}

export function start(reason, chooseView, beforeViewChange) {
  const host = window.cornerDemo, locale = host?.locale || navigator.language
  const request = async (key, data) => host.plugin.request('office.' + key, data)
  const cast = castStorage(data => request('remember',data))
  const desktop = !!document.documentElement.dataset.desktop
  const desktopRoster = false
  let snapshot = {}, people = [], residents = [], helpers = [], models = []
  let district = 'all', focusState = '', filter = 'members', selected, language = spoken('auto', locale)
  const tr = (zh,en) => language === 'zh' ? zh : en
  const person = id => people.find(p => p.id === id)
  const restricted = p => privateBot(p) || (p?.owner && privateBot(person(p.owner)))
  const here = p => p && (district === 'all' || zone(p.host) === district)
  const totals = () => tally(people, snapshot, district)
  function syncNote() {
    const stats = totals()
    const missing = missingSources(stats)
    const error = envWarning(snapshot, missing)
    if (error) return error
    if (snapshot.unavailable) return tr('正在重新连接…','Reconnecting…')
    if (snapshot.pendingSources && missing.length) return missing.map(computer).join(' / ') + tr(' · 正在连接',' · Connecting')
    if (missing.length) return missing.map(computer).join(' / ') + tr(' 暂无数据',' unavailable')
    if (stats.stale.length) return stats.stale.map(computer).join(' / ') + tr(' · 待确认显示上次结果',' · Showing last known approvals')
    return ''
  }

  document.body.classList.add('plain')
  const main = $('main'), pins = $('#pins'), menu = $('#menu')
  const home = el('div','','pb-home'), mast = el('div','','pb-mast')
  const intro = el('div','','pb-intro'), tools = $('#tools'), toolbar = el('div','','pb-toolbar')
  const board = el('div','','pb-board'), alerts = el('div','','pb-alert'), talk = el('div','','pb-talk'), talkText = el('span'), tip = el('div','','pb-tip')
  talk.hidden = true
  talk.setAttribute('role','status')
  talk.append(talkText)
  const dialog = el('dialog','','pb-modal')
  dialog.setAttribute('aria-labelledby','pb-name')
  dialog.append(menu)
  menu.className = 'pick'
  dialog.onclick = e => { if (e.target === dialog) dialog.close() }
  dialog.onclose = () => {
    // The close event is queued. Keyboard users can already have opened the next card.
    if (dialog.open) return
    bottles.closeEditor(menu)
    selected = null
    dialog.querySelector('.jump-message')?.remove()
    menu.dataset.open = 'false'
    menu.replaceChildren()
  }
  alerts.setAttribute('role','status')
  tip.setAttribute('role','status')
  const search = el('input')
  search.type = 'search'
  search.oninput = draw
  const find = el('label','','pb-search'), tabs = el('div','','pb-tabs')
  find.innerHTML = svg('search')
  find.append(search)
  toolbar.append(tabs,find)
  mast.innerHTML = bay
  mast.append(intro)
  home.append(mast,alerts,talk,toolbar,board)
  const seatingPanel=seating(toolbar,request,refresh,notify,tr)
  const visit = welcome(tr, populate, toolbar)
  pins.hidden = true
  main.replaceChildren(home,pins)
  for (const node of document.querySelectorAll('#drawer,#skip-scene,#card,#quick,#lost')) node.remove()
  document.body.append(dialog,tip)
  let toast
  function notify(text) {
    tip.textContent = text
    clearTimeout(toast)
    toast = setTimeout(() => { tip.textContent = '' },3200)
  }
  const routes = memberRoutes(request)
  const jump = navigation({tr,button,notify,request:routes.request})
  async function chat(id, origin) {
    if (await jump.open('open',{id},origin)) dialog.close()
  }
  const bottles = bottleBox({tr,el,button,request:routes.request,jump,person,stage:()=>null,notify,shown:()=>!document.hidden,
    close:()=>dialog.close(), choose:(id,reply)=>details(id,true,reply)})
  beforeViewChange?.(bottles.flushDraft)
  const inbox = confirmPanel({tr,el,svg,portrait,person,totals,syncNote,...jump.confirmation,
    member:details, scope:id=>here(person(id)), canLocate:false, compose:bottles.compose, closeEditor:bottles.closeEditor,
    event({type}) {
      if (type === 'received') notify(tr('已模拟送达','Sent to chat'))
    },
  })
  function review(id,origin=id?'person':'bar') {
    if (visit.active) return
    if (dialog.open) dialog.close()
    void inbox.show(id,origin)
  }
  function state(p) {
    if (p.offline) return ['away',tr('设备离线','Offline')]
    if (!online(p)) return ['away',tr('暂未同步','Not synced')]
    if (p.paused) return ['pause',tr('暂停','Paused')]
    if (p.asks) return ['ask',tr('等确认','Review')+' · '+p.asks]
    if (p.busy) return ['work',tr('在忙','Busy')]
    if (p.assist) return ['work',tr('等待助手','Delegated')]
    if (p.askUnknown) return ['away',tr('待确认未知','Review unknown')]
    if (p.failed) return ['away',tr('未完成','Unfinished')]
    return ['rest',tr('休息','Resting')]
  }
  function details(id, compose = false, reply) {
    if (visit.active) return
    const p = person(id)
    if (!p) return
    const prior = menu.contains(document.activeElement) ? document.activeElement.textContent : null
    selected = id
    const exit = button('',()=>dialog.close(),'pb-x','close')
    exit.setAttribute('aria-label',tr('关闭','Close'))
    const recipient = p.display || p.name
    const name = el('h2',recipient)
    name.id = 'pb-name'
    const text = el('div'), head = el('div','','pb-who'), actions = el('div','','pb-acts')
    const source = !p.private && (p.computer ?? p.host)
    const named = source && (recipient.endsWith(' ' + source) || recipient.replace(/ \d+$/, '').endsWith(' ' + source))
    const device = !named && (!compose || house.computers.length > 1) && computer(house.showSource && source || p.host)
    const status = !compose || !online(p) || p.paused ? state(p)[1] : ''
    text.append(name)
    if (device || status) text.append(el('small',[device,status].filter(Boolean).join(' · ')))
    head.append(portrait(p.model,52),text,exit)
    bottles.closeEditor(menu)
    menu.dataset.open = 'true'
    menu.replaceChildren(head)
    if (restricted(p)) {
      if (!desktop) menu.append(el('p',tr('到电脑上的 Orca 处理','Use Orca on your computer to respond.')))
      else if(p.asks&&online(p))actions.append(button(tr('待确认','Review')+' · '+p.asks,()=>review(id),'pb-primary','bell'))
    } else if (compose && desktop) {
      menu.append(reply ? bottles.readReply(reply) : bottles.compose(id, undefined, name),bottles.rows())
    } else {
      if (p.asks && online(p)) actions.append(button(tr('待确认','Review')+' · '+p.asks,()=>review(id),'pb-primary','bell'))
      if (desktop && p.canOpen && (!p.contact||p.contact==='direct')) actions.append(button(tr('派 Worker','Assign'),e=>chat(id,e.currentTarget),'','go'))
      if (desktop && online(p) && p.kind === 'bot' && !p.paused)
        actions.append(button(p.contact==='message'?jump.messageLabel():tr('漂流瓶','Bottle'),()=>details(id,true),'','bottle'))
      if (!actions.children.length) menu.append(el('p',desktop ? tr('当前无法操作','Currently unavailable') : tr('网页只读','Read only')))
    }
    if (actions.children.length) menu.append(actions)
    if (!dialog.open) dialog.showModal()
    if (compose) menu.querySelector(reply ? '.bottle-reply' : 'textarea')?.focus()
    else if (prior != null) ([...actions.children].find(b=>b.textContent===prior) || exit).focus()
  }

  function chooseZone(key) {
    if (key === 'asks') return review()
    if (key === 'busy') focusState = focusState ? '' : 'busy'
    else { district = key; focusState = '' }
    search.value = ''
    filter = 'members'
    main.scrollTop = 0
    paint()
  }
  function select(key) {
    filter = key
    draw()
    tabs.querySelector('[aria-pressed=true]')?.focus()
  }
  function tile(p) {
    const [tone,label] = state(p)
    const item = el('div','','pb-item')
    item.dataset.tone = tone
    const pending=p.asks&&online(p)
    const who = button('',()=>pending?review(p.id):details(p.id),'pb-person')
    who.dataset.member = p.id
    who.disabled = visit.active
    const info = el('span','','pb-info'), sub = el('span','','pb-meta')
    sub.append(el('span',label,'pb-state'))
    if (p.assist) {
      const count = el('span','','pb-count')
      count.innerHTML = svg('helper')
      count.append(document.createTextNode(p.assist))
      count.setAttribute('aria-label',tr('助手 ','Helpers ')+p.assist)
      sub.append(count)
    }
    info.append(el('strong',p.display || p.name),sub)
    who.append(portrait(p.model,48),info)
    item.append(who)
    if (pending) {
      who.dataset.review=p.id
      const more=button('…',()=>details(p.id),'pb-check')
      more.dataset.details = p.id
      more.setAttribute('aria-label',tr('成员小卡 · ','Member details · ')+(p.display || p.name))
      item.append(more)
    }
    return item
  }
  const working = p => online(p) && !p.paused && p.busy
  function draw() {
    toolbar.hidden = visit.empty
    if (visit.empty) {
      board.innerHTML = studio
      return
    }
    const active = document.activeElement?.dataset
    const q = search.value.trim().toLowerCase()
    const visible = p => here(p) && (!focusState || working(p))
    const groups = {members:residents.filter(visible), helpers:helpers.filter(visible)}
    const labels = {members:tr('成员','Members'), helpers:tr('助手','Helpers')}
    tabs.replaceChildren()
    for (const key of Object.keys(groups)) {
      const b = button(labels[key],()=>select(key))
      b.setAttribute('aria-pressed',filter === key)
      b.dataset.filter = key
      tabs.append(b)
    }
    const floors = new Map()
    for (const p of groups[filter]) {
      if (q && ![p.name,p.display,computer(p.host)].some(s=>s?.toLowerCase().includes(q))) continue
      if (!floors.has(p.host)) floors.set(p.host,[])
      floors.get(p.host).push(p)
    }
    if(floors.size && !q && filter==='members' && !focusState && district==='all' && snapshot.seating?.split)
      for(const d of decks)if(!floors.has(d.id))floors.set(d.id,[])
    board.replaceChildren()
    const rank = key=>decks.findIndex(d=>d.id===key)
    for (const [hostname,group] of [...floors].sort(([a],[b])=>rank(a)-rank(b))) {
      const heading = el('h2','','pb-floor'), grid = el('div','','pb-grid')
      const full=decks[rank(hostname)]?.full
      if(full){heading.title=full;heading.onclick=()=>notify(full)}
      heading.innerHTML = svg('floor')
      const floor = rank(hostname) === 0 ? tr('一层','1F') : tr('二层','2F')
      const tag = computer(hostname) || tr('本机','Local')
      heading.append(el('strong',tag),el('span',tag===floor?'':floor),el('small',tr(group.length+' 位',''+group.length)))
      grid.append(...group.map(tile))
      board.append(heading,grid)
    }
    if (!floors.size) {
      const empty = el('div','','pb-empty')
      empty.append(portrait(null,60),el('h2',q?tr('没有找到这位成员','No matching members'):syncNote()||tr('这里暂时没有成员','No members here yet')))
      if (q || filter !== 'members' || focusState || district !== 'all') empty.append(button(tr('查看全部','Show all'),()=>chooseZone('all')))
      else empty.append(button(tr('重新读取','Refresh'),refresh))
      board.append(empty)
    }
    if (active?.details) {
      const id = CSS.escape(active.details)
      const target = board.querySelector('[data-details="'+id+'"]') || board.querySelector('[data-member="'+id+'"]')
      target?.focus({preventScroll:true})
    } else if (active?.member) board.querySelector('[data-member="'+CSS.escape(active.member)+'"]')?.focus({preventScroll:true})
    else if (active?.filter) tabs.querySelector('[data-filter="'+CSS.escape(active.filter)+'"]')?.focus({preventScroll:true})
  }

  async function time() {
    const next = document.body.dataset.night === 'true' ? 'day' : 'night'
    if (await request('scene',{time:next}).catch(()=>false)) {
      snapshot.scene = {...snapshot.scene,time:next}
      paint()
    } else notify(tr('暂时无法切换时间','Time unavailable'))
  }
  function portraits() {
    if (!models.length) return
    const assigned = plainPortraits(models, people, snapshot)
    for (const p of people) p.model = assigned.get(p.id)
  }
  let talkTimer = 0
  function drawTalk() {
    clearTimeout(talkTimer)
    talkTimer = 0
    const now = Date.now()
    const items = snapshot.eventsAvailable && Array.isArray(snapshot.events)
      ? interactions(routes.events(snapshot.events,snapshot.seating?.devices), people, now).filter(it => it.ids.some(id => here(person(id))))
      : []
    if (!items.length) {
      talk.hidden = true
      talkText.textContent = ''
      talk.removeAttribute('title')
      return
    }
    const nameOf = id => shortPersonName(person(id), shorten) || id
    const lines = items.map(it => describeInteraction(it, nameOf, language).line)
    let text = lines.slice(0, 3).join(' · ')
    if (lines.length > 3) text += tr(' 等 ' + lines.length + ' 组', ' +' + (lines.length - 3))
    talkText.textContent = text
    talk.title = lines.join(' · ')
    talk.hidden = false
    if (document.hidden) return
    let soonest = Infinity
    for (const it of items) {
      if (it.kind === 'question') soonest = Math.min(soonest, it.phase === 'ask' ? it.at + TALK_WINDOWS.askVisitMs : it.at + TALK_WINDOWS.questionMs)
      else if (it.kind === 'reply') soonest = Math.min(soonest, it.at + TALK_WINDOWS.replyShowMs)
      else if (it.kind === 'handoff') soonest = Math.min(soonest, it.at + TALK_WINDOWS.handoffShowMs)
      else soonest = Math.min(soonest, it.at + WINDOWS.idleMs)
    }
    if (Number.isFinite(soonest)) talkTimer = setTimeout(drawTalk, Math.max(80, Math.min(60_000, soonest - now + 40)))
  }

  function paint() {
    const focus = document.activeElement
    const night = moment(snapshot.scene).phase === 'night'
    if (!visit.empty && !visit.active) try { localStorage.setItem(storageKey('tide-loading-time'),snapshot.scene?.time || 'auto') } catch {}
    document.body.dataset.night = night
    if (house.title) document.title = house.title + (document.documentElement.dataset.view === 'wide' ? tr(' · 全景', ' · Wide') : '')
    const light = button('',time,'pb-light',night?'sun':'moon')
    light.title = tr(night?'切到白天':'切到夜晚',night?'Switch to day':'Switch to night')
    light.setAttribute('aria-label',light.title)
    const open3D = reason === 'software' ? tr('仍然打开 3D','Try 3D anyway') : tr('打开 3D','Open 3D')
    const change = button('',()=>chooseView('3d'),'pb-3d','cube')
    if (reason === 'software') change.classList.add('pb-force')
    change.title = open3D
    change.setAttribute('aria-label',open3D)
    change.append(el('span',open3D),el('b','3D'))
    tools.replaceChildren(light,change)
    light.disabled = change.disabled = visit.active
    if (!visit.active && desktop && !host.browser) tools.append(browserButton(tr,notify))
    const stats = totals()
    updateDistricts({all:people,stats,district,focusState,tr,el,button,choose:chooseZone})
    const count = stats.askCount
    const pending = button(count > 0 ? tr(count+' 件事等你确认',count+' pending') : tr('查看待确认','Review'),()=>review(null,'banner'),'pb-pending','bell')
    if (count > 0) pending.dataset.on = ''
    pending.insertAdjacentHTML('beforeend',svg('next'))
    const busy = stats.busy.length
    const headline = busy ? tr(busy+' 位在忙',busy+' busy')
      : syncNote() ? tr('正在同步成员','Syncing team')
      : residents.some(here) ? tr('大家都在休息','Everyone is resting') : tr('还没有成员','No members yet')
    const heading = el('h2',headline)
    const helpingCount = stats.busy.filter(p=>helping(p)).length
    if (helpingCount) heading.append(el('small',tr('含 '+helpingCount+' 位助手','incl. '+helpingCount+' helpers')))
    if (visit.empty) intro.replaceChildren(el('h2',house.title))
    else if (visit.active) intro.replaceChildren(heading)
    else intro.replaceChildren(heading,pending)
    const note = {software:tr('检测到软件绘制，已使用简洁视图','Software rendering · Simple view'),
      missing:tr('当前设备无法打开 3D','3D unavailable on this device'),lost:tr('3D 画面中断，已切换到简洁视图','3D interrupted · Simple view')}[reason]
    alerts.textContent = [syncNote(),house.figureNotes?.[0]?.[language],note].filter(Boolean).join(' · ')
    drawTalk()
    search.placeholder = tr('查找成员','Search')
    search.setAttribute('aria-label',search.placeholder)
    draw()
    if (dialog.open && !person(selected)) dialog.close()
    else if (dialog.open && (!menu.querySelector('.bottle-editor') || restricted(person(selected)))) details(selected)
    inbox.update(stats.askRevision)
    bottles.update()
    if (!focus?.isConnected && focus?.matches('.pb-light,.pb-3d,.pb-pending')) {
      $('.'+focus.classList[0])?.focus({preventScroll:true})
    }
    main.classList.remove('loading')
  }

  // Use the same storeys and saved outfits as the scene, without importing the renderer.
  host.connect({review, closeReview:inbox.close, everyone(){ district = 'all'; focusState = ''; draw() }})
  const catalogReady = fetch(new URL('../casts/manifest.json',import.meta.url)).then(r=>r.json()).catch(()=>null)
  const delays = [1000, 3000, 6000]
  let pending, again, timer, last, personal, prepared = false, retries = 0
  function retry() {
    retries = 0
    void refresh()
  }
  async function refresh() {
    clearTimeout(timer)
    if (document.hidden) return
    if (pending) { again = true; return }
    pending = true
    try {
      const roster = request('get').catch(()=>null)
      if (!prepared) {
        try {
          const [setup,catalog] = await Promise.all([request('house'),catalogReady])
          if (!setup || !Array.isArray(setup.computers)) throw Error('Invalid office settings')
          settle(setup)
          $('h1').lastChild.textContent = house.title
          if (catalog) {
            if(setup.personalOutfits)personal=collection(catalog)
            learn(catalog)
            models = catalog.models
          }
          prepared = true
          toolbar.hidden = false
        } catch {
          // Never display a roster using defaults when the host rejected its settings.
          again = false
          main.classList.remove('loading')
          toolbar.hidden = true
          intro.replaceChildren(el('h2',tr('无法读取设置','Settings unavailable')),
            button(tr('重试','Retry'),retry,'pb-pending'))
          alerts.textContent = tr('请检查连接和办公室配置。','Check your connection and office settings.')
          if (!document.hidden && retries < delays.length) timer = setTimeout(refresh,delays[retries++])
          return
        }
      }
      const next = await roster
      if (models.length) restoreCast(next?.memory)
      if(personal && next?.people?.some(p=>p.skin?.startsWith('custom-')&&!models.some(m=>m.id===p.skin))){
        if(await personal().catch(()=>false))models=(await catalogReady).models
      }
      if (!next || next.unavailable) timer = setTimeout(refresh,6000)
      const {people:rows=[],scene,lang,lost,unpaired,unknownHosts,partial,unavailable,eventsAvailable,events} = next || {...snapshot,unavailable:true}
      // Explicitly select roster fields and sanitized event headers only. Tasks, activity, links and question bodies
      // do not belong on the board or in its change detector.
      const cleanEvents = eventsAvailable === true && Array.isArray(events)
        ? events.filter(e => e && typeof e === 'object').map(({id,from,to,topic,at,kind,computer}) => ({id,from,to,topic,at,kind,computer}))
        : []
      const data = {pendingSources:next?.pendingSources,seating:next?.seating,tokens:next?.tokens,scene,lang,lost,unpaired,unknownHosts,partial,unavailable,eventsAvailable:eventsAvailable===true,events:cleanEvents,people:rows.map(p=>{
        const {id,name,display,host,owner,kind,group,agent,skin,pair,look,legacy,paused,busy,finished,failed,asks,
          computer,askRevision,askUnknown,askStale,askSince,snoozed,canOpen,contact,offline,unknown,lost,private:restrictedMember} = p
        return {id,name,display,host,owner,kind,group,agent,skin,pair,look,legacy,paused,busy,finished,failed,asks,
          ...(desktopRoster && Number.isInteger(p.sourceAt) && {sourceAt:p.sourceAt}),
          computer,askRevision,askUnknown,askStale,askSince,snoozed,canOpen,contact,offline,unknown,lost,private:restrictedMember}
      })}
      const key = JSON.stringify(data)
      if (last === key) return void cast.flush()
      const firstRoster = last === undefined
      last = key
      snapshot = data
      language = spoken(snapshot.lang,locale)
      populate()
      // Resolve saved desk addresses only once the worker has a roster.
      if (firstRoster) void bottles.resume()
    } finally {
      pending = false
      if (again) { again = false; void refresh() }
    }
  }
  function populate() {
    document.documentElement.lang = tr('zh-CN', 'en')
    applySeating(snapshot.seating)
    if(district.startsWith('at:')&&!decks.some(d=>'at:'+d.id===district))district='all'
    const watching = people.some(p => p.preview)
    const rows = visit.roster(snapshot, models)
    seatingPanel(visit.active ? null : snapshot.seating)
    if (visit.empty || watching !== visit.active) {
      district = 'all'
      filter = 'members'
      search.value = focusState = ''
      main.scrollTop = 0
    }
    const all = rows.map(p => p.unknown || snapshot.unavailable ? unknown(p) : p)
    people = routes.roster(all, true)
    if (!visit.active) {
      if (models.length) cast.update(people, snapshot)
      else arrive(people, snapshot)
    }
    const excluded = new Set(people.filter(privateBot).map(p => p.id))
    people = people.filter(p => !p.owner || !excluded.has(p.owner))
    translate(people)
    portraits()
    residents = people.filter(p=>!p.owner || !person(p.owner))
    helpers = people.filter(p=>p.owner && person(p.owner) && (helping(p) || p.asks))
    for (const p of residents) p.assist = helpers.filter(a=>a.host===p.host && a.owner===p.id && helping(a)).length
    paint()
  }
  const id = crypto.randomUUID()
  function presence(hidden) {
    void request('presence',{id,state:hidden?'hidden':'live',locale}).catch(()=>{})
    if (hidden) { clearTimeout(timer); clearTimeout(talkTimer); talkTimer = 0; bottles.pause() }
  }
  document.addEventListener('visibilitychange',()=>{
    presence(document.hidden)
    if (!document.hidden) { drawTalk(); retry(); if (last !== undefined) void bottles.resume() }
  })
  addEventListener('pagehide',()=>presence(true))
  setInterval(()=>{
    if (document.hidden) return
    presence(false)
    if (prepared && String(moment(snapshot.scene).phase==='night')!==document.body.dataset.night) paint()
  },60000)
  // Only the ID catalogue and WebP portraits. No mesh, animation, material or 3D module.
  host?.plugin.on('office.changed',()=>{
    if (document.hidden || (!prepared && !pending)) return
    if (pending) { again = true; return }
    clearTimeout(timer)
    timer = setTimeout(refresh,100)
  })
  if (document.documentElement.dataset.view === 'wide') host?.document?.onDidChange(() => {})
  presence(document.hidden)
  void refresh()
}
