// Snapshot edges only. Opening, resuming or changing filters establishes a baseline.
// No subjects, prompts or task text are needed on either client.
export const lifetime = 20000
export const seconds = 2.1
import { tr } from './language.mjs'
export const kinds = {
  get done() { return tr('庆祝','Celebrate') },
  get ask() { return tr('待确认','Review') },
  get pass() { return tr('交接','Handoff') },
  get reply() { return tr('接信','Reply') },
}
const present = p => p?.kind === 'bot' && !p.offline && !p.unknown && !p.lost && !p.paused
export function observeEvents() {
  let previous = new Map(), last = 0, headers = false
  const seen = new Map()
  return (people, events, now, reset = false) => {
    const online = new Map(people.filter(present).map(p => [p.id, p]))
    const next = [], fresh = !reset && last > 0 && now >= last
    for (const [id,p] of online) {
      const old = previous.get(id)
      if (!fresh || !old || old.host !== p.host || old.askUnknown || p.askUnknown) continue
      // A short successful turn can fall entirely between two polls. A new
      // authoritative completion time is evidence even if no working frame ran.
      const turned = p.idleSince && !p.observed && p.idleSince!==old.idleSince && p.idleSince>last
      if (p.asks > old.asks) next.push({kind:'ask', id, at:now})
      else if (!p.busy && !p.asks && !p.failed && p.finished && (turned || (!old.finished && old.busy)) && !p.waitingHelpers &&
               (!p.idleSince || p.observed || (p.idleSince<=now && now-p.idleSince<=lifetime)))
        next.push({kind:'done', id, at:p.observed?now:p.idleSince||now})
    }
    if (last > now) seen.clear()
    for (const [id,at] of seen) if (now-at > lifetime) seen.delete(id)
    for (const e of events ?? []) {
      if (!e?.id || !Number.isFinite(e.at) || now-e.at > lifetime || seen.has(e.id)) continue
      seen.set(e.id, e.at)
      if (!fresh || !headers || e.at < last || e.at > now || e.from === e.to ||
          !online.has(e.to) || !previous.has(e.to) || !online.has(e.from) || !previous.has(e.from)) continue
      if (e.kind === 'handoff') next.push({kind:'pass', id:e.from, to:e.to, at:e.at})
      if (e.kind === 'reply') next.push({kind:'reply', id:e.to, at:e.at})
    }
    headers = Array.isArray(events)
    previous = online
    last = now
    return next
  }
}

const priority = { done:0, reply:1, ask:2, pass:3 }
export function cueQueue() {
  const waiting = [], recent = new Map()
  return {
    get pending(){return waiting.length},
    clear(){waiting.length=0;recent.clear()},
    add(event,now){
      const ids=event.to?[event.id,event.to]:[event.id]
      if (now-event.at>lifetime || now<event.at || ids.some(id=>recent.get(id)>now)) return
      const same=waiting.filter(w=>w.ids.some(id=>ids.includes(id)))
      if (same.some(w=>priority[w.kind]>=priority[event.kind])) return
      for (const item of same) waiting.splice(waiting.indexOf(item),1)
      waiting.push({...event,ids})
    },
    // A two-person throw reserves both places, even across decks.
    take(now,places,check){
      for (const [id,until] of recent) if (until<=now) recent.delete(id)
      const batch=[]
      for (let i=0;i<waiting.length;){
        const e=waiting[i]
        const status=now-e.at>lifetime || now<e.at?'drop':check(e)
        if (status==='drop'){waiting.splice(i,1);continue}
        if (status==='wait' || places<e.ids.length){i++;continue}
        waiting.splice(i,1)
        for(const id of e.ids)recent.set(id,now+3500)
        places-=e.ids.length
        batch.push(e)
      }
      return batch
    }
  }
}
