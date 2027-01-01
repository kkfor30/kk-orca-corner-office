// What a status feed says, in the terms of the room: a storey instead of a computer,
// and words in the language of the page.
import {house} from './house.mjs'
import { memberKey } from './presence.mjs'
import { tr } from './language.mjs'
import { allot, deckOf, memory } from './identity.mjs'

const DOING = {
  art: ['生成图片', 'Making an image'], video: ['处理视频', 'Working on a video'], search: ['查资料', 'Looking things up'],
  code: ['编辑文件', 'Editing files'], run: ['运行命令', 'Running a command'], read: ['读资料', 'Reading'],
  plan: ['梳理方案', 'Planning'], work: ['工作中', 'Working'], error: ['执行异常', 'Ran into an error'],
}
/** True when the allotment changed and the host should keep it. */
export function arrive(people, snapshot = {}) {
  for (const p of people) p.computer ??= p.host
  if (house.computers.length===1 && house.mixedSeats?.size) {
    const ids=new Map()
    for(const p of people) {
      ids.set(p.sourceId,p.id)
      if(p.id===p.sourceId)ids.set(memberKey(p),p.id)
    }
    house.mixedSeats=new Map([...house.mixedSeats].map(([id,n])=>[ids.get(id)??id,n]))
  }
  const temporary = snapshot.pendingSources || snapshot.partial || snapshot.unavailable ||
    snapshot.retrying || snapshot.lost?.length || snapshot.unknownHosts?.length
  const changed = allot(people, !!temporary)
  for (const p of people) p.host = deckOf(p)
  if(house.mixedSeats?.size) {
    const rank=new Map([...house.mixedSeats.keys()].map((id,i)=>[id,i]))
    people.sort((a,b)=>(rank.get(a.owner||a.id)??Infinity)-(rank.get(b.owner||b.id)??Infinity))
  }
  return changed
}
// A failed save must survive an unchanged refresh. Serialize writes and
// keep only the newest complete roster if more arrive before the reply.
export function castStorage(save) {
  let pending, writing = false
  async function flush() {
    if (!pending || writing) return
    const next = pending
    writing = true
    try {
      if (await save(next) !== false && pending === next) pending = null
    } catch {
      // Retry at the next roster refresh, without polling a failing host.
    } finally {
      writing = false
      if (pending && pending !== next) void flush()
    }
  }
  function update(people, snapshot) {
    if (arrive(people, snapshot)) pending = Object.fromEntries(memory)
    return flush()
  }
  return { update, flush }
}

/** Names and activities follow the language. Called on every paint, cheap and repeatable. */
export function translate(people) {
  const byId = new Map(people.map((p) => [p.id, p]))
  for (const p of people) {
    p.said ??= { name: p.name, activity: p.activity }
    const boss = p.kind === 'agent' && byId.get(p.owner)
    p.name = boss ? tr(p.said.name, (boss.said?.name ?? boss.name) + ' · helper') : p.said.name
    p.activity = p.said.activity && DOING[p.task] ? tr(p.said.activity, DOING[p.task][1]) : p.said.activity
  }
}
