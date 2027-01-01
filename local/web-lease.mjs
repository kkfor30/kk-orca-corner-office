// While the plugin is awake it is the only writer and continues to serve the
// paired page. A hidden Node child waits on the private parent IPC channel.
// Closing that channel transfers the listener, never an in-flight operation.
import { journalKey, journalLimit } from './bottle.mjs'
import { receiptKey } from './confirm.mjs'
import { rollLifetime } from './roll.mjs'
import { loadHouse } from './house.mjs'
import { homedir } from 'node:os'
import { fork } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

export const idleMs=180_000
const profileKey='browser-profile'
const preference=key=>['preferences','seating.1','browser-clients','board-reminders','bottles.1','render-mode','show-performance'].includes(key)
function validJournal(rows){
  if(!Array.isArray(rows)||rows.length>journalLimit||Object.keys(rows).length!==rows.length)return false
  const seen=new Set()
  for(const pair of rows){
    if(!Array.isArray(pair)||pair.length!==2||Object.keys(pair).length!==2)return false
    const [id,entry]=pair
    if(typeof id!=='string'||!/^bottle-[0-9a-f]{64}$/.test(id)||seen.has(id))return false
    if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).length!==2||
      !Object.hasOwn(entry,'state')||!['accepted','unknown','refused'].includes(entry.state)||
      !Object.hasOwn(entry,'at')||!Number.isSafeInteger(entry.at)||entry.at<0)return false
    seen.add(id)
  }
  return true
}
export const mirrored=(key,value)=>key===journalKey ? validJournal(value) :
  preference(key) || receiptKey(key) && (value==='accepted'||value==='unknown'||value===false)

// An expired versioned request is refused before delivery, even after restart.
// Do not delete unknown marks or infer an age for unversioned events.
export async function pruneReceipts(storage,now=Date.now()){
  if(!storage.keys||!storage.delete)return
  for(const key of await storage.keys()){
    const at=/^roll-([0-9]{13})-[0-9a-f]{64}$/.exec(key)?.[1]
    if(at && Number(at)+rollLifetime<=now && await storage.get(key)==='accepted')await storage.delete(key)
  }
}
export function running(pid){
  if(!Number.isSafeInteger(pid)||pid<=0)return false
  try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}
}
export const files=dir=>({owner:join(dir,'owner'),resume:join(dir,'resume'),updates:join(dir,'updates.json')})

// On a new activation, take back the port before accepting any desktop write.
// The child only journals values the existing plugin would put in storage.
async function recover(dir,storage){
  const {owner,resume,updates}=files(dir)
  if(existsSync(owner)){
    const pid=Number(readFileSync(owner,'utf8'))
    writeFileSync(resume,'')
    for(let i=0;existsSync(owner)&&running(pid);i++){
      if(i>=150)throw Error('网页仍在交接')
      await wait(100)
    }
    rmSync(owner,{force:true})
  }
  rmSync(resume,{force:true})
  if(existsSync(updates)){
    for(const [key,value] of JSON.parse(readFileSync(updates,'utf8')))
      if(mirrored(key,value))await storage.set(key,value)
    rmSync(updates)
  }
}
const setup=loadHouse()
function nodePath(){
  if(/^node(?:\.exe)?$/i.test(basename(process.execPath)))return process.execPath
  const node=[setup.nodePath,process.env.ProgramFiles&&join(process.env.ProgramFiles,'nodejs','node.exe')].find(p=>p&&existsSync(p))
  if(!node)return process.platform==='win32'?'node.exe':'node'
  return node
}
export function webLease(storage,{
  root=join(process.env.LOCALAPPDATA||process.env.XDG_STATE_HOME||join(homedir(),'.local','state'),setup.browserData||setup.plugin.id,'browser'),host=process.ppid,
  entry=new URL('./web-successor.mjs',import.meta.url),idle=idleMs,
}={}){
  let dir, child, starting, last=0, closed=false
  const ready=storage.get(profileKey).then(async id=>{
    if(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)){
      dir=join(root,id)
      await recover(dir,storage)
    }
  })
  let nextSweep=0
  function sweep(){
    if(Date.now()<nextSweep)return
    nextSweep=Date.now()+3600000
    void pruneReceipts(storage).catch(()=>{})
  }
  ready.then(sweep,()=>{})
  function send(data){
    if(child?.connected)child.send(data,()=>{})
  }
  const updates=new Map()
  async function start(){
    await ready
    if(!dir){
      const id=randomUUID()
      await storage.set(profileKey,id)
      dir=join(root,id)
    }
    mkdirSync(dir,{recursive:true,mode:0o700})
    const keys=(await storage.keys()).filter(key=>preference(key)||receiptKey(key))
    const values=new Map()
    for(let i=0;i<keys.length;i+=8)
      await Promise.all(keys.slice(i,i+8).map(async key=>{
        const value=await storage.get(key)
        if(mirrored(key,value))values.set(key,value)
      }))
    for(const [key,value] of updates)values.set(key,value)
    updates.clear()
    if(closed)return
    const proc=fork(fileURLToPath(entry),[],{
      execPath:nodePath(),execArgv:[],windowsHide:true,detached:true,
      stdio:['ignore','ignore','ignore','ipc'],
    })
    child=proc
    proc.on('error',()=>{})
    proc.once('exit',()=>{
      if(child!==proc)return
      child=null
      const {owner}=files(dir)
      try{if(Number(readFileSync(owner,'utf8'))===proc.pid)rmSync(owner)}catch{}
    })
    await new Promise((resolve,reject)=>{
      const failed=()=>{clearTimeout(timeout);reject(Error('无法启动本机网页服务'))}
      const timeout=setTimeout(()=>{proc.kill();failed()},10000)
      proc.once('error',failed)
      proc.once('exit',failed)
      proc.once('message',()=>{
        clearTimeout(timeout)
        proc.off('exit',failed)
        proc.off('error',failed)
        resolve()
      })
      send({dir,host,idle,values:[...values],last})
    })
  }
  return {
    storage:{
      async get(key){await ready;return storage.get(key)},
      async set(key,value){
        await ready
        await storage.set(key,value)
        if(!mirrored(key,value))return
        if(value==='accepted')sweep()
        if(child?.connected)send({key,value})
        else if(starting)updates.set(key,value)
      },
    },
    async touch(){
      if(closed)return
      const now=Date.now()
      if(!child?.connected){
        last=now
        return starting??=start().finally(()=>{starting=null})
      }
      if(now-last>Math.min(10000,idle/4)){last=now;send({last})}
      return starting
    },
    close(){
      closed=true
      if(child?.connected)child.disconnect()
      child?.unref()
    },
  }
}
