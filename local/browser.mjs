// Only the trusted worker or its local successor can own this listener.
import { createServer } from 'node:http'
import { randomBytes, createPublicKey, verify } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { spawn } from 'node:child_process'

const loopback = '127.0.0.1'
const token = () => randomBytes(32).toString('base64url')
const actions = new Set(('get house outfits figurePart seating remember presence perf readout power take theme skin scene lang layout tokens '+
  'questions answer schedule withdraw actionStatus imageCount comment history picture chat open '+
  'bottles bottleRead bottleContext bottleOpen bottleSend roll assign').split(' '))
const types = {'.css':'text/css', '.mjs':'text/javascript', '.js':'text/javascript', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.json':'application/json', '.gltf':'model/gltf+json', '.glb':'model/gltf-binary', '.wasm':'application/wasm'}
const store = 'browser-clients'
const lifetime = 24 * 60 * 60 * 1000

// Keep the launch URL out of the shell command line and error messages.
export function openDefault(url) {
  return new Promise(resolve => {
    const windows=process.platform==='win32'
    const child = spawn(windows?'powershell.exe':process.platform==='darwin'?'open':'xdg-open', windows? ['-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',
      "$ErrorActionPreference='Stop'; $p=New-Object System.Diagnostics.ProcessStartInfo; $p.UseShellExecute=$true; $p.FileName=[Console]::In.ReadLine(); [void][System.Diagnostics.Process]::Start($p)"]:[url],
      { windowsHide:true, stdio:['pipe','ignore','ignore'], timeout:10000 })
    child.once('error',()=>resolve(false))
    child.once('exit',code=>resolve(code===0))
    child.stdin.on('error',()=>resolve(false))
    child.stdin.end(windows?url+'\n':'')
  })
}

function listen(server, port) {
  return new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.listen({port,host:loopback,exclusive:true},()=>{
      server.off('error',reject)
      resolve(server.address().port)
    })
  })
}

async function file(path,res) {
  if(path==='/src/wide.html'){
    const html=(await readFile(new URL('../src/wide.html',import.meta.url),'utf8'))
      .replace('<head>','<head><link rel="icon" href="/assets/store/icon.webp"><script src="/local/browser-client.js"></script>')
      .replace('<script type="module" src="./view.mjs"></script>','')
    return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
  }
  const mime=types[extname(path)]
  if(!mime || !(path==='/local/browser-client.js' ||
    /^\/(?:src|assets|casts)\/(?:[\w-]+\/)*[\w.-]+$/.test(path) && !path.includes('..')))return res.writeHead(404).end()
  const data=await readFile(new URL('..'+path,import.meta.url))
  res.writeHead(200,{'Content-Type':mime}).end(data)
}

// A one-use invitation binds a tab's public key. Only public keys survive
// worker restarts. Each request signs the exact body, boot ID and fresh nonce.
export function browserService(storage, invoke, launch=openDefault, lifecycle={}) {
  const boot=token(), tickets=new Map(), seen=new Map()
  let clients=[], port=0, revision=0, stopped=false, listening, saving=Promise.resolve()
  const server=createServer({maxHeaderSize:8192,requestTimeout:10000},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Cross-Origin-Opener-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    const reject=(code=403)=>res.writeHead(code).end()
    const json=value=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(value))
    const host=loopback+':'+port, h=req.headers
    if(stopped || req.socket.remoteAddress!==loopback || h.host!==host ||
      (h.origin && h.origin!=='http://'+host) || (h['sec-fetch-site'] && !['same-origin','none'].includes(h['sec-fetch-site'])))return reject()
    if(req.method==='GET')return file(req.url,res).catch(()=>reject(404))
    if(req.method!=='POST'||req.url!=='/bridge'||h.origin!=='http://'+host ||
      h['content-type']!=='application/json'||h['sec-fetch-site']!=='same-origin')return reject()
    try{
      let body=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        body+=chunk
        if(body.length>131072)return reject(413)
      }
      const now=Date.now(), msg=JSON.parse(body)
      if(msg.name==='hello')return json({boot})
      if(msg.name==='pair'){
        if(!(tickets.get(msg.ticket)>now))return reject()
        tickets.delete(msg.ticket)
        const key=createPublicKey({key:msg.pub,format:'jwk'})
        if(key.asymmetricKeyType!=='ec'||key.asymmetricKeyDetails.namedCurve!=='prime256v1')return reject()
        const client={id:token(),pub:key.export({format:'jwk'}),expires:now+lifetime}
        clients=[...clients.filter(x=>x.expires>now).slice(-7),client]
        saving=saving.catch(()=>{}).then(()=>storage.set(store,{port,clients}))
        await saving
        await lifecycle.touch?.()
        return json({id:client.id,boot})
      }
      const client=clients.find(x=>x.id===msg.id && x.expires>now)
      if(!client || msg.boot!==boot || !Number.isSafeInteger(msg.time) || Math.abs(now-msg.time)>30000 ||
        typeof msg.nonce!=='string'||seen.has(msg.nonce) || !verify('sha256',Buffer.from(body),
          {key:createPublicKey({key:client.pub,format:'jwk'}),dsaEncoding:'ieee-p1363'},Buffer.from(h['x-tide-signature']||'','base64')))return reject(401)
      for(const [id,expires] of seen)if(expires<=now)seen.delete(id)
      seen.set(msg.nonce,msg.time+30001)
      if(lifecycle.stopped?.())return json({offline:true})
      if(msg.name!=='watch'&&!actions.has(msg.name))return reject()
      await lifecycle.touch?.()
      if(msg.name==='watch')return json({revision})
      if(stopped)return reject()
      if(msg.name==='presence')msg.input={id:'browser:'+client.id,state:msg.input?.state==='hidden'?'hidden':'live'}
      return json({value:await invoke(msg.name,msg.input)})
    }catch{return reject(400)}
  })
  function bind(preferred=0){
    return listening??=(async()=>{
      if(stopped)return false
      try{port=await listen(server,preferred)}
      catch(e){
        if(!preferred || !['EADDRINUSE','EACCES'].includes(e.code))throw e
        port=await listen(server,0)
      }
      if(stopped){server.close();return false}
      return true
    })().catch(()=>{listening=null;return false})
  }
  const ready=storage.get(store).then(async saved=>{
    if(!Number.isInteger(saved?.port)||!Array.isArray(saved.clients))return
    clients=saved.clients.filter(c=>c.expires>Date.now())
      if(clients.length)await bind(saved.port)
  }).catch(()=>{})
  return {
    ready,
    changed(){revision++},
    async open(){
      await ready
      if(stopped || !await bind())return false
      for(const [key,until] of tickets)if(until<=Date.now())tickets.delete(key)
      const ticket=token()
      tickets.set(ticket,Date.now()+45000)
      const ok=await launch('http://'+loopback+':'+port+'/src/wide.html#'+ticket)
      if(!ok)tickets.delete(ticket)
      return ok
    },
    close(){
      stopped=true
      tickets.clear()
      clients=[]
      server.close()
      server.closeAllConnections()
    }
  }
}
