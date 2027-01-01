// Normalize the same two independent status feeds in the desktop worker and the browser.
// Device loss is confirmed by the relay. A failed read of the entire
// status service only tells us that we no longer know current activity.
export function unknown(p){
  return {...p,busy:false,asks:0,finished:false,failed:false,tool:'',activity:'',task:'',unknown:true,canOpen:false,link:''}
}
export function offline(people){
  return people.filter(p=>p.kind==='bot').map(p=>({...p,busy:false,asks:0,task:'',tool:'',activity:'',offline:true,paused:true,canOpen:false,link:''}))
}
// An incomplete reading never proves a zero. Keep known work visible if one computer drops out.
export function tally(people, snapshot={}, district='all'){
  const here=host=>district==='all'||(district.startsWith('at:') ? district.slice(3)===host : district===host)
  const source=p=>p.computer??p.host, site=people.filter(p=>here(p.host))
  const missing=new Set([...(snapshot.lost??[]),...(snapshot.unknownHosts??[])].filter(h=>here(h)||site.some(p=>source(p)===h)))
  for(const p of site)if(p.offline)missing.add(source(p))
  const present=snapshot.unavailable?[]:site.filter(p=>!missing.has(source(p)))
  const activity=[...new Set(present.filter(p=>p.unknown).map(source))]
  const sure=present.filter(p=>!p.unknown)
  const retrying=[...missing].filter(h=>snapshot.unknownHosts?.includes(h) ||
    snapshot.why?.[snapshot.lost?.indexOf(h)]==='slow')
  const noData=!!snapshot.unavailable||(!sure.length&&(missing.size>0||!Array.isArray(snapshot.people)))
  const waiting=sure.filter(p=>p.asks>0).sort((a,b)=>b.asks-a.asks)
  const busy=sure.filter(p=>p.busy)
  const asks=waiting.reduce((n,p)=>n+p.asks,0)
  const uncertain=sure.filter(p=>p.askUnknown).map(source)
  const stale=[...new Set(sure.filter(p=>p.askStale).map(source))]
  const partial=noData||missing.size>0||activity.length>0
  return {
    noData,missing:[...missing],activity,retrying,stale,uncertain:[...new Set(uncertain)],waiting,busy,
    askRevision:JSON.stringify(waiting.filter(p=>p.askRevision).map(p=>JSON.stringify([p.computer,p.id,p.askRevision])).sort()),
    laterCount:sure.reduce((n,p)=>n+(p.snoozed||0),0),
    busyCount:busy.length||(partial?'—':0),
    askCount:asks||(partial||uncertain.length?'—':0),
  }
}
// Recheck against this snapshot. An old permission cannot outlive a change of owner.
export function protectedMember(p, roster, privateBot) {
  if (privateBot(p) || p.unresolved) return true
  if (p.kind !== 'agent' || !p.owner) return false
  const owner=roster.find(b=>b.kind==='bot' && b.host===p.host && b.id===p.owner)
  return !owner || owner.unknown || owner.offline || privateBot(owner)
}

export const memberKey = ({computer,host,id}) => JSON.stringify([computer??host,id])
// A second computer may arrive after a member already has an open editor.
// Use the same address from the first frame. The fixed single-PC preview
// keeps its original keys (including its local wardrobe and seating).
export function memberRoutes(call) {
  const routes = new Map(), first = new Map()
  let single = false
  function key(id, computer) {
    if (!id || single) return id
    if (!computer) return first.get(id) || id
    return memberKey({ id, computer })
  }
  function roster(people, fixedSingle = false) {
    single = fixedSingle
    routes.clear()
    return people.map(p => {
      const computer = p.computer ?? p.host
      const id = key(p.id, computer)
      if (!first.has(p.id)) first.set(p.id, id)
      else if (first.get(p.id) !== id) first.set(p.id, null)
      routes.set(id, { id:p.id, computer })
      return { ...p, id, sourceId:p.id, owner:key(p.owner, computer) }
    })
  }
  // Headers from the local message reader belong to that device, even
  // when another computer is the only one still showing a namesake.
  function events(rows, devices) {
    const local = devices?.find(d => d.local && d.enabled)?.name
    return rows.filter(Boolean).map(e => {
      const computer = local ?? e.computer
      return { ...e, from:key(e.from, computer), to:key(e.to, computer) }
    })
  }
  function resolve(id, computer) {
    const route = routes.get(id) ?? routes.get(first.get(id))
    if (!route || computer !== undefined && computer !== route.computer) throw Error('Recipient changed')
    return route
  }
  async function request(name, input) {
    if (name === 'open') input = { ...resolve(input.id, input.computer) }
    if (['bottleContext','bottleSend','bottleOpen','assign'].includes(name)) {
      const field = name === 'assign' ? 'computer' : 'host'
      const route = resolve(input.id, input[field])
      input = { ...input, id: route.id, [field]: route.computer }
    }
    if (input?.person && (name === 'questions' || name === 'privateAccess')) {
      const source = resolve(input.person, input.computer)
      input = { ...input, person:source.id, computer:source.computer }
    }
    if (name === 'schedule' && input.action === 'transfer' && input.to !== 'owner') {
      const recipient = routes.get(input.to) ?? routes.get(first.get(input.to))
      // Item IDs consist of the source name and the final colon + number.
      if (!recipient || recipient.id === 'owner' || input.id.slice(0,input.id.lastIndexOf(':')) !== recipient.computer)
        return { state:'invalid' }
      input = { ...input, to:recipient.id }
    }
    const result = await call(name, input)
    if (name === 'roll') return result.map(row => ({ ...row, id: key(row.id, row.computer) }))
    if (name === 'bottles' && result) {
      const map = rows => rows.map(row => ({ ...row, id: key(row.id, row.host) }))
      if (Array.isArray(result)) return map(result)
      if (result.rows) return { ...result, rows: map(result.rows) }
    }
    if (name === 'questions' || name === 'privateAccess' && result?.rows) {
      const map = rows => rows?.map(row => ({ ...row, person:key(row.person, row.computer ?? (name === 'privateAccess' ? input.computer : undefined)) }))
      const bots = result.bots?.map(p => ({ ...p, id:key(p.id, p.host) }))
      const failed = result.failed?.flatMap(p => typeof p === 'string'
        ? [...routes].filter(([,r]) => r.id === p).map(([id]) => id)
        : [key(p.id, p.computer)])
      return { ...result, rows:map(result.rows), recent:map(result.recent), bots, failed }
    }
    return result
  }
  return { roster, request, events }
}
export function combine(rows){
  // Namesakes get their computer added. Two on one computer are counted, in an order that stays.
  const same=new Map()
  for(const h of rows)for(const p of h.people)if(p.kind==='bot'){
    if(!same.has(p.name))same.set(p.name,new Map())
    const at=same.get(p.name)
    at.set(h,[...at.get(h)??[],p.id])
  }
  const residents=new Map(),tails=new Map()
  for(const h of rows)for(const p of h.people)if(p.kind==='bot'){
    const at=same.get(p.name),here=at.get(h)
    if(at.size<2&&here.length<2)continue
    const n=here.length>1?' '+([...here].sort().indexOf(p.id)+1):''
    residents.set(memberKey({computer:h.name,id:p.id}),{
      name:p.name+(at.size>1?' '+h.name:'')+n,
      ...(at.size>1 && {sourceAt:p.name.length}),
    })
    tails.set(memberKey({computer:h.name,id:p.id}),(at.size>1?' '+(h.label||h.name):'')+n)
  }
  return {
    people:rows.flatMap(h=>h.people.map(p=>{
      const key=memberKey({computer:h.name,id:p.kind==='agent'?p.owner:p.id})
      p={...p,computer:h.name}
      if(p.kind==='bot'&&residents.has(key))return {...p,...residents.get(key)}
      if(p.kind==='agent'&&tails.has(key)&&p.name.endsWith('派的活'))
        return {...p,name:p.name.replace(/派的活$/,'')+tails.get(key)+' 派的活'}
      return p
    })),
    lost:rows.filter(h=>h.lost).map(h=>h.name),
    why:rows.filter(h=>h.lost).map(h=>h.why??'')
  }
}
export const recentSample = at => !!at && Date.now()-at<=15000
export function clientFeeds(computers){
  const rows=computers.map(({name,label})=>({name,label,people:[],lost:false,events:[],mail:false}))
  return async function fetchTeam(){
    let unreachable=0
    await Promise.all(rows.map(async row=>{
      try{
        const res=await fetch('/api/'+row.name+'.json',{cache:'no-store',signal:AbortSignal.timeout(5500)})
        if(!res.ok)throw Error('waiting for first snapshot')
        const data=await res.json()
        if(data.host!==row.name||!Array.isArray(data.people))throw Error('invalid snapshot')
        const age=Date.parse(res.headers.get('date'))-Date.parse(res.headers.get('last-modified'))
        row.people=data.people.map(p=>({...p,canOpen:false,link:''}))
        row.unknown=false
        row.lost=!Number.isFinite(age)||age>36000||!!data.lost
        row.at=row.lost?0:Date.now()
        if(row.lost)row.people=offline(row.people)
        row.mail=!row.lost&&data.eventsAvailable===true&&Array.isArray(data.events)
        row.events=row.mail?data.events:[]
      }catch{
        // A transport failure cannot confirm that the upstream computer went offline.
        if(recentSample(row.at))return
        unreachable++
        row.unknown=true
        row.people=row.people.map(unknown)
        row.lost=false
        row.mail=false;row.events=[]
      }
    }))
    const result=combine(rows)
    result.unknownHosts=rows.filter(r=>r.unknown).map(r=>r.name)
    // Both computers may report the same message. Only people on show can take part.
    const present=new Set(result.people.filter(p=>!p.unknown&&!p.offline&&!p.paused).map(p=>p.id)),once=new Map()
    for(const row of rows){
      const here=new Set(row.people.map(p=>p.id))
      for(const e of row.events){
        if(!e||!present.has(e.from)||!present.has(e.to)||e.from===e.to)continue
        // Cross-computer reports still need uniquely identifiable endpoints.
        const computer=here.has(e.from)&&here.has(e.to)?row.name:undefined
        once.set(e.id,{...e,computer})
      }
    }
    result.eventsAvailable=rows.some(r=>r.mail)
    result.events=[...once.values()].sort((a,b)=>a.at-b.at)
    if(unreachable===rows.length)result.unavailable=true
    return result
  }
}
