import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { files, running, mirrored } from './web-lease.mjs'
import { start, desktopSources, deactivate } from './plugin.mjs'

// Launch parameters arrive exclusively over inherited IPC. No command line
// contains a pairing ticket, credential, item, or delivery text.
export function standby(sources=desktopSources){
  let lease, paths, values, last, watching=false, offline=0, closing=false
  const changes=new Map()
  const storage={
    get:async key=>values.get(key),
    async set(key,value){
      if(!mirrored(key,value))throw Error('Unsupported handover value')
      changes.set(key,value)
      const tmp=paths.updates+'.tmp'
      writeFileSync(tmp,JSON.stringify([...changes]),{mode:0o600})
      renameSync(tmp,paths.updates)
      values.set(key,value)
    },
  }
  function stop(){
    if(closing)return
    closing=true
    if(watching)deactivate()
    if(paths&&existsSync(paths.owner))rmSync(paths.owner,{force:true})
    process.exit(0)
  }
  function check(){
    const now=Date.now()
    if(existsSync(paths.resume)||now-last>lease.idle)return stop()
    if(!offline&&!running(lease.host))offline=now
    if(offline&&now-offline>7000)stop()
  }
  process.on('message',msg=>{
    if(!lease){
      lease=msg
      last=msg.last
      values=new Map(msg.values.filter(([k,v])=>mirrored(k,v)))
      paths=files(lease.dir)
      writeFileSync(paths.owner,String(process.pid),{flag:'wx',mode:0o600})
      setInterval(check,500)
      process.send(true)
    }else if(msg.last)last=msg.last
    else if(mirrored(msg.key,msg.value))values.set(msg.key,msg.value)
  })
  process.on('disconnect',async()=>{
    if(!lease)return stop()
    check()
    watching=true
    const lifecycle={touch(){last=Date.now()},stopped:()=>!!offline}
    const browser=start({storage,panels:{post(){}}},{...sources(),webOnly:true,lifecycle})
    await browser.ready
  })
}
if(process.send&&import.meta.url===pathToFileURL(process.argv[1]).href)standby()
