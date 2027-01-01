import {makeFigure} from './make-figure.mjs'
import {portraitURL,collection} from './personal.mjs'
import { seating } from './seating.mjs'
import { storageKey } from './storage-key.mjs'
import { house, settle, applySeating, decks, called, envWarning } from './house.mjs'
import { castStorage, translate } from './roster.mjs'
import { zone, updateDistricts, rosterFocus, dialKey, escapeKey, restoreFocus, treatPictures } from './topbar.mjs'
import { beforeViewChange, chooseView, lostView } from './view.mjs'
import { bottleBox, pickerCaption } from './bottles.mjs'
import { deskChat } from './desk-chat.mjs'
import { welcome } from './welcome.mjs'
import { navigation } from './jump.mjs'
import { connection } from './connection.mjs'
import { tokenPicker } from './tokens/picker.mjs'
import { incompleteRoster, styleOf } from './tokens/preferences.mjs'
import { handoffRows, groupRows } from './tokens/board.mjs'
import { interactions } from './bay-dialogue.mjs'
import { rollPanel } from './roll.mjs'
import { chime } from './chime.mjs'
import { confirmPanel } from './confirm.mjs'
import { withHelpers, related, menuIdentity, threadOverlay } from './relations.mjs'
import { helperFigure, identity, outfit, learn, restoreCast } from './identity.mjs'
import { registry } from './models.mjs'
import { stage } from './stage.mjs'
import { tally, unknown, recentSample, memberRoutes } from './presence.mjs'
import { places, idleText, duty } from './whereabouts.mjs'
import { assignModels, selectedSkin, activeRoster, onSite, deskGroup, deskLabels, slots, figureCaption, matchesFigure } from './registry.mjs'
import { windowShape } from './panel-shape.mjs'
import { browserButton } from './browser-button.mjs'
import { themeOf } from './themes.mjs'
import { TIMES, FESTIVALS, SHAPES, moment, tidy } from './calendar.mjs'
import { LANGS, spoken } from './language.mjs'
const $ = (s) => document.querySelector(s)
const host = window.cornerDemo
const cast = castStorage(data => host.plugin.request('office.remember', data))
// Newer host bridges expose document on panels too. The two entry points identify their own view.
const sidebar = document.documentElement.dataset.view !== 'wide'
const locale = host?.locale || navigator.language
let chinese = spoken('auto', locale) === 'zh'
const tr = (cn, en) => (chinese ? cn : en)
const icons = {
  skin: 'M8 3 3 6.5 5 11l2.500-1V21h9V10l2.500 1 2-4.500L16 3a4 4 0 0 1-8 0Z',
  close: 'M6 6l12 12M6 18 18 6',
  wide: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  go: 'M7 17 17 7M9 7h8v8',
  next: 'M9.500 6l6 6-6 6',
  bottle:
    'M10 3h4M10.500 3v4L8 10.300V19a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-8.700L13.500 7V3M8 14.800c1.300-1.100 2.700-1.100 4 0s2.700 1.100 4 0',
  skill: 'M11 4l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2ZM19 3v4M17 5h4M19 17v3M17.500 18.500h3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  roster:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.300M18 14.500c2 .8 3.200 2.700 3.500 5.500',
  theme:
    'M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.700-2.200-.4-1.500.5-2.800 2.100-2.800H18a3 3 0 0 0 3-3c0-5.500-4-10-9-10ZM7.500 12.500v.01M9.500 8v.01M14.500 7.500v.01',
  treats:
    'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7 4.500S9 2.500 12 7ZM12 7c3 0 5-1 5-2.500S15 2.500 12 7Z',
}
function el(tag, text, css) {
  const e = document.createElement(tag)
  if (text) e.textContent = text
  if (css) e.className = css
  return e
}
const svg = (icon) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[icon] +
  '"/></svg>'
function control(id, icon, title, show = false) {
  const b = $('#' + id)
  b.title = title
  b.setAttribute('aria-label', title)
  b.innerHTML = svg(icon)
  if (show) b.append(el('span', title))
  b.dataset.icon = icon
  return b
}
function button(label, action, css) {
  const b = el('button', label, css)
  b.onclick = action
  return b
}
// Every layer opens and closes the same way: CSS animates `data-open`, and
// `inert` keeps the closing one out of reach.
function open(node, on) {
  node.dataset.open = on
  node.inert = !on
}
// What a screen, the hand-off counter or a slip on a desk has to say.
const board = el('section', '', 'pop')
board.id = 'slip'
document.body.append(board)
for (const node of document.querySelectorAll('.pop')) open(node, false)
const card = $('#card'),
  content = $('#content'),
  quick = $('#quick')
let timeout
function notify(text, bottle=false) {
  const node = $('#toast')
  for(const animation of node.getAnimations())if(animation.animationName==='toast-fade')animation.currentTime=0
  node.classList.toggle('bottle-notice', bottle===true)
  node.textContent = text
  open(node, true)
  clearTimeout(timeout)
  timeout = setTimeout(() => open(node, false), 2600)
}
// One line while the graphics card starts over. It lies above everything, the stand included.
const mending = el('div')
mending.id = 'mending'
mending.setAttribute('role', 'status')
mending.hidden = true
document.body.append(mending)
let patience
function interrupted(on) {
  clearTimeout(patience)
  mending.hidden = !on
  mending.textContent = on ? tr('画面中断，正在恢复…', 'The picture was interrupted. Restoring it…') : ''
  if (on)
    patience = setTimeout(() => {
      lostView()
    }, 15000)
}
// Everything the room says. The stage keeps these very objects, so a change of
// language fills them again instead of replacing them.
const treats = [],
  lines = {},
  spotNames = {},
  remarks = {}
function phrases() {
  document.documentElement.lang = tr('zh-CN', 'en')
  if (house.title) document.title = house.title + (document.documentElement.dataset.view === 'wide' ? tr(' · 全景', ' · Wide') : '')
  dispatchEvent(new Event('tide:language'))
  treats.splice(
    0,
    treats.length,
    ...[
      ['roll', 'treat-bell.svg', '集合', 'Gather'],
      ['delivery', 'treat-delivery.svg', '海鸥外卖', 'Gull delivery'],
      ['periscope', 'treat-periscope.svg', '潜望镜', 'Periscope'],
      ['crown', 'treat-crown.svg', '庆功', 'Celebrate'],
      ['bottle', 'treat-bottle.svg', '漂流瓶', 'Message in a bottle'],
      ['swell', 'treat-swell.svg', '起浪', 'Make waves'],
    ].filter(([id])=>!host.preview || id!=='bottle').map(([id, file, cn, en]) => ({
      id,
      file,
      name: tr(cn, en),
    })),
  )
  Object.assign(
    lines,
    tr(
      {
        vinyl: ['这首好听', '有品位', '跟着摇', '灵感来了', '再放一遍'],
        christmas: [
          '圣诞快乐 🎄',
          '平安夜来杯热红酒！',
          '树下有我的礼物吗？',
          '铃儿响叮当～',
          '今天可以早点下班吗',
          'Merry Christmas！',
        ],
        cny: [
          '新年快乐！',
          '恭喜发财，红包拿来 🧧',
          '万事如意！',
          '龙马精神！',
          '代码无 bug！',
          '早生贵子……发错群了',
        ],
        halloween: [
          '不给糖就捣蛋 🎃',
          '南瓜在看我',
          '今晚谁值夜班？',
          '生产环境闹鬼了',
          '那只幽灵也要咖啡',
        ],
        newyear: ['新年快乐 ✨', '三、二、一！', '明年一定不加班', '干杯！', '新的一年，新的 bug'],
      },
      {
        vinyl: ['Great track', 'Good taste', 'This one again', 'Ideas incoming'],
        christmas: [
          'Merry Christmas 🎄',
          'Mulled wine, anyone?',
          'Is one of those for me?',
          'Jingle all the way',
          'Early finish today?',
        ],
        cny: [
          'Happy New Year!',
          'Red envelopes, please 🧧',
          'Prosperity to all!',
          'May your builds be green',
        ],
        halloween: [
          'Trick or treat 🎃',
          'That pumpkin blinked',
          'Production is haunted',
          'The ghost wants coffee too',
        ],
        newyear: ['Happy New Year ✨', 'Three, two, one!', 'Cheers!', 'New year, new bugs'],
      },
    ),
  )
  Object.assign(
    spotNames,
    Object.fromEntries([
      ...treats.map((t) => [t.id, t.name]),
      ['vinyl', tr('播放黑胶', 'Play the record')],
      ['lan', tr('全员开黑', 'LAN party')],
      ['board', tr('指挥屏 · 等你确认的事', 'Command screen · waiting for you')],
      ['review', tr('审片屏 · 正在做的事', 'Review screen · in progress')],
      ['handoff', tr('交接台 · 派出去的助手', 'Hand-off counter · helpers out')],
      ['out', tr('看看派出去的助手', 'See the helpers sent out')],
      ['slip', tr('查看完成回执', 'Read the finished slip')],
      ['boat', tr('小船 · 出海绕一圈', 'Dinghy · take it for a spin')],
      ['tide', tr('潮位尺', 'Tide staff')],
    ]),
  )
  Object.assign(
    remarks,
    Object.fromEntries(
      [
        ['game', '偷偷打游戏', 'Gaming'],
        ['cats', '看猫猫', 'Cat pictures'],
        ['video', '刷视频', 'Scrolling'],
        ['stocks', '看行情', 'Watching stocks'],
        ['compile', '假装编译', '"Compiling"'],
        ['boss', '认真工作中！', 'Working hard!'],
        ['pair', '一起看屏', 'Pairing'],
        ['arcade', '玩街机', 'At the arcade'],
        ['coffee', '喝咖啡', 'Coffee'],
        ['window', '看风景', 'Sightseeing'],
        ['rail', '发呆', 'Daydreaming'],
        ['sofa', '躺平', 'On the sofa'],
        ['board', '看指挥屏', 'At the board'],
        ['review', '看审片屏', 'At the review screen'],
        ['handoff', '在交接台', 'At the counter'],
        ['boardAsks', '待确认', 'Waiting'],
        ['boardBusy', '正在做', 'Doing'],
        ['boardPending', '待确认未更新', 'Approvals pending sync'],
        ['boardClear', '没有等你的事', 'Nothing for you'],
        ['boardIdle', '大家都空着', 'Everybody is free'],
        ['beacon', '查房', 'Inspect homes'],
        ['stopInspect', '结束查房', 'Stop inspection'],
        ['inspectHome', '在家', 'At home'],
        ['inspectAway', '不在家', 'Away'],
        ['playBusy', '等这一出演完再来', 'One at a time, let this one finish'],
        ['playAway', 'TA 现在不方便，换个人试试', 'Not available right now, try somebody else'],
        ['playEmpty', '先写一句话', 'Write a few words first'],
        ['playNowhere', '这个道具要在「潮汐」里用', 'This one needs the Tide theme'],
        ['caught', '被抓包！老板键已按下', 'Caught! Boss key pressed'],
        ['asks', '待确认 ', 'Review '],
        ['working', '工作中', 'Busy'],
        ['helpers', '等助手 ', 'Awaiting helpers '],
        ['idle', '空闲', 'Idle'],
        ['offline', '离线', 'Offline'],
      ['unknown', '状态未知', 'Unknown'],
        ['paused', '已暂停', 'Paused'],
        ['failed', '出错', 'Error'],
      ].map(([key, cn, en]) => [key, tr(cn, en)]),
    ),
  )
}
phrases()
const treatImage = treatPictures(treats)
let office,
  manifest,
  snapshot,
  mode = 0,
  drawer = false,
  menu = '',
  assigned = new Map(),
  shown = '',
  hovered = '',
  pinned = false
let rosterPeople=[]
function state(p){
  if(p.unknown||p.offline)return p.unknown?remarks.unknown:tr('设备离线','Offline')
  const activity = p.task && p.task !== 'work' && p.activity && p.activity !== p.task ? p.activity : remarks.working
  const work=p.paused?remarks.paused:p.busy?activity:p.waitingHelpers?remarks.helpers+p.waitingHelpers:p.failed?remarks.failed:''
  return [p.asks?remarks.asks+p.asks:p.askUnknown?remarks.asks+'—':'',work].filter(Boolean).join(' · ')||remarks.idle
}
const lookup = (id) => rosterPeople.find((p) => p.id === id)
const owner = (p) => lookup(p.owner)?.name || ''
const personName = p=>members.find(m=>m.id===p.id)?.display || p.name
const fullName = (p, by = p.owner && owner(p))=>by?personName(p)+' · '+by+tr('派出',' sent it'):personName(p)
const relations = id=>related(members,id)
const threads=threadOverlay(relations,id=>office?.anchor(id))
let selectionTimer
function markRelations(id){
  clearTimeout(selectionTimer)
  threads.select(id)
  if(id)selectionTimer=setTimeout(()=>threads.select(''),4500)
}
const portrait = (model, size) => {
  const img = el('img', '', 'portrait')
  img.loading = 'lazy'
  img.src = portraitURL(model)
  img.alt = ''
  img.width = img.height = size
  img.draggable = false
  return img
}
const tone = (p) => (p.asks ? 'ask' : p.busy ? 'busy' : p.waitingHelpers?'delegated':'')
const routes = memberRoutes((name,input)=>host.plugin.request('office.'+name,input))
const jump = navigation({tr, button, notify, request:routes.request})
const messageMember=id=>()=>{
  closeQuick()
  closeCard()
  if(drawer)toggleDrawer(false)
  choosePerson('bottle',id)
}
const openMember = id => async event => {
  if (await jump.open('open', {id}, event.currentTarget)) {
    closeCard()
    closeQuick()
  }
}

// ---- The menu over somebody's head. It follows them, holds still under the
// pointer and allows a moment to cross the gap.
let opening, closing, quickOrigin, keyboardEntry = false
function hover(id, pin = false, origin) {
  if (inbox.open || document.body.classList.contains('watch-show') || !pin && (!$('#brief').hidden || id && (deskConversation.active || menu || shown))) return
  if (pin && !lookup(id)) return
  clearTimeout(opening)
  clearTimeout(closing)
  if (pin) {
    if (menu) openMenu(menu)
    if (shown) closeCard()
    deskConversation.close(false)
    pinned = true
    quickOrigin = origin
    openQuick(id)
    if (origin && hovered === id) {
      const first = quick.querySelector('button:not(:disabled)') ?? quick
      if (first === quick) quick.tabIndex = -1
      first.focus({preventScroll:true})
      if (keyboardEntry && first !== quick && document.activeElement === first) {
        // A helper's first action can be inside its own scrollable list.
        // Reveal that list in the menu, without scrolling the workspace.
        const row = first.closest('.helper-links') ?? first
        row.scrollIntoView({block:'nearest',container:'nearest'})
      }
    }
    return
  }
  if (!id) {
    if (!pinned) closing = setTimeout(closeQuick, 340)
    return
  }
  if (id === hovered) return
  if (!pinned) opening = setTimeout(() => openQuick(id), hovered ? 220 : 110)
}
quick.onpointerenter = () => {
  clearTimeout(opening)
  clearTimeout(closing)
  quick.dataset.held = true
}
quick.onpointerleave = () => {
  delete quick.dataset.held
  hover('')
}
function openQuick(id) {
  const p = lookup(id)
  if (!p) return
  const fresh = hovered !== id
  hovered = id
  office.expandName(id)
  threads.hover(id)
  if (fresh) fillQuick(p)
  open(quick, true)
  followQuick()
}
function skillOf(p){
  if(p.offline || p.unknown)return null
  const name=tr('招牌动作','Signature move')
  return {name,play:async()=>{
    closeQuick()
    closeCard()
    try{
      const ok=await office.showSkill(p.id,undefined,name)
      if(!ok)notify(tr('先切回这位成员所在的分区','Show this member in the room first'))
    }catch{notify(tr('暂时无法播放招牌动作','Could not play signature move'))}
  }}
}
function skillButton(p){
  const skill=skillOf(p)
  if(!skill)return null
  return button(tr('招牌演示','Preview signature'),skill.play,'summon')
}
function fillQuick(p) {
  const prior = quick.firstElementChild
  const focused = prior?.member === p.id && prior.querySelector('button:focus')
  const focus = rosterFocus(focused, quick)
  const head = el('div', '', 'who ' + tone(p)),
    text = el('div'),
    asking = p.asks && steady(p)
  // The amber row below already counts what is waiting.
  const status = duty(p) === 'paused' ? remarks.paused :
    [asking ? '' : idleText(p)||state(p), places[office.location(p.id)]].filter(Boolean).join(' · ')
  const sender = p.owner && lookup(p.owner)
  const who = menuIdentity(sender || p, rosterPeople, personName(sender || p))
  text.append(el('strong', sender ? fullName(p, who.name) : who.name))
  if (status) {
    const line = el('small')
    line.append(el('i'), el('span', status))
    text.append(line)
  }
  if (who.source && !p.private && !who.name.endsWith(' ' + who.source)) text.append(el('small', who.source))
  const model = assigned.get(p.id)
  if (model) head.append(portrait(model, 42))
  head.append(text)
  const acts = el('div', '', 'acts')
  const add = (label, icon, action, name = icon) => {
    const b = button('', action)
    b.name = name
    focus.track(b, name, p.id)
    b.setAttribute('role', 'menuitem')
    b.innerHTML = svg(icon)
    b.append(el('span', label))
    acts.append(b)
    return b
  }
  const helper = p.kind === 'agent'
  if (p.canOpen && p.contact==='message') add(jump.messageLabel(),'bottle',messageMember(p.id),'message')
  else if (p.canOpen && p.contact!=='sidebar') add(host.actionLabel(), 'go', openMember(p.id))
  if (!helper) {
    const dressMember = helpers => {
      const origin = quickOrigin ?? office.memberButton(p.id)
      closeQuick()
      wardrobe(p.id, helpers, origin)
    }
    add(tr('换装', 'Outfit'), 'skin', () => dressMember(false))
    if(p.kind==='bot')add(tr(...slots[1]),'skin',()=>dressMember(true),'worker')
  }
  if (!host.preview && !helper && seaside() && steady(p) && !p.paused && (!p.contact||p.contact==='direct')) {
    if(p.kind==='bot')add(tr('漂流瓶', 'Bottle'), 'bottle', () => {
      closeQuick()
      choosePerson('bottle', p.id)
    })
  }
  const skill = !helper && skillOf(p)
  if (skill) add(tr('技能', 'Skill'), 'skill', skill.play).title = skill.name
  // The tail hangs outside, so only this inner sheet may scroll.
  const body = el('div', '', 'quick-body')
  const dismiss=button('',closeQuick,'sheet-close')
  dismiss.innerHTML=svg('close')
  dismiss.setAttribute('aria-label',tr('关闭成员卡','Close member'))
  head.append(dismiss)
  body.append(head)
  if(asking){
    const ask=button('',()=>review(p.id),'quick-review')
    focus.track(ask, 'review', p.id)
    ask.setAttribute('role','menuitem')
    ask.append(el('b',String(p.asks)),el('span',tr('件事等你确认',p.asks===1?'item needs you':'items need you')))
    ask.insertAdjacentHTML('beforeend',svg('next'))
    body.append(ask)
  }
  if (acts.childElementCount) body.append(acts)
  const peers=relations(p.id)
  if(peers.length){
    const links=el('div','','helper-links')
    for(const other of peers){
      const link=button('',()=>{closeQuick();visitRow(other.id)})
      focus.track(link, 'related', other.id)
      const prefix = p.owner ? tr('派出者 · ', 'From · ') : ''
      const { name, source, display } = sender ? who : { name: personName(other) }
      if (p.owner && source) {
        const label = el('span', '', 'helper-owner')
        label.append(el('strong', prefix + source), el('span', display))
        link.title = prefix + name
        link.append(label)
      } else link.append(el('strong', prefix + name))
      link.append(el('small',state(other)))
      links.append(link)
    }
    body.append(links)
  }
  if(!p.canOpen)body.append(el('small',!!document.documentElement.dataset.desktop
    ?tr('会话不可用','Chat unavailable')
    :tr('网页只读','Read only'),'open-why'))
  // A roster refresh can land between Tab and Enter. Keep the same action,
  // never the button at the same index (the available actions can change).
  body.member = p.id
  if (focused && !peers.length && prior.isEqualNode(body)) return
  quick.replaceChildren(body)
  if (focused) {
    // If the action vanished, Enter on the menu itself cannot activate a neighbour.
    quick.tabIndex = -1
    // Let focus scroll a long list of helpers back to the selected button.
    focus.restore(quick)
  }
}
function followQuick() {
  if (!hovered) return
  const at = office.anchor(hovered)
  if (!at) return closeQuick()
  if (!quick.dataset.held) {
    const w = quick.offsetWidth,
      h = quick.offsetHeight
    const x = Math.max(10, Math.min(innerWidth - w - 10, at.x - w / 2))
    // Without room above the head, sit beside it instead of on the face.
    const above = at.y - h - 12,
      roomy = above > 58
    const side = at.x + at.half + 12 + w < innerWidth ? at.x + at.half + 12 : at.x - at.half - 12 - w
    quick.style.translate =
      Math.round(roomy ? x : Math.max(10, side)) +
      'px min(' + Math.round(roomy ? above : Math.max(58, at.y - 6)) +
      'px, 100dvh - 100% - var(--quick-gap))'
    quick.style.setProperty('--tip', roomy ? at.x - x + 'px' : '-99px')
  }
}
function closeQuick(restore = false) {
  clearTimeout(opening)
  clearTimeout(closing)
  const id = hovered
  hovered = ''
  office?.expandName('')
  threads.hover('')
  pinned = false
  if (restore && id) restoreFocus(quickOrigin, office.memberButton(id), $('#roster'))
  quickOrigin = null
  delete quick.dataset.held
  open(quick, false)
}

// ---- Wardrobe and details, in one card beside the room.
let personal, shelfTimer
async function refreshShelf(watch=false) {
  clearTimeout(shelfTimer)
  if (!shown || !personal || visit.active || document.hidden || mode3d === 'hidden') return
  try {
    if (await personal(watch) && shown) {
      hung = ''
      render()
    }
  } catch {
    if (!watch) notify(tr('暂时读不到个人形象，请重新打开换装','Reopen Outfit to try loading your figures again.'))
  }
  clearTimeout(shelfTimer)
  if (shown && !document.hidden && mode3d !== 'hidden') shelfTimer=setTimeout(()=>refreshShelf(true),4000)
}
let cardOrigin
function closeCard(restore = false) {
  clearTimeout(shelfTimer)
  clearTimeout(content.querySelector('.look-status')?.timer)
  lastLook = null
  const id = shown
  shown = ''
  open(card, false)
  if (restore && id) restoreFocus(cardOrigin, office.memberButton(id), $('#roster'))
  cardOrigin = null
}
let helpersTab=false, lastLook
function wardrobe(id, helpers=false, origin=document.activeElement) {
  if (shown !== id) lastLook = null
  helpersTab=helpers
  const p = lookup(id)
  if (!p) return
  if (p.kind === 'agent') {
    if (lookup(p.owner)?.kind === 'bot') return wardrobe(p.owner,true,origin)
    return notify(tr('这位成员当前没有工位','This member has no desk right now'))
  }
  deskConversation.close(false)
  if (menu) openMenu(menu)
  if (narrow()) toggleDrawer(false)
  const opening = shown !== id
  if (opening) cardOrigin = origin === document.body ? null : origin
  shown = id
  hung = ''
  fillCard()
  open(card, true)
  if (opening) $('#close').focus({preventScroll:true})
  void refreshShelf()
}
/** The card says what the last snapshot says. The rack is only hung again when the choice in
 * it changes, so a status that ticks over neither scrolls it nor takes the focus. */
const fittings = new Map()
let hung = ''
function defaultLook(id){
  return assignModels(
    manifest.models,
    rosterPeople.map((x) => ({ ...x, skin:outfit(x.id === id ? {...x,skin:''}:x,rosterPeople,manifest.models,snapshot.tokens) })),
  ).get(id)
}
function fillCard() {
  const id = shown, p = lookup(id)
  if (!p) return closeCard()
  const current = selectedSkin(manifest.models, p.skin)?.id ?? ''
  if (lastLook && (lastLook.id !== id || lastLook.result !== (p.skin || ''))) lastLook = null
  const auto = defaultLook(id)
  const head = el('div', '', 'who large ' + tone(p)),
    text = el('div'),
    line = el('small'),
    face = portrait(assigned.get(id) ?? auto, 60)
  line.append(el('i'), el('span', [state(p), p.group].filter(Boolean).join(' · ')))
  text.append(el('strong', fullName(p)), line)
  head.append(face, text)
  if (p.canOpen && p.contact!=='sidebar') {
    const message=p.contact==='message'
    const go = button('', message?messageMember(id):openMember(id), 'go')
    go.title = message?jump.messageLabel():tr('查看模拟任务', 'Open workspace')
    go.setAttribute('aria-label', go.title)
    go.innerHTML = svg(message?'bottle':'go')
    head.append(go)
  }
  const duo=pairing(p,assigned.get(id)??auto)
  const legacy = p.kind === 'bot' && (helperFigure(current) || helperFigure(auto.id))
  const archived = !helperFigure(current) && manifest.hiddenSkins?.includes(current) && selectedSkin(manifest.models,current)
  // A confirmed main figure can replace a temporary one while the Worker
  // picker is open. Its controls and pending Undo belong to the member.
  const rail=JSON.stringify(helpersTab ? [id,chinese] : [id,auto.id,chinese,archived?.id,legacy])
  const kept=hung===rail&&content.querySelector('.racks,.personal-tokens')
  hung=rail
  if(kept){
    // Replacing a node drops the focus and the scroll, so only what says something else goes.
    const swap=(old,next)=>{if(old?.outerHTML!==next?.outerHTML)old?next?old.replaceWith(next):old.remove():kept.before(next)}
    swap(content.querySelector('.who'),head)
    if(helpersTab)return kept.sync()
    swap(content.querySelector('.family-photo'),duo)
    kept.parentNode.querySelector('.look-tools .undo').hidden = !lastLook
    for(const b of kept.querySelectorAll('.skin'))b.setAttribute('aria-checked',String(b.dataset.skin===(current||assigned.get(id)?.id)))
    return
  }
  const switches=el('div','','look-tabs')
  for(const [i,label] of slots.entries()){
    if(i && p.kind!=='bot')continue
    const b=button(tr(...label),()=>{
      if (helpersTab === !!i) return
      const focused = document.activeElement === b
      helpersTab = !!i
      fillCard()
      if (focused) content.querySelector('.look-tabs')?.children[i]?.focus({preventScroll:true})
    })
    b.setAttribute('aria-pressed',String(helpersTab===!!i))
    switches.append(b)
  }
  if(helpersTab){
    const selection=content.querySelector('.personal-tokens')?.selection()
    content.replaceChildren(head,switches,tokenPicker({...tokenOptions,fixedOwner:id},selection))
    content.scrollTop=0
    return
  }
  const racks = el('div', '', 'racks')
  racks.setAttribute('role', 'group')
  let maker
  if(house.figureSource && p.kind==='bot' && !visit.active && !p.private) {
    const prior=content.querySelector('.make-figure')
    const key=JSON.stringify([id,fullName(p),chinese])
    maker=prior?.dataset.owner===key ? prior : makeFigure({bot:fullName(p),source:house.figureSource,el,notify})
    maker.dataset.owner=key
  }
  if(manifest.skipped)racks.append(el('p',tr('部分形象包不可用','Some packs are unavailable'),'figure-notice'))
  racks.setAttribute('aria-label', tr('角色外观', 'Appearance'))
  const tile = (model, value, name) => {
    const b = button('', () => choose(id,value,auto), 'skin')
    b.setAttribute('role', 'radio')
    b.setAttribute('aria-checked', value === (selectedSkin(manifest.models,lookup(id)?.skin)?.id??assigned.get(id)?.id))
    b.dataset.skin = value
    b.append(portrait(model, 58), el('span', name))
    b.insertAdjacentHTML('beforeend', svg('check'))
    return b
  }
  const rack = (title, tiles, heading) => {
    if (!tiles.length) return
    const grid = el('div', '', 'rack')
    grid.setAttribute('role','radiogroup')
    grid.setAttribute('aria-label',title)
    grid.append(...tiles)
    if (heading) racks.append(el('h3', title))
    racks.append(grid)
  }
  const captionOf = m => figureCaption(m, tr(m.name, m.en ?? m.name))
  const available=manifest.models.filter(m=>!m.junior && m.collection!=='buddy' && m.collection!=='summon' && !manifest.hiddenSkins?.includes(m.id))
  const tiled=models=>models.map(m=>{
    const {title,engine,full}=captionOf(m)
    const short=engine?title:title.split(' · ')[0]
    const cell=tile(m,m.id,short)
    if(engine)cell.querySelector('span').append(el('b',engine,'engine-label'))
    cell.title=engine?full:[tr(m.title,m.titleEn??m.title),short].filter(Boolean).join(' · ')
    return cell
  })
  const tools=el('div','','look-tools'), search=el('input'), filters=el('div','','look-tabs filters')
  search.type='search'
  search.placeholder=tr('搜索形象','Search figures')
  search.setAttribute('aria-label',search.placeholder)
  const status=el('span','','look-status')
  status.setAttribute('role','status')
  const undo=button(tr('撤销','Undo'),()=>lastLook?.id===id && choose(id,lastLook.skin,auto,lastLook.pair,lastLook.undo),'undo')
  undo.hidden=!lastLook
  tools.append(search,status,undo,button(tr('恢复默认','Reset'),()=>choose(id,'',auto)))
  const wearing=assigned.get(id)??auto
  const group=helperFigure(wearing.id)?'crews':deskGroup(wearing)
  let active=Object.hasOwn(deskLabels,group)?group:'crews'
  function filter(){
    const query=search.value.trim()
    for(const b of filters.children)b.setAttribute('aria-pressed',String(!query&&b.dataset.group===active))
    racks.querySelectorAll('h3,.rack,.no-hits,.slot-note,.make-figure').forEach(n=>n.remove())
    const showArchived=archived && !query && deskGroup(archived)===active
    if(showArchived)rack(tr('正在使用','Currently wearing'),tiled([archived]),true)
    for(const [key,label] of Object.entries(deskLabels)){
      if(!query && key!==active)continue
      const models=available.filter(m=>deskGroup(m)===key&&matchesFigure(m,query))
      if(key==='custom'&&!query){
        if(maker)racks.append(maker)
        else if(!models.length)racks.append(el('p',tr('暂无自定义形象','No custom figures'),'slot-note'))
      }
      rack(tr(...label),tiled(models),!!query || showArchived)
    }
    if(!racks.querySelector('.skin,.make-figure,.slot-note'))racks.append(el('p',tr('没有匹配的形象','No matches'),'no-hits'))
    racks.scrollTop=0
  }
  for(const [key,label] of Object.entries(deskLabels)){
    const b=button(tr(...label),()=>{active=key;search.value='';filter()})
    b.dataset.group=key
    filters.append(b)
  }
  search.oninput=filter
  filter()
  content.replaceChildren(head,switches,duo,tools,filters,racks)
  if (legacy) tools.before(el('p',tr('默认形象 · ','Default · ')+tr(auto.name,auto.en??auto.name),'slot-note'))
  content.scrollTop=0
}
async function choose(id,value,auto,priorPair,undo) {
  const person = lookup(id)
  if (!person) return false
  const resetWhileConnecting = !value && incompleteRoster(snapshot) && lastLook?.result !== ''
  if(value === (person.skin || '') && !resetWhileConnecting && priorPair===undefined && !fittings.has(id))return true
  const ticket = {}
  fittings.set(id, ticket)
  const latest = () => fittings.get(id) === ticket
  const spec = value ? selectedSkin(manifest.models, value) : auto
  const lead = spec?.pack === 'roles' && !house.fixedRoles ? manifest.skills[identity(person)]?.lead : undefined
  const pair = priorPair ?? (!incompleteRoster(snapshot) || lead === person.skin || lead === person.pair ? lead : undefined)
  const tile = shown===id && content.querySelectorAll('.skin')
  const target = tile ? [...tile].find(b => b.dataset.skin===value) : null
  target?.setAttribute('aria-busy','true')
  let prepared
  try {
    prepared = await office.prepareOutfit(id, spec)
    if (!latest() || !lookup(id)) return
    const {undo:ticketId,...saved} = await host.plugin.request('office.skin', { id, skin: value, ...(pair && {pair}), ...(undo && {undo}) })
    if (!latest()) return
    if (shown===id) lastLook=priorPair===undefined
      ? {id,skin:selectedSkin(manifest.models,person.skin)?person.skin:'',pair:person.pair??'',result:value,undo:ticketId}
      : null
    // Consume the prepared mesh together with its acknowledged roster.
    snapshot = saved
    lastText = snapshotKey(saved)
    render(false, prepared)
    const result = priorPair===undefined ? tr('已换外观','Updated') : tr('已撤销','Undone')
    if(shown===id){
      const message=content.querySelector('.look-status')
      if(message){
        message.textContent=result
        clearTimeout(message.timer)
        message.timer=setTimeout(()=>message.textContent='',2200)
      }
    }
    return ticketId || true
  } catch {
    if (!latest()) return
    if (shown === id) fillCard()
    notify(prepared ? tr('保存失败，请重试','Could not save. Try again.') :
      tr('形象加载失败，请重试','Could not load this look. Try again.'))
  } finally {
    prepared?.mesh?.dispose()
    if (latest()) fittings.delete(id)
    target?.removeAttribute('aria-busy')
  }
}

function pairing(p,look){
  const duo=el('figure','','family-photo')
  const text=el('figcaption')
  const {title,engine}=figureCaption(look,tr(look.name,look.en??look.name))
  const wearing=el('strong',title)
  if(engine)wearing.append(el('b',engine,'engine-label'))
  text.append(wearing)
  const summon=skillButton(p)
  if(summon)text.append(summon)
  duo.append(text)
  return duo
}
// Two small menus hang under the header. Only one is open at a time.
function openMenu(kind) {
  if (menu === 'pick') bottles.closeEditor($('#menu'))
  menu = menu === kind ? '' : kind
  const node = $('#menu')
  open(node, !!menu)
  for (const id of ['treats', 'theme', 'wide']) $('#' + id).setAttribute('aria-expanded', menu === id || (menu === 'pick' && id === 'treats'))
  if (!menu) return
  deskConversation.close(false)
  node.className = 'pop ' + menu + (menu === 'treats' && seaside() ? ' bay' : '')
  toggleDrawer(false)
  closeCard()
  closeQuick()
  node.replaceChildren(...entries())
  if (menu === 'treats') node.scrollTop = 0
  if (menu === 'treats' || menu === 'pick') office?.warmBottle()
  if (menu === 'theme') office?.warmFestival()
}
// ---- The bottle keeps its own recipient picker and delivery path.
const seaside = () => themeOf(snapshot?.theme).id === 'harbor'
const bottles=bottleBox({tr,el,button,jump,notify:text=>notify(text,true),stage:()=>office,person:lookup,
  choose:id=>choosePerson('bottle',id),close:()=>openMenu('pick'),
  shown:()=>mode3d!=='hidden'&&!document.hidden,
  request:routes.request})
beforeViewChange(bottles.flushDraft)
const deskConversation=deskChat({
  tr, el, button, mailbox:bottles, stage:()=>office, person:id=>members.find(p=>p.id===id)??lookup(id),
  portrait:p=>assigned.get(p.id) ? portrait(assigned.get(p.id), 28) : null,
  member:visitRow,
  readOnly:()=>!!host.preview || !document.documentElement.dataset.desktop || inbox.open,
})
const stack=el('div','','status-stack')
const dock=document.querySelector('.bottle-dock')
if(dock)stack.append(dock)
document.body.append($('#toast'))
document.body.append(stack)
let picking = { kind: '', who: '' }
function choosePerson(kind, who = '') {
  picking = { kind, who }
  if (menu) openMenu(menu)
  openMenu('pick')
  const first = $('#menu ' + (who ? 'textarea:not([hidden])' : '.mate:not(:disabled)'))
  // A phone would answer a focused field with its keyboard, over the very faces to pick from.
  if (first && (who || matchMedia('(hover: hover)').matches)) first.focus()
  if (first && who && matchMedia('(max-height: 300px)').matches) first.scrollIntoView({ block: 'start' })
}
function pickRows() {
  const { kind } = picking,
    treat = treats.find((t) => t.id === kind)
  const head = el('div', '', 'pick-head'),
    img = treatImage(treat.file),
    words = el('div'),
    back = button('', () => {
      openMenu('pick')
      openMenu('treats')
    })
  words.append(
    el('strong', treat.name),
    el('small', tr('模拟投递 · 选一位收件人','Choose a demo recipient')),
  )
  back.innerHTML = svg('next')
  back.className='bottle-back'
  back.title = tr('返回', 'Back')
  back.setAttribute('aria-label', back.title)
  const exit = button('',()=>openMenu('pick'),'sheet-close')
  exit.innerHTML=svg('close')
  exit.setAttribute('aria-label',tr('关闭','Close'))
  head.append(back,img,words,exit)
  const crowd = el('div', '', 'mates')
  crowd.setAttribute('role', 'radiogroup')
  crowd.setAttribute('aria-label', tr('选一个人', 'Choose somebody'))
  const list = members.filter((p) => p.kind === 'bot' && steady(p) && !p.paused && p.model)
  if (!list.some((p) => p.id === picking.who)) picking.who = ''
  for (const p of list) {
    const b = button('', () => {
      picking.who = p.id
      for (const m of crowd.children) m.setAttribute('aria-checked', m === b)
      const next=bottles.compose(p.id)
      editor.replaceWith(next)
      editor=next
    }, 'mate')
    b.setAttribute('role', 'radio')
    b.setAttribute('aria-checked', p.id === picking.who)
    const { name, suffix } = pickerCaption(p)
    const short = name.replace(/\s*负责人(?=\s|$)/, '') || name
    const caption = el('span', suffix ? '' : short, suffix ? 'mate-label' : '')
    if (suffix) caption.append(el('bdi', short, 'mate-name'), el('bdi', suffix, 'mate-device'))
    b.title = name + suffix
    b.setAttribute('aria-label', b.title)
    b.append(portrait(p.model, 44), caption)
    crowd.append(b)
  }
  if (!list.length) crowd.append(el('p', tr('现在没有状态可靠的成员', 'Nobody with a known state right now')))
  let editor=bottles.compose(picking.who)
  return [head,crowd,editor,bottles.rows()]
}
function entries(selection) {
  if (menu === 'wide') {
    const browser = browserButton(tr,notify,()=>openMenu('wide'))
    if (!sidebar) return [browser]
    const entry=button(tr('在 Orca 内展开','Open in Orca'),()=>{openMenu('wide');void widen()})
    entry.insertAdjacentHTML('afterbegin',svg('wide'))
    return [entry,browser]
  }
  if (menu === 'pick') return pickRows()
  const strip = el('div','','sheet-title')
  const dismiss = button('',()=>openMenu(menu),'sheet-close')
  dismiss.setAttribute('aria-label',tr('关闭','Close'))
  dismiss.innerHTML = svg('close')
  strip.append(el('h2',menu==='treats'?tr('老板道具','Perks'):tr('主题','Theme')),dismiss)
  const rows = menu === 'treats'
    ? treats.map((t) => {
        const b = button('', () => act(t.id), 'treat')
        b.dataset.treat = t.id
        b.append(treatImage(t.file), el('strong', t.name))
        return b
      }).concat(el('p',!!document.documentElement.dataset.desktop?tr('模拟团队 · 所有消息和回信仅在本页演示。','Simulated team. Messages stay on this page.'):tr('网页只读，不会发消息。','Read only. No messages are sent.'),'perk-scope'))
    : wardrobeOfTheHouse(selection)
  return [strip,...rows]
}
const words = {
  calm: ['精简', 'Compact'],
  all: ['全部', 'All'],
  auto: ['自动', 'Auto'],
  landscape: ['横版', 'Wide'],
  square: ['方版', 'Square'],
  portrait: ['竖版', 'Tall'],
  day: ['白天', 'Day'],
  dusk: ['夕阳', 'Sunset'],
  night: ['夜晚', 'Night'],
  morning: ['清晨', 'Morning'],
  afternoon: ['午后', 'Afternoon'],
  christmas: ['圣诞', 'Xmas'],
  cny: ['春节', 'CNY'],
  halloween: ['万圣', 'Halloween'],
  newyear: ['跨年', 'New Year'],
  off: ['关闭', 'Off'],
  on: ['打开', 'On'],
  zh: ['中文', 'ZH'],
  en: ['EN', 'EN'],
}
const word = (key) => tr(...words[key])
// Theme, hour and holiday. It stays open while you try things on.
const tokenOptions = {
  get: () => ({...snapshot,people:rosterPeople}), button, el, tr,
  async save(input) {
    const {undo,...tokens} = await host.plugin.request('office.tokens', input)
    snapshot.tokens = tokens
    render()
    return undo
  },
}
const holidayTitles = {
  cny: ['看龙灯表演', 'Watch the dragon lanterns'],
  christmas: ['看极光雪橇', 'Watch the aurora sleigh'],
  halloween: ['看幽灵船', 'Watch the ghost ship'],
  newyear: ['看倒数烟花', 'Watch the countdown fireworks'],
}
function showButton(play, holiday) {
  if (!play) return
  play.hidden = !holidayTitles[holiday]
  if (play.hidden) return
  const stop = office.playingFestival === holiday
  play.dataset.stop = String(stop)
  play.querySelector('span').textContent = stop ? tr('停止', 'Stop') : tr(...holidayTitles[holiday])
}
function wardrobeOfTheHouse(selection) {
  const segment = (key, label, values) => {
    const row = el('div', '', 'dial'),
      head = el('div', '', 'dial-head'),
      track = el('div', '', 'track')
    head.append(el('span', label))
    if (key === 'time' || key === 'festival') head.append(el('small'))
    track.setAttribute('role', 'radiogroup')
    track.setAttribute('aria-label', label)
    track.onkeydown = dialKey
    track.dataset.key = key
    track.style.setProperty('--n', values.length)
    track.append(el('i', '', 'thumb'))
    for (const value of values) {
      const b = button(word(value), () => (key === 'lang' ? talk(value) : tune(key, value)))
      b.setAttribute('role', 'radio')
      b.dataset.value = value
      track.append(b)
    }
    row.append(head, track)
    if (key === 'festival') {
      const play = button('', () => {
        openMenu('theme')
        // A room swap can finish before the next frame updates this button.
        if (play.dataset.stop === 'true') office.stopFestival()
        else if (roll.stop()) office.replayNewYear()
      }, 'newyear-replay')
      play.append(el('span'))
      row.append(play)
    }
    return row
  }
  const rows = [
    segment('shape', tr('画面', 'Layout'), SHAPES),
    segment('time', tr('时间', 'Time'), TIMES),
    segment('festival', tr('节日', 'Holiday'), FESTIVALS),
    segment('names', tr('名牌', 'Nameplates'), ['calm', 'all']),
    segment('chime', tr('铃声', 'Bell sound'), ['on', 'off']),
  ]
  const tongue = segment('lang', tr('语言 / Language', 'Language'), LANGS)
  tongue.classList.add('quiet')
  const plain = button(tr('简洁视图', 'Simple view'), () => chooseView('plain'))
  plain.insertAdjacentHTML('afterbegin', svg('roster'))
  rows.unshift(plain)
  rows.push(tokenPicker(tokenOptions, selection), tongue)
  mark(rows)
  return rows
}
function mark(rows = [...$('#menu').children]) {
  if (!snapshot) return
  const scene = tidy(snapshot.scene),
    now = moment(scene)
  for (const row of rows) {
    if (row.sync) { row.sync(); continue }
    const track = row.querySelector('.track')
    if (!track) continue
    const chosen = track.dataset.key === 'lang' ? (snapshot.lang ?? 'auto')
      : track.dataset.key === 'names' ? office.nameMode
      : track.dataset.key === 'chime' ? (chime.on ? 'on' : 'off')
      : track.dataset.key === 'shape' ? office.shapeMode ?? scene.shape : scene[track.dataset.key]
    const all = [...row.querySelectorAll('[role=radio]')]
    for (const b of all) {
      const checked = b.dataset.value === chosen
      b.setAttribute('aria-checked', checked)
      b.tabIndex = checked ? 0 : -1
    }
    const key = track.dataset.key
    if (key === 'festival') showButton(row.querySelector('.newyear-replay'), now.festival)
    track.style.setProperty(
      '--at',
      all.findIndex((b) => b.dataset.value === chosen),
    )
    const current = row.querySelector('small')
    if (current) {
      const value = key === 'time' ? now.phase : now.festival
      current.hidden = chosen !== 'auto' || !value
      if (!current.hidden) current.textContent = word(value)
    }
  }
}
function act(kind, who, near) {
  if (menu) openMenu(menu)
  if (kind==='roll'||kind==='whistle'){deskConversation.close(false);closeQuick();closeBoard();return roll.start()}
  if (kind==='board') return review(who,'scene')
  if (kind==='bottle') return choosePerson('bottle',who)
  if (kind==='helper') return visitRow(who)
  if (facts[kind]) return openBoard(kind, who, near)
  office.perform(kind)
}

// ---- One small card for everything that can be read in the room. Rows lead to the
// person. It repeats known states and never offers a link to a result.
let reading = null,
  members = []
const ago = (at) => {
  const m = Math.floor((Date.now() - at) / 60_000)
  return m < 1 ? tr('刚刚', 'just now') : m + tr(' 分钟前', ' min ago')
}
const steady = (p) => !p.offline && !p.unknown
const label = (p) => p.display || p.name
const line = (p) => ({
  id: p.id,
  model: p.model,
  name: label(p),
  text: [state(p), p.kind === 'agent' && owner(p) ? owner(p) + tr(' 派出', ' sent it') : ''].filter(Boolean).join(' · '),
  tone: p.asks ? 'ask' : p.busy ? 'busy' : 'failed',
})
/** A single deck answers for itself, the overview for everybody. */
const here = (p) => p && (district === 'all' || zone(p.host)===district)
let lastSync=0, lastRead=0
const totals=()=>tally(members,snapshot,district)
function syncNote(stats=totals()) {
  if(snapshot.retrying||snapshot.unavailable)return tr('重试中','Retrying')
  const names=hosts=>hosts.map(called).join(' / ')
  const absent=stats.missing.filter(h=>!stats.retrying.includes(h))
  const reasons=absent.map(h=>snapshot.why?.[snapshot.lost?.indexOf(h)]??'')
  const reason=[
    absent.length ? missing(absent,reasons) : '',
    stats.retrying.length ? names(stats.retrying)+(snapshot.pendingSources?tr(' · 正在连接',' · Connecting'):tr(' · 重试中',' · Retrying')) : '',
    stats.activity.length ? names(stats.activity)+tr(' · 活动未更新',' · Activity not updated') : '',
    stats.stale.length ? names(stats.stale)+tr(' · 待确认显示上次结果',' · Showing last known approvals') : '',
    stats.uncertain.length ? names(stats.uncertain)+tr(' · 部分同步（待确认未更新）',' · Partial sync (approvals not updated)') : '',
  ].filter(Boolean).join(' · ')
  if(!stats.noData||stats.retrying.length)return reason
  const when=snapshot.lastSync||lastSync
  const time=when?new Date(when).toLocaleTimeString(tr('zh-CN','en-US'),{hour12:false}):''
  return [reason,time?tr('正在重连','Reconnecting'):tr('正在准备海湾','Preparing the bay'),time && tr('上次同步于 ','Last sync ')+time].filter(Boolean).join(' · ')
}
// Every entry opens the same list, including helpers beyond the scene limit.
function helperLink(close) {
  const link = button('', () => {
    const anchor = link.getBoundingClientRect()
    if (close() === false) return
    openBoard('handoff', null, anchor)
  }, 'helper-link')
  updateHelperLink(link)
  return link
}
function updateHelperLink(link) {
  const count = office?.handoff.length ?? 0
  link.hidden = !count
  const text = tr('派出去的助手', 'Helpers') + ' · ' + count
  if (link.textContent !== text) link.textContent = text
}
const roll=rollPanel({el,button,tr,portrait,helperLink,people:()=>members,state,notify,stage:()=>office,review,
  received:(id,origin)=>inbox.receipt(id,origin),
  request:routes.request})
const inbox = confirmPanel({
  tr,el,svg,portrait,...jump.confirmation,
  member(id) {
    if (!office.anchor(id)) return wardrobe(id)
    hover(id,true,office.memberButton(id))
  },
  project:id=>office.reviewBounds(id),
  compose:bottles.compose, closeEditor:bottles.closeEditor,
  person:id=>members.find(p=>p.id===id)??lookup(id),
  scope:id=>here(lookup(id)),
  totals,syncNote,
  event:({type,id,area,answer})=>{
    if(type==='locate'){
      if (office.focus(id,area)) markRelations(id)
      else return false
    }
    if(type==='close'){office.leaveReview();markRelations('')}
    if(type==='received'){
      office.received(id,tr('已模拟送达','Sent to chat'),answer)
      return office.anchor(id)
    }
  },
})
function review(who,origin=who?'scene':'bar') {
  deskConversation.close(false)
  if (!roll.stop()) return
  office.stopScan()
  closeQuick()
  closeBoard()
  closeCard()
  if(menu)openMenu(menu)
  if(drawer)toggleDrawer(false)
  void inbox.show(who,origin)
}
/** "Nothing" may only be said by somebody whose state is known. */
const none = (text) => syncNote()||text
const facts = {
  review: () => ({
    title: tr('正在做', 'In progress'),
    rows: members.filter((p) => here(p) && steady(p) && p.busy).map(line),
    empty: none(tr('无人忙碌', 'Nobody is busy')),
  }),
  handoff: () => ({
    title: tr('交接台', 'Helpers')+(office.handoff.length?' · '+office.handoff.length:''),
    rows: handoffRows(office.handoff, null, tr, ago),
    empty: none(tr('暂无外派助手', 'No helpers are out')),
  }),
  out: (who) => ({
    title: (lookup(who)?.name ?? '') + tr(' 的助手', ' · helpers'),
    rows: handoffRows(office.handoff, who, tr, ago),
    empty: tr('助手已经回来了', 'All helpers are back'),
  }),
  slip: (who) => facts.out(who),
  // The sea is the same for everybody, so its staff counts both decks.
  tide: () => {
    const stats=tally(members,snapshot)
    return {
      title: stats.busy.length ? tr('潮位 · ' + stats.busyCount + ' 人在忙', 'Tide · ' + stats.busyCount + ' at work') : tr('潮位','Tide'),
      rows: stats.busy.map(line),
      empty: syncNote(stats)||tr('无人忙碌', 'Nobody is busy'),
    }
  },
}
function visitRow(id) {
  if (!office.anchor(id)) {
    if (!reading) $('#roster').focus({preventScroll:true})
    return notify(tr('当前范围里找不到这位成员','This member is outside the current view.'))
  }
  closeBoard()
  markRelations(id)
  hover(id,true,office.memberButton(id))
}
function openBoard(kind, who, near) {
  closeQuick()
  const same = reading && reading.kind === kind && reading.who === who
  closeBoard()
  if (same) return
  reading = { kind, who, near, origin: document.activeElement?.closest('.hot') }
  fillBoard()
  open(board, true)
  const { offsetWidth: w, offsetHeight: h } = board,
    gap = 10
  const x = Math.max(gap, Math.min(innerWidth - w - gap, near.left + near.width / 2 - w / 2))
  // A slip opens above its owner, who stays in view. A screen opens its card below, so
  // both can be read. The header stays clear either way.
  const top = innerWidth < 700 ? 104 : 64,
    above = near.top - h - 8,
    below = near.bottom + 8
  const y = (who ? above >= top : below + h > innerHeight - gap) ? Math.max(top, above) : below
  board.style.left = x + 'px'
  board.style.top = Math.min(y, innerHeight - h - gap) + 'px'
}
function closeBoard(restore = false) {
  if (!reading) return
  const { origin, who } = reading
  const refocus = restore && (board.contains(document.activeElement) || document.activeElement === document.body)
  reading = null
  open(board, false)
  if (refocus) restoreFocus(origin, who && office.memberButton(who), $('#roster'))
}
function fillBoard() {
  const { title, rows, empty } = facts[reading.kind](reading.who)
  // The group toggle closes over this opening's reading state.
  const text = JSON.stringify([title, reading.grouped, rows.map((r) => [r.key ?? r.id, r.name, r.text, r.tone, r.badge, r.color])])
  if (reading.text === text) return
  reading.text = text
  const focus = rosterFocus(document.activeElement, board)
  const head = el('div', '', 'title')
  const close = button('', () => closeBoard(true))
  focus.track(close, 'close')
  close.innerHTML = svg('close')
  close.title = tr('关闭', 'Close')
  close.setAttribute('aria-label', close.title)
  head.append(el('h2', title), close)
  const list = el('div', '', 'rows')
  const shown = reading.kind === 'handoff' && rows.length
    ? groupRows(rows, head, reading, fillBoard, tr, button, el, focus)
    : reading.kind === 'out' || reading.kind === 'slip' ? rows : rows.slice(0, 30)
  for (const r of shown) {
    if (r instanceof HTMLElement) { list.append(r); continue }
    const b = button('', () => visitRow(r.id), 'row')
    focus.track(b, 'visit', r.key ?? r.id)
    b.dataset.tone = r.tone
    if (r.model) b.append(portrait(r.model, 34))
    const words = el('span')
    words.append(el('strong', r.name), el('small', r.text))
    b.append(words, el('i'))
    list.append(b)
  }
  if (!rows.length) list.append(el('p', empty))
  board.setAttribute('aria-label', title)
  board.replaceChildren(head, list)
  focus.restore(close)
}
function dress(id) {
  const theme = themeOf(id),
    now = moment(snapshot?.scene)
  document.body.dataset.theme = theme.id
  document.body.dataset.night = !!theme.dark || now.phase === 'night'
  if (document.documentElement.dataset.desktop && !visit.active && !visit.empty) {
    try { localStorage.setItem(storageKey('tide-loading-time'), snapshot?.scene?.time || 'auto') } catch {}
  }
  office.dress(theme.id, now, snapshot?.scene?.shape, snapshot?.layouts)
}
/** Change one dial at once, then save it. */
async function tune(key, value) {
  if (key === 'shape' && office.setShapeMode) {
    office.setShapeMode(value)
    if (!!document.documentElement.dataset.desktop) {
      const shape = windowShape($('#art').clientWidth, $('#art').clientHeight)
      snapshot.layouts = {...snapshot.layouts, [shape]:value}
      void host.plugin.request('office.layout',{shape,mode:value}).catch(()=>void refresh())
    }
    mark()
    return
  }
  if (key === 'chime') {
    chime.on = value === 'on'
    mark()
    return
  }
  if (key === 'names') {
    office.setNameMode(value)
    mark()
    return
  }
  const before = tidy(snapshot.scene)
  if (before[key] === value) return
  snapshot.scene = { ...before, [key]: value }
  dress(snapshot.theme)
  mark()
  try {
    await host.plugin.request('office.scene', { [key]: value })
  } catch {
    if (snapshot.scene?.[key] !== value) return
    snapshot.scene = { ...tidy(snapshot.scene), [key]: before[key] }
    dress(snapshot.theme)
    mark()
    notify(tr('没有保存成功', 'That was not saved'))
  }
}
/** Speak another language on the spot. Nobody loses their seat over it. */
function speak(choice) {
  const next = spoken(choice, locale) === 'zh'
  if (next === chinese) return
  chinese = next
  phrases()
  labels()
  office.relabel()
  if (menu) {
    const node = $('#menu')
    const selection = node.querySelector('.token-picker')?.selection()
    const language = document.activeElement?.closest('[data-key=lang]')
    node.replaceChildren(...entries(selection))
    if (language) node.querySelector('[data-key=lang] [aria-checked=true]')?.focus()
  }
  if (shown) wardrobe(shown, helpersTab)
  if (hovered && lookup(hovered)) fillQuick(lookup(hovered))
  closeBoard()
  roster()
}
async function talk(choice) {
  const before = snapshot.lang ?? 'auto'
  if (before === choice) return
  snapshot.lang = choice
  speak(choice)
  mark()
  try {
    await host.plugin.request('office.lang', { lang: choice })
  } catch {
    if (snapshot.lang !== choice) return
    snapshot.lang = before
    speak(before)
    mark()
    notify(tr('没有保存成功', 'That was not saved'))
  }
}
function moved() {
  if (!pinned) closeQuick()
  closeBoard()
}
const chord = /mac/i.test(navigator.platform) ? '⌘⇧X' : 'Ctrl+Shift+X'
function labels() {
  $('#skip-scene').textContent=tr('跳过场景，查看同步状态','Skip scene to sync status')
  control('close', 'close', tr('关闭', 'Close'))
  control('treats', 'treats', tr('老板道具', 'Perks'), true)
  control('theme', 'theme', tr('主题', 'Theme'), true)
  control('roster', 'roster', tr('名册', 'Roster'), true)
  control('wide', 'wide', tr('宽屏展开', 'Open wide view') + ' (' + chord + ')')
  control('drawer-close', 'close', tr('关闭名册', 'Close roster'))
  $('#drawer-title').textContent = tr('成员名册', 'Roster')
  $('#card-title').textContent = tr('换装', 'Outfit')
  $('#search').placeholder = tr('搜索成员', 'Search members')
  $('#search').setAttribute('aria-label', $('#search').placeholder)
}
async function widen() {
  await bottles.flushDraft()
  if (await host.plugin.request('office.wide').catch(() => false)) return
  notify(
    tr('未能展开，稍后再试', 'Could not open it. Try New File → Orca'),
  )
}
function controls() {
  labels()
  $('#skip-scene').onclick=()=>$('#readout')?.focus()
  $('#close').onclick = () => closeCard(true)
  $('#readout')?.addEventListener('click', () => deskConversation.close(false))
  $('#treats').onclick = () => openMenu('treats')
  $('#theme').onclick = () => openMenu('theme')
  const local = !!document.documentElement.dataset.desktop && !host.browser
  $('#wide').hidden = true
  if (local) {
    $('#wide').setAttribute('aria-haspopup','true')
    $('#wide').onclick = () => openMenu('wide')
  } else $('#wide').onclick = widen
  $('#roster').onclick = () => {
    if (menu) openMenu(menu)
    closeCard()
    closeQuick()
    toggleDrawer(!drawer)
  }
  $('#drawer-close').onclick = () => {toggleDrawer(false);$('#roster').focus()}
  $('#search').oninput = roster
  addEventListener('pointerdown', (e) => {
    if (menu && !e.target.closest('#menu, #tools, #quick')) openMenu(menu)
    if (hovered && !e.target.closest('#quick')) closeQuick()
    if (reading && !e.target.closest('#slip, .hot')) closeBoard()
    if (shown && !e.target.closest('#card, #quick, #drawer')) closeCard()
  })
  // A keyboard click can open another member's menu after keydown has bubbled.
  addEventListener('keydown', (e) => {
    keyboardEntry = true
    if (e.key === 'Tab') document.documentElement.dataset.keys = ''
  }, true)
  addEventListener('pointerdown', () => {
    keyboardEntry = false
    delete document.documentElement.dataset.keys
  }, true)
  addEventListener('keydown', (e) => {
    if (visit.active || inbox.open || roll.open || e.defaultPrevented || e.isComposing) return
    if (e.key === 'Escape') {
      if (!escapeKey(e) || document.querySelector('dialog[open],#plinth:not([hidden])')) return
      // The desk owns its focused field, including composition cancellation.
      if (deskConversation.active && e.target.closest('.desk-chat')) return
      if (hovered) closeQuick(true)
      else if (reading) closeBoard(true)
      else if (deskConversation.active) deskConversation.close(true)
      else if (shown) closeCard(true)
      else if (menu) {
        const trigger = menu === 'pick' ? 'treats' : menu
        openMenu(menu)
        $('#' + trigger).focus()
      } else if (drawer) {toggleDrawer(false);$('#roster').focus()}
      else return
      e.preventDefault()
      return
    }
    if (e.target.closest('input,textarea,select')) return
    if (!host.preview && sidebar && (e.ctrlKey || e.metaKey) && e.shiftKey && e.code==='KeyX') {
      e.preventDefault()
      void widen()
      return
    }
    if (e.ctrlKey || e.metaKey) return
    if (e.key === '0') office.magnify(0)
    if (e.key === '+' || e.key === '=') office.magnify(1.2)
    if (e.key === '-') office.magnify(0.83)
  })
}
const narrow = () => innerWidth < 720
// Walk the camera to somebody in the office. Quiet workspaces open their details.
function find(id) {
  if(lookup(id)&&!inScope(lookup(id))){
    district='all'
    focusState=''
    render()
  }
  if (!office.focus(id)) return wardrobe(id)
  markRelations(id)
  if (narrow()) toggleDrawer(false)
}
let seatingPanel
function toggleDrawer(on, next = mode) {
  if (on) deskConversation.close(false)
  drawer = on
  mode = next
  open($('#drawer'), on)
  $('#roster').setAttribute('aria-expanded', on)
  if (!on) {
    $('#search').value = ''
    searchAll=false
    return
  }
  roster()
  if (!narrow()) $('#search').focus()
}
let district='all', focusState='', searchAll=false
const inScope=p=>(district==='all'||zone(p.host)===district) &&
  (!focusState||(!p.offline && !p.unknown && (focusState==='busy'?p.busy||p.waitingHelpers:p.asks>0)))
function chooseZone(key) {
  searchAll=false
  if(key==='asks')return review(totals().waiting[0]?.id,'bar')
  if(key==='busy')focusState=focusState===key?'':key
  else {district=key;focusState=''}
  closeQuick()
  closeBoard()
  if(menu)openMenu(menu)
  render()
}
function roster() {
  if (!drawer || !snapshot) return
  const focus = rosterFocus(document.activeElement)
  const scoped=!searchAll&&(district!=='all'||focusState)
  const reset=()=>{searchAll=true;mode=0;roster();$('#search').focus()}
  const chip=$('#scope-filter')
  chip.hidden=!scoped
  if(scoped){
    const filter=[district==='all'?'':called(district.slice(3)),focusState==='busy'?tr('工作中','busy'):focusState==='asks'?tr('待确认','pending'):''].filter(Boolean).join(' · ')
    chip.textContent=tr('仅'+filter,filter+' only')+' ×'
    chip.onclick=reset
  }
  const everyone = scoped?rosterPeople.filter(inScope):rosterPeople
  const site = activeRoster(rosterPeople).filter(p=>!scoped||inScope(p))
  const lists = [
    site,
    everyone.filter((p) => p.kind === 'agent'),
    everyone.filter((p) => p.kind !== 'bot' && !site.includes(p)),
  ]
  const filters = $('#filters')
  filters.replaceChildren(
    ...tr(['办公室里', 'Agent', '历史工作区'], ['In office', 'Agents', 'Quiet']).map((name, i) => {
      const b = button(name, () => {
        mode = i
        $('#people').scrollTop = 0
        roster()
      })
      b.setAttribute('aria-pressed', mode === i)
      focus.track(b, 'filter', i)
      return b
    }),
  )
  const query = $('#search').value.trim().toLowerCase()
  // A search covers everybody, whichever tab is open.
  const list = (query ? everyone : lists[mode])
    .filter((p) => !query || [fullName(p),p.name, p.agent, p.group, assigned.get(p.id)?.name, owner(p)].join(' ').toLowerCase().includes(query))
    .sort((a, b) => b.asks - a.asks || Number(b.busy) - Number(a.busy))
  const node = $('#people'),
    top = node.scrollTop
  node.replaceChildren(
    ...list.slice(0, 200).map((p) => {
      const line = el('div', '', 'person ' + tone(p))
      const main = button('', () => p.asks ? review(p.id) : find(p.id), 'row')
      focus.track(main, p.asks ? 'review' : 'find', p.id)
      const text = el('span')
      text.append(
        el('strong', fullName(p)),
        el('small', [state(p), p.group].filter(Boolean).join(' · ')),
      )
      const model = assigned.get(p.id)
      if (model) main.append(portrait(model, 34))
      main.append(text)
      line.append(main)
      if (p.canOpen && p.contact!=='sidebar') {
        const message=p.contact==='message'
        const go = button('', message?messageMember(p.id):openMember(p.id), 'go')
        focus.track(go, message ? 'message' : 'open', p.id)
        go.title = message?jump.messageLabel():tr('查看模拟任务', 'Open workspace')
        go.setAttribute('aria-label', go.title + ' ' + p.name)
        go.innerHTML = svg(message?'bottle':'go')
        line.append(go)
      }
      return line
    }),
  )
  if (!list.length) node.append(el('p', tr('没有匹配的成员', 'No matches')))
  if (!list.length && scoped) {
    const all = button(tr('搜全部 '+rosterPeople.length+' 人','Search all '+rosterPeople.length+' people'),reset,'search-all')
    focus.track(all, 'all')
    node.append(all)
  }
  node.scrollTop = top
  focus.restore($('#search'))
}
/** Whose status cannot be read, and what to do about it where that is known. */
function missing(absent,why) {
  const alone=house.computers.length<2, who=absent.map(called).join(tr('、',', '))
  if(why.length&&why.every(w=>w==='missing'))return tr('找不到 orca 命令。装好 Orca 桌面版，或在 tide.config.json 的 orca 里写上它的完整路径','The orca command was not found. Install Orca Desktop, or give its full path as "orca" in tide.config.json')
  const error=envWarning(snapshot,absent)
  if(error)return error
  const stray=absent.filter((_,i)=>why[i]==='unpaired')
  if(stray.length)return tr(`Orca 里没有配对过叫 ${stray.join('、')} 的电脑，核对 tide.config.json 里的 env`,`Orca is not paired with ${stray.join(', ')}. Check "env" in tide.config.json`)
  if(!alone)return who+tr(' 离线',' offline')
  if(why[0]==='failed')return tr('Orca 没能给出名单，请确认它是 1.4.315 或更新的版本','Orca did not give a list of bots. It has to be 1.4.315 or newer')
  return tr('读不到这台电脑上的 Orca，请确认它开着','Cannot reach Orca on this computer. Is it running?')
}
/** `fresh` marks a snapshot that has just come in, as opposed to a repaint of the last. */
function render(fresh = false, prepared) {
  if (!snapshot) return
  speak(snapshot.lang)
  applySeating(snapshot.seating)
  if(district.startsWith('at:')&&!decks.some(d=>'at:'+d.id===district))district='all'
  const wasDemo = visit.active
  const rows = routes.roster(visit.roster(snapshot, manifest.models), true)
  seatingPanel ??= seating($('#search'),(key,value)=>host.plugin.request('office.'+key,value),refresh,notify)
  seatingPanel(visit.active ? null : snapshot.seating)
  if (visit.empty || wasDemo) { district = 'all'; focusState = '' }
  if (!visit.active) cast.update(rows, snapshot)
  const people = rosterPeople = withHelpers(rows)
  translate(people)
  // Models are assigned over everybody, before choosing who is in the room.
  assigned = assignModels(manifest.models, people.map(p=>({...p,skin:outfit(p,people,manifest.models,snapshot.tokens)})))
  const all=activeRoster(people)
  const status=tally(all,snapshot)
  if(fresh&&!snapshot.retrying&&!status.noData&&!status.missing.length&&!status.activity.length)lastSync=Date.now()
  const warning=$('#lost')
  updateDistricts({all,stats:tally(all,snapshot,district),district,focusState,tr,el,button,choose:chooseZone})
  const site=all.filter(inScope)
  const configNote=house.figureNotes?.[0]?.[tr('zh','en')]
  const retry=snapshot.retrying||snapshot.unavailable||status.retrying.length
  const summary=retry?tr('重试中','Retrying'):status.noData?tr('离线','Offline'):tr('部分同步','Partial sync')
  const devices=new Set([...status.missing,...status.activity,...status.uncertain])
  const detail=devices.size?[...devices].map(h=>{
    const state=status.retrying.includes(h)?tr('重试中','Retrying'):status.missing.includes(h)?tr('离线','Offline'):
      [status.activity.includes(h)&&tr('活动未更新','Activity not updated'),
        status.uncertain.includes(h)&&tr('待确认未更新','Approvals not updated')].filter(Boolean).join(' / ')
    return called(h)+' · '+state
  }).join('\n'):syncNote(status)
  warning.textContent=[detail,configNote].filter(Boolean).join('\n')
  warning.hidden=!warning.textContent
  $('#loadcard').dataset.sync=warning.textContent
  office.sync(detail?summary:configNote?tr('形象提示','Figure notice'):tr('已同步','Synced'),!warning.hidden)
  dress(snapshot.theme)
  if (menu === 'theme') mark()
  if (menu === 'pick' && !seaside()) openMenu(menu)
  const counts=new Map()
  for(const p of all)if(p.owner)counts.set(p.owner,(counts.get(p.owner)||0)+1)
  const sequence=new Map()
  members=all.map(p=>{
    const model=assigned.get(p.id)
    const n=(sequence.get(p.owner)||0)+1
    if(p.owner)sequence.set(p.owner,n)
    const display=p.kind==='agent' && p.owner
      ? tr(model.name,model.en)+(counts.get(p.owner)>1?' '+n:''):''
    return {...p,display,roleKey:identity(p),motion:model.motion??manifest.skills[identity(p)]?.motion,lead:p.owner,model,tokenStyle:p.kind==='bot'?styleOf(snapshot.tokens,p.id):undefined}
  })
  const visible=onSite(members).filter(inScope)
  const events=snapshot.eventsAvailable===true && Array.isArray(snapshot.events) ? routes.events(snapshot.events,snapshot.seating?.devices) : null
  const signal=events && interactions(events,members)
  // Keep the final status envelope even after a completed helper leaves
  // the floor. A missing member on its own never proves completion.
  const stats=totals()
  office.show(visible,district+'|'+focusState,signal,people,members,fresh===true,stats,events,visit.empty || visit.active, prepared)
  threads.refresh()
  inbox.update(stats.askRevision)
  roll.update()
  bottles.update()
  if (reading) fillBoard()
  if(!site.length && !visit.empty)reveal(syncNote()||(focusState==='busy'?tr('这里暂时没有成员在工作','No one is working here right now'):
    focusState==='asks'?tr('这里没有待确认的事项','Nothing here needs review'):
    people.length?tr('暂无在线成员','No members online'):tr('暂无成员','No members yet')))
  else if(!$('main').classList.contains('loading'))$('#message').hidden=true
  roster()
  if (hovered && lookup(hovered)) {
    if (!quick.dataset.held) fillQuick(lookup(hovered))
  } else if (hovered) closeQuick()
  if (shown) fillCard()
}
// Fade the finished room in once, rather than showing an empty floor first.
function reveal(note = '') {
  loading.stop()
  $('main').classList.remove('loading')
  $('#load').hidden = true
  $('#message').hidden = !note
  if (note || !$('main').classList.contains('arriving')) $('#note').textContent = note
  setTimeout(attach, 700)
  setTimeout(claim, 500)
}
/** Somebody ordered a perk from the command palette. The first office on screen serves it. */
async function claim() {
  if (visit.active || mode3d === 'hidden' || $('main').classList.contains('loading')) return
  const kind = await host.plugin.request('office.take').catch(() => '')
  if (!treats.some(t=>t.id===kind)) return
  const serve = () => mode3d === 'hidden' || office.perform(kind) || (serving=setTimeout(serve, 300))
  serve()
}
// Orca treats an editor as drawn once it asks for its document. The office never
// reads the file, so it asks when the room is on screen, or after 3.5 seconds.
let attached = false
function attach() {
  if (attached) return
  attached = true
  if (!sidebar) host?.document?.onDidChange(() => {})
}
const loading = connection(tr)
const visit = welcome(tr, () => {
  closeQuick()
  closeBoard()
  if (menu) openMenu(menu)
  if (drawer) toggleDrawer(false)
  render()
})
function progress(count, total) {
  if (!total && !visit.empty) return
  loading.progress(count, total, () => {
    reveal()
    const view=new URLSearchParams(location.search).get('view')
    if(view&&(view==='talk'||Object.hasOwn(manifest.skills,view)||manifest.models.some(m=>m.collection==='buddy'&&m.agent===view)))void office.tour(view)
  })
}
// A successful poll can advance the timestamp without changing the room.
const snapshotKey = data => JSON.stringify({...data,lastSync:undefined})
let inFlight = false,
  again = false,
  lastText = ''
// Out of sight nothing is fetched or drawn. Coming back starts with a fetch.
let mode3d = 'live',
  behind = false,
  waiting, heartbeat, serving
const frameId = crypto.randomUUID()
function attend(state) {
  const back = mode3d === 'hidden'
  mode3d = state
  void host.plugin.request('office.presence', { id: frameId, state, locale }).catch(() => {})
  if (state === 'hidden') {
    bottles.pause()
    clearInterval(heartbeat)
    heartbeat=undefined
    clearTimeout(shelfTimer)
    clearTimeout(serving)
    clearTimeout(waiting)
    behind ||= !!waiting
    waiting = undefined
    closeQuick()
    return
  }
  heartbeat ??= setInterval(() => {
    if (snapshot) {
      dress(snapshot.theme)
      office.timeChanged()
      if (menu === 'theme') mark()
    }
    attend(mode3d)
  }, 60_000)
  if (back) {
    void refreshShelf()
    void bottles.resume()
    dress(snapshot?.theme)
    office.timeChanged()
    if (menu === 'theme') mark()
    if (behind) void refresh()
  }
}
/** Gather a burst of changes, more patiently when nobody is looking closely. */
function changed() {
  if (mode3d === 'hidden') behind = true
  else
    waiting ??= setTimeout(
      () => {
        waiting = undefined
        void refresh()
      },
      mode3d === 'live' ? 84 : 132,
    )
}
async function refresh() {
  if (mode3d === 'hidden') { behind=true; return }
  behind = false
  if (inFlight) {
    again = true
    return
  }
  inFlight = true
  try {
    const next = await host.plugin.request('office.get').catch(()=>{
      if(!document.hidden && mode3d!=='hidden')waiting=setTimeout(()=>{waiting=undefined;void refresh()},6000)
      if(snapshot && recentSample(lastRead))return {...snapshot,retrying:true}
      return {...snapshot,retrying:false,people:(snapshot?.people??[]).map(unknown),unavailable:true,eventsAvailable:false,events:[]}
    })
    if (mode3d === 'hidden') { behind=true; return }
    restoreCast(next.memory)
    const text = snapshotKey(next)
    if(next.lastSync && snapshot) snapshot.lastSync=next.lastSync
    // The first successful snapshot after a pause is the baseline, even
    // when nobody changed jobs. Later dispatches should play normally.
    // Identical replies still refresh the transport grace period.
    if(!next.retrying&&!next.unavailable)lastRead=Date.now()
    if (text === lastText && !office.awaitingResume) {
      void cast.flush()
      if(!next.retrying && !next.unavailable && !next.partial && !next.unknownHosts?.length)lastSync=Date.now()
      return
    }
    if(personal && next.people.some(p=>p.skin?.startsWith('custom-')&&!selectedSkin(manifest.models,p.skin)))
      await personal().catch(()=>false)
    lastText = text
    snapshot = {...next,people:next.people.map(p=>p.unknown?unknown(p):p)}
    render(true)
  } catch (e) {
    if (snapshot) throw e
    loading.fail(tr('连接 Orca 失败', 'Connection failed'))
  } finally {
    inFlight = false
    if (again) {
      again = false
      void refresh()
    }
  }
}
async function boot() {
  $('#note').textContent = tr('正在连接','Connecting')
  const first = host.plugin.request('office.get').then(data=>{
    document.body.dataset.night = moment(data.scene).phase === 'night'
    return data
  }).catch(()=>null)
  const [figures, setup] = await Promise.all([registry(), host.plugin.request('office.house')])
  manifest = figures
  settle(setup)
  const data=await first
  if(setup.personalOutfits){
    personal=collection(manifest)
    if(data?.people.some(p=>p.skin?.startsWith('custom-')))await personal().catch(()=>false)
    addEventListener('focus',()=>void refreshShelf())
    document.addEventListener('visibilitychange',()=>void refreshShelf())
  }
  learn(manifest, data?.memory)
  $('h1').lastChild.textContent = house.title
  office = stage(manifest, {
    standReady(){return {
      bots:()=>rosterPeople.filter(p=>p.kind==='bot'),
      refresh:()=>personal?.(true),
      tokens:()=>snapshot.tokens,
      save:tokenOptions.save,
      choose:(id,value,pair,undo)=>choose(id,value,defaultLook(id),pair,undo),
    }},
    showChanged() {
      if (menu === 'theme') showButton($('#menu .newyear-replay'), moment(snapshot.scene).festival)
    },
    placeBottles:bottles.place,
    placeReview:inbox.follow,
    follow(){followQuick();threads.refresh()},
    placeDesk:deskConversation.place,
    talkAtDesk(id,origin){
      if (!deskConversation.open(id,origin)) return false
      closeQuick()
      closeCard()
      closeBoard()
      if (menu) openMenu(menu)
      return true
    },
    helpersChanged(){
      document.querySelectorAll('.helper-link').forEach(updateHelperLink)
      if (reading && ['handoff','out','slip'].includes(reading.kind)) fillBoard()
    },
    hover,
    spotNames,
    remarks,
    lines,
    act,
    moved,
    notify,
    interrupted,
    progress,
    failed:()=>loading.fail(tr('海湾没有加载成功','The bay could not load')),
    attend,
    tourScope(mode){
      const previous = { district, focusState }
      district='all'
      focusState=mode==='reviews'?'asks':''
      closeQuick()
      render()
      return () => {
        district=previous.district
        focusState=previous.focusState
        render()
      }
    },
  })
  controls()
  host.connect({
    office, review, closeReview:inbox.close,
    avatar:id=>assigned.get(id)?.portrait && '../'+assigned.get(id).portrait,
    everyone() {
      if (drawer) toggleDrawer(false)
      if (menu) openMenu(menu)
      closeQuick()
      closeBoard()
      closeCard()
      if (district !== 'all' || focusState) {
        district = 'all'
        focusState = ''
        render()
      }
    },
  })
  setTimeout(attach, 3500)
  addEventListener('pagehide', () => {
    attend('hidden')
    office.close()
  })
  attend(mode3d)
  $('#metrics').append($('#lost'))
  $('#readout').setAttribute('aria-describedby','lost')
  host.plugin.on('office.changed', changed)
  host.plugin.on('office.perk', claim)
  window.addEventListener('resize', () => render())
  if (!data || (data.unavailable && !data.people?.length)) {
    loading.fail(tr('连接 Orca 失败','Connection failed'))
    return
  }
  snapshot ??= data
  if(!data.unavailable)lastRead=Date.now()
  lastText=snapshotKey(snapshot)
  render(true)
  // The second machine may have arrived while this frame was importing the scene.
  if(data.pendingSources)void refresh()
  void bottles.resume()
}
boot().catch((e) => {
  lostView()
  console.error(e)
})
