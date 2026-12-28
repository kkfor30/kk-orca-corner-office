import {tr as translate} from './language.mjs'

function tag(type, text='', cls='') {
  const node=document.createElement(type)
  node.textContent=text
  node.className=cls
  return node
}

export function seating(before,request,refresh,notify,tr=translate){
  const panel=tag('details','','seating'),summary=tag('summary'),body=tag('div','','seat-body')
  const offer=tag('aside','','seat-offer'),message=tag('p','','seat-note')
  message.setAttribute('role','status')
  offer.hidden=panel.hidden=message.hidden=true
  before.before(panel)
  panel.append(summary,message,body)
  document.body.append(offer)
  let current,stamp,busy=false,generation=0
  function note(text=''){
    message.textContent=text
    message.hidden=!text
  }
  async function update(action){
    if(busy)return
    const n=++generation
    busy=!action.discover
    if(action.enabled)note(tr('正在读取成员…','Getting members…'))
    else if(action.discover)note(tr('正在查看电脑…','Checking computers…'))
    try{
      const data=await request('seating',action)
      if(!data)throw Error()
      if(n!==generation)return
      note()
      paint(data)
      if(!action.discover)await refresh()
    }catch{
      if(n===generation){
        const text=tr('未能连接，请打开 Orca 后重试','Open Orca and try again')
        if(panel.open)note(text)
        else notify(text)
      }
    }finally{if(n===generation)busy=false}
  }
  function button(label,action,cls=''){
    const b=tag('button',label,cls)
    b.type='button'
    b.dataset.seat=JSON.stringify(action)
    b.onclick=()=>update(action)
    return b
  }
  function toggle(name,content,on,action,disabled=false){
    const b=button('',action,'seat-switch')
    b.setAttribute('role','switch')
    b.setAttribute('aria-label',name)
    b.setAttribute('aria-checked',on)
    b.disabled=disabled
    const label=tag('label','','seat-toggle')
    label.append(content,b)
    return label
  }
  function group(options,selected,label){
    const wrap=tag('div','','seat-group')
    wrap.setAttribute('role','group')
    wrap.setAttribute('aria-label',label)
    for(const [text,value,action] of options){
      const b=button(text,action)
      b.setAttribute('aria-pressed',value===selected)
      b.setAttribute('aria-label',label+' · '+text)
      wrap.append(b)
    }
    return wrap
  }
  function line(...children){
    const row=tag('div','','seat-line')
    row.append(...children)
    body.append(row)
    return row
  }
  function paint(data){
    const title=tr('座位','Seating')
    const next=title+JSON.stringify(data)
    if(stamp===next)return
    stamp=next
    current=data
    panel.hidden=!data
    offer.hidden=!data?.offer
    if(!data)return
    const {devices,split,headers,readOnly}=data
    const active=devices.filter(c=>c.enabled)
    const pos=body.scrollTop,focused=body.contains(document.activeElement)?document.activeElement.dataset.seat:null
    const mixed=tr('混着坐','Mixed'),by=tr('按电脑分层','By computer')
    summary.textContent=devices.length>1&&!readOnly?tr('座位与电脑','Seats & PCs'):title
    summary.append(tag('span',split?by+' · '+active.length+tr(' 台',' PCs'):mixed))
    body.replaceChildren()
    const how=tr('怎么坐','Seating')
    if(active.length>1)line(tag('b',how),group([[mixed,false,{mode:'mix'}],[by,true,{mode:'split'}]],split,how))
    if(!split){
      const shuffle=button(tr('重新打散','Shuffle'),{shuffle:true},'seat-link')
      shuffle.disabled=data.order?.length<2
      const row=line(tag('span',tr('两层均分，记住座位','Balanced, saved seats')),shuffle)
      if(data.undo)row.append(button(tr('撤回','Undo'),{undo:true},'seat-link'))
    }
    if(devices.length>1 && (!readOnly||split)){
      for(const c of devices){
        const name=c.label|| (c.local?tr('本机','This PC'):c.name)
        const label=tag('span','','seat-name')
        label.title=name
        label.append(tag('strong',name))
        const old=c.state==='old',offline=c.state==='offline',last=c.enabled&&active.length===1
        const state=c.state==='joining'?tr('正在连接','Connecting'):old?tr('版本太旧','Outdated'):offline?tr('离线','Offline'):c.state==='online'?tr('在线','Online'):tr('未连接','Not connected')
        const count=c.count==null?' · —':' · '+c.count+tr(' 位',c.count===1?' bot':' bots')
        if(!readOnly)label.append(tag('small',state+count,'seat-'+c.state))
        const row=line()
        row.classList.add('seat-computer')
        if(readOnly)row.append(label)
        else {
          const control=toggle(name+' · '+state+count,label,c.enabled,{id:c.id,enabled:!c.enabled},last||old)
          if(last)control.title=tr('至少保留一台电脑','Keep one computer on')
          row.append(control)
        }
        if(split&&c.enabled)row.append(group([1,2].map(n=>[n+'F',n,{id:c.id,floor:n}]),c.floor,name))
        if(!readOnly&&(old||offline&&c.enabled))body.append(tag('p',old?tr('更新那台的 Orca 后可用','Update Orca on that PC first'):tr('请在那台电脑打开 Orca，会自动重连','Open Orca there to reconnect'),'seat-help'))
      }
    }
    if(!readOnly){
      const text=tag('span'), name=tr('显示提问和交接','Show questions & handoffs')
      const detail=tr('只看谁找谁、何时，不读内容','Who and when only. No message text.')
      text.append(tag('b',name),tag('small',detail))
      line(toggle(name+' · '+detail,text,headers,{headers:!headers})).classList.add('seat-privacy')
      if(data.error)body.append(tag('p',tr('没读到电脑列表，请重新打开面板','Reopen to check computers again')))
      else if(devices.length===1)body.append(tag('p',tr('想放进另一台电脑，先在 Orca 里配对','Pair another PC in Orca to add it here')))
      if(data.offer)offer.replaceChildren(tag('b',tr('显示成员间的提问和交接？','Show questions and handoffs?')),tag('small',detail),
        button(tr('开启','Turn on'),{headers:true},'seat-link'),button(tr('不用','No thanks'),{dismiss:true},'seat-link'))
    }
    if(data.changed)body.append(button(tr('恢复默认','Restore defaults'),{reset:true},'seat-default'))
    if(focused){
      const id=JSON.parse(focused)
      const controls=[...body.querySelectorAll('button:not(:disabled)')]
      const restore=controls.find(b=>b.dataset.seat===focused)||controls.find(b=>{
        const a=JSON.parse(b.dataset.seat)
        return id.undo?a.shuffle:Object.keys(a).some(k=>k in id&&a.id===id.id)
      })
      ;(restore||summary).focus({preventScroll:true})
    }
    body.scrollTop=pos
  }
  panel.ontoggle=()=>{if(panel.open&&current&&!current.readOnly)void update({discover:true})}
  return paint
}
