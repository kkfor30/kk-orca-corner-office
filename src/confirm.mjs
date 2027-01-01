import { house } from './house.mjs'
import { pickerCaption, pickerName } from './bottles.mjs'
import { escapeKey } from './topbar.mjs'
import { bindPages } from './ask-swipe.mjs'
import { reviewAnchor } from './ask-anchor.mjs'
import { draft, groupReviews, handled, firstReview, nextReview, visibleOffice, optionParts } from './ask-card.mjs'
// Private questions use a separate, on-demand desktop request. Never put a draft in settings or a snapshot.
export function confirmPanel({tr, el, button, svg, portrait, person, event, request, scope, totals, syncNote, fallback, canLocate = true, member, compose, closeEditor, messageLabel, project}) {
  const dialog = el('dialog')
  dialog.id = 'confirm'
  dialog.setAttribute('aria-labelledby','confirm-title')
  document.body.append(dialog)
  const desktop = !!document.documentElement.dataset.desktop
  const anchor=reviewAnchor(dialog,project)
  let session, outside
  dialog.className='ask-list'
  const close = () => {
    if(!session)return
    closeEditor?.(dialog)
    clearPrivate(session)
    session = null
    anchor.close()
    showJobs()
    dialog.close()
    dialog.replaceChildren()
    event({type:'close'})
  }
  const zoomOpen = () => dialog.querySelector('.review-zoom[open]')
  dialog.oncancel = e => {
    if(e.target!==dialog||e.defaultPrevented)return
    e.preventDefault()
    if(!zoomOpen())close()
  }
  // A modeless dialog leaves the scene draggable. Only a completed outside
  // click dismisses it. The stage consumes drag clicks, and show() claims a
  // click on another person or screen before it bubbles back up.
  document.addEventListener('click',e=>{outside=session&&!e.composedPath().includes(dialog)?e:null},true)
  document.addEventListener('click',e=>{if(e===outside)close();outside=null})
  document.addEventListener('keydown',e=>{
    if(!session||e.key!=='Escape'||e.defaultPrevented)return
    if(zoomOpen()){
      // Leave a fresh Escape to the modal's native cancel and focus restoration.
      if(!escapeKey(e))e.preventDefault()
      return
    }
    if(!escapeKey(e))return
    e.preventDefault()
    e.stopPropagation()
    close()
  })
  window.addEventListener('pagehide',()=>{if(session?.privacy)close()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session?.privacy)close()})
  const icon = (name, label, action) => {
    const b = button('', action)
    b.innerHTML = svg(name)
    b.title = label
    b.setAttribute('aria-label', label)
    return b
  }
  const address = row => ({id:row.id,eventId:row.eventId})
  const label=pickerName
  const who=row=>label(person(row.person))
  const token=row=>JSON.stringify([row.person,row.id,row.eventId])
  const restricted=row=>row.kind!=='private'&&!row.confidential&&person(row.person)?.private
  const inScope=row=>scope(row.person)&&!restricted(row)
  const titleOf=row=>row.title||(row.kind==='tool'?tr('等待运行授权','Permission needed'):tr('待确认','Review'))
  const actionNames=()=>({
    cancel:tr('取消这件事','Cancel item'),plan:tr('先放回计划','Back to plan'),done:tr('已经完成了','Mark done'),
    start:tr('进行中','In progress'),wait:tr('等待','Waiting'),transfer:tr('转交','Reassign'),comment:tr('评论','Comment'),
    later:tr('稍后提醒','Remind me'),reopen:tr('重新打开','Reopen')
  })
  const results=()=>({cancel:tr('已取消','Canceled'),plan:tr('已放回计划','Planned'),start:tr('已改为进行中','In progress'),
    done:tr('已完成','Done'),wait:tr('已改为等待','Waiting'),transfer:tr('已转交','Reassigned'),reopen:tr('已重新打开','Reopened')})
  const age=value=>{
    const stamp=Number(value)||Date.parse(value)
    if(!stamp)return ''
    const min=Math.max(0,Math.floor((Date.now()-stamp)/60000))
    if(!min)return tr('刚刚','Just now')
    if(min<60)return tr(min+' 分钟',min+'m')
    if(min<1440)return tr(Math.floor(min/60)+' 小时',Math.floor(min/60)+'h')
    return tr(Math.floor(min/1440)+' 天',Math.floor(min/1440)+'d')
  }
  const noteFor=row=>({
    tool:tr('在 Orca 中核对权限','Review permissions in Orca'),
    chat:({
      paused:tr('成员已暂停','Member paused'),
      address:tr('无法核对原聊天','Chat not verified'),
      event:tr('无法核对问题编号','Question ID not verified'),
      empty:tr('在原聊天回答','Reply in the original chat'),
    })[row.reason]||tr('在原聊天处理','Review in the original chat'),
    changed:tr('问题已变更，未发送。','Question changed. Not sent.'),
    unknown:tr('结果不明，请核对原聊天。','Delivery uncertain. Check the original chat.'),
    sent:tr('已送到聊天','Sent to chat'),
    pending:tr('另一窗口正在发送','Sending in another window'),
  })[row.kind]
  // Replace the whole group, including its drafts, before drawing a folded
  // card. Only this open list can reuse permission. Every expansion refetches.
  function clearPrivate(s,fold=false){
    const g=s?.privacy
    if(!g)return
    const current=s.rows[s.current],start=s.rows.findIndex(e=>e.row.confidential)
    if(start>=0){
      const items=s.rows.filter(e=>e.row.confidential)
      const left=items.filter(e=>!handled(e)).length
      if(!left){g.placeholder.done=true;fold=false}
      g.placeholder.row.count=left
      s.rows.splice(start,items.length,g.placeholder)
      s.current=current?.row.confidential ? start : s.rows.indexOf(current)
      if(s.ops?.entries.some(e=>e.row.confidential))s.ops=null
      s.step=s.nextPage=null
    }
    if(!fold)s.privacy=null
    void request('privateAccess',{action:fold?'fold':'close',instance:g.instance}).catch(()=>{})
  }
  async function readPrivate(s,entry,click){
    if(session!==s||s.busy||!desktop||document.hidden||s.rows[s.current]!==entry)return
    if(s.privacy?.placeholder!==entry){
      if(!click?.isTrusted||navigator.userActivation?.isActive===false)return
      clearPrivate(s)
      s.privacy={instance:crypto.randomUUID(),placeholder:entry}
    }
    const g=s.privacy
    const access=action=>request('privateAccess',{action,instance:g.instance,person:entry.row.person,english:tr(false,true)})
    s.busy=true
    s.message=''
    draw(true)
    try{
      if(!g.allowed){
        const result=await access('allow')
        if(s!==session||s.privacy!==g)return
        if(result.state==='denied'){clearPrivate(s);return}
        if(result.state!=='allowed')throw Error()
        g.allowed=true
      }
      const result=await access('read')
      if(s!==session||s.privacy!==g)return
      if(result.state!=='ready'||!result.rows.every(r=>r.confidential&&r.person===entry.row.person))throw Error()
      const rows=result.rows.map(draft)
      if(!rows.length){
        s.message=tr('暂时没有可显示的事项。','No items available to show.')
        clearPrivate(s)
        return
      }
      s.rows.splice(s.current,1,...rows)
      const index=rows.findIndex(e=>!handled(e))
      if(index<0){s.privateDone=entry.row.person;clearPrivate(s)}
      else s.current+=index
    }catch{
      if(s!==session||s.privacy!==g)return
      clearPrivate(s)
      s.message=tr('暂时无法显示，请稍后再试。','Unable to show these items. Please try again later.')
    }finally{
      if(s===session){s.busy=false;draw(true)}
    }
  }
  function keepActionDraft(s){
    if(s.busy||s.multi||s.view!=='more'||!s.ops?.action)return
    const {entries,...form}=s.ops
    if(entries.length===1&&(form.text||form.wait)&&!entries[0].row.confidential)
      entries[0].actionDraft=form
  }
  function pick(s,index) {
    if(s.busy)return
    keepActionDraft(s)
    s.current = s.current===index ? -1 : index
    s.view = s.current<0 ? 'list' : 'card'
    s.message = ''
    if(s.privacy?.allowed&&s.rows[s.current]===s.privacy.placeholder)return void readPrivate(s,s.privacy.placeholder)
    draw(true,index)
  }
  const matches=(s,row)=>!s.who||row.person===s.who
  function switchTo(s,who){
    keepActionDraft(s)
    if(s.privacy&&s.privacy.placeholder.row.person!==who)clearPrivate(s,s.privacy.allowed===true&&!s.busy)
    s.who=who
    s.current=firstReview(s.rows,who)
    s.view=s.current>=0?'card':'list'
    s.message=''
    s.ops=null
    s.multi=s.recentOpen=s.laterOpen=false
    s.selected.clear()
    if(who&&s.privacy?.allowed&&s.rows[s.current]===s.privacy.placeholder)return void readPrivate(s,s.privacy.placeholder)
    draw(true)
    if(desktop)return refreshQuestions(s,false)
  }
  async function show(who,origin=who?'person':'bar'){
    outside=null
    if(!dialog.open)dialog.show()
    anchor.show(who,origin)
    if(!session||desktop&&who&&!session.loading&&!session.busy&&person(who)?.asks&&!session.rows.some(e=>e.row.person===who)){
      await load(who)
    }else await switchTo(session,who)
    // The anchor starts with a one-pixel estimate. Let its ResizeObserver
    // place the populated card before callers measure it for Locate.
    if(dialog.open&&!document.hidden&&canLocate)
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  }
  // Hosts can supply a body-free revision, including when a replacement
  // leaves the count unchanged. Older snapshots still convey count changes.
  function revision(s, stats=totals()) {
    const people = new Set((stats.waiting ?? []).map(p=>p.id))
    for(const {row} of s.rows)people.add(row.person)
    if(s.who)people.add(s.who)
    return JSON.stringify([stats.askCount, s.revision??stats.askRevision, ...[...people].sort().map(id=>{
      const p=person(id)
      return [id,p?.asks,p?.askRevision,p?.unknown,p?.askUnknown,p?.offline]
    })])
  }
  function merge(row,old) {
    const entry=draft(row)
    if(!old || old.row.confidential)return entry
    if(JSON.stringify(old.row.decisions)===JSON.stringify(row.decisions)){
      // A cached copy of the same question cannot resolve an uncertain submission.
      if(row.kind==='question'&&['changed','unknown','pending'].includes(old.row.kind))row.kind=old.row.kind
      return {...entry,notes:old.notes,choices:old.choices,done:old.done,actionDraft:old.actionDraft}
    }
    const before=old.row.decisions?.map(d=>JSON.stringify(d))??[]
    const after=row.decisions?.map(d=>JSON.stringify(d))??[]
    after.forEach((key,i)=>{
      const j=before.indexOf(key)
      if(j<0||before.lastIndexOf(key)!==j||after.indexOf(key)!==after.lastIndexOf(key))return
      entry.notes[i]=old.notes[j]
      entry.choices[i]=old.choices[j]
    })
    return entry
  }
  function warning(s) {
    return syncNote()||(s.errors?tr('部分问题暂时读不到','Some questions are unavailable'):'')
  }
  function updateWarning(s) {
    const body=dialog.querySelector('.confirm-body')
    if(!body)return
    const text=s.problem=warning(s)
    let node=body.querySelector('.confirm-warning')
    if(!text)return node?.remove()
    if(!node)body.append(node=el('p','','confirm-warning'))
    if(node.textContent!==text)node.textContent=text
  }
  const editingOtherView=s=>s.busy||s.loading||s.sliding||s.rows.some(e=>e.row.confidential)||s.view==='more'||s.view==='message'
  function questions(who,cached=false){
    const computer=who&&person(who)?.computer
    return request('questions',{cached,...(who&&{person:who}),...(computer&&{computer})})
  }
  async function refreshQuestions(s,cached=true) {
    if(!s||s!==session||!desktop||editingOtherView(s)||s.refreshing)return
    s.refreshing=true
    let started=revision(s)
    try{
      const {rows,failed=[],bots=[],recent=[]}=await questions(s.who,cached)
      if(s!==session||editingOtherView(s)||started!==revision(s))return
      const current=s.rows[s.current]
      const previous=new Map(s.rows.map(e=>[token(e.row),e]))
      const next=rows.filter(inScope).map(row=>merge(row,previous.get(token(row))))
      // Do not discard a draft because a source failed this one read.
      for(const old of s.rows){
        const id=old.row.person,p=person(id)
        if(!failed.includes(id)&&!p?.unknown&&!p?.askUnknown&&!p?.offline)continue
        if(!scope(id)||p?.private&&old.row.kind!=='private')continue
        if(!next.some(e=>token(e.row)===token(old.row)))next.push(old)
      }
      const retained=next.findIndex(e=>current&&token(e.row)===token(current.row))
      const replaced=s.rows.some(({row})=>row.kind==='question'&&matches(s,row)&&!next.some(e=>
        token(e.row)===token(row)&&JSON.stringify(e.row.decisions)===JSON.stringify(row.decisions)))
      const focused=dialog.querySelector('.ask-page textarea:focus')
      let caret
      if(focused&&retained>=0){
        const index=[...dialog.querySelectorAll('.ask-page textarea')].indexOf(focused)
        const decision=JSON.stringify(current.row.decisions[index])
        const target=next[retained].row.decisions?.findIndex(d=>JSON.stringify(d)===decision)
        if(target>=0&&next[retained].notes[target]===focused.value)caret={focused,target}
      }
      s.selected=new Set(next.filter(e=>s.selected.has(previous.get(token(e.row)))&&
        e.row.kind==='question'&&!e.row.job&&e.choices===previous.get(token(e.row)).choices))
      // Refresh rebuilds entries, including the folded placeholder. A grant
      // belongs only to that member and never carries over to another card.
      if(s.privacy){
        const placeholder=next.find(e=>e.row.kind==='private'&&token(e.row)===token(s.privacy.placeholder.row))
        if(placeholder)s.privacy.placeholder=placeholder
        else clearPrivate(s)
      }
      s.rows=next
      s.current=retained>=0?retained:current||!previous.size?firstReview(next,s.who):-1
      if(!previous.size&&s.current>=0)s.view='card'
      if(s.current<0)s.view='list'
      s.bots=bots
      s.recent=recent.filter(inScope)
      s.errors=failed.some(scope)
      // Removing the last row also removes its owner from the tracked set.
      s.loaded=started=revision(s)
      if(replaced)s.message=tr('问题已更新，请核对。','Review updated questions.')
      for(const {row} of s.rows)if(row.job)watch(row,row.job)
      draw(false,undefined,false,caret)
    }catch{
      if(s===session){s.errors=true;updateWarning(s)}
    }finally{
      s.refreshing=false
      if(s===session&&started!==revision(s))void refreshQuestions(s)
    }
  }
  async function load(who=session?.who) {
    clearPrivate(session)
    const previous=new Map(session?.rows.map(e=>[token(e.row),e]))
    const s = session = {rows:[],current:-1,message:'',loading:desktop,errors:false,who,view:'list',selected:new Set(),recent:[],bots:[]}
    s.loaded=revision(s)
    if (!desktop) return draw()
    closeEditor?.(dialog)
    dialog.replaceChildren(anchor.tip)
    // A warm reply paints the cards directly, without flashing a loading message.
    const loading=setTimeout(()=>{if(s===session&&s.loading)draw()},250)
    try {
      const {rows,failed=[],bots=[],recent=[]} = await questions(s.who)
      if(s!==session)return
      s.bots=bots
      s.recent=recent.filter(inScope)
      s.rows=rows.filter(inScope).map(row=>merge(row,previous.get(token(row))))
      s.errors=failed.some(scope)
      s.current=firstReview(s.rows,s.who)
      if(s.current>=0)s.view='card'
      for(const {row} of s.rows)if(row.job)watch(row,row.job)
    }catch{s.errors=true}finally{clearTimeout(loading)}
    if(s!==session)return
    s.loading=false
    s.laterCount=totals().laterCount
    draw(true)
    if(s.loaded!==revision(s))void refreshQuestions(s)
  }
  async function chat(row,status){
    const ok=await request('chat',row.kind==='private'?{...address(row),computer:row.computer}:address(row)).catch(()=>false)
    if(!ok&&!await fallback(row.person))status.textContent=tr('暂时无法打开，请在 Orca 里查看','Could not open this chat. Check in Orca.')
  }
  function contact(s,row,actions,status,primary=false){
    const route=person(row.person)?.contact
    const style=primary?'primary':'review-back'
    if(!route||route==='direct'){
      actions.append(button(row.kind==='tool'?tr('查看运行授权','Review permission in Orca'):tr('打开原聊天','Open original chat'),()=>chat(row,status),style))
      return
    }
    if(route==='message'&&row.kind!=='tool')actions.append(button(messageLabel(),()=>{
      s.returnView=s.view
      s.view='message'
      draw(true)
      dialog.querySelector('.bottle-editor textarea')?.focus()
    },style))
  }
  function advance(s,entry){
    if(s!==session || entry.done)return
    const at=s.rows.indexOf(entry)
    if(at<0)return draw()
    entry.done=true
    s.selected.delete(entry)
    if(s.current===at){
      const next=nextReview(s.rows,at,s.who)
      if(next>=0&&s.nextPage?.(s.rows[next]))return
      s.current=next
      s.view=s.current<0?'list':'card'
    }
    s.message=''
    draw(true)
  }
  async function send(s,entry){
    const {row,choices,notes}=entry
    if(s!==session || s.busy || s.sliding || s.rows[s.current]!==entry || row.kind!=='question' || row.job || entry.done)return
    s.busy=true
    entry.error=''
    draw(false,undefined,true)
    const input={...address(row),choices,notes}
    const outcome=await (row.confidential ? request('privateAnswer',{...input,instance:s.privacy.instance}) :
      request('answer',input)).catch(()=>'unknown')
    if(outcome==='accepted')received(row,null,true)
    if(s!==session)return
    s.busy=false
    if(outcome==='accepted'||outcome==='sent'){
      if(row.confidential){
        s.privateDone=row.person
        entry.row={person:row.person,kind:'sent',confidential:true}
        entry.choices=entry.notes=undefined
      }
      return advance(s,entry)
    }
    if(outcome==='invalid')entry.error=tr('请检查每一题的回答和长度。','Check each answer and its length.')
    else if(outcome==='unavailable')entry.error=tr('核对失败，未发送。请重试。','Verification failed. Retry.')
    else {
      // A stale or uncertain answer must not be re-sent. Keep the original draft visible.
      row.kind=outcome==='pending'?'pending':outcome==='changed'?'changed':'unknown'
    }
    draw()
  }
  function showMember(p) {
    if (!p || !member || session?.busy || session?.sliding) return
    close()
    member(p.id)
  }
  function memberLabel(p, name = label(p)) {
    return tr('查看成员卡 · ','View member · ') + name
  }
  function rowButton(p,title,preview,group,action) {
    const line=button('',e=>{
      if (p && member && e.target.closest('.portrait,.review-meta strong')) return showMember(p)
      action()
    },'review-line')
    if(p?.model)line.append(portrait(p.model,36))
    const words=el('span','','review-text'), meta=el('span','','review-meta')
    meta.append(el('strong',label(p)))
    if (p && member) {
      meta.firstChild.title=memberLabel(p)
      if (p.model) line.firstChild.title=memberLabel(p)
    }
    const {count,since}=group
    meta.append(el('em',count?tr(count+' 件',count+(count===1?' item':' items')):tr('已处理','Done'),'ask-amount'))
    if(since){
      const time=el('time',age(since))
      if(count>1)time.title=tr('最久等待 ','Longest wait ')+time.textContent
      meta.append(time)
    }
    words.append(meta)
    if(title)words.append(el('span',title,'ask-subject'))
    if(preview)words.append(el('span',preview,'review-preview'))
    line.append(words)
    return line
  }
  function readOnly(s,body,stats) {
    const waiting=stats.waiting.filter(p=>!s.who||s.who===p.id)
    if(s.who && waiting.length===1){
      const count=waiting[0].asks
      body.append(el('p',tr(count+' 件待确认 · 请到电脑上的 Orca 处理',
        count+' pending · Respond in Orca on your computer.'),'ask-hint'))
      return
    }
    for(const p of waiting) {
      const line=button('',()=>showMember(p),'ask-person')
      line.title=memberLabel(p)
      if(p.model)line.append(portrait(p.model,36))
      const name=el('span'),since=age(p.askSince)
      name.append(el('strong',label(p)),el('small',[tr(p.asks+' 件待确认',p.asks+' pending'),since].filter(Boolean).join(' · ')))
      line.append(name)
      body.append(line)
    }
    if(waiting.length)body.append(el('p',tr('到电脑上的 Orca 处理','Use Orca on your computer to respond.'),'ask-hint'))
    else if(!s.problem)body.append(el('p',tr('没有待确认的事项','Nothing pending'),'confirm-empty'))
  }
  function queue(s,body,foot,status,visible,otherCount,title) {
    const live=visible.filter(e=>!e.row.until),later=visible.filter(e=>e.row.until)
    const batch=button('',()=>more(s,[...s.selected]),'primary')
    const updateBatch=()=>{
      batch.textContent=tr('一起处理','Manage')+' ('+s.selected.size+')'
      batch.disabled=!s.selected.size
    }
    if(s.multi){updateBatch();foot.append(batch)}
    function batchRows(items,wrap){
      for(const entry of items){
        const {row}=entry
        if(row.kind==='private'||row.confidential)continue
        const choice=button('',()=>{
          if(s.selected.has(entry))s.selected.delete(entry)
          else s.selected.add(entry)
          choice.setAttribute('aria-pressed',String(s.selected.has(entry)))
          updateBatch()
        },'review-line ask-choice')
        choice.disabled=handled(entry)||row.kind!=='question'||!!row.job
        choice.setAttribute('aria-pressed',String(s.selected.has(entry)))
        const words=el('span','','review-text')
        words.append(el('span',titleOf(row),'ask-subject'))
        const prompt=row.decisions?.[0]?.question||noteFor(row)
        if(prompt)words.append(el('span',prompt,'review-preview'))
        choice.append(el('i','','review-check'),words)
        wrap.append(choice)
      }
    }
    function renderGroup(group,container) {
      const {items,count}=group
      const current=s.rows[s.current]
      const open=!s.multi&&items.includes(current)
      const first=items.find(e=>!handled(e))||items[0]
      const {row}=first
      const done=!count, hidden=row.kind==='private'
      const wrap=el('article','','ask-item')
      const index=s.rows.indexOf(open?current:first)
      if(s.multi)wrap.classList.add('ask-batch')
      wrap.dataset.index=index
      wrap.dataset.expanded=String(open)
      const preview=!open&&!s.multi&&!hidden&&!row.confidential
      const line=rowButton(person(group.person),preview?titleOf(row):'',
        preview&&!done?(row.decisions?.[0]?.question||noteFor(row)):'',group,()=>pick(s,index))
      line.disabled=!!s.busy||done||s.multi
      if(done){
        line.classList.add('ask-done')
        line.insertAdjacentHTML('beforeend',svg('check'))
      }else if(!s.multi){
        line.setAttribute('aria-expanded',String(open))
        line.insertAdjacentHTML('beforeend',svg('next'))
      }
      wrap.append(line)
      container.append(wrap)
      if(s.multi)return batchRows(items,wrap)
      if(!open||done)return

      const detail=el('div','','ask-detail')
      wrap.append(detail)
      if(s.view==='message'){
        const back=()=>{s.view=s.returnView;draw(true)}
        detail.append(button(tr('‹ 返回','‹ Back'),back,'review-back'),compose(row.person,()=>{
          if(session===s){s.message=tr('已送到聊天','Sent to chat');back()}
        },title.querySelector('.ask-name')||line.querySelector('.review-meta strong')))
        return
      }
      if(s.view==='more'){
        detail.append(button(tr('‹ 返回问题','‹ Back to question'),()=>{s.view='card';draw(true)},'review-back'))
        operations(s,detail,foot)
        return
      }
      if(hidden){
        const p=person(row.person)
        if (!house.reviewComputer || house.reviewComputer !== (p?.computer??p?.host)) {
          detail.append(el('p',tr('在成员所在电脑处理','Review on the member’s computer'),'ask-private'))
          return
        }
        if(window.orca?.browser){
          detail.append(el('p',tr('在 Orca 侧栏处理','Review in the Orca sidebar'),'ask-private'))
          return
        }
        detail.append(el('p',tr('私密事项','Private items'),'ask-private'))
        const launch=button(s.busy?tr('请稍候…','Please wait…'):tr('在这里显示','Show here'),
          e=>readPrivate(s,current,e),'chat-only')
        launch.disabled=!!s.busy
        detail.append(launch)
        if(s.privacy?.allowed&&!s.busy)foot.append(button(tr('更多','More'),()=>more(s,[current]),'more-actions'))
        return
      }

      // The navigation and footer stay outside the moving pages. Only the
      // visible item owns a submit button, shortcuts, a status and a draft.
      const position=items.indexOf(current)
      const heading=el('div','','ask-titlebar')
      const redacted=current.row.confidential&&handled(current)
      heading.append(el('h3',redacted?tr('已处理','Handled'):titleOf(current.row),'ask-heading'))
      detail.append(heading)
      const viewport=el('div','','ask-viewport')
      const page=(pos,actions)=>{
        const entry=items[pos],row=entry.row
        const pane=el('section','','ask-page')
        if(handled(entry)){
          pane.append(el('p',tr('✓  已送到聊天','✓  Sent to chat'),'ask-receipt'))
        }else if(row.kind==='question'&&!row.job){
          question(s,entry,pane,actions)
        }else{
          if(row.decisions?.length)question(s,entry,pane,actions,true)
          const route=person(row.person)?.contact
          const canOpen=!row.confidential&&(!route||route==='direct')
          const note=row.job?jobText(row,row.job):noteFor(row)
          if(note&&!(canOpen&&row.kind==='tool'&&!row.job))pane.append(el('p',note,'confirm-info'))
          if(!row.confidential)contact(s,row,actions,status,true)
        }
        return pane
      }
      foot.classList.add('ask-actions')
      if(canLocate && !handled(current)){
        const locate=button(tr('看看它在哪','Locate'),()=>{
          if(event({type:'locate',id:row.person,area:visibleOffice(dialog)})===false)
            status.textContent=tr('当前范围里找不到这位成员','This member is outside the current view.')
          else anchor.freeze()
        },'ask-locate')
        locate.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="2"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/></svg>')
        foot.append(locate)
      }
      viewport.append(page(position,foot))
      if(current.row.confidential&&!foot.querySelector('.more-actions'))
        foot.prepend(button(tr('更多','More'),()=>more(s,[current]),'more-actions'))
      if(current.error){
        status.classList.add('ask-error')
        status.setAttribute('role','alert')
        status.textContent=current.error
      }
      if(items.length>1){
        viewport.dataset.pages=items.length
        const pager=el('div','','ask-pager')
        const go=bindPages({viewport,index:position,length:items.length,
          makePage:pos=>page(pos,document.createDocumentFragment()),
          blocked:()=>s.busy||session!==s,
          keepFoot(){
            s.sliding=true
            dialog.style.height=dialog.getBoundingClientRect().height+'px'
          },
          finish(){s.sliding=false},
          commit(pos){
            s.current=s.rows.indexOf(items[pos])
            s.message=''
            draw(true,undefined,true)
          }
        })
        const prev=icon('next',tr('上一件','Previous item'),()=>go(position-1))
        const next=icon('next',tr('下一件','Next item'),()=>go(position+1))
        prev.disabled=!!s.busy||!position
        next.disabled=!!s.busy||position===items.length-1
        const dots=el('div','','ask-dots')
        const start=Math.min(Math.max(position-2,0),Math.max(0,items.length-5))
        let mark
        for(let i=start;i<Math.min(start+5,items.length);i++){
          const dot=button('',()=>go(i),'ask-dot')
          dot.disabled=!!s.busy
          dot.setAttribute('aria-label',tr('第 '+(i+1)+' 件','Item '+(i+1)))
          if(i===position){dot.setAttribute('aria-current','page');mark=dot}
          if(handled(items[i]))checkDot(dot)
          dots.append(dot)
        }
        function checkDot(dot){
          dot.classList.add('ask-done')
          dot.setAttribute('aria-label',dot.getAttribute('aria-label')+tr('，已处理',', done'))
          dot.innerHTML=svg('check')
        }
        const progress=el('span',(position+1)+' / '+items.length,'ask-progress')
        progress.setAttribute('aria-live','polite')
        const place=el('div','','ask-place')
        place.append(progress,dots)
        pager.append(prev,place,next)
        heading.append(pager)
        s.step=delta=>go(position+delta)
        s.nextPage=entry=>{
          const target=items.indexOf(entry)
          if(target<0)return false
          checkDot(mark)
          return go(target)
        }
      }
      detail.append(viewport)
    }
    const finished=s.who&&live.length>0&&live.every(handled)
    if(finished){
      const end=el('div','','ask-finished')
      end.append(el('p',tr('这位处理完了','All done for this member'),'confirm-empty'))
      if(otherCount>0)end.append(button(tr('看其他 '+otherCount+' 件','See '+otherCount+' others'),()=>switchTo(s),'review-back'))
      body.append(end)
    }else if(!live.some(e=>!handled(e))&&!s.problem){
      body.append(el('p',live.length?tr('都处理好了','All done'):tr('没有待确认的事项','Nothing pending'),'confirm-empty'))
    }
    if(!finished)for(const group of groupReviews(live))renderGroup(group,body)
    if(later.length){
      const detail=el('details','','review-fold')
      detail.open=!!s.laterOpen
      detail.ontoggle=()=>{if(detail.isConnected)s.laterOpen=detail.open}
      detail.append(el('summary',tr('稍后提醒','Snoozed')+' · '+later.length))
      for(const group of groupReviews(later))renderGroup(group,detail)
      body.append(detail)
    }
    const recent=s.recent.filter(row=>matches(s,row))
    const privateDone=s.privateDone&&(!s.who||s.who===s.privateDone)
    if(recent.length||privateDone){
      const area=el('details','','review-recent')
      area.open=!!s.recentOpen
      area.ontoggle=()=>{if(area.isConnected)s.recentOpen=area.open}
      area.append(el('summary',tr('刚处理完','Recently handled')+' · '+(recent.length+Number(!!privateDone))))
      if(privateDone)area.append(el('div',label(person(s.privateDone))+tr(' · 已处理',' · Handled')))
      for(const row of recent){
        const line=el('div')
        line.append(el('span',who(row)+' · '+titleOf(row)),button(actionNames().reopen,()=>more(s,[draft(row)],'reopen')))
        area.append(line)
      }
      body.append(area)
    }
  }
  function counts(s,stats){
    const groups=groupReviews(s.rows.filter(e=>!e.row.until))
    const loaded=desktop&&!s.loading&&!s.errors
    const p=s.who&&person(s.who)
    const group=groups.find(g=>g.person===s.who)
    const total=loaded&&stats.askCount!=='—'?groups.reduce((sum,g)=>sum+g.count,0):stats.askCount
    const own=(!p||p.unknown||p.offline||p.askUnknown||stats.noData)?'—':loaded?(group?.count??0):p.asks
    return {total,count:s.who?own:stats.askCount,others:Math.max(0,total-own),finished:!!group&&!group.count}
  }
  const allLabel=n=>tr('全部 '+n+' 件','All '+n)
  const countLabel=(s,n)=>s.who&&n!=='—'?tr(n+' 件',String(n)):String(n)
  function draw(move=false,targetIndex,keepHeight=false,caret) {
    const s=session
    if(!s)return
    closeEditor?.(dialog)
    if(s.privacy?.allowed&&(s.multi||!s.rows[s.current]?.row.confidential)&&s.rows.some(e=>e.row.confidential)){
      clearPrivate(s,true)
      targetIndex=s.current
    }
    s.sliding=false
    s.step=s.nextPage=null
    if(!keepHeight)dialog.style.height=''
    const oldScroll=dialog.querySelector('.confirm-body')?.scrollTop||0
    const stats=totals()
    const problem=s.problem=warning(s)
    // Only the current presence snapshot can change the number on the pins,
    // wall and toolbar. A delivery receipt is not an updated item count.
    const {total,count,others,finished}=counts(s,stats)
    const visible=s.rows.filter(e=>matches(s,e.row))
    const head=el('div','','confirm-head'),title=el('h2')
    title.id='confirm-title'; title.tabIndex=-1
    dialog.toggleAttribute('data-person',!!s.who)
    if(s.who){
      const p=person(s.who)
      const link=button('',()=>showMember(p),'ask-profile')
      link.disabled=!p||!!s.busy
      if(p?.model)link.append(portrait(p.model,29))
      const deciding=s.view==='more'&&!s.multi&&['cancel','transfer'].includes(s.ops.action)
      const {name,suffix}=pickerCaption(p)
      const device=deciding ? suffix.trim() : ''
      const full=name+suffix
      link.title=memberLabel(p,full)
      link.append(el('span',device?name:full,'ask-name'))
      if(device)link.append(el('span',device,'ask-device'))
      title.append(link)
    }else title.textContent=tr('待确认','Review')
    title.append(el('span',countLabel(s,count),'ask-count'))
    head.append(title)
    if(s.who&&!finished){
      const all=button(allLabel(total),()=>switchTo(s),'confirm-count')
      all.disabled=!!s.busy
      head.append(all)
    }
    const closeButton=icon('close',tr('关闭','Close'),close)
    const body=el('div','','confirm-body'),foot=el('div','','confirm-foot')
    const status=el('div',s.message,'confirm-note')
    status.setAttribute('role','status')
    dialog.dataset.view='queue'
    const separate=s.view==='more'&&(s.multi||s.ops.action==='reopen')
    if(separate){
      head.append(button(tr('‹ 返回','‹ Back'),()=>{s.view=s.current>=0?'card':'list';draw()},'review-back'))
      operations(s,body,foot)
    }else if(!desktop)readOnly(s,body,stats)
    else if(s.loading)body.append(el('p',tr('正在读取问题…','Loading questions…'),'confirm-empty'))
    else{
      if(s.multi||visible.filter(e=>!e.done&&!e.row.confidential&&e.row.kind==='question'&&!e.row.job).length>1){
        const toggle=button(s.multi?tr('退出多选','Exit'):tr('多选','Select'),()=>{
          s.multi=!s.multi;s.selected.clear();s.view=s.current>=0?'card':'list';draw(!s.multi)
        },'review-select')
        toggle.disabled=!!s.busy
        head.append(toggle)
      }
      queue(s,body,foot,status,visible,others,title)
    }
    head.append(closeButton)
    if(problem)body.append(el('p',problem,'confirm-warning'))
    if(desktop&&s.errors){
      const retry=button(tr('重新读取','Retry'),()=>refreshQuestions(s,false))
      retry.disabled=editingOtherView(s);foot.append(retry)
    }
    if(!foot.childElementCount)foot.hidden=true
    const note=caret&&body.querySelectorAll('.ask-page textarea')[caret.target]
    if(note&&note.parentNode.moveBefore){
      // Keep the connected input and its IME session when adjacent questions
      // change. Bind it to the new entry and submit button.
      const old=[...dialog.children].filter(node=>node!==anchor.tip)
      dialog.append(head,body,status,foot)
      caret.focused.oninput=note.oninput
      note.parentNode.moveBefore(caret.focused,note)
      note.remove()
      old.forEach(node=>node.remove())
    }else dialog.replaceChildren(anchor.tip,head,body,status,foot)
    showJobs()
    body.scrollTop=move && body.querySelector('.confirm-empty') ? 0 : oldScroll
    const active=body.querySelector('[data-index="'+(targetIndex??s.current)+'"]')
    const target=move ? active?.querySelector('legend')||active?.querySelector('.review-line')||title : title
    if(note&&!caret.focused.isConnected){
      note.focus({preventScroll:true})
      note.setSelectionRange(caret.focused.selectionStart,caret.focused.selectionEnd)
    }else if(!note)target.focus({preventScroll:true})
    if(move && active){
      const reveal=()=>{
        if(!active.isConnected)return
        const r=active.getBoundingClientRect(),b=body.getBoundingClientRect()
        if(r.top<b.top||r.bottom>b.bottom)body.scrollTop+=r.top-b.top-3
      }
      reveal()
      requestAnimationFrame(reveal)
    }
  }

  const dateLabel=t=>new Date(t).toLocaleString(tr('zh-CN','en-US'),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
  function history(s,entry,body){
    const details=el('details','','review-history')
    const summary=el('summary',tr('来龙去脉','Background'))
    details.append(summary)
    entry.imageCount??=request('imageCount',address(entry.row)).catch(()=>0)
    entry.imageCount.then(n=>{if(n>0&&summary.isConnected)summary.append(el('span',tr('含 '+n+' 张图',n+' images'),'review-image-count'))})
    const content=el('div')
    details.append(content)
    details.ontoggle=async()=>{
      if(!details.open){content.replaceChildren();return}
      const current=el('div')
      content.replaceChildren(current)
      current.append(el('p',tr('正在读取…','Loading…')))
      const report=await request('history',address(entry.row)).catch(()=>null)
      if(!current.isConnected||!details.open)return
      if(report?.changed){entry.row.kind='changed';s.view='card';return draw(true)}
      current.replaceChildren()
      const notes=[...new Set([entry.row.context,...(report?.notes??[])].filter(Boolean))]
      for(const note of notes)current.append(el('p',note))
      if(!report)current.append(el('p',tr('暂时无法读取，请去原聊天查看。','Unavailable. View the original chat.')))
      else if(!notes.length&&!report.images.length)current.append(el('p',tr('还没有其他说明','No additional notes')))
      if(report?.omitted)current.append(el('p',tr('部分附件请去原聊天查看','Open the original chat for other attachments')))
      const gallery=el('div','','review-images')
      current.append(gallery)
      for(const picture of report?.images??[]){
        if(!current.isConnected)break
        const b=button(tr('读取图片…','Loading…'),()=>{})
        gallery.append(b)
        let image,offset=0,bytes=''
        do{
          image=await request('picture',{...address(entry.row),index:picture.index,offset}).catch(()=>null)
          if(!image?.data||!current.isConnected)break
          bytes+=image.data
          offset=image.next
          if(!offset)image.url='data:image/'+image.type+';base64,'+bytes
        }while(offset>0&&bytes.length<6000000)
        if(!current.isConnected)return
        if(!image?.url){b.textContent=tr('请去原聊天查看图片','Open image in chat');b.onclick=()=>chat(entry.row,current);continue}
        const img=el('img');img.alt=picture.name;img.src=image.url
        b.replaceChildren(img)
        b.onclick=()=>{
          const large=el('dialog','','review-zoom')
          const full=img.cloneNode()
          large.append(full,icon('close',tr('收起图片','Close image'),()=>large.close()))
          large.onclick=()=>large.close();large.onclose=()=>large.remove()
          details.append(large);large.showModal()
        }
      }
    }
    body.append(details)
  }
  dialog.addEventListener('keydown',e=>{
    const s=session,entry=s?.rows[s.current]
    if(!entry||s.busy||s.multi||s.view!=='card'||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.target.closest('textarea,summary,.review-zoom,select,input:not([type=radio],[type=checkbox])'))return
    if(s.step && (e.key==='ArrowLeft'||e.key==='ArrowRight')){
      e.preventDefault()
      if(!e.repeat&&!s.sliding)s.step(e.key==='ArrowRight'?1:-1)
      return
    }
    if(s.sliding||e.target.closest('button'))return
    const key=e.key
    if(/^[1-9]$/.test(key)){
      const input=dialog.querySelectorAll('.ask-page:not([inert]) fieldset input')[Number(key)-1]
      if(input){e.preventDefault();if(!e.repeat){input.click();input.focus()}}
    }else if(key==='Enter'&&!e.repeat&&entry.row.kind==='question'&&!entry.row.job){
      e.preventDefault();dialog.querySelector('.primary')?.click()
    }
  })
  function question(s,entry,body,foot,readonly=false) {
    const {row,choices,notes}=entry
    const submit=button(s.busy?tr('发送中…','Sending…'):tr('就这么定','Confirm'),()=>{
      if(!submit.disabled)void send(s,entry)
    },'primary')
    const update=()=>{submit.disabled=readonly||!!s.busy||!choices.every((selected,i)=>selected.length||notes[i].trim())}
    let shortcut=0
    for(const [i,d] of row.decisions.entries()){
      const field=el('fieldset')
      field.disabled=readonly||!!s.busy
      const legend=el('legend')
      legend.tabIndex=-1
      const cues=[]
      if(row.decisions.length>1)cues.push(tr('第 '+(i+1)+' / '+row.decisions.length+' 题','Question '+(i+1)+' / '+row.decisions.length))
      if(d.multi)cues.push(tr('可多选','Select all that apply'))
      if(cues.length)legend.append(el('small',cues.join(' · ')))
      legend.append(el('span',d.question))
      field.append(legend)
      body.append(field)
      for(const [index,option] of d.replies.entries()){
        const label=el('label','','confirm-option'),input=el('input')
        input.type=d.multi?'checkbox':'radio'
        input.name='reply-'+s.rows.indexOf(entry)+'-'+i
        input.checked=choices[i].includes(index)
        input.onclick=()=>{
          if(!d.multi&&choices[i].includes(index)){
            input.checked=false
            choices[i]=[]
            update()
          }
        }
        input.onchange=()=>{
          choices[i]=[...field.querySelectorAll('input')].flatMap((input,n)=>input.checked?[n]:[])
          update()
        }
        const words=el('span','','ask-words')
        const [lead,explanation]=optionParts(option.label)
        words.append(el('strong',lead))
        if(explanation)words.append(el('span',explanation,'ask-explanation'))
        if(option.detail)words.append(el('small',option.detail))
        label.append(input,words)
        if(option.recommended)label.append(el('em',tr('推荐','Recommended')))
        if(!readonly && ++shortcut<=9)label.append(el('kbd',String(shortcut)))
        field.append(label)
      }
      if(!readonly || notes[i]){
        const note=el('textarea')
        note.rows=1
        note.onfocus=()=>{note.rows=3}
        note.maxLength=1500
        note.autocomplete='off'
        note.spellcheck=false
        if(d.replies.length)note.placeholder=tr('补充或回答','Note or answer')
        note.setAttribute('aria-label',note.placeholder||tr('回答','Answer'))
        note.value=notes[i]
        note.oninput=e=>{notes[i]=e.currentTarget.value;update()}
        field.append(note)
      }
    }
    if(readonly)return
    const extra=button(tr('更多','More'),()=>more(s,[entry]),'more-actions')
    extra.disabled=!!s.busy
    foot.prepend(extra)
    foot.append(submit)
    update()
  }

  function received(row,origin,answer=false){
    const target=event({type:'received',id:row.person,answer})
    if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const box=dialog.open?dialog.getBoundingClientRect():tray.getBoundingClientRect()
    const x=origin ? origin.left+origin.width/2 : innerWidth>800?box.left:box.left+box.width*.65
    const y=origin ? origin.top+origin.height/2 : innerWidth>800?box.top+box.height*.64:box.top
    const letter=el('span','','review-letter')
    letter.setAttribute('aria-hidden','true')
    letter.innerHTML='<svg width="36" height="28" viewBox="0 0 36 28"><rect x="1" y="1" width="34" height="26" rx="4" fill="#fff7e2" stroke="#966e51"/><path d="M2 4l16 12L34 4" stroke="#966e51" fill="none"/><circle cx="18" cy="16" r="4" fill="#087466"/></svg>'
    // A modal dialog is above the body's stacking context. A manual
    // popover keeps the envelope visible without stealing the keyboard.
    if (origin && letter.showPopover) letter.popover='manual'
    document.body.append(letter)
    if (letter.popover==='manual') letter.showPopover()
    const end=target.foot-8
    const pos=(a,b,turn,scale)=>'translate('+a+'px,'+b+'px) rotate('+turn+'deg) scale('+scale+')'
    const flight=letter.animate([{transform:pos(x,y,16,.7)},{transform:pos((x+target.x)*.5,Math.min(y,end)-55,-16,1.08),offset:.4},
      {transform:pos(target.x,end,0,.7),opacity:1,offset:.82},{transform:pos(target.x,end,0,.43),opacity:0}],{duration:680,easing:'ease-out'})
    flight.onfinish=flight.oncancel=()=>letter.remove()
  }
  function more(s,entries,action=''){
    if(s.busy||s.sliding||!entries.length)return
    s.view='more';s.message=''
    s.ops={entries,action,text:'',wait:'',to:'',time:0}
    if(!s.multi&&!action&&entries[0].actionDraft){
      Object.assign(s.ops,entries[0].actionDraft)
      delete entries[0].actionDraft
    }
    draw(true)
  }
  function operations(s,body,foot){
    const op=s.ops,{entries,action}=op,first=entries[0].row
    if(first.confidential||first.kind==='private'){
      body.append(button(tr('关闭事项显示','Stop showing these items'),()=>{
        clearPrivate(s);s.ops=null;s.view='card';draw(true)
      },'review-back'))
      return
    }
    const batch=s.multi,labels=actionNames()
    const group=(name,keys)=>{
      const section=el('section','','review-actions')
      section.append(el('h3',name))
      for(const k of keys)section.append(button(labels[k],()=>{op.action=k;s.message='';draw()}))
      body.append(section)
    }
    const subject=action==='reopen'&&!s.who?who(first)+' · '+titleOf(first):titleOf(first)
    body.append(el('p',batch?tr('已选 '+entries.length+' 件',entries.length+' selected'):subject,'review-subject'))
    if(!action){
      if(!batch){
        history(s,entries[0],body)
        contact(s,first,body,dialog.querySelector('.confirm-note'))
      }
      group(tr('处理','Status'),['cancel','plan','start','wait','done'])
      group(tr('看板提醒','Board reminders'),['later'])
      if(!batch)group(tr('协作','Collaborate'),['transfer','comment'])
      foot.hidden=true
      return
    }
    body.append(el('h3',action==='later'?tr('看板提醒','Board reminder'):labels[action],'review-operation'))
    const submit=button(action==='cancel'?tr('确认取消','Confirm cancellation'):tr('确认','Confirm'),()=>execute(s),'primary')
    const previous=button(tr('‹ 返回更多','‹ All actions'),()=>{op.action='';op.text='';s.message='';draw()},'later')
    if(action!=='reopen')foot.append(previous)
    const check=()=>{
      submit.disabled=!!s.busy||(action==='wait'&&!op.wait.trim())||(action==='comment'&&!op.text.trim())||
        (action==='transfer'&&!op.to)||(action==='later'&&op.time!==-1&&!(op.time>Date.now()))
    }
    if(action==='later'){
      const presets=el('div','','review-times')
      const at=(days,hour)=>{const d=new Date();d.setDate(d.getDate()+days);d.setHours(hour,0,0,0);return +d}
      const options=[[tr('今天晚些','Later today'),Math.max(at(0,18),Date.now()+3600000)],
        [tr('3 小时后','In 3 hours'),Date.now()+10800000],[tr('明天','Tomorrow'),at(1,9)],
        [tr('周一','Monday'),at((8-new Date().getDay())%7||7,9)],[tr('一周后','In one week'),at(7,9)]]
      if(entries.some(e=>e.row.until))options.push([tr('取消稍后提醒','Clear snooze'),-1])
      const custom=el('input')
      custom.type='datetime-local';custom.setAttribute('aria-label',tr('自选时间','Custom time'))
      const selected=el('p')
      const choose=(time,b)=>{
        op.time=time
        for(const n of presets.children)n.setAttribute('aria-pressed',String(n===b))
        if(b)custom.value=''
        selected.hidden=!b||time<=0
        selected.textContent=selected.hidden?'':dateLabel(time)
        check()
      }
      for(const [label,time] of options){
        if(time>0&&time>at(1,0)&&label===options[0][0])continue
        const b=button(label,()=>choose(time,b));presets.append(b)
      }
      custom.oninput=()=>choose(+new Date(custom.value))
      selected.hidden=true
      body.append(presets,custom,selected)
      submit.textContent=tr('保存','Save')
    }else{
      if(action==='wait'){
        const wait=el('input');wait.placeholder=tr('等待事项','Waiting for')
        wait.required=true;wait.setAttribute('aria-label',wait.placeholder)
        wait.maxLength=200;wait.value=op.wait;wait.oninput=()=>{op.wait=wait.value;check()}
        body.append(wait)
      }
      if(action==='transfer'){
        const select=el('select');select.setAttribute('aria-label',tr('转交给谁','Reassign to'))
        select.add(new Option(tr('选择接收人','Select recipient'),''))
        select.add(new Option(tr(house.owner==='你'?'你自己':house.owner+' 自己',house.owner==='你'?'You':house.owner),'owner'))
        const source=person(first.person)
        for(const bot of s.bots)if(bot.id!==first.person&&bot.host===(source?.computer??source?.host))
          select.add(new Option(label(person(bot.id) ?? bot),bot.id))
        select.value=op.to
        select.onchange=()=>{op.to=select.value;check()}
        body.append(select)
      }
      const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.value=op.text
      if(action!=='comment')reason.placeholder=tr('原因（选填）','Optional reason')
      reason.setAttribute('aria-label',reason.placeholder||tr('评论','Comment'))
      reason.oninput=()=>{op.text=reason.value;check()}
      body.append(reason)
      if(action==='comment')submit.textContent=tr('发出评论','Send comment')
    }
    foot.append(submit);check()
  }
  async function execute(s){
    if(s!==session||s.busy)return
    const {entries,action,text,wait,to,time}=s.ops
    s.busy=true
    dialog.querySelectorAll('button,textarea,select,input').forEach(n=>n.disabled=true)
    const comment=action==='comment',later=action==='later'
    const jobs=await Promise.all(entries.map(async entry=>{
      const row=entry.row,addr=address(row)
      try{
        if(later){
          return {row,job:await request('schedule',{...addr,action,time:time===-1?0:time})}
        }
        if(comment){
          const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
          const state=await request('comment',{...addr,nonce,text})
          return {row,job:{state:state==='accepted'||state==='sent'?'commented':state,action}}
        }
        const input={...addr,action,reason:text}
        if(action==='wait')input.wait=wait
        if(action==='transfer')input.to=to
        return {row,job:await request('schedule',input)}
      }catch{
        const failed={state:'unknown',action}
        const job=comment?null:await request('actionStatus',addr).catch(()=>null)
        return {row,job:job?.state&&job.state!=='missing'?job:failed}
      }
    }))
    s.busy=false
    if(s===session){
      s.selected.clear()
      s.multi=false;s.view=s.current>=0?'card':'list'
      if(later){s.current=-1;s.view='list';s.laterOpen=true}
    }
    for(const {row,job} of jobs)watch(row,job)
    if(session===s)draw()
  }
  const tracked=new Map(),tray=el('div','','review-tray')
  tray.setAttribute('role','status')
  function jobText(row,j){
    const action=actionNames()[j.action]||''
    return ({
      queued:action+' · '+tr('等待处理','Queued'),pending:tr('发送中…','Sending…'),
      withdrawn:tr('已撤回，没有发出','Undone. Nothing sent.'),
      accepted:tr('已交给'+who(row),'Sent to '+who(row)),
      sent:tr('已送到聊天','Sent to chat'),
      saved:row.until?tr('稍后提醒 · ','Snoozed · ')+dateLabel(row.until):tr('已取消看板提醒','Snooze cleared'),
      updated:results()[j.action],commented:tr('已交代给'+who(row)+'留评论','Asked '+who(row)+' to comment'),
      changed:tr('这个问题刚刚变了','This question just changed'),
      sending:tr('另一个窗口正在发送','Sending in another window'),
      unknown:tr('结果不明，请核对原聊天。','Delivery uncertain. Check the original chat.'),
      invalid:tr('信息不完整，未发送','Missing information. Not sent.'),
      unavailable:tr('未能核对，没有发出','Could not verify. Nothing sent.'),
    })[j.state]||tr('结果不明，请核对原聊天。','Delivery uncertain. Check the original chat.')
  }
  function jobTitle(row){
    return restricted(row)?tr('待确认','Review'):titleOf(row)
  }
  function showJobs(){
    if(!tracked.size){tray.remove();return}
    const parent=session&&(!session.who||[...tracked.values()].every(({row})=>matches(session,row)))?dialog:document.body
    tray.replaceChildren()
    for(const [key,record] of tracked){
      const {row,job}=record
      const line=el('div'),copy=el('span')
      const message=el('span',jobText(row,job))
      record.subject=el('small',jobTitle(row))
      copy.append(record.subject,message)
      line.append(copy)
      if(job.state==='queued'){
        const undo=button(tr('撤回','Undo'),async()=>{
          undo.disabled=true
          const result=await request('withdraw',address(row)).catch(()=>null)
          if(!result||result.state==='missing'){
            message.textContent=tr('未能确认撤回，正在核实','Checking undo…')
            undo.disabled=false
          }else watch(row,result)
        },'review-undo')
        line.append(undo)
        const tick=()=>{
          const left=Math.max(0,Math.ceil((job.until-Date.now())/1000))
          const text=actionNames()[job.action]+' · '+(left?job.action==='later'?tr(left+' 秒后保存','Saving in '+left+'s'):tr(left+' 秒后发出','Sending in '+left+'s'):tr('核实中…','Checking…'))
          if(message.textContent!==text)message.textContent=text
        }
        record.tick=tick;tick()
      }else{
        if(['unknown','accepted','sent','sending'].includes(job.state)){
          const route=person(row.person)?.contact
          if(!route||route==='direct')line.append(button(tr('看聊天','Chat'),()=>chat(row,message)))
        }
        if(job.state!=='pending')line.append(icon('close',tr('收起提示','Dismiss'),()=>{forget(key);showJobs()}))
      }
      tray.append(line)
    }
    parent.append(tray)
  }
  function forget(key){
    const r=tracked.get(key)
    if(r){clearTimeout(r.timer);clearInterval(r.clock);tracked.delete(key)}
  }
  function watch(row,job){
    const key=token(row),prior=tracked.get(key)
    if(prior&&prior.job.state===job.state&&prior.job.until===job.until&&['queued','pending','accepted'].includes(job.state))return
    forget(key)
    const record={row,job},s=session,entry=s?.rows.find(e=>token(e.row)===key)
    tracked.set(key,record)
    const acts=['queued','pending','accepted'].includes(job.state)
    if(entry){
      if(job.state==='saved'){
        const until=Math.max(entry.row.native||0,job.remindAt||0)
        row.until=entry.row.until=until>Date.now()?until:0
        s.laterOpen=true
      }
      if(acts)entry.row.job=job
      else delete entry.row.job
      if(job.action!=='comment'&&['unknown','sent','sending'].includes(job.state))entry.row.kind=job.state==='unknown'?'unknown':'sent'
    }
    if(job.state==='queued')record.clock=setInterval(()=>record.tick?.(),250)
    if(acts){
      const started=Date.now()
      const poll=async()=>{
        if(tracked.get(key)!==record)return
        const next=await request('actionStatus',address(row)).catch(()=>null)
        if(tracked.get(key)!==record)return
        if(next&&next.state!==job.state&&next.state!=='missing')return watch(row,next)
        if(Date.now()-started>90000){
          if(job.state!=='accepted')watch(row,{...job,state:'unknown'})
          return
        }
        record.timer=setTimeout(poll,job.state==='accepted'?2500:650)
      }
      record.timer=setTimeout(poll,job.state==='queued'?Math.max(100,job.until-Date.now()+40):job.state==='accepted'?1600:500)
    }
    if(job.state==='accepted'){
      if(prior)received(row)
      if(entry)setTimeout(()=>{if(session===s&&s.rows.includes(entry))advance(s,entry)},1020)
    }else if(job.state==='updated'&&s){
      if(['done','cancel','reopen'].includes(job.action)){
        if(s.view==='list'&&!s.who)void load()
        else questions(s.who,true).then(({recent})=>{if(s===session)s.recent=(recent||[]).filter(inScope)}).catch(()=>{})
      }
    }else if(job.state==='changed'&&s&&entry)entry.row.kind='changed'
    if(s&&entry&&s===session&&!s.busy&&s.view!=='more'&&(s.current<0||s.rows[s.current]===entry))draw()
    else showJobs()
    if(!acts&&job.state!=='unknown')record.timer=setTimeout(()=>{if(tracked.get(key)===record){forget(key);showJobs()}},10000)
  }
  return {close,receipt:(id,origin)=>received({person:id},origin),show,follow:anchor.follow,
    refreshQuestions:()=>refreshQuestions(session), get open(){return dialog.open},update(askRevision){
    // Undo stays available after the list closes, but its title may now be private.
    for(const {row,subject} of tracked.values()){
      if(subject&&restricted(row))subject.textContent=jobTitle(row)
    }
    if(!session)return
    if(session.privacy){
      const p=person(session.privacy.placeholder.row.person)
      if(!p?.private||p.offline||p.unknown||p.paused||p.lost||(p.computer??p.host)!==house.reviewComputer)return close()
    }
    if(session.rows.some(e=>restricted(e.row))||session.recent.some(restricted))return load(session.who)
    anchor.refresh()
    const badge=dialog.querySelector('.ask-count')
    const stats=totals(),{laterCount}=stats
    const {count,total}=counts(session,stats)
    if(badge && badge.textContent!==countLabel(session,count))badge.textContent=countLabel(session,count)
    const all=dialog.querySelector('.confirm-count')
    if(all&&all.textContent!==allLabel(total))all.textContent=allLabel(total)
    if(askRevision!==undefined)session.revision=askRevision
    const recovered=session.problem&&!syncNote()&&!session.rows.length
    updateWarning(session)
    if(session.busy || session.loading || stats.noData)return
    const owner=session.who&&person(session.who)
    if(owner?.unknown||owner?.offline||owner?.askUnknown)return
    if(desktop&&(recovered||session.loaded!==revision(session,stats)))return refreshQuestions(session)
    if(desktop&&session.laterCount!==laterCount){
      session.laterCount=laterCount
      if(session.view==='list'&&!session.multi&&session.rows.some(e=>e.row.until)){
        const now=Date.now()
        if(session.rows.some(e=>e.row.until&&e.row.until<=now))return void load()
        if(session.rows.filter(e=>e.row.until).length>session.laterCount)return void load()
      }
    }
    if(!desktop)draw()
  }}
}
