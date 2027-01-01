import { called, house } from './house.mjs'

// Derive relationships in the view. A busy child never changes its parent's activity flag.
export function withHelpers(people){
  const online=p=>!p.unknown&&!p.offline&&!p.paused
  const parents=new Map(people.filter(p=>p.kind==='bot'&&online(p)).map(p=>[p.id,p.host]))
  const counts=new Map()
  for(const p of people){
    if(p.kind!=='agent'||!p.owner||!online(p)||!p.busy||p.finished||!parents.has(p.owner)||parents.get(p.owner)!==p.host)continue
    counts.set(p.owner,(counts.get(p.owner)??0)+1)
  }
  return people.map(p=>({...p,waitingHelpers:!p.busy&&p.kind==='bot'?counts.get(p.id)??0:0}))
}

export function related(people,id){
  const person=people.find(p=>p.id===id)
  if(!person)return []
  return people.filter(p=>p.host===person.host && (person.kind==='bot'?p.owner===id && p.kind==='agent':p.id===person.owner))
}

// Use the same device label on the menu and its return link. Configured
// order keeps duplicate labels distinct even when the roster is reordered.
function distinctLabel(computer) {
  const label = called(computer)
  const same = house.computers.filter(c => called(c.name) === label)
  let source = label
  if (same.length > 1) {
    // A label such as "Studio 1" may already belong to a third device.
    const reserved = new Set(house.computers.map(c => called(c.name)))
    let n = 1
    for (const c of same) {
      while (reserved.has(label + ' ' + n)) n++
      source = label + ' ' + n++
      if (c.name === computer) break
    }
  }

  return source
}

export function deviceLabel(computer, restricted = false) {
  const label = called(computer)
  if (!/[\\/]/.test(label) && !(restricted && label === computer)) return distinctLabel(computer)
  const index = house.computers.findIndex(c => c.name === computer)
  if (index < 0) return 'PC'
  // Count in configured order, skipping both literal and disambiguated captions.
  const used = new Set(house.computers.flatMap(c => [called(c.name), distinctLabel(c.name)]))
  let n = 0
  for (let i = 0; i <= index; i++) {
    do n++
    while (used.has('PC ' + n))
  }
  return 'PC ' + n
}

// Only combine knows whether the device was part of the original name.
export function sourceParts(p, name) {
  const at = p?.sourceAt
  if (p?.kind !== 'bot' || !p.computer || !Number.isInteger(at) || at < 0 || name !== p.name) return
  const suffix = ' ' + p.computer
  if (!name.startsWith(suffix, at)) return
  return { name: name.slice(0, at), number: name.slice(at + suffix.length) }
}

export function menuIdentity(p, _people, name = p.name) {
  if (!p.computer) return { name }
  const source = deviceLabel(p.computer, p.private)
  const parts = sourceParts(p, name)
  const display = parts ? parts.name + parts.number : name
  return {
    name: parts ? display + ' ' + source : name,
    display,
    source: house.showSource && (!p.private || parts) ? source : '',
  }
}

// A single, pointer-transparent path follows visible figures, including camera movement.
export function threadOverlay(lookup,anchor){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.id='helper-thread'
  svg.setAttribute('aria-hidden','true')
  svg.append(path)
  document.querySelector('main').insertBefore(svg,document.querySelector('#pins'))
  let selected='',hover=''
  function draw(){
    const id=hover||selected
    const start=id&&anchor(id)
    let d=''
    if(start){
      const x=start.x,y=(start.y+start.foot)/2
      for(const p of lookup(id)){
        const end=anchor(p.id)
        if(!end)continue
        const tx=end.x,ty=(end.y+end.foot)/2
        d+='M'+x+','+y+' Q'+((x+tx)/2)+','+(Math.min(y,ty)-22)+' '+tx+','+ty
      }
    }
    if(path.getAttribute('d')!==d)path.setAttribute('d',d)
  }
  return {
    hover(id){hover=id;draw()},
    select(id){selected=id;draw()},
    refresh(){if(hover||selected)draw()},
  }
}
