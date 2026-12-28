// First blocking script. Never include the invitation in an HTTP request URL,
// a referrer, localStorage, or an error. A reload keeps the non-exportable tab key.
;(() => {
  let ticket=location.hash.slice(1)
  if(location.hash) history.replaceState(null,'',location.pathname)
  const algorithm={name:'ECDSA',namedCurve:'P-256'}
  const callbacks=new Map()
  let client=history.state?.tideClient, boot, last, timer, checking=false, started=false, lost=0, exited=false
  const status=document.createElement('div')
  status.setAttribute('role','status')
  status.style.cssText='position:fixed;z-index:99999;inset:65px auto auto 50%;margin:0;border:0;transform:translateX(-50%);padding:10px 16px;background:#103847;color:white;border-radius:16px;font:600 14px/1.5 system-ui;width:max-content;max-width:90vw;pointer-events:none'
  status.setAttribute('popover','manual')
  status.hidden=true
  const message=(zh,en)=>{
    status.textContent=/^en/i.test(document.documentElement.lang)?en:zh
    const gap=document.querySelector('#confirm[open]')?.getBoundingClientRect().left
    status.style.inset=gap>400?'auto auto 65px '+Math.round(gap/2)+'px':'65px auto auto 50%'
    status.style.maxWidth=gap>400?(gap-25)+'px':'90vw'
    status.hidden=false
    status.showPopover?.()
  }
  async function post(body,signature,keepalive=false){
    const headers={'Content-Type':'application/json'}
    if(signature) headers['X-Tide-Signature']=signature
    const r=await fetch('/bridge',{method:'POST',body,headers,keepalive,mode:'same-origin',
      redirect:'error',credentials:'omit',signal:AbortSignal.timeout(signature?30000:ticket?15000:4500)})
    if(!r.ok)throw Error(String(r.status))
    return r.json()
  }
  async function request(key,input){
    if(!boot || !client)throw Error('Offline')
    const name=key.slice(7)
    const data=JSON.stringify({id:client.id,boot,time:Date.now(),nonce:crypto.randomUUID(),name,input})
    const bytes=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},client.key,new TextEncoder().encode(data))
    const sig=btoa(String.fromCharCode(...new Uint8Array(bytes)))
    const result=await post(data,sig,name==='presence')
    if(result.offline){exited=true;throw Error('Host stopped')}
    return name==='watch'?result.revision:result.value
  }
  async function connect(){
    if(checking)return
    checking=true
    clearTimeout(timer)
    const checkingPair = !boot
    try{
      if(ticket){
        const pair=await crypto.subtle.generateKey(algorithm,false,['sign','verify'])
        const pub=await crypto.subtle.exportKey('jwk',pair.publicKey)
        const auth=await post(JSON.stringify({name:'pair',ticket,pub}))
        ticket=''
        client={id:auth.id,key:pair.privateKey}
        try{history.replaceState({tideClient:client},'')}catch{}
        boot=auth.boot
      }
      if(!client)throw Error('401')
      const reconnect=!boot
      if(reconnect)boot=(await post('{"name":"hello"}')).boot
      const revision=await request('office.watch')
      if(!started){
        started=true
        window.orca={locale:navigator.language,browser:true,plugin:{request,on:(key,fn)=>callbacks.set(key,fn)}}
        await import('/src/view.mjs')
      }else if(reconnect || last!==revision){
        if(reconnect){
          // Rebuild server-side targets for an already open card. Keep the DOM,
          // selections and unsent text, and never repeat a mutating request.
          exited=false
          if(document.querySelector('#confirm[open]')){
            await request('office.get')
            await request('office.questions')
          }
          await request('office.presence',{state:document.hidden?'hidden':'live'})
          window.dispatchEvent(new Event('tide-reconnected'))
        }
        callbacks.get('office.changed')?.()
      }
      lost=0
      exited=false
      status.hidePopover?.()
      status.hidden=true
      last=revision
    }catch(e){
      if(e.message==='403'||(e.message==='401'&&checkingPair)){
        boot=null
        message('请从 Orca 的「在浏览器打开」重新进入','Reopen this window from Orca')
        return
      }
      boot=null
      lost||=Date.now()
      if(exited)message('Orca 没在运行。启动 Orca 后打开 '+document.title+' 即可重连。','Orca is not running. Start Orca and open '+document.title+' to reconnect.')
      else if(Date.now()-lost>=30000)message('仍未连接。请在 Orca 打开 '+document.title+' ，若未恢复，再点「在浏览器打开」。','Still disconnected. Open '+document.title+' in Orca, then choose Open in browser if needed.')
      else message('正在重新连接…','Reconnecting…')
    }finally{checking=false}
    // A background tab still holds a lease, but never asks for active collection.
    timer=setTimeout(connect,document.hidden&&started?45000:boot?2400:2000)
  }
  addEventListener('DOMContentLoaded',()=>{
    document.body.append(status)
    document.addEventListener('visibilitychange',connect)
    void connect()
  },{once:true})
})()
