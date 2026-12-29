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

// A single, pointer-transparent path follows visible figures, including camera movement.
export function threadOverlay(lookup,anchor){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.id='helper-thread'
  svg.setAttribute('aria-hidden','true')
  svg.append(path)
  document.querySelector('main').insertBefore(svg,document.querySelector('#pins'))
  let frame,selected='',hover=''
  function draw(){
    cancelAnimationFrame(frame)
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
    if(id&&d)frame=requestAnimationFrame(draw)
  }
  return {
    hover(id){hover=id;draw()},
    select(id){selected=id;draw()},
    refresh(){if(hover||selected)draw()},
  }
}
