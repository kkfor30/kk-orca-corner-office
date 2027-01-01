import {createHash} from 'node:crypto'
import {orca} from './cli.mjs'
import {arrangeSeats,seats} from '../src/seat-plan.mjs'

const key=env=>createHash('sha256').update(env).digest('hex').slice(0,20)
const same=(c,row)=>c.env===row.id || c.env.toLowerCase()===row.name.toLowerCase()
export async function paired(call=orca) {
  const {environments}=await call(['environment','list'],{timeout:4000})
  return environments.filter(r=>r.pairedDeviceId && r.id && r.name && !r.id.startsWith('-'))
}
export async function probe(env,call=orca) {
  try {
    const {runtime}=await call(['status','--environment',env],{timeout:4300})
    const [major,minor,patch]=String(runtime.appVersion).split('.').map(Number)
    if(major===1 && (minor<4 || minor===4 && patch<315))return 'old'
    return runtime.reachable ? 'online':'offline'
  } catch {return 'offline'}
}

// Environment selectors come only from the trusted settings or Orca. The frame
// receives opaque keys and display fields, never routes or pairing metadata.
export function seatingDesk(house,storage,discover,check=probe) {
  const devices=house.computers.map(c=>({...c,id:key(c.env),local:c.env==='local',
    enabled:true,defaultFloor:c.floor,configured:true}))
  if(!devices.some(c=>c.local))devices.push({id:key('local'),env:'local',name:'local',local:true,enabled:false})
  let prefs={},last='',error=false,writing=Promise.resolve()
  const active=()=>devices.filter(d=>d.enabled)
  const sources=()=>active().map(({name,label,only,env})=>({name,label:label||name,only:only?new RegExp(only,'i'):null,env}))
  const headers=()=>prefs.headers??!!house.messageHeaders
  async function scan(probing){
    if(!discover)return
    let rows
    try{rows=await discover();error=false}catch{error=true;return}
    const taken=new Set()
    for(const row of rows){
      if(devices.some(d=>d.configured && same(d,row)))taken.add(row.installationId||row.id)
    }
    for(const row of rows){
      if(taken.has(row.installationId||row.id)||devices.some(c=>same(c,row)))continue
      taken.add(row.installationId||row.id)
      const name=row.name.trim().slice(0,40)||'PC'
      let label=name,n=1
      while(devices.some(c=>c.name===label))label=name+' '+(++n)
      devices.push({id:key(row.id),env:row.id,name:label,label,enabled:false})
    }
    for(let i=devices.length-1;i>=0;i--){
      const d=devices[i]
      if(!d.configured&&!d.local&&!d.enabled&&!rows.some(r=>same(d,r)))devices.splice(i,1)
    }
    if(probing)await Promise.all(devices.filter(d=>!d.local||!d.enabled).map(async d=>{
      d.state=await check(d.env)
    }))
  }
  const ready=(async()=>{
    prefs=(await storage.get('seating.1').catch(()=>null))||{}
    if(prefs.enabled?.length){
      if(prefs.enabled.some(id=>!devices.some(d=>d.id===id)))await scan(false)
      if(devices.some(d=>prefs.enabled.includes(d.id)))for(const d of devices)d.enabled=prefs.enabled.includes(d.id)
    }
    last=JSON.stringify(prefs)
  })()
  function save(){
    const text=JSON.stringify(prefs)
    if(last!==text){
      last=text
      writing=writing.catch(()=>{}).then(()=>storage.set('seating.1',JSON.parse(text))).catch(e=>{last='';throw e})
    }
    return writing
  }
  function view(data,cast){
    // Never persist temporary floors or counts while PCs are still connecting.
    const rows=data.pendingSources?structuredClone(devices):devices
    for(const d of rows)if(d.enabled&&d.state!=='old'){
      d.state=data.unknownHosts?.includes(d.name)?'joining':data.lost.includes(d.name)?'offline':'online'
    }
    // Missing members on a cold, disconnected source have not left the office.
    const incomplete=data.pendingSources||data.lost.length||data.unknownHosts?.length
    const state=seats(rows,incomplete?structuredClone(prefs):prefs,data.people,cast)
    for(const d of state.devices)if(d.state==='joining'||d.state==='offline'&&d.count===0)d.count=null
    return {...state,headers:headers(),error,offer:!house.fixedRoles&&!headers()&&!prefs.seen&&
      data.people.filter(p=>p.kind==='bot'&&!p.private).length>=2}
  }
  async function change(a,data){
    if(a.discover===true){await scan(true);return}
    const d=devices.find(c=>c.id===a.id)
    if(a.reset===true){
      prefs={seen:prefs.seen}
      for(const c of devices)c.enabled=!!c.configured
    }else if(typeof a.headers==='boolean'){
      prefs.headers=a.headers
      prefs.edited=prefs.seen=true
    }else if(a.dismiss===true)prefs.seen=true
    else if(d && typeof a.enabled==='boolean'){
      if(d.enabled===a.enabled || a.enabled && d.state==='old'||!a.enabled && active().length===1)throw Error('Unavailable computer')
      d.enabled=a.enabled
      prefs.enabled=active().map(c=>c.id)
      prefs.edited=true
      delete prefs.undo
      if(d.enabled&&!prefs.manual){prefs.auto=true;delete prefs.floors}
    }else if(!arrangeSeats(devices,prefs,data.people,a))throw Error('Invalid seating')
  }
  return {ready,view,change,save,sources,headers}
}
