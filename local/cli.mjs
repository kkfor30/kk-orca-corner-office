// Finds the Orca command line and opens links, on Windows, macOS and Linux.
import {execFile} from 'node:child_process'
import {existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {loadHouse} from './house.mjs'

const env=process.env, platform=process.platform
const places=platform==='win32'
  ?[env.LOCALAPPDATA&&join(env.LOCALAPPDATA,'Programs','orca','resources','bin','orca.exe')]
  :platform==='darwin'
    ?['/Applications/Orca.app/Contents/Resources/bin/orca',join(homedir(),'Applications/Orca.app/Contents/Resources/bin/orca')]
    :['/opt/Orca/resources/bin/orca','/opt/orca/resources/bin/orca']
/** ORCA_CLI wins, then the usual install folders, then `orca` in the settings, then PATH. */
export const exe=[env.ORCA_CLI,env.ORCA_CLI_COMMAND,...places,loadHouse().orca].find(p=>p&&existsSync(p))??(platform==='win32'?'orca.exe':'orca')

/**
 * Runs one command and returns `result` of its JSON answer. A failure carries `why`: `missing`
 * no such command, `closed` Orca is not running or not in reach, `slow` no answer in time,
 * `unpaired` no computer of that name, `failed` anything else.
 */
export function orca(args,{timeout=15_000,signal}={}){
  return new Promise((ok,no)=>execFile(exe,[...args,'--json'],{timeout,signal,maxBuffer:64<<20,windowsHide:true,encoding:'utf8'},(error,out)=>{
    let r
    try{r=JSON.parse(out)}catch{}
    const send = args[0] === 'agent' && args[1] === 'send'
    if (send && r?.ok === false && r.error?.message?.endsWith(' Nothing was sent.')) return ok({ status: 'refused' })
    if (r?.ok === true && (!error || args[0] === 'agent' && args[1] === 'wait')) return ok(r.result)
    const {code='',message=''}=r?.error??{}
    const why=signal?.aborted||error?.killed||/timeout/.test(code)?'slow':!r?'missing':/Unknown Orca server/i.test(message)?'unpaired':/unavailable|unreachable|disconnected|asleep|connection_failed/.test(code)?'closed':'failed'
    no(Object.assign(Error(message||'Orca did not answer'),{why}))
  }))
}
/** Hands a link to the system, the way a click in a browser would. */
export function openLink(link){
  const file=platform==='win32'?join(env.WINDIR??'','explorer.exe'):platform==='darwin'?'/usr/bin/open':'xdg-open'
  return new Promise(resolve=>{
    const op=execFile(file,[link],{windowsHide:true})
    op.once('error',()=>resolve(false));op.once('spawn',()=>resolve(true))
  })
}
