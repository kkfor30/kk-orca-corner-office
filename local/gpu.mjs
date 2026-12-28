// Windows' native PDH sampler. The first sample arrives after one second, never block a frame on it.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { cpus } from 'node:os'

// Classic "Process" counters: "Process V2" costs the sampler about three times the CPU here.
// Their #n names shift when a process exits, so a CPU rate only counts while its PID is unchanged.
const CORES=cpus().length||1
export function decode(columns, data, before=null, cores=CORES) {
  if(columns.length!==data.length)return null
  const engines=new Map(), app=new Map(), orca=new Set(), stable=new Set()
  let cpu=null, free=null, working=0, busy=0
  // typeperf writes -1 for an instance that has gone away.
  const number=i=>{const n=Number(data[i].replace(',','.'));return data[i].trim()&&Number.isFinite(n)&&n>=0?n:null}
  columns.forEach((col,i)=>{
    const name=col.match(/\\Process\((orca[^)]*)\)\\ID Process$/i)?.[1]
    if(!name||number(i)===null)return
    orca.add(number(i))
    if(!before||before[i]===data[i])stable.add(name)
  })
  columns.forEach((col,i)=>{
    const n=number(i)
    if(n===null)return
    if(/\\Processor\(_Total\)\\% Processor Time$/i.test(col))cpu=n
    else if(/\\Memory\\Available Bytes$/i.test(col))free=n
    else{
      const match=col.match(/\\Process\((orca[^)]*)\)\\(Working Set - Private|% Processor Time)$/i)
      if(!match)return
      if(/^W/i.test(match[2]))working+=n
      else if(stable.has(match[1]))busy+=n
    }
  })
  columns.forEach((col,i)=>{
    const match=col.match(/\\GPU Engine\(pid_(\d+)_(luid_[^)]+)\)\\Utilization Percentage$/i)
    const n=match?number(i):null
    if(n===null)return
    const key=match[2].replace(/#\d+$/,'')
    engines.set(key,(engines.get(key)??0)+n)
    if(orca.has(Number(match[1])))app.set(key,(app.get(key)??0)+n)
  })
  if(!engines.size&&cpu===null)return null
  const tidy=n=>Math.min(100,Math.round(n*10)/10)
  const percent=m=>m.size ? tidy(Math.max(...m.values())) : null
  return {
    gpu:percent(engines),cpu:cpu===null?null:tidy(cpu),freeMB:free===null?null:Math.round(free/1048576),
    // Every Orca process together: chats, terminals and background services. Never this page alone.
    orca:orca.size&&engines.size?percent(app)??0:null,orcaCpu:orca.size?tidy(busy/cores):null,
    privateMB:working?Math.round(working/1048576):null,at:Date.now()
  }
}
export function meter(){
  let processRef=null, last=null, off, backoff=0
  function stop(){
    clearTimeout(off)
    const old=processRef
    processRef=null;last=null
    if(old&&!old.killed)old.kill()
  }
  function start(){
    if(process.platform!=='win32'||processRef||Date.now()<backoff)return
    const sampler=processRef=spawn(join(process.env.SystemRoot,'System32','typeperf.exe'),
      ['\\GPU Engine(*)\\Utilization Percentage','\\Processor(_Total)\\% Processor Time','\\Memory\\Available Bytes',
        '\\Process(orca*)\\ID Process','\\Process(orca*)\\% Processor Time','\\Process(orca*)\\Working Set - Private','-si','2','-sc','60'],
      {windowsHide:true,stdio:['ignore','pipe','ignore']})
    let columns, before=null, seen=false
    const lines=createInterface({input:sampler.stdout,crlfDelay:Infinity})
    lines.on('line',line=>{
      if(processRef!==sampler||!line.startsWith('"')) return
      const row=line.trim().slice(1,-1).split('","')
      if(row[0].includes('PDH-CSV')){columns=row;return}
      if(!columns)return
      const value=decode(columns,row,before)
      before=row
      if(value){last=value;seen=true}
    })
    function ended(){
      if(processRef!==sampler)return
      processRef=null
      if(!seen)backoff=Date.now()+30000
    }
    sampler.on('error',ended).on('close',ended)
  }
  return {
    read(){
      if(process.platform!=='win32')return {remote:true}
      clearTimeout(off);off=setTimeout(stop,4500)
      start()
      return last&&Date.now()-last.at<3600?last:null
    },stop
  }
}
