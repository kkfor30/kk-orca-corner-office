// Who wrote to whom, for the notes and round tables. Off unless `messageHeaders` is true.
// Reads this computer's Orca database only. A subject or a body is never selected, see bay-mail.mjs.
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {protectedMember} from '../src/presence.mjs'
import {readHeaders,readable,DB,busy} from './bay-mail.mjs'
import {sanitizeEventHeaders} from './bay-events.mjs'
import {join} from 'node:path'
import {own,isPrivate} from './house.mjs'
import {note} from './note.mjs'

const none={available:false,events:[]}
export function messageHeaders(local, dataDir, privateBot=p=>p.private){
  let cached
  return async function headers(people,hosts){
    const host=hosts.find(h=>h.name===local)
    if(!host){cached=null;return none}
    const here=people.filter(p=>p.host===local&&!protectedMember(p,people,privateBot)&&!p.unknown&&!p.offline&&!p.paused&&!p.lost),ids=new Set(here.map(p=>p.id))
    const sessions=new Map([...host.bindings].filter(([,id])=>ids.has(id)))
    const scope=JSON.stringify([here.map(p=>[p.id,p.kind,p.owner]),[...sessions]])
    if(cached?.scope===scope && Date.now()-cached.at<5000)return cached.value
    cached=null
    const file=dataDir ? join(dataDir,'orchestration.db') : DB
    const mail=readHeaders({bots:here.filter(p=>p.kind==='bot').map(p=>p.id),sessions},{file,seconds:300})
    if(mail.reason==='busy')return none
    const extra=collaboration(file,sessions,ids)
    // An unthreaded question uses its own message hash as a fallback topic.
    // Only upgrade it if the actual reply header establishes that thread.
    for(const e of mail.events) if(extra.threads.has(e.topic)) e.topic=extra.threads.get(e.topic)
    const value={available:mail.available||extra.available,events:sanitizeEventHeaders([...mail.events,...extra.events],ids)}
    if(value.available&&!extra.busy)cached={scope,value,at:Date.now()}
    return value
  }
}
/** The reader the settings ask for: nothing, or this computer. */
export async function headersFor(house){
  if(!house.messageHeaders)return async()=>none
  const mine=await own?.headers(house)
  if(mine)return mine
  if(!readable()){
    house.warnings.push(note(`串门显示不了：它需要 Node 22.16 以上，现在是 ${process.versions.node}`,`Bots at one table stay hidden: messageHeaders needs Node 22.16 or newer, this is ${process.versions.node}`))
    return async()=>none
  }
  const local=house.computers.find(c=>c.env==='local')
  return local?messageHeaders(local.name,house.dataDir,p=>isPrivate(house,p)):async()=>none
}

export const headerSQL = {
  threads: `
      WITH boundary(since) AS (VALUES (?))
      SELECT r.message_id, m.thread_id FROM messages m
      JOIN bot_requests r ON r.message_id=m.reply_to
      WHERE m.type='status' AND r.purpose='question' AND length(trim(m.thread_id))>0
        AND m.created_at >= datetime((SELECT since FROM boundary)/1000,'unixepoch')
        AND unixepoch(m.created_at)*1000 >= (SELECT since FROM boundary)`,
  groups: `
      SELECT i.group_id,i.session_id,i.ended_at FROM bot_group_reply_intents i
      JOIN bot_group_posted_replies p ON p.reply_order=i.reply_order AND p.group_id=i.group_id
      WHERE i.ended_at >= ?`,
  runs: `
      WITH boundary(since) AS (VALUES (?)), recent AS MATERIALIZED (
        SELECT id,run_id,from_handle,to_handle,thread_id,type,unixepoch(created_at)*1000 at
        FROM messages WHERE type IN ('status','question','escalation','worker_done')
          AND created_at >= datetime((SELECT since FROM boundary)/1000,'unixepoch')
          AND unixepoch(created_at)*1000 >= (SELECT since FROM boundary)
      ), active AS (SELECT DISTINCT run_id FROM recent),
      handles(run,handle,sid) AS (
        SELECT run_id,assignee_handle,assignee_orca_session_id FROM dispatch_contexts
          WHERE run_id IN (SELECT run_id FROM active)
        UNION ALL SELECT id,coordinator_handle,coordinator_orca_session_id FROM runs
          WHERE id IN (SELECT run_id FROM active)
      ), unique_members AS (
        SELECT run,handle,min(sid) sid FROM handles GROUP BY run,handle HAVING count(distinct sid)=1
      )
      SELECT m.run_id,m.id,m.thread_id,m.type,m.at,a.sid sender,b.sid recipient
      FROM recent m JOIN unique_members a ON a.run=m.run_id AND a.handle=m.from_handle
      LEFT JOIN unique_members b ON b.run=m.run_id AND b.handle=m.to_handle`,
}

const tag=value=>createHash('sha256').update(value).digest('hex').slice(0,24)

// Independent, opt-in projections. No record blobs, message text or session
// handles cross the adapter. Missing tables/columns disable only that source.
function collaboration(file,sessions,ids){
  let db
  const result={available:false,events:[],threads:new Map()}
  try {
    const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
    db=new DatabaseSync(file,{readOnly:true,timeout:120})
    db.exec('PRAGMA query_only = 1; PRAGMA busy_timeout = 60')
    const now=Date.now(), since=now-300_000
    function rows(sql){
      if(result.busy)return []
      try {
        const found=db.prepare(sql).all(since)
        result.available=true
        return found
      } catch(error) { result.busy=busy(error); return [] }
    }
    for(const r of rows(headerSQL.threads)){
      result.threads.set(tag('message:'+r.message_id),tag('thread:'+r.thread_id.trim()))
    }
    const rooms=new Map()
    function speak(kind,key,session,at){
      const from=sessions.get(session)
      if(!from||!key||!Number.isFinite(at)||at<since||at>now)return
      const topic=tag(kind+':'+key)
      if(!rooms.has(topic))rooms.set(topic,new Map())
      const members=rooms.get(topic)
      if(!(members.get(from)?.at>=at))members.set(from,{kind,topic,from,at})
    }
    for(const r of rows(headerSQL.groups)) speak('group',r.group_id,r.session_id,r.ended_at)

    // Scope handles to their run. Repeated dispatches can share a handle,
    // so discard ambiguous mappings instead of picking an arbitrary worker.
    for(const r of rows(headerSQL.runs)){
      speak('swarm',r.run_id,r.sender,r.at)
      const from=sessions.get(r.sender),to=sessions.get(r.recipient)
      if(r.thread_id?.trim() && ids.has(from) && ids.has(to) && r.type==='status')
        result.events.push({id:tag('message:'+r.id),from,to,topic:tag('thread:'+r.thread_id.trim()),kind:'chat',at:r.at})
    }
    for(const members of rooms.values()){
      if(members.size<2)continue
      const list=[...members.values()].sort((a,b)=>a.from.localeCompare(b.from))
      // The two endpoints are co-participants, not a directed mail delivery.
      list.forEach((e,i)=>result.events.push({...e,to:list[(i+1)%list.length].from,
        id:tag(e.topic+':'+e.from+':'+e.at)}))
    }
  } catch { /* database unavailable */ }
  finally { db?.close() }
  return result
}
