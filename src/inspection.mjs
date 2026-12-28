import {portraitURL} from './personal.mjs'
import { shorten } from './house.mjs'
import { floorY } from './plan.mjs'
import { idleText } from './whereabouts.mjs'

// Stay on the shaft. A nameplate can push the sign down, never sideways.
export function signPosition({ x, top, base, shaft }, w, h, labels, english = false) {
  const min = english ? 42 : 30
  if (x < 0 || x > w || w < min + 4) return
  const width = Math.floor(Math.max(min, Math.min(english ? 52 : 46, shaft + 2, 2 * (Math.min(x, w - x) - 2))))
  const left = Math.max(2, Math.min(w - width - 2, Math.round(x - width / 2)))
  if (Math.abs(left + width / 2 - x) > shaft / 2) return
  let y = Math.ceil(top)
  while (y + 19 <= Math.min(base, h - 3)) {
    const hit = labels.find(r => left < r.right + 2 && left + width > r.left - 2 && y < r.bottom + 2 && y + 19 > r.top - 2)
    if (!hit) return { left, top: y, width }
    y = Math.ceil(hit.bottom + 2)
  }
}

// The lighthouse and its keyboard/hover affordance perform the same sweep.
export function inspection(surface, begin, showMember, beacon, remarks) {
  const button = document.createElement('button'),
    peek = document.createElement('button')
  const face = document.createElement('img'),
    text = document.createElement('span')
  button.id = 'inspect-homes'
  button.hidden = peek.hidden = true
  let timer=0, over=false, focus=false, touch=false
  const show=()=>{
    button.classList.toggle('offered',over||focus||touch)
    const zh=remarks.beacon==='查房'
    const label=run ? (zh?'结束':'Stop') : (zh?'查房':'Inspect')
    if(button.textContent!==label)button.textContent=label
    const title=run ? remarks.stopInspect : remarks.beacon
    if(button.title!==title){button.title=title;button.setAttribute('aria-label',title)}
  }
  const dismiss = e => {
    if (touch && e.target!==beacon && e.target!==button) { touch=false; show() }
  }
  document.addEventListener('pointerdown',dismiss,true)
  for(const node of [beacon,button]){
    node.onpointerenter=e=>{
      if(e.pointerType!=='mouse')return
      clearTimeout(timer);over=true;show()
    }
    node.onpointerleave=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>{over=false;show()},300)
    }
    node.onfocus=()=>{focus=node.matches(':focus-visible');show()}
    node.onblur=()=>{focus=false;show()}
    node.onclick=e=>{
      if(node===beacon && (e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)){
        touch=true
        show()
        return
      }
      touch=false
      begin(e)
    }
  }
  peek.className = 'house-peek'
  peek.setAttribute('aria-live', 'polite')
  face.alt = ''
  peek.append(face, text)
  surface.append(button, peek)
  let run = null,
    index = 0
  function stop() {
    if (!run) return
    run = null
    peek.hidden = true
    show()
  }
  peek.onclick = () => {
    const id = run?.current
    stop()
    if (id) showMember(id)
  }
  const visible = (h, crew) => {
    const p = crew.get(h.id)?.p
    return p && !p.offline && !p.unknown && !p.paused
  }
  function start(t, town, crew, shore, still) {
    if (run) {
      stop()
      return 0
    }
    const homes = town.walks.homes
      .filter((h) => visible(h, crew))
      .sort((a, b) => Math.round(b.window[2]) - Math.round(a.window[2]) || b.window[0] - a.window[0])
    if (!homes.length) return 0
    const target = {},
      seconds = 0.96 * homes.length + 1.1
    const current = (run = { homes, from: t, target, still, step: still ? index++ % homes.length : 0 })
    show()
    if (!still) shore.shine(t, target, { tone: '#91fff2', dim: 0, hold: (age) => run === current && age < seconds })
    return still ? 0 : seconds + 0.7
  }
  function tick(t, crew, project, w, h) {
    if (!run) return
    const { homes, target, still, from } = run
    const phase = still ? run.step : Math.max(0, (t - from - 0.86) / 0.96)
    const i = Math.floor(phase)
    if (i >= homes.length) return stop()
    const house = homes[i],
      next = homes[i + 1] ?? house
    const k = Math.max(0, (phase - i - 0.7) / 0.3)
    const [x, y, z] = house.window.map((x, j) => x + (next.window[j] - x) * k)
    Object.assign(target, { x, y: y - floorY, z })
    if (!visible(house, crew) || (!still && t - from < 0.68) || k > 0.45) {
      peek.hidden = true
      return
    }
    const person = crew.get(house.id).p
    const inside = crew.get(house.id).inside
    face.hidden = !inside
    const state = inside ? (remarks.inspectHome==='在家' && idleText(person)) || remarks.inspectHome : remarks.inspectAway
    const line = shorten(person.name) + ' · ' + state
    if (run.current !== house.id || text.textContent !== line) {
      face.src = portraitURL(person.model)
      text.textContent = line
      run.current = house.id
    }
    const [px, py] = project(...house.window)
    peek.hidden = false
    peek.classList.toggle('left', px > w * 0.51)
    peek.classList.toggle('below', py < 125)
    peek.style.transform = 'translate(' + Math.round(px) + 'px,' + Math.round(py) + 'px)'
  }
  function place(tower, w, h, labels) {
    const sign = tower && signPosition(tower,w,h,labels,remarks.beacon!=='查房')
    button.hidden = !sign
    if (!sign) return
    const pos='translate('+sign.left+'px,'+sign.top+'px)'
    if(button.style.width!==sign.width+'px')button.style.width=sign.width+'px'
    if(button.style.transform!==pos)button.style.transform=pos
    if(button.title!==(run ? remarks.stopInspect : remarks.beacon))show()
  }
  return {
    start,
    place,
    tick,
    stop,
    get active() {
      return !!run
    },
    close() {
      stop()
      document.removeEventListener('pointerdown',dismiss,true)
      clearTimeout(timer)
      button.remove()
      peek.remove()
    },
  }
}
