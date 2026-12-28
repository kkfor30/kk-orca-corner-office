// Who wrote to whom, for the notes and round tables. Off unless `messageHeaders` is true.
// Reads this computer's Orca database only. A subject or a body is never selected, see bay-mail.mjs.
import {readHeaders,readable} from './bay-mail.mjs'
import {sanitizeEventHeaders} from './bay-events.mjs'
import {join} from 'node:path'
import {own} from './house.mjs'
import {note} from './note.mjs'

const none={available:false,events:[]}
export function messageHeaders(local, dataDir){
  return async function headers(people,hosts){
    const host=hosts.find(h=>h.name===local)
    if(!host)return none
    const here=people.filter(p=>!p.private&&!p.unknown&&!p.offline&&!p.paused),ids=new Set(here.map(p=>p.id))
    const mail=readHeaders({bots:here.filter(p=>p.kind==='bot').map(p=>p.id),sessions:new Map([...host.bindings].filter(([,id])=>ids.has(id)))} , {file:dataDir && join(dataDir,'orchestration.db')})
    return {available:mail.available,events:sanitizeEventHeaders(mail.events,ids)}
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
  return local?messageHeaders(local.name,house.dataDir):async()=>none
}
