import { workshop, cameraMove, present } from './kit.mjs'
import { periscope } from './periscope.mjs'
import { delivery } from './gulls.mjs'
import { swell } from './wave.mjs'
import { celebration } from './celebration.mjs'

export function seasidePerks(scene,canvas,pins,layers,locate,notify,redraw) {
  let show
  function stop(){
    if(!show)return
    const restore=show.play.lens
    show.play.close()
    show.move.clear()
    show.kit.dispose()
    for(const a of show.cast) {
      delete a.perk
      delete a.perkShift
    }
    show.room.clearChannel=false
    show=null
    if(restore)redraw()
  }
  return {
    start(kind,t,crew,room,plan,reduced) {
      stop()
      // Only principals receive props. Assistants still occupy chairs and have labels.
      const visible=[...crew.values()].filter(present)
      const cast=visible.filter(a=>a.p.kind==='bot')
      const kit=workshop(scene), move=cameraMove(canvas,pins)
      const play=({delivery,swell,crown:celebration,periscope}[kind])({kit,move,cast,visible,room,plan,reduced,layers,pins,stop,locate,notify})
      layers.prepare(kit.root)
      room.clearChannel=kind==='crown'||kind==='swell'
      show={play,kit,move,cast,start:t,room}
      return play.motion??play.seconds
    },
    before(t){
      if(!show)return
      if(show.play.waiting)show.start=t
      const age=t-show.start
      if(age>=show.play.seconds)return stop()
      show.kit.reset()
      show.play.before(age)
    },
    get lens(){return show?.play.lens},
    get moving(){return !!show&&!show.play.parked},
    get active(){return !!show},
    after(t,view,w,h,scale,project,ground,phase) {
      if(!show)return
      show.play.draw(t-show.start,{view,w,h,scale,project,ground,night:phase==='night'?1:phase==='dusk'?.5:0})
      show?.kit.flush()
    },
    stop,
  }
}
