// Coordinates are CSS pixels relative to the viewport. The stage supplies the
// same projected rectangles it already uses for faces, labels and wall screens.
const edge=12, gap=16, pointer=12
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))

export function reviewPosition(target,card,screen,previous){
  const {width:w,height:h}=screen
  const left=clamp(target.left,0,w),right=clamp(target.right,0,w)
  const top=clamp(target.top,0,h),bottom=clamp(target.bottom,0,h)
  const cx=clamp(target.x??(left+right)/2,0,w),cy=clamp(target.y??(top+bottom)/2,0,h)
  const room={left:w-right-gap-edge,right:left-gap-edge,top:h-bottom-gap-edge,bottom:top-gap-edge}
  // Arrow names refer to the card's edge. Stay on that side while it fits,
  // even when the person crosses the centre or a longer page slides into view.
  const old=previous?.arrow
  const side=room.left>=room.right?'left':'right'
  let arrow
  if(target.bar)arrow='top'
  else if((old==='left'||old==='right')&&room[old]>=card.width)arrow=old
  else if(room[side]>=card.width+(old==='top'||old==='bottom'?20:0))arrow=side
  else{
    arrow=room.top>=room.bottom?'top':'bottom'
    if((old==='top'||old==='bottom')&&room[old]>=room[arrow]-42)arrow=old
  }
  const across=arrow==='left'||arrow==='right'
  // A long all-members list must leave the controls along the top reachable.
  const ceiling=across&&h>360?56:edge+(arrow==='top'?pointer:0)
  const floor=h-edge-(arrow==='bottom'?pointer:0)
  let limit=floor-ceiling
  if(!across){
    // On a narrow landscape view the body can scroll above/below the target.
    // Keep a stable height through short movements instead of resizing every tick.
    const available=Math.floor(room[arrow])
    limit=target.bar?available:Math.floor(available/40)*40
    if(!target.bar&&old===arrow&&previous.limit<=available&&available-previous.limit<56)limit=previous.limit
    limit=clamp(limit,Math.min(150,floor-ceiling),floor-ceiling)
  }
  const height=Math.min(limit,card.height)
  const x=clamp(arrow==='left'?right+gap:arrow==='right'?left-gap-card.width:cx-card.width/2,
    edge+(arrow==='left'?pointer:0),Math.floor(w-edge-card.width-(arrow==='right'?pointer:0)))
  const y=clamp(arrow==='top'?bottom+gap:arrow==='bottom'?top-gap-height:cy-height/2,
    ceiling,Math.floor(floor-height))
  const tip=across?clamp(cy-y,23,height-23):clamp(cx-x,23,card.width-23)
  return {x:Math.round(x),y:Math.round(y),arrow,tip:Math.round(tip),limit}
}

export function reviewAnchor(dialog,project){
  const tip=document.createElement('i')
  tip.className='ask-tip'
  tip.setAttribute('aria-hidden','true')
  let source,screen,card,target,last,frame,frozen
  const vv=window.visualViewport
  const resize=new ResizeObserver(([entry])=>{
    const size=entry.borderBoxSize[0]
    card={width:size.inlineSize,height:size.blockSize}
    place()
  })
  function place(){
    if(!source||screen.width<560||!card?.height)return
    if(frozen){
      const limit=Math.min(frozen.limit,Math.max(0,screen.height-2*edge))
      const x=clamp(frozen.x,edge,Math.floor(screen.width-edge-card.width))
      const y=clamp(frozen.y,edge,Math.floor(screen.height-edge-Math.min(card.height,limit)))
      dialog.style.maxHeight=limit+'px'
      dialog.style.transform='translate3d('+x+'px,'+y+'px,0)'
      return
    }
    const near=source.scene?project(source.id):target
    if(!near&&last)return
    const box=reviewPosition(near??{left:screen.width-60,right:screen.width,top:12,bottom:44,bar:true},card,screen,last)
    if(last?.limit!==box.limit)dialog.style.maxHeight=box.limit+'px'
    if(last?.arrow!==box.arrow)dialog.dataset.arrow=box.arrow
    if(last?.x!==box.x||last?.y!==box.y)
      dialog.style.transform='translate3d('+box.x+'px,'+box.y+'px,0)'
    if(last?.tip!==box.tip||last?.arrow!==box.arrow){
      const side=box.arrow==='left'||box.arrow==='right'
      tip.style.transform='translate3d('+(side?0:box.tip)+'px,'+(side?box.tip:0)+'px,0) rotate(45deg)'
    }
    last=box
  }
  function freeze(){
    // Locate framed the person around this exact card. Only viewport constraints may move it.
    if(!last||frozen)return
    frozen=last
    delete dialog.dataset.arrow
  }
  function refresh(){
    if(!source)return
    screen={width:Math.floor(vv?.width??innerWidth),height:Math.floor(vv?.height??innerHeight)}
    const dock=screen.width<560
    dialog.toggleAttribute('data-bottom',dock)
    if(dock){
      last=null
      dialog.style.transform=dialog.style.maxHeight=''
      delete dialog.dataset.arrow
      return
    }
    if(!frozen&&!source.scene){
      const node=source.element()
      if(node){
        const r=node.getBoundingClientRect(),dx=vv?.offsetLeft||0,dy=vv?.offsetTop||0
        target={left:r.left-dx,top:r.top-dy,right:r.right-dx,bottom:r.bottom-dy,bar:source.bar}
      }
    }
    place()
  }
  function scroll(e){
    if(!source||source.scene||dialog.contains(e.target)||frame)return
    frame=requestAnimationFrame(()=>{frame=0;refresh()})
  }
  function show(id,origin){
    if(!source){
      resize.observe(dialog)
      window.addEventListener('resize',refresh)
      window.addEventListener('scroll',scroll,true)
      vv?.addEventListener('resize',refresh)
      vv?.addEventListener('scroll',refresh)
    }
    source=origin==='bar'?{bar:true,element:()=>document.querySelector('[data-zone=asks]')}:
      project?{id,scene:true}:{element:()=>id?document.querySelector('[data-member="'+CSS.escape(id)+'"]')?.closest('.pb-item'):
        document.querySelector('.pb-pending')}
    target=last=frozen=null
    // Set the height cap before observing the first content-sized box.
    card??={width:dialog.offsetWidth,height:1}
    refresh()
  }
  function close(){
    resize.disconnect()
    window.removeEventListener('resize',refresh)
    window.removeEventListener('scroll',scroll,true)
    vv?.removeEventListener('resize',refresh)
    vv?.removeEventListener('scroll',refresh)
    cancelAnimationFrame(frame)
    frame=0
    source=target=last=card=frozen=null
    dialog.style.transform=dialog.style.maxHeight=dialog.style.height=''
    delete dialog.dataset.arrow
  }
  return {tip,show,close,refresh,freeze,follow(){if(source?.scene&&!frozen)place()}}
}
