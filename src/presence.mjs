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
  const partial=noData||missing.size>0||activity.length>0
  return {
    noData,missing:[...missing],activity,retrying,uncertain:[...new Set(uncertain)],waiting,busy,
    laterCount:sure.reduce((n,p)=>n+(p.snoozed||0),0),
    busyCount:busy.length||(partial?'—':0),
    askCount:asks||(partial||uncertain.length?'—':0),
  }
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
    residents.set(p.id,p.name+(at.size>1?' '+h.name:'')+n)
    tails.set(p.id,(at.size>1?' '+(h.label||h.name):'')+n)
  }
  return {
    people:rows.flatMap(h=>h.people.map(p=>{
      if(p.kind==='bot'&&residents.has(p.id))return {...p,name:residents.get(p.id)}
      if(p.kind==='agent'&&residents.has(p.owner)&&p.name.endsWith('派的活'))
        return {...p,name:p.name.replace(/派的活$/,'')+tails.get(p.owner)+' 派的活'}
      return p
    })),
    lost:rows.filter(h=>h.lost).map(h=>h.name),
    why:rows.filter(h=>h.lost).map(h=>h.why??'')
  }
}
export const recentSample = at => !!at && Date.now()-at<=15000
