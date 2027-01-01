import {combine,offline,recentSample,unknown} from '../src/presence.mjs'
import { recentEvents } from './bay-events.mjs'
export {combine} from '../src/presence.mjs'
import {createHash} from 'node:crypto'
import {loadHouse, isPrivate} from './house.mjs'
import {reviewItem} from './confirm.mjs'
import {orca as call} from './cli.mjs'
const house=loadHouse()
/** Every computer in the settings, ready for `orca --environment`. */
export const hosts=house.computers.map(({env,name,label,only})=>({env,name,label:label||name,only:only?new RegExp(only,'i'):null}))
const taskKinds=[
  [/imagegen|generate.image|image_gen|text.to.image/i,'art','生成图片'],
  [/render.video|video.gen|generate.video|export.video/i,'video','处理视频'],
  [/web|search|browse|fetch/i,'search','查资料'],
  [/apply.patch|edit|write|patch/i,'code','编辑文件'],
  [/shell|terminal|exec|bash|powershell|command/i,'run','运行命令'],
  [/read|open.file|view|glob|grep|list/i,'read','读资料'],
  [/plan|reason|think/i,'plan','梳理方案'],
]
function activity(name,busy,failed){
  const [,task,activity]=busy?(taskKinds.find(([pattern])=>pattern.test(String(name??'')))??[null,'work','工作中']):[null,failed?'error':'',failed?'执行异常':'']
  return {task,activity,tool:''}
}
const AGENTS = { deepseek: 'DeepSeek', claude: 'Claude', codex: 'Codex', antigravity: 'Antigravity', gemini: 'Gemini', kimi: 'Kimi', opencode: 'OpenCode' }
const RECENT = 45_000,
  FAST = 5_000,
  STALE = 15_000

export const orca = (env, ...args) => call([...args, '--environment', env])
export const workingChat = Symbol('working chat')

/** A long name can carry a role and a computer: "role · name · computer". Off unless the settings ask for it. */
const parts = house.nameParts && { split: new RegExp(house.nameParts.split), drop: new RegExp(house.nameParts.drop) }
function names(full) {
  if (!parts) return { name: full.trim(), role: '' }
  const list = full.split(parts.split).map((s) => s.trim())
  if (list.length > 1 && parts.drop.test(list.at(-1))) list.pop()
  return { name: list.at(-1), role: list.length > 1 ? list[0] : '' }
}
const short = (key) => createHash('sha256').update(key).digest('hex').slice(0, 16)
const asked = new Map()
const inflight = new Map()
export function invalidate(env, id) {
  const key = env + ':' + id
  inflight.delete(key)
  asked.delete(key)
}
// Desktop-only lookup. The collector never includes question identifiers in a roster.
export function forgetHost(env){
  for(const map of [asked,inflight])for(const key of map.keys())if(key.startsWith(env+':'))map.delete(key)
}
export const itemsFor = (env,id) => asked.get(env+':'+id)?.items
export const reviewDue = (env,id) => Date.now()-(asked.get(env+':'+id)?.at??0)>=FAST
export const reminderRefs = (env,id) => asked.get(env+':'+id)?.refs
/** 每个 Bot 有几件事等拍板。它的会话状态变了、或隔了一阵子才重新问。 */
async function pending(env, bot, restricted, mark, permissions, force, query, signal) {
  const key = env + ':' + bot.id
  const known = asked.get(key)
  const withTargets = !restricted && !!permissions
  if (!force && known && !known.askStale && known.withTargets === withTargets && known.mark === mark && Date.now() - known.at < STALE && !!known.restricted === restricted) return known
  const prior = inflight.get(key)
  if (prior && prior.mark === mark && prior.restricted === restricted && prior.withTargets === withTargets) return prior.result
  const entry = {mark, restricted, withTargets}
  inflight.set(key,entry)
  // Keep the last complete page set during revalidation, never across a privacy change.
  if (known?.restricted!==restricted || known?.withTargets!==withTargets) asked.delete(key)
  entry.result = counts(env,bot,restricted,withTargets,query,signal).then(value=>{
    if (inflight.get(key) === entry && !signal.aborted && !value.askUnknown)
      asked.set(key,{...value,mark,restricted,withTargets,at:Date.now()})
    return signal.aborted ? {askUnknown:true} : value
  }).finally(()=>{if(inflight.get(key)===entry)inflight.delete(key)})
  return entry.result
}
async function counts(env,bot,restricted,withTargets,query,signal) {
  if (restricted) {
    // Read aggregate counts only. Never follow a private question or store its identifier.
    try {
      const {counts,items,nextCursor} = await query(env,'bot','item','list','--bot',bot.id,'--status','needs_you','--limit','1')
      const empty = counts && typeof counts === 'object' && !Array.isArray(counts) &&
        !Object.hasOwn(counts,'needs_you') && Array.isArray(items) && !items.length && !nextCursor
      const n = empty ? 0 : counts?.needs_you
      if (!Number.isInteger(n) || n < 0) return {n:0,askUnknown:true}
      return {n,refs:[]}
    } catch { return {n:0,askUnknown:true} }
  }
  try {
    const refs=[], versions=[], items=[]
    let cursor,count,total=0
    do{
      signal.throwIfAborted()
      const page=await query(env,'bot','item','list','--bot',bot.id,'--status','needs_you','--limit','100',...(cursor?['--cursor',cursor]:[]))
      count=page.counts?.needs_you
      total+=page.items.length
      if(withTargets)for(const i of page.items)if(i.status==='needs_you') {
        const item=reviewItem(i,bot.id)
        if(item)items.push(item)
        const ref={number:i.number,eventId:i.question?.eventId,until:i.snoozedUntil}
        if (env==='local' && i.owner?.botId===bot.id &&
            ['chat','home','automation'].includes(i.chat?.kind)) ref.chat=i.chat.id
        refs.push(ref)
        // Only revision metadata, never question text, choices or the poll time.
        versions.push(JSON.stringify([i.number,i.uid,i.revision,i.lastEventId,i.question?.revision,ref.eventId,i.updatedAt]))
      }
      cursor=page.nextCursor
    }while(cursor)
    return {n:Math.max(count??total,refs.length),first:refs[0]?.number,refs,...(withTargets&&{items}),
      ...(versions.length && {askRevision:short(JSON.stringify(versions.sort()))})}
  } catch {
    return { n: 0, askUnknown: true }
  }
}

// A working or undated home chat rules out backdating the start of a break.
export function idleStart(rows, now=Date.now()) {
  if(!rows.length || !rows.every(a=>['done','idle','finished','completed','succeeded'].includes(a.state) &&
    Number.isSafeInteger(a.stateStartedAt) && a.stateStartedAt>0 && a.stateStartedAt<=now))return null
  return Math.max(...rows.map(a=>a.stateStartedAt))
}

// An idle window alone says nothing about why a turn ended.
export function completedTurn(rows, since) {
  return !!since && rows.some(a => a.stateStartedAt === since && /^(done|finished|completed|succeeded)$/.test(a.state))
}

// One shared deadline per stage, even when a host has many pages of items.
function bounded(work, ms, controller) {
  let timer
  const end = new Promise((_,reject)=>{
    timer=setTimeout(()=>{
      controller?.abort()
      reject(Object.assign(Error('Roster timeout'),{why:'slow'}))
    },ms)
  })
  return Promise.race([work,end]).finally(()=>clearTimeout(timer))
}
export async function read({ env, name: where, label, only }, bindings, permissions, hostCount=hosts.length,
    {force=false,query,budget=15_000,settings=house,targets,priority,onPriority}={}) {
  const controller=new AbortController(), {signal}=controller
  query??=((env,...args)=>call([...args,'--environment',env],{signal,timeout:budget}))
  const [{ bots }, { worktrees,activityMissing }] = await Promise.all([
    bounded(query(env, 'bot', 'list'),budget),
    bounded(query(env, 'worktree', 'ps', '--limit', '500'),budget).catch(error=>{
      if(error.why!=='slow')throw error
      return {worktrees:[],activityMissing:true}
    }),
  ])
  const restrictedBot = b => b && isPrivate(settings,{...b,host:where})
  const mine = bots.filter((b) => (only ? only.test(b.name) : !b.server)),
    byName = new Map(mine.map((b) => [b.name, mine.filter((x) => x.name === b.name)])),
    panes = new Map(),
    known = new Set(bots.map((b) => b.name))
  // A workspace says which bot it belongs to by name only. Of two bots with one name, the
  // folder tells them apart when it carries the id. Otherwise nobody gets the work of the other.
  const homeOf = (w) => {
    const same = byName.get(w.bot) ?? []
    if (same.length < 2) return same[0]
    const matches = same.filter(b => String(w.path ?? '').includes(b.id))
    return matches.length === 1 ? matches[0] : undefined
  }
  const unsure = new Set(worktrees.filter((w) => w.botHome && w.agents?.length && !homeOf(w)).flatMap((w) => (byName.get(w.bot) ?? []).map((b) => b.id)))
  for (const w of worktrees) if (w.botHome) unsure.delete(homeOf(w)?.id)
  for (const w of worktrees)
    for (const a of w.agents ?? []) panes.set(a.paneKey, { parent: a.parentPaneKey, bot: w.botHome ? w.bot : '', home: w.botHome ? homeOf(w) : null })
  const chief = (a) => {
    const visited = new Set()
    for (let key=a.parentPaneKey; key;) {
      const p = panes.get(key)
      if (!p || visited.has(key)) return {unresolved:true}
      if (p.bot) return p.home ? p : {...p,unresolved:true}
      visited.add(key)
      key=p.parent
    }
    return null // A known independent root.
  }
  const chats = new Map(mine.map((b) => [b.id, []])),
    helpers = []
  function blocked(a, person) {
    if (!['blocked','waiting'].includes(a.state)) return false
    if (person && typeof a.address === 'string') permissions?.push({host:where,person,address:a.address})
    return true
  }
  for (const w of worktrees)
    for (const a of w.agents ?? []) {
      // 主会话算 Bot 本人，它派出去的单独算一个人。
      if (w.botHome && !a.parentPaneKey) {
        const home = homeOf(w)
        if (bindings && home && !restrictedBot(home) && a.orcaSessionId) bindings.set(a.orcaSessionId, home.id)
        if (home) chats.get(home.id)?.push(a)
        continue
      }
      const sender = a.parentPaneKey ? chief(a) : null, boss = sender?.bot ?? ''
      if (boss && known.has(boss) && !byName.has(boss)) continue
      const busy = a.state === 'working',
        unresolved = !!sender?.unresolved && (byName.get(boss)?.some(restrictedBot) ?? settings.privateMembers.length > 0),
        restricted = unresolved || restrictedBot(sender?.home),
        asks = Number(blocked(a, restricted ? null : short(where + a.paneKey))),
        recent = !!a.stateStartedAt && Date.now() - a.stateStartedAt < RECENT
      const failed=/^(error|failed)$/.test(a.state)
      if (!busy && !asks && !recent) continue
      const owner = sender?.home?.id ?? '',
        kind = AGENTS[a.agentType] ?? a.agentType ?? 'Agent'
      const person = short(where + a.paneKey)
      if (bindings && !restricted && a.orcaSessionId) bindings.set(a.orcaSessionId, person)
      helpers.push({
        id: person,
        ...(restricted && { private:true }),
        ...(unresolved && { unresolved:true }),
        dispatchedAt: a.dispatchedAt || a.createdAt,
        stateStartedAt: a.stateStartedAt,
        kind: 'agent',
        agent: kind,
        // 只写谁派的，不带任务标题。
        name: owner ? names(boss).name + '派的活' : kind,
        group: hostCount > 1 ? (house.nameParts ? where : label) : '',
        owner,
        busy,
        asks,
        recent,
        ...activity(busy ? a.toolName : '', busy, failed),
        failed, finished: /^(done|finished|completed|succeeded)$/.test(a.state), host: where,
        canOpen: !!owner,
        link: owner && 'orca://bot/' + owner,
      })
    }
  const people = []
  const queue = [...mine].sort((a,b)=>Number(b.id===priority)-Number(a.id===priority))
  // Drop removed or newly protected bots before workers can queue behind a slow peer.
  const present=new Map(mine.map(b=>[env+':'+b.id,restrictedBot(b)]))
  for(const map of [asked,inflight])for(const [key,entry] of map)
    if(key.startsWith(env+':')&&present.get(key)!==entry.restricted)map.delete(key)
  const deadline = Date.now()+budget
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let b; (b = queue.shift()); ) {
        const remaining = deadline-Date.now()
        const rows = chats.get(b.id),
          restricted = restrictedBot(b),
          at = rows.find((a) => a.state === 'working'),
          mark = JSON.stringify(rows.map(a=>[a.paneKey,a.state,a.stateStartedAt])),
          key = env+':'+b.id
        const skip=targets && !targets.has(b.id)
        const result=skip ? asked.get(key) : remaining<=0 || signal.aborted ? null :
          await bounded(pending(env,b,restricted,mark,permissions,force||!!targets,query,signal),remaining,controller).catch(()=>null)
        // A failed page never replaces a complete list, nor resurrects an invalidated one.
        const fallback=asked.get(key)
        if(fallback && (!result || result.askUnknown || skip && fallback.mark!==mark))fallback.askStale=true
        const { n, first, askUnknown, askRevision, askStale } = result && !result.askUnknown ? result :
          fallback ?? {n:0,askUnknown:true},
          idleSince = b.paused || n || askUnknown ? null : idleStart(rows),
          { name, role } = names(b.name)
        people.push({
          id: b.id,
          kind: 'bot',
          agent: AGENTS[b.agent] ?? b.agent,
          name,
          group: [role, hostCount > 1 && (house.nameParts ? where : label)].filter(Boolean).join(' · '),
          owner: '',
          busy: !b.paused && !!at,
          // Desktop-only identity of the sole known working chat. This is a
          // hint to re-read activity, never a substitute for a fresh roster.
          ...(at && typeof at.orcaSessionId === 'string' && Number.isSafeInteger(at.stateStartedAt) &&
              !rows.some(a=>a!==at && a.state==='working') && {
            [workingChat]: { chat: at.orcaSessionId.replace(/^orca_session_id:/, ''), since: at.stateStartedAt },
          }),
          idleSince, finished: completedTurn(rows, idleSince),
          asks: n + rows.filter(a => blocked(a,restricted ? null : b.id)).length,
          askUnknown, ...(askStale && {askStale}), ...(askRevision && {askRevision}),
          recent: false,
          ...activity(at?.toolName, !b.paused && !!at, false),
          host: where,
          paused: !!b.paused,
          ...((activityMissing || unsure.has(b.id)) && { unknown: true }),
          ...(restricted && { private: true }),
          look: house.looks?.[name] ?? '',
          canOpen: true,
          link: 'orca://bot/' + b.id + (first ? '?botItem=' + first : ''),
        })
        if(b.id===priority && n)onPriority?.(people.slice())
      }
    }),
  )
  const order = new Map(mine.map((b, i) => [b.id, i]))
  people.sort((a, b) => order.get(a.id) - order.get(b.id))
  helpers.sort((a, b) => (a.id < b.id ? -1 : 1))
  return [...people, ...helpers]
}

export function makeReader(sources=hosts,headers=recentEvents,permissions,cache=new Map(),load=read,budget){
  // The missed-poll grace applies only to continuously enabled sources.
  // A reconnected computer must supply its own fresh roster and permissions.
  for(const [env,row] of cache)if(!sources.some(h=>h.env===env&&h.name===row.name))cache.delete(env)
  const last=sources.map(({name,env})=>cache.get(env)??{name,people:[],at:0,lost:false})
  let running,until=0
  return async function team(force=false,onFirst,recheck,priority){
    const selection=recheck instanceof Map
    const due=force || !selection && Date.now()>until
    if(!running && (due || sources.some(h=>recheck?.has(h.env)))){
      const waitingFor=new Set(sources.filter(h=>due||recheck?.has(h.env)).map(h=>h.name))
      const warm=last.some(h=>h.at), expected=waitingFor.size
      let partialTimer
      function partial(){
        if(!onFirst || !waitingFor.size || waitingFor.size===expected)return
        // While a healthy peer revalidates, keep its last complete roster instead
        // of temporarily removing its questions (and the user's drafts).
        const missing=[]
        const rows=last.map(h=>{
          if(!waitingFor.has(h.name))return h
          if(h.at&&!h.lost)return {...h,people:h.people.map(p=>({...p,askStale:true}))}
          missing.push(h.name)
          return {...h,people:h.people.filter(p=>p.kind==='bot').map(unknown),waiting:[]}
        })
        if(permissions)permissions.splice(0,permissions.length,...rows.flatMap(h=>h.lost?[]:h.waiting??[]))
        onFirst({...combine(rows),unknownHosts:missing,pendingSources:true})
      }
      // Give healthy peers a moment to finish without flickering every poll.
      if(warm&&waitingFor.size>1&&onFirst)partialTimer=setTimeout(()=>{partialTimer=null;partial()},600)
      running=Promise.all(sources.map(async(host,i)=>{
        if(!waitingFor.has(host.name))return
        try{
          const bindings=new Map(),waiting=[]
          // The interactive collector has a shorter deadline than a one-shot CLI read.
          const stage=host.env==='local'?3000:7500
          const onPriority=people=>{
            if(!onFirst || warm || !waitingFor.has(host.name))return
            const rows=last.map((h,j)=>j===i?{name:host.name,people,waiting}:h)
            if(permissions)permissions.splice(0,permissions.length,...rows.flatMap(h=>h.lost?[]:h.waiting??[]))
            onFirst({...combine(rows),unknownHosts:[...waitingFor].filter(name=>name!==host.name),pendingSources:true})
          }
          const people=await bounded(load(host,bindings,permissions?waiting:undefined,sources.length,{
            force,budget:stage,targets:selection?recheck.get(host.env):undefined,priority,onPriority
          }),budget??(2*stage+500))
          last[i]={name:host.name,label:host.label,people,bindings,waiting,at:Date.now(),lost:false}
        }
        catch(error){
          // One missed poll is common while the desktop relay changes networks.
          if(error.why!=='slow' && recentSample(last[i].at)) return
          last[i].lost=true
          last[i].why=error.why
          last[i].people=error.why==='slow' ? last[i].people.filter(p=>p.kind==='bot').map(unknown) : offline(last[i].people)
        } finally {
          cache.set(host.env,last[i])
          waitingFor.delete(host.name)
          if(!partialTimer&&!last[i].lost&&last[i].people.length)partial()
        }
      })).finally(()=>{clearTimeout(partialTimer); if(due)until=Date.now()+FAST; running=null})
    }
    if(running)await running
    if(permissions)permissions.splice(0,permissions.length,...last.flatMap(h=>h.lost?[]:h.waiting??[]))
    const snapshot=combine(last)
    if(last.some(h=>h.lost))snapshot.lastSync=Math.max(0,...last.filter(h=>h.lost).map(h=>h.at))
    const {available,events}=await headers(snapshot.people,last.filter(h=>!h.lost&&h.bindings))
    return {...snapshot,eventsAvailable:available,events:available?events:[]}
  }
}
