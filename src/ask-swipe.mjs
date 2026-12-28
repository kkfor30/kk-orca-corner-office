// Drag just the active card. Neighbours are created on demand, inert, and
// discarded after the turn. Neither the list nor the scene handles a swipe.
export function bindPages({viewport, index, length, makePage, commit, blocked, keepFoot, finish}) {
  const page = viewport.firstElementChild
  const gap=14
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let drag, wheelTimer, dx=0, wheel=0, adjacent, to, frozen=false
  const clean=()=>{
    adjacent?.remove()
    adjacent=to=null
    page.style.transform=''
    viewport.style.height=''
    wheel=dx=0
    clearTimeout(wheelTimer)
  }
  function move(offset,target) {
    const width=viewport.clientWidth
    if(!width)return
    if(!dx) keepFoot()
    if(to!==target) {
      adjacent?.remove()
      to=target
      adjacent=null
      if(to>=0 && to<length && to!==index){
        adjacent=makePage(to)
        adjacent.inert=true
        adjacent.classList.add('ask-neighbor')
        adjacent.setAttribute('aria-hidden','true')
        viewport.append(adjacent)
      }
    }
    // At either end a longer pull meets progressively stronger resistance.
    dx=adjacent ? Math.max(-width,Math.min(width,offset)) : offset/(3+Math.abs(offset)/40)
    page.style.transform='translateX('+dx+'px)'
    if(adjacent){
      adjacent.style.transform='translateX('+(dx+Math.sign(to-index)*(width+gap))+'px)'
      viewport.style.height=(page.offsetHeight+(adjacent.offsetHeight-page.offsetHeight)*Math.abs(dx)/width)+'px'
    }else viewport.style.height=''
  }
  function settle(change) {
    clearTimeout(wheelTimer)
    wheel=0
    if(!viewport.isConnected || frozen)return
    frozen=true
    const step=adjacent ? Math.sign(to-index) : 0
    const accepted=change && !!adjacent
    const target=accepted?to:index
    const width=viewport.clientWidth
    const end=accepted?-step*(width+gap):0
    const options={duration:reduced?0:accepted?190:220,easing:'cubic-bezier(.2,.7,.16,1)'}
    const slide=(node,offset)=>node.animate([{transform:node.style.transform||'none'},
      {transform:'translateX('+offset+'px)'}],options)
    const animation=slide(page,end)
    if(adjacent){
      slide(adjacent,end+step*(width+gap))
      viewport.animate([{height:viewport.offsetHeight+'px'},{height:(accepted?adjacent:page).offsetHeight+'px'}],options)
    }
    animation.onfinish=()=>{
      frozen=false
      clean()
      if(viewport.isConnected){
        if(accepted)commit(target)
        else finish()
      }
    }
  }
  function go(target) {
    if(frozen || drag || blocked() || target===index || target<0 || target>=length)return false
    move(0,target)
    settle(true)
    return true
  }
  viewport.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || e.pointerType==='mouse' || frozen || blocked() ||
       e.target.closest('textarea,button,select'))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),locked:false}
  })
  viewport.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    if(!drag.locked){
      if(Math.max(Math.abs(x),Math.abs(y))<7)return
      if(Math.abs(x)<1.25*Math.abs(y)){drag=null;return}
      drag.locked=true
      viewport.setPointerCapture(e.pointerId)
    }
    e.preventDefault()
    move(x,index-Math.sign(x))
  })
  // A touch that began on a label must never select the answer under the lift.
  viewport.addEventListener('click',e=>{
    if(frozen || drag?.locked){e.preventDefault();e.stopImmediatePropagation()}
  },true)
  function end(e) {
    // Moving the implicit touch capture from a label to this viewport also
    // bubbles a lostpointercapture from the label. The finger is still down.
    if(e.pointerId!==drag?.id || (e.type==='lostpointercapture'&&e.target!==viewport))return
    const {locked,start}=drag
    drag=null
    if(!locked)return
    const far=Math.abs(dx)>viewport.clientWidth*.24
    const flick=Math.abs(dx)>28 && Math.abs(dx)/(performance.now()-start)>.45
    settle(e.type==='pointerup' && (far||flick))
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,end)
  viewport.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || drag || blocked() || Math.abs(e.deltaX)<=1.25*Math.abs(e.deltaY))return
    e.preventDefault()
    if(frozen)return
    wheel-=e.deltaX*(e.deltaMode===1?16:e.deltaMode===2?viewport.clientWidth:1)
    move(wheel,index-Math.sign(wheel))
    clearTimeout(wheelTimer)
    wheelTimer=setTimeout(()=>settle(Math.abs(dx)>viewport.clientWidth*.16),100)
  },{passive:false})
  return go
}
