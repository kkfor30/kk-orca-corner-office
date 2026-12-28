// Device choices are keyed by worker-issued IDs. Seating never changes the source
// of a request. Only the display layer translates computers into two floors.
export function distribute(devices) {
  if (devices.length === 2) return [1,2]
  // Keep the first computer downstairs. For every reachable downstairs headcount
  // keep the first subset, then choose the closest split, including empty hosts.
  const total=devices.reduce((sum,d)=>sum+(d.count||0),0)
  const choices=new Map([[devices[0]?.count||0,[0]]])
  for(let i=1;i<devices.length;i++){
    for(const [size,group] of [...choices]){
      const next=size+(devices[i].count||0)
      if(!choices.has(next)) choices.set(next,[...group,i])
    }
  }
  const [,lower]=[...choices].sort(([a],[b])=>Math.abs(total-2*a)-Math.abs(total-2*b))[0]
  return devices.map((d,i)=>d.count ? (lower.includes(i)?1:2) : i%2+1)
}

export function splitMode(devices,prefs) {
  return devices.length>1 && (prefs.mode ? prefs.mode==='split' : true)
}

export function seats(devices,prefs,people,cast={}) {
  const active=devices.filter(d=>d.enabled)
  for(const d of active) d.count=people.filter(p=>p.kind==='bot' && p.host===d.name).length
  const split=splitMode(active,prefs)
  const floors=new Map(prefs.floors)
  if(split){
    const auto=distribute(active)
    active.forEach((d,i)=>{
      if(!floors.has(d.id))floors.set(d.id,(!prefs.auto && d.defaultFloor)||auto[i])
      d.floor=floors.get(d.id)
    })
    prefs.floors=[...floors]
  }
  const bots=people.filter(p=>p.kind==='bot').map(p=>p.id)
  if(!split) {
    const order=new Map(prefs.order)
    const load=[0,0]
    for(const id of bots) {
      if(!prefs.edited&&!order.has(id)&&[1,2].includes(cast?.[id]?.[1]))order.set(id,cast[id][1])
      if(order.has(id))load[order.get(id)-1]++
    }
    for(const id of bots.toSorted()) if(!order.has(id)){
      const floor=load[0]<=load[1]?1:2
      order.set(id,floor)
      load[floor-1]++
    }
    prefs.order=[...order].filter(([id])=>bots.includes(id))
  }
  return {
    split, changed:!!prefs.edited, undo:!split && !!prefs.undo,
    devices:devices.map(({id,name,label,local,enabled,count,state,floor,deck})=>({
      id,label,local,enabled,state,count,...(enabled?{name,deck,floor:split?floor:0}:{})
    })),
    order:split?[]:prefs.order,
    revision:prefs.revision||0,
  }
}

export function arrangeSeats(devices,prefs,people,action) {
  const active=devices.filter(d=>d.enabled)
  if(action.mode==='mix'||action.mode==='split'){
    if(active.length<2)return false
    prefs.mode=action.mode
    if(action.mode==='mix' && !prefs.order) prefs.order=[]
  }else if(action.shuffle===true && !splitMode(active,prefs)){
    const ids=people.filter(p=>p.kind==='bot').map(p=>p.id)
    if(ids.length<2)return false
    for(let i=ids.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[ids[i],ids[j]]=[ids[j],ids[i]]
    }
    const before=new Map(prefs.order)
    if(ids.every((id,i)=>before.get(id)===1+i%2)) [ids[0],ids[1]]=[ids[1],ids[0]]
    prefs.order=ids.map((id,i)=>[id,1+i%2])
    prefs.undo=[...before]
    prefs.revision=(prefs.revision||0)+1
  }else if(action.undo===true && prefs.undo && !splitMode(active,prefs)){
    prefs.order=prefs.undo
    delete prefs.undo
    prefs.revision=(prefs.revision||0)+1
  }else if([1,2].includes(action.floor)&&splitMode(active,prefs)&&active.some(d=>d.id===action.id)){
    prefs.floors=[...new Map(prefs.floors).set(action.id,action.floor)]
    prefs.manual=true
    prefs.mode='split'
  }else return false
  prefs.edited=true
  return true
}
