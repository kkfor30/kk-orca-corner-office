import {arrangeSeats,seats} from '../src/seat-plan.mjs'
import { storageKey } from '../src/storage-key.mjs'
import { change as tokenChange } from '../src/tokens/preferences.mjs'
// 替原版插件里的 Orca 接口：名单来自本机小服务，选好的主题和换装存在浏览器里。
import { observations } from '../src/whereabouts.mjs'
import { withHelpers } from '../src/relations.mjs'
import { clientFeeds, unknown, recentSample } from '../src/presence.mjs'
import { tidy, savedScene, valid, SEASONS } from '../src/calendar.mjs'
import { LANGS } from '../src/language.mjs'
import { themeOf } from '../src/themes.mjs'
const setup=JSON.parse(document.getElementById('tide-house').textContent)
const local=!setup.remote
const KEY = setup.store,
  EVERY = 6_000
const stored = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
})()
const saved = {
  theme: themeOf(stored.theme).id,
  lang: LANGS.includes(stored.lang) ? stored.lang : setup.language,
  scene: savedScene(stored.scene),
  skins: { ...stored.skins }, pairs: { ...stored.pairs },
  seating:stored.seating||{},
  cast: stored.cast,
  tokens: stored.tokens,
}
const feeds=local?null:clientFeeds(setup.computers)
const capture = new URLSearchParams(location.search).get('season')
const observe=observations()
let lastSync=0, team = null,
  seen = ''
async function read() {
  const raw=local?await fetch('/api/team',{signal:AbortSignal.timeout(19000)}):null
  if (raw && !raw.ok) throw Error('读不到状态')
  const remote=raw?null:await feeds()
  if(remote)remote.people=observe(withHelpers(remote.people), Date.now())
  const text = raw?await raw.text():JSON.stringify(remote)
  if (text === seen) {
    if(!team?.unavailable && !team?.lost?.length && !team?.unknownHosts?.length)lastSync=Date.now()
    return
  }
  const next=JSON.parse(text)
  if(!Array.isArray(next.people)||!Array.isArray(next.lost))throw Error('缺少成员状态')
  team = next
  seen = text
  if(!team.unavailable && !team.lost.length && !team.unknownHosts?.length)lastSync=Date.now()
}
const first = read().catch(()=>{})
const devices=setup.computers.map((d,i)=>({...d,id:'c'+i,defaultFloor:d.floor,enabled:true}))
function seating(){
  const state=seats(devices,saved.seating,team.people,saved.cast)
  return {...state,readOnly:true}
}
const snapshot = () => ({
  seating:seating(),
  people: team.people.map(({ link, ...p }) => ({ ...p, ...(local && {canOpen:false}), pair:saved.pairs[p.id], skin: saved.skins[p.id] ?? '' })),
  busy: team.people.filter((p) => p.busy).length,
  asks: team.people.reduce((n, p) => n + p.asks, 0),
  partial: team.lost.length > 0,
  why:team.why, unpaired:local?team.unpaired:undefined, memory:saved.cast,
  lost:team.lost,unavailable:!!team.unavailable,
  unknownHosts:team.unknownHosts,lastSync:team.lastSync||lastSync,
  eventsAvailable:team.eventsAvailable===true,events:team.events??[],
  theme: saved.theme,
  tokens: saved.tokens,
  scene: { ...saved.scene, ...(SEASONS.includes(capture) ? { season:capture } : {}) },
  lang: saved.lang,
})
const listeners = {}
function changed() {
  localStorage.setItem(KEY, JSON.stringify(saved))
  for (const fn of listeners['office.changed'] ?? []) fn(null)
}
const answers = {
  'office.house': () => setup,
  'office.seating': action=>{
    if(action.reset===true)saved.seating={}
    else if(!arrangeSeats(devices,saved.seating,team.people,action))throw Error('Read only')
    const state=seating()
    changed()
    return state
  },
  'office.remember': (cast) => { saved.cast=cast; localStorage.setItem(KEY,JSON.stringify(saved)); return true },
  'office.get': async () => {
    if (!team) await first
    if (!team) await read()
    return snapshot()
  },
  'office.perf': async () => local ? (await fetch('/api/perf',{signal:AbortSignal.timeout(2500)})).json() : {remote:true},
  'office.power': ({value}={})=>{
    if(value===undefined)return localStorage.getItem(storageKey('tide-power'))
    if(['live','auto','eco','still'].includes(value))localStorage.setItem(storageKey('tide-power'),value)
    return value
  },
  'office.take': () => '',
  'office.readout':({value}={})=>{
    if(typeof value==='boolean')localStorage.setItem(storageKey('tide-show-performance'),String(value))
    return localStorage.getItem(storageKey('tide-show-performance'))==='true'
  },
  'office.presence': ({state}) => {
    covered=state==='hidden'
    updatePolling()
    return 1
  },
  'office.open': ({ id }) => {
    const { link } = team.people.find((p) => p.id === id) ?? {}
    if (link) location.href = link
    return !!link
  },
  'office.wide': async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
    return true
  },
  'office.tokens': input => {
    const before=saved.tokens
    saved.tokens=tokenChange(before,input,team.people)
    try { changed() } catch(e){ saved.tokens=before; throw e }
    return saved.tokens
  },
  'office.theme': ({ theme }) => {
    saved.theme = themeOf(theme).id
    changed()
    return true
  },
  'office.scene': (patch) => {
    if (!valid(patch)) throw Error('Invalid scene')
    saved.scene = tidy({ ...saved.scene, ...patch })
    changed()
    return true
  },
  'office.lang': ({ lang }) => {
    if (!LANGS.includes(lang)) throw Error('Invalid language')
    saved.lang = lang
    changed()
    return true
  },
  'office.skin': ({ id, skin, pair }) => {
    if (!team?.people.some((p) => p.id === id)) throw Error('Unknown member')
    if (skin) saved.skins[id] = skin
    else delete saved.skins[id]
    if (skin && pair) saved.pairs[id] = pair
    else delete saved.pairs[id]
    changed()
    return snapshot()
  },
}
window.orca = {
  preview: local,
  locale: navigator.language,
  plugin: {
    request: async (name, input) => answers[name](input),
    on: (name, fn) => (listeners[name] ??= []).push(fn),
  },
}
// 只在有人看着的时候问，切走就停，回来马上补一次。
let requesting=false,resuming=false,lastSample=Date.now(),covered=false,pollTimer
async function ask() {
  if (covered||document.hidden||requesting) return
  requesting=true
  const before = seen
  try {
    await read()
    // Sleep may pause the timer without a visibilitychange. Send one
    // baseline even when the server still has the same roster.
    if (resuming || seen !== before || Date.now()-lastSample>20000) changed()
    lastSample=Date.now()
    resuming=false
  } catch {
    if(recentSample(lastSync))return
    if(team&&!team.unavailable){
      team={...team,people:team.people.map(unknown),unavailable:true,lost:[],eventsAvailable:false,events:[]}
      changed()
    }
    seen = ''
  }finally{requesting=false}
}
function updatePolling(){
  if (covered || document.hidden) {
    clearInterval(pollTimer)
    pollTimer=undefined
    resuming=true
  } else if (!pollTimer) {
    pollTimer=setInterval(ask, EVERY)
    if(resuming)void ask()
  }
}
updatePolling()
document.addEventListener('visibilitychange', updatePolling)
addEventListener('pagehide',()=>clearInterval(pollTimer))
// 离开时原版会交还显存，用后退键回来要重新开始。
addEventListener('pageshow', (e) => e.persisted && location.reload())
