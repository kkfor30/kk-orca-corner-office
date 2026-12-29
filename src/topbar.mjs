// Both views use the same device filters and activity counts. Never import the 3D scene here.
import { decks } from './house.mjs'
export const zone = key => 'at:' + key
const zones = new Map()
export function updateDistricts({all,stats,district,focusState,tr,el,button,choose}) {
  const nav=document.querySelector('#districts')
  let status=document.querySelector('#task-states')
  if(!status){
    status=el('nav')
    status.id='task-states'
    nav.after(status)
  }
  const {busyCount:busy,askCount:needs,laterCount}=stats
  const hostCount=host=>all.filter(p=>p.host===host).length||'—'
  const choices=[
    ['all',tr('全部','All'),all.length||'—',tr('查看全部设备','All devices')],
    ...decks.map(d=>[zone(d.id),d.short,hostCount(d.id),tr(d.zh,d.en)]),
    ['busy',tr('工作中','Busy'),busy,tr('只看正在工作的成员','Show active members')],
    ['asks',tr('待确认','Review'),needs,tr('打开待确认事项','Review pending items')],
  ]
  nav.setAttribute('aria-label',tr('查看范围','Devices'))
  status.setAttribute('aria-label',tr('工作状态','Activity'))
  for(const [key,node] of zones)if(!choices.some(([id])=>id===key)){node.remove();zones.delete(key)}
  for(const [key,name,count,hint] of choices){
    const group=key==='busy'||key==='asks'?status:nav
    let btn=zones.get(key)
    if(!btn){
      btn=button('',()=>choose(key))
      zones.set(key,btn)
      btn.dataset.zone=key.replace(/^at:/,'')
      btn.append(el('span'),el('b'))
      group.append(btn)
    }
    if(group===nav && nav.children[choices.findIndex(([id])=>id===key)]!==btn)group.append(btn)
    if(key==='asks')btn.classList.toggle('waiting',needs>0)
    btn.firstChild.textContent=name
    btn.lastChild.textContent=count
    if(key==='asks'&&laterCount){
      const later=el('small',tr('另有 '+laterCount+' 件稍后',laterCount+' later'),'later-count')
      btn.lastChild.append(later)
    }
    btn.title=hint+' · '+count+(key==='asks'&&laterCount?' · '+btn.querySelector('small').textContent:'')
    btn.setAttribute('aria-label',(key.startsWith('at:')?hint:name)+' '+count+(key==='asks'&&laterCount?' · '+btn.querySelector('small').textContent:''))
    if(key==='asks')btn.setAttribute('aria-haspopup','dialog')
    else btn.setAttribute('aria-pressed',key===district||key===focusState)
  }
}
