import { storageKey } from './storage-key.mjs'
import { tr } from './language.mjs'
import { stageEscape, sceneEscape } from './topbar.mjs'
import { called, decks, house, lower, upper, shorten, zoned } from './house.mjs'
import * as T from '../assets/vendor/three.mjs'
import { observePanel } from './occlusion.mjs'
import { reviewFocus } from './ask-card.mjs'
import { seasidePerks } from './perks/index.mjs'
import { office as build } from './room.mjs'
import { inspection } from './inspection.mjs'
import { visitors } from './bay-visit.mjs'
import { commutes } from './commute.mjs'
import { person, director } from './crew.mjs'
import { effects } from './fx.mjs'
import { weather } from './weather.mjs'
import { themeOf } from './themes.mjs'
import { dressed, blend } from './ambience.mjs'
import { instrument, REST, renderGear } from './meter.mjs'
import { performances } from './skill-show.mjs'
import { summoning } from './summoning.mjs'
import { ledger } from './tokens/roster.mjs'
import { bayDock } from './bay-dock.mjs'
import { gathering } from './bay-gather.mjs'
import { watchMail } from './bay-dialogue.mjs'
import { layered } from './still.mjs'
import { lanternTurn, mayTurn } from './lantern-turn.mjs'
import { model as loadOutfit, repaint } from './models.mjs'
import { clarity, STEPS } from './clarity.mjs'
import { navigator, assignDesks, fitChair, floorY, SHADOW_DEPTH } from './plan.mjs'
import { angle, axes, choosePlan, dot, framePlan, layouts, limitBay, officeAngle, officeFrame, shapeOf } from './panel-shape.mjs'
import { measureNames, packNames, positionName, signRects } from './nameplates.mjs'

export function studioLights(scene, renderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.info.autoReset = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  let environment
  const surround = () => {
    const studio = new T.RoomEnvironment(),
      pmrem = new T.PMREMGenerator(renderer)
    environment?.dispose()
    environment = pmrem.fromScene(studio, 0.035)
    scene.environment = environment.texture
    studio.dispose()
    pmrem.dispose()
  }
  surround()
  const hemi = new T.HemisphereLight(0xfffaf2, 0xb6ccff, 0.76)
  scene.add(hemi)
  function sun(color, power, x, y, z) {
    const light = new T.DirectionalLight(color, power)
    scene.add(light)
    light.position.set(x, y, z)
    return light
  }
  const key = sun(0xffefdb, 1.97, -17, 15, 8),
    rim = sun(0xfff3ec, 1.11, 2, 8, -9),
    fill = sun(0xdce6ff, 0.54, 9, 3, 6)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -20,
    right: 20,
    top: 19,
    bottom: -19,
    near: 0.5,
    far: 0.5 + SHADOW_DEPTH,
  })
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00011
  key.shadow.radius = 4
  const light = ({
    sky,
    ground,
    hemi: soft,
    key: warm,
    power,
    rim: edge,
    rimPower,
    fill: side,
    env,
    exposure,
    sun: from = [-17, 15, 8],
  }) => {
    hemi.color.set(sky)
    hemi.groundColor.set(ground)
    hemi.intensity = soft
    key.color.set(warm)
    key.intensity = power
    rim.color.set(edge)
    rim.intensity = rimPower
    fill.intensity = side
    scene.environmentIntensity = env
    renderer.toneMappingExposure = exposure
    key.position.set(...from).setLength(41)
  }
  light.key = key
  light.surround = surround
  light.dispose = () => environment.dispose()
  // Spend the shadow map on the room that is actually on screen.
  light.fit = (radius) => {
    Object.assign(key.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius })
    key.shadow.camera.updateProjectionMatrix()
  }
  return light
}

export function stage(
  manifest,
  { helpersChanged, standReady, showChanged = () => {}, placeBottles, placeReview, follow, placeDesk, talkAtDesk, hover, spotNames, remarks, lines, act, progress, failed, moved: onMove, attend, tourScope, notify = () => {}, interrupted = () => {} },
) {
  const { desktop, view: panelView } = document.documentElement.dataset
  const sidebar = !!desktop && panelView !== 'wide'
  let lastInput = performance.now(), inputSince = lastInput, resting = false, parked = false
  const canvas = document.querySelector('#art'),
    pins = document.querySelector('#pins'),
    surface = canvas.parentElement
  const events = new AbortController()
  const listen = (target, type, fn, options) =>
    target.addEventListener(type, fn, { ...(options === true ? {capture:true} : options), signal:events.signal })
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 160)
  const illuminate = studioLights(scene, renderer)
  scene.fog = new T.Fog('#ffffff', 80, 130)
  const layers = layered(renderer, scene, camera, illuminate.key)
  const perks=seasidePerks(scene,canvas,pins,layers,(id,lens)=>{
    if(lens)Object.assign(view,lens)
    focus(id)
  },notify,()=>{dirty=true;schedule()})
  const calls=summoning(scene,manifest)
  const demoTag=document.createElement('button')
  demoTag.id='skill-preview'
  demoTag.hidden=true
  demoTag.onclick=()=>calls.cancel()
  document.body.append(demoTag)
  const fx = effects(scene),
    sky = weather(scene)
  const acts = {},
    crew = new Map(),
    tmp = new T.Vector3(),
    pointers = new Map()
  let room,
    plan,
    crewDirector,
    navigation,
    desks = new Map(),
    people = [],
    everyone = [],
    visiting = false,
    spots = [],
    tags = [],
    tagged = '',
    signature = null,
    scope = 'all|',
    seatSignature, switching = false,
    t = 0,
    frame = 0,
    last = 0,
    rendered = 0,
    manual = matchMedia('(prefers-reduced-motion: reduce)').matches,
    w = 0,
    h = 0,
    visible = true,
    dirty = true,
    opened = false,
    theme = null,
    finish = '',
    light = null,
    target = null,
    lightAge = 1,
    lightFrom = null,
    ratio = 0,
    due = 0,
    timer = 0,
    mode = '',
    activeUntil = performance.now() + 2300,
    shadowAt = 0,
    posture = '',
    calmAt = 0,
    wholeAt = 0,
    walked = [],
    strolling = false,
    quick = false,
    zooming = false,
    motionUntil = 0,
    spotsAt = 0,
    highlight = '',
    deskSelection = null,
    highlightTimer
  let savedCamera=null,asks=0,busyCount=0
  const locateRing = document.createElement('span')
  locateRing.className = 'locate-ring'
  const beacon=document.createElement('button')
  beacon.id='bay-beacon';beacon.hidden=true
  surface.append(beacon)
  const locate=id=>{if(focus(id))hover(id,true)}
  const trips=commutes(pins,locate,(house,key)=>visit.visit(house,key))
  // Leaving a house for one of these goes back to the office first, but only
  // after the click. Moving on pointerdown would slide the target away.
  const stayHere=e=>{
    if(e.target.closest('[data-zone=asks],.hot[data-act=board],.pin.ask,.quick-review,#bay-beacon,#inspect-homes'))
      goBack=visit.dismiss(false)
  }
  let goBack
  listen(window, 'pointerdown',stayHere,true)
  listen(window, 'click',()=>{goBack?.();goBack=null},true)
  const scan=inspection(surface,()=>{
    if(!room?.town||trips.active||assembly.preview||calls.previewing)return
    stopTurn()
    visit.dismiss()
    if(!scan.active&&coast().shining&&!manual)return notify(remarks.playBusy)
    const span=scan.start(t,room.town,crew,coast(),manual)
    if(span)hold(span)
    dirty=true;schedule()
  },id=>hover(id,true),beacon,remarks)
  const assembly=gathering(scene,canvas,shootDiscussion,layers,()=>{dirty=true;schedule()},notify)
  const newMail=watchMail()
  // Keep only opaque bot IDs locally, never names, activities or event data.
  // A restricted webview can still keep addresses for the current session.
  const addressKey=storageKey('tide.harbor.homes.1')
  let addresses
  function reserveHomes(){
    // The town keeps a reference to this map for change detection. Empty it in
    // place on leaving the preview, without changing the real address book.
    if (visiting) {
      addresses ??= new Map()
      if (!everyone.length) addresses.clear()
      for (const p of everyone) if (!addresses.has(p.id)) addresses.set(p.id, addresses.size)
      return
    }
    if(!addresses){
      addresses=new Map()
      try{
        const ids=JSON.parse(localStorage.getItem(addressKey)??'[]')
        for(const id of ids)if(typeof id==='string')addresses.set(id,addresses.size)
      }catch{}
    }
    const before=addresses.size
    for(const p of everyone)if(p.kind==='bot'&&!addresses.has(p.id))addresses.set(p.id,addresses.size)
    if(before!==addresses.size){
      try{localStorage.setItem(addressKey,JSON.stringify([...addresses.keys()]))}catch{}
    }
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const quietSkills=()=>manual||reduced.matches
  const skills=performances(scene,crew,
    ()=>room?.newyear?.active||trips.active||scan.active||assembly.active||calls.previewing||document.querySelector('#confirm[open],#slip[data-open=true]'),
    quietSkills,()=>{dirty=true;schedule()},trips.flash)
  const displayStand=bayDock(renderer,scene,manifest,canvas,()=>{
    dirty=true;due=0;halt();schedule()
  },()=>{
    visit.dismiss();perks.stop();skills.clear();calls.cancel();assembly.stop(true);hover('')
  },startConversation,quietSkills,standReady)
  function discussionCamera(){
    return {goal:{...goal},touched,bayReturn,fit,w,h,plan}
  }
  function shootDiscussion(which,members){
    if(which==='save'){
      savedCamera=discussionCamera()
      bayReturn=null
      return
    }
    if(which==='restore'){
      if(scopedDemo){
        // A cast change can end the demo inside a frame. Finish that frame
        // before rebuilding the filtered room and restoring its camera.
        const session=scopedDemo
        queueMicrotask(()=>restoreScope(session))
        return
      }
      if(savedCamera?.touched){
        Object.assign(goal,savedCamera.goal)
        touched=true
        bayReturn=savedCamera.bayReturn
        // Returning to the same deck rebuilds its plan, even without a resize.
        const previous=savedCamera.plan
        if(savedCamera.w===w&&savedCamera.h===h&&previous.width===plan.width&&previous.depth===plan.depth&&
           previous.harbor===plan.harbor&&shapeOf(previous)===shapeOf(plan))fit=savedCamera.fit
      }
      else overview()
      savedCamera=null
    }else if(which==='overview'){
      overview()
    }else{
      const pair=which==='pair'
      const [left,right]=members.map(a=>a.base)
      const bounds=pair?[left,right]:plan.meeting
      const mid=(dim)=>bounds.reduce((n,s)=>n+s[dim],0)/bounds.length
      const x=mid('x'),z=mid('z'),y=mid('y')+(pair?1.37:1.23)
      const span=(dim)=>Math.max(...bounds.map(s=>s[dim]))-Math.min(...bounds.map(s=>s[dim]))
      const pitch=pair?.49:.646
      const yaw=pair?.055:-.11
      const projectedWidth=span('x')+Math.sin(yaw)*span('z')+3.15
      const projectedHeight=span('y')+.72*span('z')+4.46
      const px=Math.min((w-42)/projectedWidth,(h-(w<950?166:117))/projectedHeight)
      const offset=y/Math.tan(pitch)+(w<950?.14:0)
      Object.assign(goal,{x:x-Math.sin(yaw)*offset,z:z-Math.cos(yaw)*offset,
        pitch,yaw,zoom:Math.max(1,Math.min(8,px/fit.scale))})
      touched=true
    }
    aim(false);halt();dirty=true;due=0;schedule()
  }
  // ---- Out on the water. All of it is play: nothing here writes, sends or starts
  // anything, and the two things that do mean something (the level of the sea and the
  // whale) read the same roster and the same finished slips as the rest of the room.
  let whaleAt = 0, whaleRest = 0, muted = false
  const coast = () => room?.station?.shore ?? null
  let bottlePending = false
  function warmBottle() {
    const shore = coast()
    if (!shore || bottlePending || manual || reduced.matches || !shown()) return
    bottlePending = true
    const run = () => {
      bottlePending = false
      if (closed || lost || shore !== coast() || !shown() || shore.mailing()) return
      const model = shore.prepareBottle()
      if (model.userData.prepared) return
      // Use the real room's lighting and depth test, including the material
      // variant used when the building is kept as a static background.
      layers.prepare(model)
      model.userData.prepared = true
      renderer.compileAsync(model, camera, scene)
    }
    if (globalThis.requestIdleCallback) requestIdleCallback(run, { timeout: 450 })
    else setTimeout(run, 40)
  }
  const hold = (seconds) => { motionUntil = Math.max(motionUntil, t + seconds) }
  /** Whether the filter covers a storey. Its computer may be called anything, "all" too. */
  const facing = (host) => ['all', 'at:' + host].includes(scope.slice(0, scope.lastIndexOf('|')))
  const everybody = () => { if (scope !== 'all|') tourScope('all') }
  const atHand = (a) => !!a?.mesh && !!a.at && !a.dead && !a.leaving && !a.transfer && !a.conversation && !a.demonstrating && certain(a.p) && !a.p.paused
  /** Something finished for real. Several in a row share one whale. */
  function breach() {
    if (!coast() || manual || !opened || whaleAt || t < whaleRest) return
    whaleAt = t + 1.1
  }
  function emerge() {
    if (!whaleAt || t < whaleAt || !coast()) return
    whaleAt = 0
    // The open water left of the house, as wide as it is on screen right now.
    const { x, y, z } = coast().reach, s = fit.scale * frameView.zoom
    const [px, py] = project(x, y, z), gap = px / s
    if (gap < 0.9 || py < 40 || py > h - 10) return
    const lasts = coast().hail(t, gap)
    whaleRest = t + lasts + 5
    hold(lasts)
    canvas.dataset.whales = String(Number(canvas.dataset.whales ?? 0) + 1)
  }
  function sail() {
    const lasts = coast()?.sail(t)
    if (lasts) hold(lasts)
    schedule()
  }
  // Keep the old materials' program references until the replacement has drawn.
  // Never carry them across a second swap or a stopped frame loop.
  let retiring, retirementTimer
  function releaseMaterials() {
    if (!retiring) return
    clearTimeout(retirementTimer)
    const materials = retiring
    retiring = null
    for (const m of materials) m.dispose()
  }
  /** The room is being taken down around them. */
  function stow() {
    releaseMaterials()
    clearTimeout(countdownTimer)
    stopTurn()
    perks.stop()
    room?.newyear?.dismiss(crewDirector)
    scan.stop()
    trips.reset(crew.values())
    whaleAt = whaleRest = 0
    crewDirector?.dismiss([...crew.values()], t)
  }
  /** Once per frame, after the crew has moved. */
  function shoreline(dt) {
    const sea = coast()
    if (!sea) return
    emerge()
    sea.tick(t, dt, camera, theme.phase === 'night' || theme.dark)
    room.station.fore?.tick(t, manual, camera, w, h, room.town?.anchors.float.position)
    const all = [...crew.values()]
    if (sea.mailing() || sea.shining || all.some((a) => a.star || (manual && a.errand))) hold(0.4)
    for (const spot of spots) if (spot.floats) {
      const gone = sea.sailing(t)
      if (spot.pin.hidden !== gone) spot.pin.hidden = gone
    }
  }
  const familyView=()=>({plan,navigation,compact:plan.narrow,still:manual})
  let scopedDemo
  function restoreScope(session){
    if(scopedDemo!==session)return
    scopedDemo=null
    savedCamera=null
    if(closed||scope!=='all|')return
    session.restore()
    savedCamera=session.camera
    shootDiscussion('restore')
  }
  listen(window,'keydown',e=>{
    if(!scopedDemo||assembly.preview||!sceneEscape(e))return
    e.preventDefault()
    restoreScope(scopedDemo)
  },true)
  async function startConversation(beforeStart){
    if(scopedDemo||assembly.preview)return false
    if(!crewDirector||!plan||trips.active){
      notify(tr('请等成员回到办公室后再试。','Try again when the team is back in the office.'))
      return false
    }
    if(scope!=='all|'){
      if(!assembly.canStart(everyone))return false
      const session=scopedDemo={camera:discussionCamera(),restore:tourScope('all')}
      const incoming=[...crew.values()].filter(a=>a.p.kind==='bot'&&!a.mesh)
      if(incoming.length)await Promise.allSettled(incoming.map(a=>a.load))
      if(session!==scopedDemo)return false
      if(closed||lost||scope!=='all|'||trips.active||displayStand.active){
        restoreScope(session)
        return false
      }
    }
    const ok=assembly.start(t,[...crew.values()],familyView(),crewDirector,beforeStart)
    if(!ok&&scopedDemo)restoreScope(scopedDemo)
    return ok
  }
  let noticing = 0
  const crisp = clarity()
  let chosen = 'auto', stats = null, fitting = 0
  stats = instrument(renderer,canvas,key=>{
    manual=key==='still'
    chosen=key
    clearTimeout(countdownTimer)
    inputSince=lastInput=performance.now()
    // Whoever picks a mode by hand gets the full picture. Only the automatic one adapts.
    if((crisp.reset()||manual)&&w&&h)sharpen()
    stats?.clarity(crisp.step)
    if(manual){
      stopTurn()
      perks.stop()
      whaleAt = 0
      room?.town?.mail.cancel()
      motionUntil=0
      calls.land()
      assembly.stop(true)
      assembly.settleStatic()
      if(crewDirector)for(const a of crew.values()){
        if(a.leaving) {crewDirector.leave(a);a.dispose();for(const [key,v] of crew)if(v===a)crew.delete(key);continue}
        if(a.base) {crewDirector.settle(a,a.base);a.next=null;a.until=0;a.riding=false;a.grow=1}
      }
    }
    dirty=true
    halt();due=0;schedule()
  },(ms,rate,gear)=>{
    if(resting||zooming||fitting||chosen!=='auto'||gear!==mode||!crisp.weigh(ms,rate,gear,performance.now(),i=>grain(i)**2))return
    sharpen()
    layers.spoil(true)
    stats.clarity(crisp.step)
    dirty=true
  })
  let fit = { scale: 30, x: 0, z: 0 },
    touched = false
  const view = { yaw: 0.3, pitch: 0.75, zoom: 1, x: 0, z: 0 },
    goal = { ...view }
  // Hit areas, level of detail and nameplates follow the camera that is on
  // screen, including a temporary lens during a celebration or inspection.
  let frameView = view
  const choices = layouts()
  let picture = 'auto'
  function updatePicture() {
    const next = choices.at(canvas.clientWidth, canvas.clientHeight)
    if (picture === next) return false
    picture = next
    touched = false
    bayReturn = null
    return true
  }
  function measure(v) {
    // Keep the same projection when the landmark changes. Reserve just the
    // furthest lantern (the pagoda/tree), never the full width of its plinth.
    const beacon = room?.bayBeacon
    const edge = beacon && { x:beacon.userData.outerX, y:beacon.position.y, z:beacon.position.z }
    return officeFrame(plan, w, h, v, picture === 'landscape', edge)
  }
  let bayReturn=null
  const holidayState = {}
  function stopShowCamera(userMove = true) {
    // A replay can be queued before the arriving room has a camera ride.
    const target = changing?.show ?? holidayState
    if (userMove && target.replay) target.keepView = true
    if (room?.newyear?.riding) {
      room.newyear.stopCamera()
      touched = true
    }
  }
  const festivalShow = () => theme?.festival && theme.festival !== 'newyear'
  // Keep a request for the selected holiday out of the still-visible room.
  const playingFestival = () => changing?.show?.replay ? changing.next.festival
    : (holidayState.replay || room?.newyear?.presenting) ? theme.festival : ''
  let announced = ''
  function stopFestival(explicit = true) {
    const target = changing?.show ?? holidayState
    const show = changing?.show ? null : room?.newyear
    // Midnight can make an opening due while the old show is still on stage.
    if (explicit && (target.replay || (festivalShow() && show?.clockDue()))) target.stoppedOn = new Date()
    target.replay = false
    if (show?.presenting) {
      const quiet = manual || reduced.matches
      show.cancel(view, goal, quiet)
      // A static frame has no walking ticks to send the audience back.
      if (quiet) show.dismiss(crewDirector)
    }
    dirty = true
    schedule()
  }
  function yieldFestival() {
    if (playingFestival()) stopFestival(false)
  }
  function warmFestival() {
    const show = room?.newyear
    if (!show?.prepare || quietSkills() || !shown()) return
    const valid = () => !closed && !lost && shown() && room?.newyear === show && !quietSkills()
    const run = () => {
      if (!valid()) return
      void show.prepare(valid, { view, fit, w, h }, root => {
        layers.prepare(root)
        return renderer.compileAsync(root, camera, scene)
      })
    }
    if (globalThis.requestIdleCallback) requestIdleCallback(run, { timeout: 450 })
    else setTimeout(run, 40)
  }
  function overview() {
    bayReturn=null
    touched = false
    Object.assign(goal, officeAngle(plan))
    goal.zoom = 1
    fit = measure(goal)
    goal.x = fit.x
    goal.z = fit.z
    if (trips.active) {
      // Face the hall straight on, with enough space below the deck sign for a single line of names.
      goal.yaw = 0
      goal.x = 0
      const span = plan.width - 3.4
      const scale = Math.min((w - 58) / span, Math.max(fit.scale, 365 / span))
      goal.zoom = scale / fit.scale
      goal.z = plan.depth / 2 - (h / 2 - 135) / (scale * Math.sin(goal.pitch))
      return
    }
    // A selected deck fills the viewing area, using the same projection as the camera.
    if(plan.focused && people.length) {
      const {right,up}=axes(goal)
      const seats=people.map(p=>crew.get(p.id)?.base).filter(Boolean).map(s=>[s,2.4])
      if(!seats.length)return
      // Include occupied destinations, without framing all the empty seats in the studio.
      for(const p of people){
        const a=crew.get(p.id), stop=a?.next??a?.to??a?.at
        if(stop && stop!==a.base && Number.isFinite(stop.y))seats.push([stop,1.55])
      }
      const x=seats.map(([s])=>dot(right,s.x,s.y,s.z))
      const y=seats.map(([s])=>dot(up,s.x,s.y,s.z))
      const left=Math.min(...x.map((v,i)=>v-seats[i][1])), rightEdge=Math.max(...x.map((v,i)=>v+seats[i][1]))
      const top=Math.max(...y)+3.25, bottom=Math.min(...y)-1.66
      const reserved=w<700?110:75
      const scale=Math.min((w-32)/(rightEdge-left), (h-reserved-16)/(top-bottom),Math.min(w,h)/5.3)
      goal.zoom=Math.max(1,Math.min(8,scale/fit.scale))
      const a=(left+rightEdge)*.5
      const b=((top+bottom)*.5+(reserved-20)*.5/(fit.scale*goal.zoom))/Math.sin(goal.pitch)
      goal.x=a*Math.cos(goal.yaw)-b*Math.sin(goal.yaw)
      goal.z=-a*Math.sin(goal.yaw)-b*Math.cos(goal.yaw)
    }
  }
  function limit(gesture) {
    goal.zoom = Math.max(.28, Math.min(8, goal.zoom))
    goal.yaw = Math.max(-0.35, Math.min(1.45, goal.yaw))
    goal.pitch = Math.max(0.36, Math.min(1.3, goal.pitch))
    if (gesture && plan.studio && !plan.focused && !trips.active) {
      if (goal.zoom <= 1) fit = measure(goal)
      limitBay(plan, w, h, goal, fit.scale * goal.zoom)
      return
    }
    goal.x = Math.max(-plan.width / 2 - 7, Math.min(plan.width / 2 + 7, goal.x))
    // The centre ray through an uphill window reaches the ground well
    // behind the house. Keep the whole ridge within reach on a visit.
    let far = -plan.depth / 2 - 22
    for (const home of room?.town?.homes ?? [])
      far = Math.min(far, home.window[2] - home.window[1] / Math.tan(goal.pitch))
    goal.z = Math.max(far, Math.min(plan.depth / 2 + 10, goal.z))
  }
  function ground(px, py, v = goal) {
    const s = fit.scale * v.zoom,
      a = (px - w / 2) / s,
      b = (h / 2 - py) / s / Math.sin(v.pitch)
    return [
      v.x + a * Math.cos(v.yaw) - b * Math.sin(v.yaw),
      v.z - a * Math.sin(v.yaw) - b * Math.cos(v.yaw),
    ]
  }
  // The clock face is the switch. Keep the previous view, including a manual
  // pan. Names and actions in the office never acquire a new overlay.
  function panorama() {
    const v = angle(plan)
    const coast = framePlan(plan, w, h, v)
    const wide = { ...v, zoom: .76 * coast.scale / fit.scale,
      x: coast.x, z: coast.z - (plan.square ? 7.8 : plan.narrow ? 8.7 : 6.9) }
    // Choosing the clock always opens the complete bay, even during a
    // performance. The closer office composition belongs to the show.
    return room.bayOverview?.({ room, plan, view: wide, fit, w, h, theme }) ?? wide
  }
  function seeBay(){
    if (!room?.town) return
    stopShowCamera()
    if (bayReturn) {
      Object.assign(goal,bayReturn.goal)
      touched=bayReturn.touched
      bayReturn=null
    } else {
      bayReturn={goal:{...goal},touched}
      Object.assign(goal, panorama())
      touched=true
    }
    aim(manual)
  }
  function aim(snap, gesture = false) {
    limit(gesture)
    if (snap || manual) Object.assign(view, goal)
    dirty = true
    schedule()
  }
  function glide(dt) {
    const k = 1 - Math.exp(-dt * 11)
    // Interpolate the projected offset as we zoom. A linear world-space pan
    // can briefly push a subject at the edge completely out of the frame.
    const pan = reviewCamera ? k * goal.zoom / (view.zoom + k * (goal.zoom - view.zoom)) : k
    let moving = false
    for (const key in goal) {
      const d = goal[key] - view[key]
      if (Math.abs(d) < 0.0004) view[key] = goal[key]
      else {
        view[key] += d * (key === 'x' || key === 'z' ? pan : k)
        moving = true
      }
    }
    return moving
  }
  function place(next = view) {
    frameView = next
    const { yaw, pitch, zoom, x, z } = frameView,
      s = fit.scale * zoom
    // Keep the nearest visible water in front of the clipping plane even in
    // a very tall viewport with the camera tilted down to the horizon.
    const distance = Math.max(70, h / (2 * s * Math.tan(pitch)) + 6)
    camera.far = distance + 100
    camera.position.set(
      x + Math.sin(yaw) * Math.cos(pitch) * distance,
      Math.sin(pitch) * distance,
      z + Math.cos(yaw) * Math.cos(pitch) * distance,
    )
    camera.lookAt(x, 0, z)
    Object.assign(camera, { left: -w / 2 / s, right: w / 2 / s, top: h / 2 / s, bottom: -h / 2 / s })
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // Haze begins behind the house, wherever the camera has moved to.
    const deep = Math.max(
      ...[-1, 1].map(
        (k) =>
          k * (plan.width / 2) * -Math.sin(yaw) * Math.cos(pitch) +
          (plan.depth / 2) * Math.cos(yaw) * Math.cos(pitch),
      ),
    )
    const here = distance + x * Math.sin(yaw) * Math.cos(pitch) + z * Math.cos(yaw) * Math.cos(pitch)
    // Begin the haze beyond the back wall. Ease it out on the way to the bay.
    const emphasis = plan.studio && !plan.focused && !perks.active && !room?.newyear?.active
      ? Math.max(0, Math.min(1, (zoom - .76) / .24, 1 - Math.hypot(x - fit.x, z - fit.z) / 6))
      : 0
    scene.fog.near = here + deep + 5 - 4.4 * emphasis
    scene.fog.far = scene.fog.near + 46 - 16 * emphasis
    if (room) room.officeEmphasis = emphasis
  }
  const project = (x, y, z) => {
    tmp.set(x, y, z).project(camera)
    return [((1 + tmp.x) * w) / 2, ((1 - tmp.y) * h) / 2]
  }
  /** Pixels of the picture per pixel of the page, at one of the steps of sharpness. */
  function grain(step, moving = false) {
    // One to one with the screen where it is fine enough. Only coarse ones get extra.
    const want = devicePixelRatio < 1.2 ? 1.25 : devicePixelRatio
    const best = Math.max(1, Math.min(2, want, Math.sqrt(3.3e6 / (w * h))))
    return Math.max(1, best * Math.min(STEPS[step], moving ? 0.72 : 1))
  }
  /** Names are HTML, so the picture can stay within a fixed budget of pixels. */
  function sharpen() {
    // setPixelRatio already resizes the backing store. A second resize clears
    // the same buffer again. Commit size and scale together, only if changed.
    // A still view may never get a settling frame after a drag or rotation.
    const next = grain(crisp.step, !manual && !resting && quick && !zooming)
    if (next === ratio && canvas.width === Math.floor(w * next) && canvas.height === Math.floor(h * next)) return
    ratio = next
    renderer.setDrawingBufferSize(w, h, ratio)
  }
  function layout() {
    stopShowCamera(false)
    layers.spoil()
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return visibility()
    sharpen()
    if (!people.length && !plan && !visiting) return
    updatePicture()
    arrange(true)
    if (bayReturn) {
      fit = measure(officeAngle(plan))
      if (!bayReturn.touched) bayReturn.goal = { ...officeAngle(plan), x: fit.x, z: fit.z, zoom: 1 }
      Object.assign(goal, panorama())
    } else if (touched) fit = measure({ yaw: goal.yaw, pitch: goal.pitch })
    else overview()
    aim(true, touched && !reviewCamera && !bayReturn)
    // Resizing clears the drawing buffer. Reproject labels and submit the scene
    // in this same ResizeObserver delivery, before the browser composites them.
    halt()
    due = 0
    if (plan && shown() && !lost && !closed) draw(performance.now())
    else visibility()
  }

  // Names are pinned to the ground under each person. Nothing about typing,
  // breathing or the neighbours moves them. Only walking does.
  const namesKey = storageKey('tide.bay.names.1')
  let expandedName = '', nearNames = false, allNames = false
  try { allNames = localStorage.getItem(namesKey) === 'all' } catch {}
  function invalidateNames() {
    dirty = true
    schedule()
  }
  function label(now, dt) {
    const s = fit.scale * frameView.zoom,
      list = [...crew.values()].filter((a) => a.mesh && !a.leaving && !a.inside)
    for (const a of crew.values()) if (a.inside) {
      const [x,y]=project(a.x,floorY+a.y,a.z)
      a.sx=x;a.sy=a.foot=y
    }
    pins.classList.toggle('far', s < 58)
    const occupied=signRects(room.floorSigns,project),faces=[]
    pins.classList.toggle('compact',s<24||w<=540)
    const fireworks = !!room.newyear?.cue.watch && !trips.active && !scan.active
    pins.classList.toggle('fireworks',fireworks)
    const counter = spots.find(spot => spot.act === 'handoff')
    if (counter?.caption?.firstChild && counter.w * s < 190) {
      const [x, y] = project(counter.x, counter.y, counter.z)
      const height = Math.max(24, counter.h * s)
      const bottom = y + height * (fireworks ? .5 : .16)
      const half = (fireworks ? 22 : 38) + 10 * (counter.caption.childNodes.length - 2)
      occupied.push({left:x-half, right:x+half, top:bottom-24, bottom})
    }
    // Use separate enter and exit thresholds so a pinch near the boundary stays steady.
    nearNames = frameView.zoom >= (nearNames ? 1.13 : 1.32)
    const quiet = !allNames && !nearNames && !plan.focused && !scan.active && !trips.active
    for (const a of list) {
      const p = a.p
      const urgent = p.asks || p.failed || p.offline || p.unknown || p.askUnknown || p.lost
      a.expanded = p.id === expandedName || p.id === highlight || a.face === document.activeElement || !!(quiet && urgent)
      const label = !quiet || a.expanded || a.conversation || a.awaitingReply || a.mailCue || a.visit === 'muster' ? 'full'
        : p.busy || p.waitingHelpers ? 'dot' : 'none'
      if (a.pin.dataset.label !== label) a.pin.dataset.label = label
      a.bubble = label === 'dot'
    }
    measureNames(list,w,s)
    for(const a of list){
      const [x,y]=a.perkShift || room.newyear?.carried(a) ? project(...a.anchor.position.toArray()) : project(a.x,floorY+a.y,a.z)
      const body=(a.mesh.height-(a.state==='seated'?a.mesh.seatDrop:0))*s*(a.scale??1)*Math.cos(frameView.pitch)
      a.tagX=x;a.tagY=y;a.sy=y-body
      if(a.transfer||x<-s||x>w+s)continue
      // Protect the whole clickable body, even for a person with no visible label.
      a.hitHalf=Math.max(a.visit?18:13, .65*s)
      faces.push({a,x,left:x-a.hitHalf,right:x+a.hitHalf,
        top:Math.min(a.sy-4,y-(a.visit?35:0)),bottom:y})
    }
    packNames(list,faces,w,s)
    occupied.push(...faces)
    let rearTop = Infinity
    for (const a of list) {
      a.lineTop = null
      if (a.visit !== 'muster' || a.road) continue
      if (!a.slot.row) a.lineTop = occupied[0].bottom + 5
      else rearTop = Math.min(rearTop, a.tagY - a.mesh.height * s * a.scale * Math.cos(frameView.pitch) - a.plate.height - 6)
    }
    if (Number.isFinite(rearTop)) for (const a of list)
      if (a.visit === 'muster' && !a.road && a.slot.row) a.lineTop = rearTop
    // Pending buttons keep their positions when another name expands on hover.
    list.sort((a,b)=>Number(!!b.p.asks)-Number(!!a.p.asks) || Number(a.bubble)-Number(b.bubble) ||
      (a.bubble && Number(a.p.kind==='agent')-Number(b.p.kind==='agent')) ||
      Number(a.lineTop==null)-Number(b.lineTop==null)||(!a.p.asks&&Number(b.expanded)-Number(a.expanded))||
      Number(a.phase!=='settled')-Number(b.phase!=='settled')||a.tagY-b.tagY)
    let screensReserved = false
    const beat = manual || resting || reduced.matches ? '' : String(Math.floor(t * 3) % 3)
    for (const a of list) {
      const x=a.tagX, y=a.tagY,
        kind = a.at?.kind
      const body = y - a.sy
      a.sx = x
      // Nobody off the edge of the picture needs drawing or animating.
      const margin = 3 * s
      a.away = x < -margin || x > w + margin || y < -margin || y > h + margin * 1.5
      a.anchor.visible = !!a.transfer || !a.away
      if (!a.away || a.transfer) a.mesh.detail(a.mesh.height * s * ratio * (a.scale??1))
      a.foot = y
      // Touch the page only where something changed.
      const set = (key, value, apply) => {
        if (a.dom[key] !== value) apply((a.dom[key] = value))
      }
      const mark = (key, value) => set(key, value, () => (a.pin.dataset[key] = value))
      set(
        'move',
        'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)',
        (v) => (a.pin.style.transform = v),
      )
      set('tall', a.hitHeight.toFixed(0) + 'px', (v) => (a.face.style.height = v))
      set('wide', Math.max(26, 1.2 * s).toFixed(0) + 'px', (v) => (a.face.style.width = v))
      set('rise', (body + 6).toFixed(0) + 'px', (v) => (a.speech.style.bottom = v))
      if (a.bubble || a.p.asks) {
        if (!screensReserved) {
          screensReserved = true
          room.pictureBounds(project, s, occupied)
          for (const spot of spots) if (spot.act === 'board' || spot.act === 'review') {
            const [cx,cy] = project(spot.x,spot.y,spot.z)
            const u = spot.w*s/2 + 2, v = spot.h*s/2 + 2
            occupied.push({left:cx-u, right:cx+u, top:cy-v, bottom:cy+v})
          }
        }
        if (a.bubble && a.p.busy) mark('beat', beat)
      }
      positionName(a, occupied, faces, w, h, s)
      if (a.shownLine !== a.line) {
        a.shownLine = a.line
        a.pin.classList.toggle('talking', !!a.line)
        if (a.line) {
          a.speech.textContent = a.line
          stack(a, list)
        }
      }
      mark('state', a.state)
      mark('pose', a.pose)
      mark('side', (kind === 'pair' ? a.partner?.at : a.at)?.yaw < 0 ? 'right' : 'left')
      mark('screen', a.channel ?? '')
      mark('seat', kind ?? '')
      mark('at', a.x.toFixed(2) + ',' + a.z.toFixed(2) + ',' + a.y.toFixed(2))
    }
    pins.classList.toggle('scanning',scan.active)
    if(!scan.active)trips.labels(crew,project,manual,occupied,faces,w,h,s,!allNames)
    if(!scan.active&&(!trips.active||w>=1400))assembly.overlay(project,w,h,s,occupied,faces)
    placeReview?.()
    follow?.()
    if (deskSelection) placeDesk?.(occupied)
    // A still picture has no later frame to catch up on.
    if (now < spotsAt && !manual) return occupied
    spotsAt = now + (dirty ? 0 : 200)
    for (const spot of [...spots, ...tags]) {
      const [x, y] = project(spot.x, spot.y, spot.z)
      const wide = Math.max(spot.least ?? 24, s * (spot.w ?? 1.2)),
        tall = Math.max(spot.least ?? 24, s * (spot.h ?? 1.2))
      Object.assign(spot.pin.style, {
        width: wide + 'px',
        height: tall + 'px',
        transform: 'translate(' + (x - wide / 2) + 'px,' + (y - tall / 2) + 'px)',
      })
    }
    placeBottles?.()
    return occupied
  }
  /** Choose a free height for a bubble once, when it appears. */
  function stack(a, list) {
    const width = a.speech.offsetWidth
    const clash = (b, lift) =>
      Math.abs(a.sx - b.sx) < (width + b.said.width) / 2 + 4 &&
      Math.abs(a.sy - lift - b.sy + b.said.lift) < 32
    let lift = 0
    while (lift < 96 && list.some((b) => b !== a && b.line && b.said && clash(b, lift))) lift += 8
    a.said = { width, lift }
    a.speech.style.marginBottom = lift + 'px'
  }

  /** Something nice for the team. Returns false while the room is still loading. */
  function perform(kind, who, text) {
    nextDress(true)
    if (!crewDirector || !opened) return false
    if (kind==='delivery'||kind==='swell'||kind==='crown'||kind==='periscope') {
      yieldFestival()
      if(kind==='periscope'){
        // A right-button orbit has no click to clear its drag distance.
        // The lens handles its own pointerdown, so its first click is new.
        moved=0
        visit.dismiss()
        scan.stop()
        everybody()
        hover('')
      }
      hold(perks.start(kind,t,crew,room,plan,quietSkills())+.1)
      dirty=true
      schedule()
      return true
    }
    // Older saved shortcuts still say whistle.
    if (kind === 'whistle' || kind === 'roll') {
      act('roll')
      return true
    }
    if (kind === 'bottle') { act(kind, who); return true }
    const lasts = { vinyl: 26, lan: 20, wave: 3.5 }[kind]
    if (!lasts) return 'no'
    if (!who || kind === 'wave') acts[kind] = t + lasts
    if (kind === 'wave') acts.who = who
    crewDirector.treat(kind, [...crew.values()], t, who)
    motionUntil = Math.max(motionUntil, t + lasts)
    schedule()
    return true
  }
  function makeSpot(spot) {
    const pin = document.createElement('button')
    pin.className = 'hot'
    pin.dataset.act = spot.act
    if (spot.caption) pin.append(spot.caption)
    pin.title = spotNames[spot.act]
    pin.setAttribute('aria-label', pin.title)
    pin.onclick = () => (spot.act === 'boat' ? sail() : act(spot.act, spot.owner, pin.getBoundingClientRect()))
    pins.append(pin)
    return { ...spot, pin }
  }
  // The camera also slides people under a pointer that rests. Only a hand that moves
  // asks for somebody's menu, or finding one person would open the menu of another.
  let rested = null
  const stirred = (e) => !rested || Math.abs(e.clientX - rested.x) + Math.abs(e.clientY - rested.y) >= 1
  for (const type of ['pointermove', 'pointerdown', 'pointerup'])
    listen(window, type, (e) => (rested = { x: e.clientX, y: e.clientY }))
  const menuTargets = new WeakMap()
  function paint(a, p) {
    a.p = p
    const key = JSON.stringify([
      p.name,
      p.agent,
      p.asks,p.waitingHelpers,
      p.busy,
      p.tool,
      p.canOpen,
      p.owner,
      p.paused, p.offline, p.unknown, p.activity, p.failed, p.display, p.task, p.host,
      a.note,
    ])
    if (a.painted === key) return
    a.painted = key
    a.pin.className = 'pin ' + (p.offline||p.unknown ? 'offline' : [p.busy?'busy':'',p.asks?'ask':'',p.failed&&!p.busy?'failed':''].filter(Boolean).join(' '))
    a.pin.dataset.host=p.host||''
    a.pin.classList.toggle('delegated',!!p.waitingHelpers)
    a.pin.dataset.owner=p.owner||''
    a.pin.dataset.active=String(!!p.busy && !p.offline&&!p.unknown)
    const waiting = p.asks && !p.offline && !p.unknown
    const line = (a.name = document.createElement('button')),
      name = document.createElement('span')
    const title = p.display || (p.kind === 'agent' && p.agent ? p.agent : p.name)
    line.className = 'name'
    if (p.waitingHelpers && !p.busy) line.dataset.helpers = String(p.waitingHelpers)
    line.title = [p.name,p.agent,p.activity].filter(Boolean).join(' · ')
    a.pin.dataset.activity = p.unknown?'unknown':p.offline?'offline':p.asks?'ask':p.paused?'paused':p.busy?(p.task||'work'):p.failed?'error':'idle'
    // The role is in the hover menu. Labels only need to tell people apart.
    name.textContent = shorten(title.replace(/\s*负责人(?=\s|$)/, '')) || title
    const suffix = decks.map(d=>' '+d.short).find(s=>name.textContent.endsWith(s))
    if (suffix) {
      const host = document.createElement('span')
      host.className = 'suffix'
      host.textContent = suffix
      name.textContent = name.textContent.slice(0, -host.textContent.length)
      name.append(host)
    }
    line.append(document.createElement('i'), name)
    const status = p.unknown ? remarks.unknown : p.offline ? remarks.offline : p.paused ? remarks.paused : p.busy
      ? remarks.working : p.waitingHelpers ? remarks.helpers+p.waitingHelpers : p.asks ? '' : p.failed ? remarks.failed : remarks.idle
    if(status){
      const tip=document.createElement('b')
      tip.textContent=status
      tip.className='state'
      if (p.waitingHelpers) tip.dataset.short = (remarks.helpers.trim() === '等助手' ? '等 ' : '×') + p.waitingHelpers
      line.append(tip)
    }
    if(p.asks && !p.offline){
      const badge=document.createElement('b')
      badge.className='review'
      const word=document.createElement('span')
      word.className='word'
      word.textContent=remarks.asks
      badge.append(word,String(p.asks))
      line.append(badge)
    }
    const face = (a.face = document.createElement('button'))
    face.className = 'face'
    if (highlight === p.id) face.append(locateRing)
    face.dataset.name = p.name
    face.setAttribute('aria-label', [p.name,p.display,status,p.activity,p.asks&&!p.offline?remarks.asks+p.asks:''].filter(Boolean).join(' · '))
    face.setAttribute('aria-haspopup', 'true')
    face.onfocus = face.onblur = invalidateNames
    let over = false
    face.onpointerenter = face.onpointermove = (e) => {
      if (over || e.pointerType !== 'mouse' || pointers.size || !stirred(e)) return
      // The name can move on hover. Keep the original bubble
      // clickable until the pointer actually leaves it.
      if (a.bubble && e.currentTarget === line) {
        face.style.setProperty('--bubble-place', a.spot)
        face.style.setProperty('--bubble-width', a.plate.width + 'px')
        face.style.setProperty('--bubble-height', a.plate.height + 'px')
        face.classList.add('hold-bubble')
      }
      over = true
      hover(p.id)
      // Only for a pointer that stays. One that is passing through turns no heads.
      clearTimeout(noticing)
      noticing = setTimeout(() => !manual && crewDirector?.glance(a, t), 260)
    }
    face.onpointerleave = (e) => {
      if (e.relatedTarget === face || e.relatedTarget === line) return
      face.classList.remove('hold-bubble')
      clearTimeout(noticing)
      over = false
      hover('')
    }
    const oldClick = () => {
      if(waiting)return act('board',p.id)
      // A friendly wave, or a scramble for the boss key.
      if (!manual && crewDirector?.caught(a, t))
        Object.assign(a, { say: remarks.caught, sayFrom: t, sayUntil: t + 2.5 })
      else if (!a.p.busy) {
        if (!manual) crewDirector?.glance(a, t, true)
        perform('wave', p.id)
      }
      hover(p.id, true)
    }
    line.tabIndex=-1
    line.setAttribute('aria-label',face.getAttribute('aria-label'))
    line.setAttribute('aria-haspopup',waiting?'dialog':'true')
    face.onclick = event => {
      if (a.p.kind === 'bot' && !a.outside && a.at?.kind === 'desk' && a.phase === 'settled' &&
        talkAtDesk?.(p.id, event.currentTarget)) return
      oldClick()
    }
    line.onclick=oldClick
    for (const node of [face, line]) {
      menuTargets.set(node, p.id)
      node.onkeydown = e => {
        if (e.defaultPrevented || e.isComposing || e.keyCode === 229 ||
            !(e.key === 'ContextMenu' || e.shiftKey && e.key === 'F10')) return
        e.preventDefault()
        hover(p.id, true, node)
      }
    }
    line.onpointerenter=line.onpointermove=face.onpointermove
    line.onpointerleave=face.onpointerleave
    if(waiting)face.setAttribute('aria-haspopup','dialog')
    a.speech = document.createElement('span')
    a.speech.className = 'say'
    a.speech.textContent = a.line ?? ''
    a.pin.replaceChildren(line, a.speech, face)
    a.pin.classList.toggle('mark', highlight === p.id)
    a.pin.toggleAttribute('data-desk-selected', deskSelection === p.id)
    a.pin.classList.toggle('talking', !!a.line)
    a.spot = ''
    a.dom = {}
  }

  // The plan only changes when the team outgrows it or the panel changes shape.
  function customize(){
    if(!room?.station) return
    const slots=plan.desks.map(()=>null), colors=[]
    const indicators=plan.desks.map(()=>0)
    for (const seat of plan.desks) fitChair(seat)
    for(const p of people){
      const i=desks.get(p.id)
      if(i!==undefined){
        // A desk follows the job, so another outfit keeps the props. Helpers share one kind.
        colors[i]=p.model.color
        fitChair(plan.desks[i],p.model)
        slots[i]=p.kind==='agent'?{desk:'arm',seat:'captain'}:manifest.skills[p.roleKey]??p.model
        // Tails, instruments and magnetic rings need the backless stool, even after a wardrobe change.
        if(p.model.seat==='lily' && ['carry','trot','levitate'].includes(p.model.gait)) slots[i]={...slots[i],seat:p.model.seat}
        if(!p.offline&&!p.unknown)indicators[i]=(p.busy?1:0)+(p.asks?2:0)
      }
    }
    if (room.personalize(slots, colors)) layers.sort(room.still)
    room.station.indicate(indicators)
  }
  // ---- What the screens, the counter and the desk markers say. All of it comes from
  // the same roster as the names, and anybody whose state is uncertain is left out.
  const FRESH = 45_000,
    KEPT = 600_000
  let summary, slips = [],
    fading = 0,
    homing = 0
  function redrawTokens() { dirty = true; schedule() }
  const working = new Map(), helpers = ledger(), voyages = new Map()
  let handoff = []
  const certain = (p) => !p.offline && !p.unknown
  const title = (p) => shorten((p.display || p.name).replace(/\s*负责人(?=\s|$)/, ''))
  const homeward = () => new Set([...crew.values()].filter((a) => !a.handed && (a.transfer?.back || a.five?.slot)).map((a) => a.p.id))
  function brief() {
    const now = Date.now()
    slips = slips.filter((s) => now - s.at < KEPT)
    // A timer, not the frame loop: a still picture draws no frames to notice it by.
    clearTimeout(fading)
    const soonest = Math.min(...slips.map((s) => s.at + (now - s.at < FRESH ? FRESH : KEPT)))
    if (slips.length) fading = setTimeout(() => { brief(); dirty = true; schedule() }, soonest - now + 30)
    // A slip appears once its helper has handed the work over: at the touch of hands, or
    // back with its owner when there was none. Not before.
    const flying = homeward()
    homing = flying.size
    // Each finished helper is told to the sea once, whether or not it can be shown.
    let news = false
    for (const s of slips) if (!s.told && !flying.has(s.id)) {
      s.told = true
      const p = everyone.find((q) => q.id === s.owner)
      news ||= !muted && !resumePending && shown() && now - s.at < 24_000 && !!p && certain(p) && facing(p.host)
    }
    if (news) breach()
    if (!room?.studio) return clearTags()
    // The figures match the counts in the header: one deck speaks for itself.
    const mine = facing
    const sure = everyone.filter((p) => certain(p) && mine(p.host))
    const quiet = decks.map((d) => d.id).filter(mine).filter((host) => {
      const here = everyone.filter((p) => p.host === host && p.kind === 'bot')
      return here.length && !here.some(certain)
    })
    const note = (summary ? [...summary.missing,...summary.activity] : quiet)
      .map((host) => called(host) + ' ' +
        (everyone.some((p) => (p.computer??p.host) === host && p.offline) ? remarks.offline : remarks.unknown))
      .join(' · ')
    // An office without a single bot is known to be quiet, unless Orca could not be asked.
    const heard = sure.length || (!everyone.length && !house.lost)
    const face = (list, limit, row) => ({
      count: heard ? list.length : '–',
      rows: list.slice(0, limit).map(row),
      more: list.length > limit ? '+' + (list.length - limit) : '',
      note,
    })
    const waiting = sure.filter((p) => p.asks > 0).sort((a, b) => b.asks - a.asks)
    const active = sure.filter((p) => p.busy).sort((a, b) => Number(a.kind === 'agent') - Number(b.kind === 'agent'))
    const present = new Set(sure.map((p) => p.id))
    const landed = slips.filter((s) => now - s.at < FRESH && !flying.has(s.id) && present.has(s.owner))
    const seated = new Set()
    for (const [id, a] of crew)
      if (a.p.kind === 'agent' && a.mesh && !a.leaving && desks.has(id)) seated.add(id)
    handoff = helpers.rows(sure, landed, desks, seated)
    room.station?.fore?.update(handoff, voyages, manual, !opened || switching || muted || resumePending, flying)
    helpersChanged?.()
    const pending=!!summary?.uncertain.length
    room.studio.tick.redraw = redrawTokens
    room.studio.show({
      asks: {
        title: remarks.boardAsks, tone: waiting.length ? '#ffb347' : pending ? '#accde1' : '#5fe0b8',
        calm: summary?.askCount==='—' ? remarks.unknown : remarks.boardClear,
        ...face(waiting, 3, (p) => ({ name: title(p), text: p.asks > 1 ? '× ' + p.asks : '' })),
        note:[note,pending && remarks.boardPending].filter(Boolean).join(' · '),
        pending,
        count:summary?.askCount??waiting.reduce((n,p)=>n+p.asks,0),
      },
      busy: {
        title: remarks.boardBusy, tone: '#4be3bb',
        calm: summary?.busyCount==='—' ? remarks.unknown : remarks.boardIdle,
        ...face(active, 3, (p) => ({ name: title(p), text: p.taskTitle || '' })),
        count:summary?.busyCount??active.length,
      },
      helpers: handoff,
    })
    const want = new Map()
    for (const row of handoff) if (row.desk >= 0 && (row.tone === 'busy' || row.tone === 'ask'))
      want.set(row.owner, ['out', room.studio.markAt(row.desk)])
    const next = JSON.stringify([...want])
    if (next === tagged) return
    clearTags()
    tagged = next
    tags = [...want].map(([owner, [act, [x, y, z]]]) =>
      makeSpot({ x, y, z, act, owner, w: 0.97, h: 0.68, least: 20 }))
    spotsAt = 0
  }
  function clearTags() {
    for (const s of tags) s.pin.remove()
    tags = []
    tagged = ''
  }
  let framed=''
  function arrange(resize = false) {
    const focused=scope!=='all|'
    const below=people.filter(p=>p.host===lower()).length
    const above=people.filter(p=>p.host===upper()).length
    // The bay stays the same house whoever is in it: an empty deck, or a filter that
    // matches one person, is no reason to move everybody into another building.
    const bay=theme.id==='harbor' && everyone.every(p=>p.host===lower()||p.host===upper())
    const zones=bay || people.length && below+above===people.length && (focused || (below && above))
      ? zoned(below,above):null
    // A helper may have filled the last spare chair since the last rebuild.
    // Keep the old deck capacities on resize, including the upper index offset.
    const sameCast = resize && plan?.studio && zones && plan.focused===focused &&
      desks.size===people.length && people.every(p=>plan.desks[desks.get(p.id)]?.host===p.host)
    // Keep the same two desk pairs per floor when the eight visitors arrive or leave.
    const seats = visiting && bay ? { lower: 2, upper: 2 } : sameCast
      ? { ...zones, lower: plan.lower, upper: plan.upper }
      : zones
    const want = choosePlan(people.length, theme.id==='harbor', seats, focused, w, h, picture,
      plan && !switching ? shapeOf(plan) : null)
    want.welcome = visiting
    if (want.studio) {
      reserveHomes()
      want.homeCount = addresses.size
    }
    const keep = !switching && plan && plan.welcome === visiting && plan.harbor===want.harbor && shapeOf(plan)===shapeOf(want) &&
      plan.zoned===want.zoned && plan.focused===focused &&
      (zones ? (plan.lower*2>=below && plan.upper*2>=above && plan.pairs<=want.pairs+1 &&
        (!focused || plan.studio || (plan.lower===want.lower && plan.upper===want.upper)))
      : plan.pairs>=want.pairs && plan.pairs<=want.pairs+2)
    const newStreet = keep && want.studio && want.homeCount > 15 && plan.homeCount !== want.homeCount
    if (keep && want.studio) plan.homeCount = want.homeCount
    if (sameCast && keep) return true
    const reshaping = !switching && plan?.studio && want.studio && shapeOf(plan)!==shapeOf(want)
    const restoreTown = reshaping && room.town
    if (!keep) {
      bayReturn=null
      canvas.style.cursor=''
      if (!reshaping) {
        calls.land()
        assembly.reset()
      }
      stow()
      room?.dispose()
      plan = want
      canvas.dataset.shape = shapeOf(plan)
      room = build(scene, plan, theme)
      room.shine(light)
      sky.set(theme.season, plan, theme.dark)
      navigation = navigator(plan)
      crewDirector = director(room, plan, navigation, lines)
      if (reshaping) assembly.reseat(familyView(), crewDirector)
      mountSpots()
      illuminate.fit(Math.hypot(plan.width, plan.depth) / 2 + 2.4)
      layers.sort(room.still)
      desks = switching?new Map():new Map([...desks].filter(([, i]) => i < plan.desks.length))
      for (const [id, a] of crew) {
        // The way out is gone with the old room, so anyone leaving has left.
        if (a.leaving) {
          calls.finish(a)
          a.dispose()
          crew.delete(id)
        } else if (!reshaping || !a.conversation?.gathered || a.at?.kind!=='table') {
          Object.assign(a, { at: null, to: null, next: null, partner: null, errand: false, riding: false })
        }
      }
      touched = false
    }
    if(keep && plan.zoned){
      for(const d of plan.desks)d.host=d.floor?upper():lower()
      room.updatePlates()
    }
    desks = assignDesks(plan.desks, people, desks)
    customize()
    // A burst of helpers must never pile up in the same hatch.
    const burst=people.filter(p=>crew.get(p.id)?.arrival).length>1 ||
      [...crew.values()].some(a=>a.at?.kind==='door' && !a.leaving)
    for (const p of people) {
      const a = crew.get(p.id)
      const base = plan.desks[desks.get(p.id)]
      a.base = base
      a.pin.dataset.deck=String(base.floor+1)
      a.pin.dataset.desk=String(desks.get(p.id))
      if (!a.at) {
        const lead=crew.get(p.lead)
        const sent=a.arrival && opened && !switching && !manual && calls.begin(a,lead)
        a.atDeskBirth=!!(a.arrival && !sent && (plan.studio && focused || burst && !focused) && !switching && !manual)
        if (!sent && opened && !switching && !focused && !burst && a.arrival && !manual) {
          crewDirector.settle(a, { ...plan.door })
          crewDirector.send(a, base)
        } else if (!crewDirector.send(a, base, true)) crewDirector.settle(a, plan.desks[desks.get(p.id)])
        a.until = 0
      } else if (!a.conversation && a.at !== base && !a.until) crewDirector.send(a, base, manual)
      a.arrival=false
    }
    const decks=people.map(p=>p.id+'@'+desks.get(p.id)).sort().join()
    if (!keep) {
      brief()
      renderer.shadowMap.needsUpdate = true
      overview()
      aim(true)
    } else if (!touched && (newStreet || plan.focused && decks !== framed)) {
      overview()
      aim()
    }
    if (restoreTown) addTown(room)
    framed=decks
    return keep
  }
  const afterPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  // A missing show must not take the office or the regular landmark down
  // with it. The common harbor can dress every tower without its show.
  async function holidayModule(festival) {
    if (!festival) return null
    let timer
    try {
      const expired = new Promise(resolve => { timer = setTimeout(resolve, 5000) })
      const harbor = import('./bay-fest.mjs').catch(() => null)
      const show = festival === 'newyear' ? import('./bay-newyear.mjs')
        : import('./bay-fest-play.mjs').then(({ program }) => program(festival))
      const lights = await Promise.race([show.catch(() => null), expired])
      if (lights) return lights
      return { fallback: true, dress: (await Promise.race([harbor, expired]))?.dress }
    } finally { clearTimeout(timer) }
  }
  // Once the office has painted, add the distant village to its cached scenery.
  // Without a sweep to cover a missing town, keep the old room
  // interactive through the asynchronous work and swap just before assembly.
  function addTown(house, job) {
    let pending = !!job
    if (pending) job.waitingTown = true
    else house.loadingTown = true
    const current = () => !closed && !lost && (pending ? changing === job && plan === job.plan : room === house)
    function attach() {
      if (!pending) return
      pending = false
      house.loadingTown = true
      commitDress(job, true)
    }
    const next = job?.next ?? theme
    const lighting = house.lighting ?? holidayModule(next.festival)
    Promise.all([import('./bay-town.mjs'), lighting]).then(async ([{ buildTown, prepareHomes }, lights]) => {
      if (!current()) return
      if (lights?.fallback && !lights.dress) {
        attach()
        // No harbor assets at all. Leave a usable everyday lighthouse.
        theme = { ...theme, festival: '' }
        rebuild()
        dirty = true
        schedule()
        return
      }
      // The aurora is a screen-sized painting. Prepare it separately from
      // both the houses and the frame that first uploads the sky texture.
      const backdrop = (job || house.switched) && lights?.backdrop && { w, h, art: lights.backdrop({w,h,theme:next,room:house}) }
      if (backdrop) {
        await afterPaint()
        if (!current()) return
      }
      // Costumes can change while the sky is painted. Pair the sign and
      // its lot with the same roster, even if a refresh overtook the load.
      let residents, heads
      do {
        residents = everyone
        heads = await prepareHomes(residents, crew)
        if (!current()) return
      } while (residents !== everyone)
      attach()
      reserveHomes()
      house.town = buildTown(house, plan, theme, residents, addresses,(marks)=>{
        if (room !== house || closed) return
        if (marks) layers.sort(house.still)
        layers.spoil(true)
        dirty=true
        schedule()
      },heads)
      trips.setup(house.town,plan,navigation,crewDirector,theme)
      visit.sync(house.town)
      trips.sync(everyone,crew,true)
      // The town and the festival sky both upload large batches. Give the
      // town a paint of its own before adding reflections and moving lights.
      if (!manual && !job?.time && house.switched && lights?.performance) {
        layers.sort(house.still)
        dirty = true
        schedule()
        await afterPaint()
        if (closed || lost || room !== house) return
      }
      // Size the initial office once. Changing landmarks must not move the camera.
      if (!house.switched && !touched && !plan.focused && !trips.active && !perks.active && !reviewCamera && !scan.active) {
        overview()
        Object.assign(view, goal)
        place()
      }
      const atDoor = a => trips.active || a.outside
      if (lights?.performance) {
        const stage = { room: house, plan, view, goal, fit, w, h, theme, camera }
        // Save the chart for the clock, without applying it to the office.
        house.bayOverview = lights.overview
        if (backdrop && backdrop.w === w && backdrop.h === h) stage.backdrop = backdrop.art
        house.newyear = lights.performance(stage, holidayState, atDoor, () => { dirty = true; schedule() })
        warmFestival()
      } else if (lights?.fallback) {
        holidayState.replay = false
        house.harbor = lights.dress({ room: house, plan, view, goal, fit, w, h, theme, camera },
          { windows: () => ['#ffc65b',1.06] })
      }
      house.lit = true
      ready()
      layers.sort(house.still)
      dirty = true
      schedule()
    }).catch(error => {
      if (current()) {
        if (pending) cancelDress()
        stopTurn()
        console.error(error)
        failed?.()
      }
    })
  }
  function ready() {
    const all = [...crew.values()].filter((a) => !a.leaving),
      count = all.filter((a) => a.mesh).length
    if (count === all.length) opened = true
    if(!opened||!room?.station||room.town)progress(count, all.length)
    if (opened) dirty = true
  }
  const arrivals=new Map()
  let resumePending=document.hidden,lastActive=Date.now()
  // An intentionally parked canvas has no frame heartbeat. Its feed is still live.
  const stalled = () => !parked && !manual && !(displayStand.active && displayStand.paused) && Date.now()-lastActive > 20000
  const reconnect = () => { resumePending = true }
  listen(window, 'tide-reconnected', reconnect)
  function show(list,nextScope='all|',signal=null,reported=list,floor=list,fresh=true,stats,events=null,welcome=false,outfit) {
    if (visiting !== welcome) addresses = undefined
    visiting = welcome
    summary=stats
    if (fresh && opened && !resumePending && shown()) activity()
    everyone=floor
    helpers.update(reported,floor)
    assembly.feed(signal,floor)
    asks=stats?.askCount??floor.reduce((n,p)=>n+(certain(p)&&p.asks||0),0)
    busyCount=stats?.busyCount??floor.filter(p=>certain(p)&&p.busy).length
    const previous=people
    switching=scope!==nextScope
    // A resumed feed reconciles the current room. No playback of old arrivals or exits.
    const reconciling=resumePending||document.hidden||stalled()
    // Only a new snapshot settles it. Repainting the old one, on a resize, does not.
    // The first snapshot can precede ResizeObserver. A not-yet-measured canvas
    // is not a hidden panel: that snapshot already established the event baseline.
    resumePending = document.hidden || !visible || mode === 'hidden' || (resumePending && !fresh)
    if(fresh&&shown())delete document.getElementById('drawer').dataset.syncing
    if(!document.hidden)lastActive=Date.now()
    // A whole deck shows real dispatches in place just as the overview does. A list
    // filtered by activity does not, since people come and go there by definition.
    const canSpawn=opened&&shown()&&!switching&&!reconciling&&['all','at:'+lower(),'at:'+upper()].some(s=>nextScope===s+'|')
    const known=new Map(reported.map(p=>[p.id,p]))
    const seen=new Map(previous.map(p=>[p.id,p]))
    const reliable=p=>p&&!p.offline&&!p.unknown&&!p.paused&&!p.failed
    for(const p of list)if(p.kind==='agent'){
      const before=p.lead?seen.get(p.lead):previous.find(m=>m.host===p.host&&m.kind==='bot'&&reliable(m))
      const now=p.lead?known.get(p.lead):before
      if(!arrivals.has(p.id)&&canSpawn&&reliable(before)&&reliable(now)&&reliable(p)&&
         now.host===p.host&&p.busy&&p.recent!==false&&!manual)p.justStarted=true
    }
    // A slip needs both ends: this window saw the helper at work, and now the helper
    // itself reports a finished turn. Neither a first load nor a resume writes one.
    const shownAs=new Map(floor.map(p=>[p.id,p]))
    for(const p of reported)if(p.kind==='agent'&&p.owner){
      const ownerNow=known.get(p.owner)
      // Out of sight for a moment, on either end: whatever ended meanwhile was not seen.
      if(!certain(p)||!ownerNow||!certain(ownerNow)){working.delete(p.id);continue}
      if((p.busy||p.asks)&&reliable(p)){
        slips=slips.filter(s=>s.id!==p.id)
        // A worker already seated on first load can finish before the next
        // snapshot. Record that baseline even while the models are loading.
        working.set(p.id,{owner:p.owner,agent:p.agent,sent:helpers.sent(p.id),name:title(shownAs.get(p.id)??p),model:shownAs.get(p.id)?.model,activity:p.activity||''})
      }else if(!p.unknown&&!p.offline&&working.has(p.id)){
        if(opened&&(p.finished||p.failed)&&!p.busy&&!p.asks&&!reconciling&&reliable(ownerNow)&&ownerNow.host===p.host&&working.get(p.id).owner===p.owner)
          slips=[{id:p.id,at:Date.now(),failed:!!p.failed,told:!!p.failed,...working.get(p.id)},...slips]
        if(!p.paused)working.delete(p.id)
      }
    }
    for(const id of working.keys())if(!known.has(id))working.delete(id)
    // First sight includes a hidden agent in a waiting or idle state. Resuming
    // a turn, filtering or a transport reconnect is not a fresh dispatch.
    for(const p of reported)if(p.kind==='agent'){
      if(p.finished&&!p.busy&&!p.asks&&reliable(p))arrivals.delete(p.id)
      else arrivals.set(p.id,Date.now())
    }
    if(arrivals.size>384)for(const [id,at] of arrivals)if(Date.now()-at>600000)arrivals.delete(id)
    scope=nextScope
    const ids = new Set(list.map((p) => p.id))
    if(switching){highlight='';calls.land();assembly.reset()}
    const placement=JSON.stringify([house.revision,decks.map(d=>[d.id,d.plate])])
    if(seatSignature && placement!==seatSignature){
      desks.clear()
      calls.land()
      assembly.reset()
      for(const a of crew.values())a.until=0
      activity()
    }
    seatSignature=placement
    let outfits = false
    const next = JSON.stringify([scope,theme.id,visiting,placement,list.map(p=>[p.id,p.host,p.lead,!!p.busy,!!p.asks])])
    for (const [id, a] of crew) {
      const p = list.find((q) => q.id === id)
      if(a.leaving){
        // A new turn can reuse a dispatch ID before the old return has landed.
        if(ids.has(a.p.id)||switching||reconciling||reported.some(q=>q.host===a.p.host&&(q.unknown||q.offline))){
          calls.finish(a)
          crewDirector?.leave(a)
          a.dispose()
          crew.delete(id)
        }
        continue
      }
      if(p){
        // The act on stage belongs to the figure, the skill and the name it began with.
        if(a.demonstrating&&(p.model.id!==a.p.model.id||p.roleKey!==a.p.roleKey||p.name!==a.p.name))calls.cancel()
        if(p.model.id!==a.p.model.id||p.model.personal&&p.model.file!==a.p.model.file){
          calls.finish(a)
          outfits = true
          if (outfit?.id === id && outfit.spec.id === p.model.id && outfit.spec.file === p.model.file) {
            a.dress(p.model, outfit.mesh)
            outfit.mesh = null
          } else a.dress(p.model)
        }
        continue
      }
      // A change of scope never animates a departure. A confirmed closing
      // event is required to play the return to the owner.
      const last=known.get(id)
      const owner=a.p.lead&&known.get(a.p.lead)
      const certain=!a.p.unknown&&!a.p.offline&&(!last||!last.unknown&&!last.offline)
      const lost=!certain||reported.some(q=>q.host===a.p.host&&(q.offline||q.kind==='bot'&&q.unknown))
      const terminal=last?.finished===true&&!last.busy&&!last.asks&&reliable(last)&&!a.p.failed
      calls.finish(a)
      const canReturn=terminal&&last.owner===a.p.lead&&reliable(owner)&&owner.host===last.host&&ids.has(a.p.lead)
      // On a single deck the front door may be off screen, so only a return is played.
      const lead=crew.get(a.p.lead)
      const flies=canReturn&&lead?.mesh&&(lead.p.model.partner??manifest.skills?.[lead.p.roleKey]?.helper)===a.p.model.id
      if(!lost&&(!last||terminal)&&canSpawn&&(flies||nextScope==='all|')&&!manual&&crewDirector&&a.at&&a.mesh&&crew.size>1){
        a.leaving=true
        a.pin.remove()
        a.until=0
        crew.delete(id)
        crew.set(Symbol('outbound'),a)
        // The same proof the slip and the whale go by: this window saw it at work and
        // then heard it say that it had finished.
        const proven=flies&&slips.some(s=>s.id===id&&Date.now()-s.at<5000)
        if(proven&&!switching&&!reconciling&&crewDirector.farewell(a,lead,t,view.yaw)){}
        else if(!canReturn||!calls.begin(a,lead,true))crewDirector.send(a,{...plan.door})
        continue
      }
      crewDirector?.leave(a)
      a.dispose()
      a.pin.remove()
      crew.delete(id)
    }
    people = list
    for (const id of desks.keys()) if (!ids.has(id)) desks.delete(id)
    for (const p of list) {
      const a = crew.get(p.id) ?? enter(p)
      paint(a, p)
    }
    if (signature !== next) {
      signature = next
      if (w && h) arrange()
    } else if (outfits && plan) customize()
    if (room?.station) {
      reserveHomes()
      if(room.town && (room.town.homes.length<addresses.size || room.town.changed(everyone)))rebuild()
      if(room.town?.sync(everyone))layers.spoil(true)
      room.town?.outfits(everyone, crew)
      visit.sync(room.town)
      trips.sync(everyone,crew,reconciling||switching)
    }
    if(switching)skills.clear()
    if(fresh){
      const skillEvents=Array.isArray(events)?events.filter(e=>e&&e.kind!=='handoff'&&e.kind!=='reply'):events
      skills.feed(list,skillEvents,reconciling||switching||!opened||!shown()||displayStand.active)
      const launch=newMail(signal,list,reconciling||switching)
      if(reconciling||!signal)room?.town?.mail.cancel()
      else if(launch&&opened&&shown()&&!manual&&!assembly.preview&&!displayStand.active){
        activity()
        room?.town?.mail.send(t)
      }
    }
    muted=reconciling
    brief()
    muted=switching=false
    ready()
    dirty = true
    schedule()
  }
  async function prepareBody(body) {
    if (closed || lost) throw Error('Scene unavailable')
    layers.prepare(body)
    await renderer.compileAsync(body, camera, scene)
    if (closed || lost) throw Error('Scene unavailable')
    body.traverse(o => {
      if (o.isMesh && o.material.map) renderer.initTexture(o.material.map)
    })
  }
  // A fallback can stand in at arrival, but must not become a saved outfit.
  async function prepareOutfit(id, spec) {
    // Avoid replacing all the render targets in the middle of an upload.
    // Network time isn't a long task, so don't add a timer after a slow fetch.
    fitting++
    let mesh
    try {
      mesh = await loadOutfit(spec, manifest)
      if (spec.file && !mesh.file) throw Error('Outfit unavailable')
      await prepareBody(mesh.body)
      return { id, spec, mesh }
    } catch (error) {
      mesh?.dispose()
      throw error
    } finally {
      fitting--
    }
  }
  function enter(p) {
    const a = person(scene, manifest, p, () => {
      a.mesh.warm(light)
      a.pin.dataset.model = a.mesh.file || 'geometry'
      a.pin.dataset.rig = String(a.mesh.posed && (a.mesh.shared || a.mesh.customRig))
      a.pin.hidden = false
      if (p.kind === 'agent' && desks.has(p.id)) brief()
      renderer.shadowMap.needsUpdate = true
      ready()
      schedule()
    }, prepareBody)
    a.arrival = p.justStarted===true
    delete p.justStarted
    a.pin = document.createElement('div')
    a.pin.dataset.kind = p.kind
    a.pin.hidden = true
    pins.append(a.pin)
    crew.set(p.id, a)
    paint(a, p)
    return a
  }
  function mountSpots() {
    for (const s of spots) s.pin.remove()
    spots = room.spots.map(makeSpot)
    spotsAt = 0
  }
  function shine(next) {
    light = next
    illuminate(light)
    scene.background ??= new T.Color()
    scene.background.set(light.fog)
    scene.fog.color.set(light.fog)
    room?.shine(light)
    for (const a of crew.values()) a.mesh?.warm(light)
    layers.spoil()
  }
  /** The same plan and the same people, in a house put up anew around them. */
  function rebuild(prepared) {
    stow()
    if (prepared && shown() && !lost && !closed) {
      retiring = []
      // Bound the handoff even if assembly fails before the next draw.
      retirementTimer = setTimeout(releaseMaterials, 1000)
    }
    room.dispose(retiring)
    room = prepared ?? build(scene, plan, theme)
    if (prepared) {
      room.switched = true
      scene.add(room.world)
    }
    layers.sort(room.still)
    crewDirector.redress(room)
    customize()
    mountSpots()
    brief()
  }
  // ---- The graphics card can lose everything it holds: a driver update, sleep, too many
  // pages at once. The house gave its shapes away once they were drawn, so it is put up
  // again from the plan. Camera, people, open cards and the stand are not touched.
  let lost = false, closed = false, attempt = 0
  listen(canvas, 'webglcontextlost', () => {
    attempt++
    if (closed) return
    lost = true
    cancelGesture()
    clearTimeout(countdownTimer)
    stats.sleep(true)
    stopTurn()
    const pending = changing
    cancelDress()
    // Drop the partial meshes, but retain the latest requested finish.
    if (pending) changing = { plan, next: pending.next, key: pending.key, show: pending.show, steps: [] }
    halt()
    interrupted(true)
  })
  listen(canvas, 'webglcontextrestored', async () => {
    const mine = ++attempt
    while (!(await repaint().then(() => true, () => false))) {
      await new Promise((again) => setTimeout(again, 3000))
      if (mine !== attempt) return
    }
    if (mine !== attempt || closed) return
    illuminate.surround()
    layers.renew()
    stats.renew()
    if (room) {
      if (changing) nextDress(true)
      else rebuild()
      shine(light)
    }
    lost = false
    last = performance.now()
    due = shadowAt = wholeAt = 0
    renderer.shadowMap.needsUpdate = dirty = true
    interrupted(false)
    visibility()
  })
  /** Dress the house for a theme and a moment. The house is only rebuilt when
   * something visible changes, and light always glides to its new level. */
  let changing, turn
  function stopTurn() {
    if (!turn) return
    turn.dispose()
    turn = null
    renderer.shadowMap.needsUpdate = dirty = true
  }
  function allowTurn(next) {
    return mayTurn(theme, next, {
      shown: shown() && opened && room?.lit && !lost && !closed,
      quiet: quietSkills(),
      resuming: resumePending || stalled(),
      // A completed inspection may still have a wake timer. Only the live
      // beam or a conflicting camera should veto the next transition.
      busy: scan.active || coast()?.shining || room?.newyear?.active || perks.active || trips.active ||
        displayStand.active || assembly.preview || calls.previewing || !!reviewCamera ||
        !!pointers.size || plan.focused || zooming || !!visit.active,
    })
  }
  function cancelDress() {
    changing?.house?.dispose()
    changing = null
  }
  function nextDress(immediate = false) {
    const job = changing
    if (!job) return
    if (plan !== job.plan) {
      // A resize may have replaced the entire layout in the meantime.
      cancelDress()
      applyDress(job)
      return
    }
    if (!job.house) job.house = build(new T.Group(), plan, job.next, job.steps)
    else job.steps.shift()?.()
    if (immediate) while (job.steps.length) job.steps.shift()()
    if (job.steps.length) {
      if (!manual) dirty = true
      return
    }
    if (!immediate && job.waitingTown) return
    if (job.waiting && !immediate && allowTurn(job.next)) return
    commitDress(job, immediate)
  }
  function commitDress(job, immediate) {
    job.house.lighting = job.lighting
    const effect = !immediate && job.loaded && allowTurn(job.next)
      ? lanternTurn(layers, room, camera, canvas, w, h) : null
    // An active show can veto the sweep, and a capture can fail.
    if (!immediate && !effect && job.house.station) {
      addTown(job.house, job)
      return
    }
    changing = null
    applyDress(job, job.house, !!effect)
    if (effect) turn = Object.assign(effect, { posture, deadline:performance.now()+5000 })
  }
  function dress(id, now, shape = 'auto', saved) {
    choices.sync(saved)
    choices.migrate(shape)
    if (updatePicture() && plan) layout()
    const next = dressed(themeOf(id), now)
    const key = [next.id, next.phase, next.season, next.festival, next.year].join()
    if (changing?.key === key) {
      changing.next = next
      return
    }
    const show = changing && changing.next.festival === next.festival ? changing.show : null
    cancelDress()
    // A rapid second change must not uncover the first town mid-build.
    if (turn && room.lit && key !== finish) stopTurn()
    // Keep the old room interactive while the next one is being furnished.
    const holiday = theme?.festival !== next.festival
    const time = !holiday && theme?.phase !== next.phase
    if (key !== finish && (room?.town || room?.switched) && (holiday || time) &&
        !lost && shown() && !displayStand.active) {
      const job = changing = { plan, next, key, time, show, steps: [] }
      if (allowTurn(next)) {
        job.waiting = true
        job.lighting = holidayModule(next.festival)
        job.lighting.then(lights => {
          if (changing !== job) return
          job.waiting = false
          job.loaded = !lights?.fallback
          dirty = true
          schedule()
        })
      }
      if (!manual) dirty = true
      schedule()
      return
    }
    applyDress({ next, key, show })
  }
  function applyDress({ next, key, show }, prepared, immediateLight = false) {
    if (key !== finish) {
      if (next.festival !== theme?.festival) {
        // Changing holidays can tear down the old room before its last tick.
        if (room?.newyear?.riding) room.newyear.cancel(view, goal, quietSkills())
        Object.assign(holidayState, { play: null, cue: null, replay: false, after: null, silenced: false, stoppedOn: null }, show)
      }
      finish = key
      theme = next
      if (room) {
        rebuild(prepared)
        sky.set(theme.season, plan, theme.dark)
      }
    } else if (JSON.stringify(target) === JSON.stringify(next.light)) {
      if ((manual || parked) && room?.newyear?.clockDue()) {dirty=true;schedule()}
      return
    }
    target = next.light
    if (!light || manual || immediateLight) {
      shine(target)
      lightAge = 1
    } else {
      lightFrom = light
      lightAge = 0
      shine(light)
    }
    renderer.shadowMap.needsUpdate = true
    dirty = true
    schedule()
  }
  const shown = () => visible && !document.hidden && w > 0 && h > 0
  // Deadlines never interrupt a performance, an actual commute or its return.
  const showRunning = () => !!turn || room?.newyear?.active || holidayState.replay || skills.playing || assembly.preview ||
    perks.moving || trips.calling || coast()?.mailing() || motionUntil > t || calls.active || visit.answering
  const engaged = () => performance.now() < activeUntil || showRunning()
  const finishing = () => showRunning() || assembly.moving || room?.town?.mail.boat.visible || whaleAt ||
    homing || lightAge < 1 || changing || room?.station?.transitioning || room?.newyear?.cue?.at < 0 ||
    strolling || quick || !opened
  const expired = now => manual || now - lastInput >= REST[chosen].stop
  function needsFrame() {
    if (dirty) return true
    if (displayStand.active) return !displayStand.paused
    if (manual) return motionUntil > t || calls.previewing || assembly.preview
    // The RAF timestamp can precede the deadline even when this check is
    // already past it. Keep Auto awake until draw restores full resolution.
    return !expired(performance.now()) || mode === 'live' || finishing() || (chosen === 'auto' && crisp.step > 0)
  }
  function activity(now = performance.now()) {
    activeUntil = Math.max(activeUntil, now + 1450)
    dirty = true
    schedule()
  }
  let releaseTimer, visitTimer, countdownTimer
  function gear() {
    const next = renderGear(chosen, shown(), engaged(), performance.now() - lastInput)
    if (next === mode) return
    if(next==='hidden'){
      cancelGesture()
      // Keep short tab switches warm. Reclaim only reproducible frame and
      // shadow targets, never the camera, cast or their network resources.
      releaseTimer = setTimeout(() => {
        if (closed || lost || shown()) return
        layers.release()
        renderer.renderLists.dispose()
        // Covered panels can stay full-sized for their entire hidden life.
        renderer.setDrawingBufferSize(1, 1, 1)
        measureResources()
        shadowAt = wholeAt = 0
        dirty = true
      }, 20_000)
      stopTurn()
      // Resume a holiday change with the old town still visible, even if
      // the panel was hidden before we could start preparing the new one.
      if (changing && ((!manual && changing.time) || !room?.town)) nextDress(true)
      clearTimeout(visitTimer)
      clearTimeout(countdownTimer)
      pins.classList.add('quiet')
      stats.sleep(true)
      resting=false
      resumePending=true
      // Hide stale rows before the host can expose the frame again. A resize
      // repaints the previous snapshot and cannot settle this flag.
      if(!!document.documentElement.dataset.desktop)document.getElementById('drawer').dataset.syncing='true'
    }
    if (mode === 'hidden') {
      clearTimeout(releaseTimer)
      sharpen()
      inputSince = lastInput = performance.now()
      activeUntil = lastInput + 1450
    }
    mode = canvas.dataset.mode = next
    attend(mode)
  }
  function halt() {
    releaseMaterials()
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame = timer = 0
  }
  function timeChanged() {
    if (!shown() || closed || lost) return
    if (trips.sync(everyone,crew)) {
      dirty = true
      schedule()
    } else if (parked) planWakeups()
  }
  function planWakeups() {
    clearTimeout(visitTimer)
    clearTimeout(countdownTimer)
    const next = trips.nextVisit
    if (!manual && next) visitTimer = setTimeout(timeChanged, Math.max(0, next - Date.now()))
    if (quietSkills() || chosen === 'live' || displayStand.active) return
    const show = room?.newyear
    const at = show?.countdownAt?.()
    if (!at) return
    // The minute heartbeat may have just missed 23:59. Once awake, cue.at < 0
    // keeps the normal animation loop running until the fireworks take over.
    countdownTimer = setTimeout(() => {
      if (closed || lost || !shown() || quietSkills() || room?.newyear !== show) return
      dirty = true
      schedule()
    }, Math.max(0, at - Date.now()))
  }
  listen(reduced, 'change', () => {
    clearTimeout(countdownTimer)
    dirty = true
    schedule()
  })
  // A still room only needs preparation callbacks until the town takes over.
  function preparingStill() {
    return manual && changing && !changing.waitingTown && !displayStand.active
  }
  function schedule() {
    if (closed || lost || !plan || !shown()) return
    if (!needsFrame() && !preparingStill()) {
      parked = true
      planWakeups()
      due = 0
      pins.classList.add('quiet')
      stats.sleep()
      return
    }
    if (mode === 'ambient' && engaged()) {
      if (timer) halt()
      due = 0
    }
    if (frame || timer) return
    if (mode === 'ambient' && due)
      // Sleep through the frames in between instead of waking up to skip them.
      timer = setTimeout(
        () => {
          timer = 0
          frame = requestAnimationFrame(draw)
        },
        Math.max(0, due - performance.now() - 8),
      )
    else frame = requestAnimationFrame(draw)
  }
  /** Any sign of a person brings back full speed on the very next frame. */
  function wake(e) {
    if (e.target?.closest?.('#metrics')) return
    if (e.type === 'pointermove' && !pointers.size && !e.buttons && !stirred(e)) return
    const now = performance.now()
    if (parked || resting || manual || now - lastInput >= REST[chosen].quiet) inputSince = now
    lastInput = now
    if (e.type === 'pointerenter' || (e.type === 'pointermove' && !pointers.size && !e.buttons)) {
      if (!manual && (resting || parked)) activity(lastInput)
      return
    }
    activity(lastInput)
  }
  listen(document.documentElement, 'pointerenter', wake, { passive: true })
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown'])
    listen(window, type, wake, { passive: true, capture: true })
  function draw(now) {
    frame = 0
    if (closed || lost || !shown()) return
    gear()
    if (preparingStill() && !needsFrame()) {
      nextDress()
      return schedule()
    }
    const quiet = manual || now - lastInput >= REST[chosen].quiet
    const slow = !manual && mode === 'ambient' && quiet
    // A single hover or reply shouldn't launch a long, unrelated coffee trip.
    // Let ongoing walks finish and start new ones during sustained interaction.
    const outings = quiet || lastInput - inputSince < 900 ? 'pause' : 'free'
    const cap = slow && chosen === 'eco' ? (finishing() ? 8 : 4) : Infinity
    const beat = 1000/stats.rate(mode,plan.narrow,strolling,cap)
    if (now < due - (mode === 'live' ? 2 : 8)) return schedule()
    due = (now - due > beat ? now : due) + beat
    // Keep weather and character animation running through Auto's 30 FPS interval.
    resting = slow && (chosen === 'eco' || expired(now))
    if ((resting || parked) && crisp.step && crisp.reset()) {
      stats.clarity(0)
      sharpen()
    }
    pins.classList.toggle('quiet', manual || slow || scan.active || displayStand.active)
    stats.wake()
    const real = Math.max(0, Math.min((now - last) / 1000, slow && !parked ? 0.3 : 0.15))
    if(stalled())resumePending=true
    if (parked) {
      clearTimeout(visitTimer)
      clearTimeout(countdownTimer)
    }
    parked = false
    lastActive=Date.now()
    last = now
    dirty = false
    if(displayStand.active){
      stopTurn()
      renderer.info.reset()
      stats.begin(now)
      try{displayStand.tick(real,w,h,manual || expired(now))}finally{stats.end()}
      measureFrame()
      schedule()
      return
    }
    const live = !manual || motionUntil > t || calls.previewing || assembly.preview,
      dt = live ? real : 0
    t += dt
    room.harbor?.(t,new Date(),quietSkills(),false)
    room.newyear?.before(t,manual || reduced.matches,view,goal,fit,w,h,
      (holidayState.replay ? holidayState.keepView : touched && !room?.newyear?.riding) ||
      !!reviewCamera || calls.previewing || assembly.preview || scan.active || trips.active ||
      !!document.querySelector('#confirm[open],#card[data-open="true"],#slip[data-open="true"]'),
      perks.active || trips.active || coast()?.mailing(), changing?.time)
    if (announced !== playingFestival()) {
      announced = playingFestival()
      showChanged()
    }
    // The calendar can start a festival after this frame's idle decision,
    // without a pointer event. Switch gears before painting its first frame.
    if (mode === 'ambient' && room.newyear?.active) gear()
    if (glide(real)) dirty = true
    place(perks.lens ?? view)
    const frameScale = fit.scale * frameView.zoom
    const stance = [frameView.yaw, frameView.pitch, frameView.x, frameView.z, frameScale, w, h].join()
    if (stance !== posture) {
      posture = stance
      spotsAt = 0
      calmAt = now + 95
      if (!zooming) layers.spoil()
    }
    const calm = (now >= calmAt || manual) && lightAge >= 1
    if (calm && quick && crisp.reset()) stats.clarity(0)
    room.lettering?.update(project, stance, w, h, calm || manual)
    if (quick === calm || (zooming && (calm || ratio !== grain(0)))) {
      quick = !calm
      if (calm) zooming = false
      sharpen()
      if (!zooming) layers.spoil(true)
    }
    if (lightAge < 1) {
      lightAge = Math.min(1, lightAge + real / 1.4)
      shine(blend(lightFrom, target, lightAge * lightAge * (3 - 2 * lightAge)))
      renderer.shadowMap.needsUpdate = true
      dirty = true
    }
    const all = [...crew.values()]
    if (!trips.active) assembly.update(t,all,familyView(),crewDirector,view.yaw)
    room.bayState?.({asks,meeting:assembly.meeting,participants:assembly.count,busy:busyCount,still:manual})
    if(room.station?.tide(real))layers.spoil(true)
    room.town?.tick(t)
    room.cabin?.tick(now, quietSkills(), assembly.usesTable, room.newyear?.cue, project, frameScale)
    room.tick(t, acts, frameScale * ratio, camera)
    if (!resting) sky.tick(t)
    fx.tick(t, acts, room.turntable, camera)
    calls.before(t,all)
    if (room.newyear?.active) skills.yieldToShow()
    else skills.before()
    for(const a of all)if(a.replyAt!=null){
      const phase=(t-a.replyAt-.49)/.46
      if(phase>=1)delete a.replyAt
      else if(phase>=0)a.nodCue=(a.nodCue||0)+.29*Math.sin(phase*Math.PI)
    }
    trips.tick(everyone,crew,t,dt,manual,!plan.focused && !trips.active && room.newyear?.cue.watch)
    room.newyear?.pose(all, crewDirector, navigation, t)
    const bell = room.station?.bell
    if (bell?.swinging) {
      if (quietSkills()) bell.rest()
      else bell.tick(dt)
      layers.lend(bell.body, bell.swinging)
    }
    perks.before(t)
    if (perks.moving) hold(.12)
    crewDirector.update(all, t, dt, acts, frameView.yaw, manual, outings)
    calls.after(t,dt,frameView.yaw)
    skills.after(frameView.yaw,frameScale)
    perks.after(t,view,w,h,fit.scale*view.zoom,project,ground,theme.phase)
    assembly.props(t,frameView.yaw,frameScale)
    room.station?.tick(t,all)
    scan.tick(t,crew,project,w,h)
    visit.tick(w,h,manual||reduced.matches,posture)
    shoreline(dt)
    room.newyear?.tick(camera, w, h, frameView.zoom, light)
    // From the side the right-hand monitors face the viewer. No picture needed.
    const facing = frameView.yaw > 0.6 && frameScale > 58
    room.peek(
      new Set([...crewDirector.peeking].filter((i) => !facing || plan.desks[i].yaw > 0)),
      crewDirector.guests,
      camera,
      dt,
      t,
      mode !== 'live',
      resting,
    )
    for (const a of all)
      if (a.noted !== a.note && !a.leaving) {
        a.noted = a.note
        paint(a, a.p)
      }
    for (const a of all) {
      const f = a.five
      if (!f?.slot) continue
      hold(0.5)
      if (f.met && !f.rang && t > f.met + 0.5) {
        // The work changes hands here, so its slip need not wait for the way home.
        f.rang = a.handed = true
        const k = 0.42
        calls.touch(tmp.set(a.x + (f.peer.x - a.x) * k, floorY + a.y + 1.75, a.z + (f.peer.z - a.z) * k), t, frameView.yaw)
      }
      if (!f.over) continue
      a.five = null
      if (a.phase !== 'settled') crewDirector.settle(a, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, floor: Number(a.y > 2), kind: 'five' })
      if (!calls.begin(a, f.peer, true)) crewDirector.send(a, { ...plan.door })
    }
    for (const [id, a] of crew)
      if (a.leaving && !a.transfer && !a.five && a.phase === 'settled' && !a.next) {
        crewDirector.leave(a)
        a.dispose()
        crew.delete(id)
      }
    if (homing && homeward().size !== homing) brief()
    const labels = label(now, dt)
    if(room.bayBeacon&&!assembly.preview&&!calls.previewing){
      const {x:bx,y:by,z:bz}=room.bayBeacon.getWorldPosition(tmp)
      const [x,y]=project(bx,by,bz)
      beacon.hidden=x<6||x>w-6||y<9||y>h-10
      const {baseTop,radius,plaque}=room.bayBeacon.userData
      const scale=frameScale
      const r=Math.round(Math.max(27,scale*radius+8))
      const bottom=project(bx,baseTop,bz)[1]
      const top=project(bx,plaque.y,bz)[1]+Math.sin(frameView.pitch)*scale*plaque.rim+2
      scan.place(!beacon.hidden&&room.town&&!trips.active&&{x,top,base:bottom,shaft:scale*plaque.width},w,h,labels)
      const size=2*r+'px',length=Math.ceil(Math.max(2*r,bottom-y+r+6))+'px'
      if(beacon.style.width!==size)beacon.style.width=size
      if(beacon.style.height!==length)beacon.style.height=length
      beacon.style.transform='translate('+Math.round(x-r)+'px,'+Math.round(y-r)+'px)'
      const title=scan.active?remarks.stopInspect:remarks.beacon
      if(beacon.title!==title){beacon.title=title;beacon.setAttribute('aria-label',title)}
    }else {beacon.hidden=true;scan.place()}
    const moving = trips.calling || calls.active || all.some((a) => a.road || a.phase !== 'settled' || a.grow < 1)
    // Walkers need a shadow that keeps up. Seated people hardly change theirs.
    const crowd = chosen === 'auto' && mode === 'ambient' && calm && layers.kept && all.length >= 15
    // A snap home (or back to a desk) can change casters without a walking frame.
    for (const a of all) {
      if (a.shadowVisible !== a.anchor.visible) {
        a.shadowVisible = a.anchor.visible
        shadowAt = wholeAt = 0
      }
    }
    const casting = moving || showRunning() || assembly.active || bell?.swinging ||
      (!resting && all.some(a => a.anchor.visible && a.mesh))
    if ((casting && now > shadowAt) || strolling !== moving || !shadowAt) {
      // The scissor clips the composite, not the shadow map. In a busy
      // sidebar a walker still reskins every seated character in that pass.
      // Skip one shadow refresh between steps, never a character update.
      shadowAt = now + (moving ? (crowd ? 114 : 60) : 1500)
      renderer.shadowMap.needsUpdate = true
    }
    strolling = moving
    // Between two full rounds only the shadows of those on the move change.
    let area = null
    if (renderer.shadowMap.needsUpdate && now < wholeAt) {
      const reach = 5.5 * frameScale
      const here = all
        .filter((a) => a.mesh && (a.road || a.phase !== 'settled' || a.grow < 1))
        .map((a) => project(a.x, floorY + a.y, a.z))
      if (bell?.swinging) here.push(project(...bell.at))
      const near = [...here, ...walked]
      walked = here
      if (near.length) {
        const xs = near.map(([x]) => x),
          ys = near.map(([, y]) => h - y),
          clip = (v, m) => Math.round(Math.max(0, Math.min(m, v)) * ratio),
          x = clip(Math.min(...xs) - reach, w),
          y = clip(Math.min(...ys) - reach, h)
        area = [x, y, clip(Math.max(...xs) + reach, w) - x, clip(Math.max(...ys) + reach, h) - y]
      }
    } else if (renderer.shadowMap.needsUpdate) wholeAt = now + 1500
    renderer.info.reset()
    // Neither a frame that draws the house anew nor one on the move says what it costs to stay.
    stats.begin(now,calm&&layers.kept?mode:'')
    try {
      if (turn && (turn.posture !== posture || quietSkills() || scan.active || coast()?.shining ||
        perks.active || room.newyear?.active || (!room.lit && now > turn.deadline) || !turn.advance(room,t,room.lit))) stopTurn()
      const singleFrame = !needsFrame()
      if (turn) layers.turn(room.world,turn,()=>layers.draw(calm,renderer.shadowMap.needsUpdate,now,area,false,singleFrame))
      else layers.draw(calm, renderer.shadowMap.needsUpdate, now, area, zooming && !moving && !showRunning(), singleFrame)
    } finally {
      if (retiring) releaseMaterials()
      stats.end()
    }
    measureFrame()
    if (opened && room.station && !room.loadingTown) addTown(room)
    if (changing) nextDress()
    schedule()
  }
  function metric(name, value) {
    const text = String(value)
    if (canvas.dataset[name] !== text) canvas.dataset[name] = text
  }
  function measureResources(){
    metric('kept', layers.kept&&!displayStand.active)
    metric('geometries', renderer.info.memory.geometries)
    metric('textures', renderer.info.memory.textures)
  }
  function measureFrame(){
    measureResources()
    metric('calls', renderer.info.render.calls)
    metric('triangles', renderer.info.render.triangles)
    canvas.dataset.frames = String(++rendered)
  }
  function visibility() {
    if(document.hidden){
      resumePending=true
      room?.town?.mail.cancel()
    }
    gear()
    if (mode === 'hidden') { skills.clear();halt() }
    else {
      due = 0
      dirty = true
      schedule()
    }
  }
  listen(document, 'visibilitychange', visibility)
  const stopObserving = observePanel(canvas, (inView) => {
    visible = inView
    visibility()
  })
  const resize = new ResizeObserver(layout)
  resize.observe(canvas)

  function zoomAt(px, py, factor) {
    stopShowCamera()
    // Keep the sidebar sharp through the whole gesture. A manual still
    // may have only one frame to redraw, including in a wide editor.
    if ((sidebar || manual) && !zooming) {
      zooming = true
      if (crisp.reset()) stats.clarity(crisp.step)
    }
    const before = ground(px, py)
    goal.zoom = Math.max(.28, Math.min(8, goal.zoom * factor))
    const after = ground(px, py)
    goal.x += before[0] - after[0]
    goal.z += before[1] - after[1]
    touched = true
    onMove()
    aim(false, true)
  }
  /** Move the picture by this many pixels, right under the fingers. */
  function slide(dx, dy) {
    stopShowCamera()
    const a = ground(0, 0),
      b = ground(dx, dy)
    goal.x -= b[0] - a[0]
    goal.z -= b[1] - a[1]
    touched = true
    onMove()
    aim(true, true)
  }
  function magnify(amount) {
    stopShowCamera()
    if (amount === 0) {
      overview()
      aim()
    } else zoomAt(w / 2, h / 2, amount)
  }
  // Only the explicit Locate action borrows the camera. Keep the first view
  // across multiple lookups, including any pending return from the clock.
  let reviewCamera
  function rememberReview(){
    stopShowCamera()
    reviewCamera??={goal:{...goal},touched,bayReturn}
  }
  function leaveReview(){
    if(!reviewCamera)return
    touched=reviewCamera.touched
    bayReturn=reviewCamera.bayReturn
    Object.assign(goal,reviewCamera.goal)
    reviewCamera=null
    aim()
  }
  function focus(id, area) {
    const a = crew.get(id)
    if (!a || !plan) return false
    if(area)rememberReview()
    else stopShowCamera()
    bayReturn=null
    const from = a.outside ? a : a.next ?? a.to ?? a.at
    // Look from the side where faces, and any guest at the desk, are in the open.
    const desk = from.kind === 'pair' ? a.partner?.at : from
    if (goal.yaw < 0.6)
      goal.yaw = desk?.kind === 'desk' && desk.yaw < 0 ? -0.22 : plan.narrow ? 0.08 : 0.22
    if (area) {
      const height = a.mesh ? (a.mesh.height - (a.state === 'seated' ? a.mesh.seatDrop : 0)) * (a.scale ?? 1) : 2
      Object.assign(goal, reviewFocus(area, w, h, fit.scale, goal, {
        x: from.chairX ?? from.x, z: from.chairZ ?? from.z, y: floorY + from.y + height/2,
      }))
      // The review lens may need to pan beyond the normal drag bounds.
      if (manual) Object.assign(view, goal)
      halt()
      due = 0
      inputSince = lastInput = performance.now()
      activity(lastInput)
    } else {
      goal.zoom = Math.max(1, Math.min(8, Math.min(w,h)/8 / fit.scale))
      const lift = (from.y + (a.inside?.48:1.3)) / Math.tan(goal.pitch)
      goal.x = from.x - Math.sin(goal.yaw) * lift
      goal.z = from.z - Math.cos(goal.yaw) * lift
      aim()
    }
    clearTimeout(highlightTimer)
    crew.get(highlight)?.pin.classList.remove('mark')
    highlight = id
    a.face.append(locateRing)
    a.pin.classList.add('mark')
    // A still or parked scene may have no next frame to clear the marker.
    highlightTimer = setTimeout(() => {
      crew.get(highlight)?.pin.classList.remove('mark')
      locateRing.remove()
      highlight = ''
      invalidateNames()
    }, 3600)
    touched = true
    return true
  }
  // Two fingers on a trackpad slide the picture and a pinch zooms, as on a map. A
  // mouse wheel zooms. Chrome reports trackpads as exactly three wheel units per
  // pixel. Decide once per gesture, so its last slow steps cannot change meaning.
  let glided = -1e9,
    sliding = false
  listen(surface,
    'wheel',
    (e) => {
      e.preventDefault()
      if (!plan) return
      visit.moved()
      const r = canvas.getBoundingClientRect(),
        fine = e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.wheelDeltaY + 3 * e.deltaY) < 0.5)
      if (e.timeStamp - glided > 220) sliding = fine
      glided = e.timeStamp
      if (e.ctrlKey || e.metaKey || !sliding)
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0018)))
      else slide(-e.deltaX, -e.deltaY)
    },
    { passive: false },
  )

  // Drag to pan, right-drag or Shift-drag to turn, two fingers to do both.
  // Gestures may start on a character, so a click only counts without movement.
  // Fingertips are never quite still, so they get more slack than a mouse.
  let moved = 0,
    slack = 5
  // A release outside the window may never deliver pointerup to this page.
  function cancelGesture() {
    pointers.clear()
    surface.classList.remove('dragging')
    goBack = null
  }
  listen(window, 'blur', cancelGesture)
  listen(surface, 'contextmenu', (e) => e.preventDefault())
  listen(surface, 'pointerdown', (e) => {
    // The first finger down means no other is, even if one was never seen leaving.
    if (e.isPrimary) pointers.clear()
    if (!pointers.size) moved = 0
    slack = e.pointerType === 'touch' ? 12 : 5
    // A repaint can replace both buttons between press and release. Keep the
    // scoped member ID and commit only on release, never on contextmenu.
    const touch = e.pointerType === 'touch'
    const context = e.button === 2 || (!touch && e.button === 0 && e.ctrlKey && /mac/i.test(window.navigator.platform))
    const member = (context || touch) && menuTargets.get(e.target.closest('button'))
    if (member && context) hover('')
    if (pointers.size) moved = Math.max(moved, slack)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.shiftKey,
      member, touch, since: e.timeStamp })
  })
  listen(window, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p || !plan) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    moved = Math.max(moved, Math.abs(dx) + Math.abs(dy))
    if (moved < slack) return
    stopShowCamera()
    visit.moved()
    surface.classList.add('dragging')
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1]
    if (other) {
      const spread =
        Math.hypot(e.clientX - other.x, e.clientY - other.y) /
        Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
      const r = canvas.getBoundingClientRect()
      goal.yaw -=
        Math.atan2(e.clientY - other.y, e.clientX - other.x) -
          Math.atan2(p.y - other.y, p.x - other.x) || 0
      zoomAt((e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top, spread)
    } else if (p.turn) {
      goal.yaw -= dx * 0.005
      goal.pitch += dy * 0.004
    } else {
      slide(dx, dy)
    }
    p.x = e.clientX
    p.y = e.clientY
    touched = true
    onMove()
    aim(true, true)
  })
  for (const type of ['pointerup', 'pointercancel'])
    listen(window, type, (e) => {
      const p = pointers.get(e.pointerId)
      pointers.delete(e.pointerId)
      if (!pointers.size) surface.classList.remove('dragging')
      if (type !== 'pointerup' || !p?.member || moved >= slack) return
      const distance = Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y)
      if (distance < slack && p.touch && e.timeStamp - p.since < 500) return
      moved = slack // Consume the click synthesized after a long press or Control-click.
      if (distance >= slack) return
      // Touch implicitly captures the original target even if it has moved.
      const hit = p.touch ? document.elementFromPoint(e.clientX, e.clientY) : e.target
      const origin = hit?.closest?.('button')
      if (origin?.isConnected && menuTargets.get(origin) === p.member) hover(p.member, true, origin)
    })
  listen(surface,
    'click',
    (e) => {
      // Keyboard activation has no pointerdown to reset an earlier orbit.
      if ((e.detail === 0 && !e.pointerType) || moved < slack) return
      e.stopPropagation()
      e.preventDefault()
      moved = 0
    },
    true,
  )
  const visit=visitors(surface,canvas,crew,project,home=>{
    stopShowCamera()
    scan.stop()
    const previous={goal:{...goal},touched,bayReturn}
    const [x,y,z]=home.window, yaw=home.yaw, pitch=.69
    const reach=y/Math.tan(pitch)
    const zoom=Math.min(w/5.35,h/6.37)/fit.scale/home.scale
    Object.assign(goal,{yaw,pitch,zoom,x:x-Math.sin(yaw)*reach,z:z-Math.cos(yaw)*reach})
    touched=true
    bayReturn=null
    aim(manual||reduced.matches)
    const to={...goal}
    return ()=>{
      if(Object.keys(to).some(k=>goal[k]!==to[k]))return
      Object.assign(goal,previous.goal)
      touched=previous.touched
      bayReturn=previous.bayReturn
      aim(manual||reduced.matches)
    }
  },id=>{if(!crew.has(id))everybody();locate(id)},()=>{layers.prepare(scene);dirty=true;schedule()},window.cornerDemo?.preview ? null : id=>act('bottle',id))
  const picker=new T.Raycaster()
  function targetOnShore(e){
    if (!room?.town || calls.previewing || assembly.preview || displayStand.active) return null
    const r=canvas.getBoundingClientRect()
    picker.setFromCamera({x:(e.clientX-r.left)*2/r.width-1,y:1-(e.clientY-r.top)*2/r.height},camera)
    const hit=room.station?.fore?.pick(picker.ray, everyone)
    if(hit) return hit
    const shore=room.town.pick(picker.ray)
    return trips.active && shore!=='clock' ? null : shore
  }
  function plateAt(e){
    if(!room?.floorSigns?.length || !decks.some(d=>d.full))return
    const {left,top}=canvas.getBoundingClientRect()
    const x=e.clientX-left,y=e.clientY-top
    const i=signRects(room.floorSigns.slice(0,2),project).findIndex(r=>r.left<=x&&x<=r.right&&r.top<=y&&y<=r.bottom)
    return decks[i]?.full
  }
  const clockTip=document.createElement('span')
  clockTip.className='clock-tip'
  clockTip.hidden=true
  surface.append(clockTip)
  let tipWidth=0, tipHeight=0
  listen(canvas, 'pointerdown',()=>{clockTip.hidden=true})
  listen(canvas, 'pointermove',e=>{
    if (e.pointerType!=='mouse'||pointers.size) return
    const hit=targetOnShore(e)
    const plate=plateAt(e)
    canvas.style.cursor=hit||plate?'pointer':''
    clockTip.hidden=hit!=='clock'
    if (!clockTip.hidden) {
      const title=bayReturn ? tr('点击回到办公室','Click to return to the office') : tr('点击查看海湾全景','Click to see the whole bay')
      if(clockTip.textContent!==title){
        clockTip.textContent=title
        tipWidth=clockTip.offsetWidth
        tipHeight=clockTip.offsetHeight
      }
      clockTip.style.left=Math.max(8,Math.min(e.clientX+12,innerWidth-tipWidth-8))+'px'
      clockTip.style.top=Math.max(8,e.clientY-tipHeight-12)+'px'
    }
    const helperTitle=plate||(hit?.helper?hit.name:'')
    if(helperTitle!==canvas.title){
      if(helperTitle)canvas.title=helperTitle
      else canvas.removeAttribute('title')
    }
    room?.station?.fore?.seal?.hover(hit==='seal')
    visit.point(hit==='clock'||hit==='seal'||hit?.helper?null:hit)
  })
  listen(canvas, 'pointerleave',()=>{
    clockTip.hidden=true
    canvas.removeAttribute('title')
    canvas.style.cursor=''
    room?.station?.fore?.seal?.hover(false)
    visit.point(null)
  })
  listen(canvas, 'click',e=>{
    const plate=plateAt(e)
    if(plate)return notify(plate)
    const hit=targetOnShore(e)
    if (!hit) {
      room?.newyear?.launch?.(e.offsetX, e.offsetY)
      return visit.dismiss()
    }
    if(hit==='seal'){
      const span=room.station.fore.seal.play(t)
      if(span){hold(span);schedule()}
      return
    }
    if(hit==='clock'){visit.dismiss();return seeBay()}
    if(hit.helper){visit.dismiss();return act('helper',hit.helper)}
    visit.visit(hit)
  })
  listen(surface, 'dblclick', (e) => {
    if (!e.target.closest('.pin, .hot') && !targetOnShore(e)) magnify(0)
  })
  /** Say everything again in another language. `remarks`, `lines` and `spotNames`
   * have already changed. */
  function relabel() {
    if (room) mountSpots()
    clearTags()
    brief()
    for (const a of crew.values()) {
      Object.assign(a, { say: '', line: '', painted: '' })
      paint(a, a.p)
    }
    dirty = true
    schedule()
  }
  async function showSkill(id,spec,label){
    const a=crew.get(id)
    if(!a?.mesh || !a.base || a.leaving || a.p.offline || a.p.unknown)return false
    spec??=a.p.model
    if(quietSkills() || a.outside || a.inside || a.road || (assembly.active && !assembly.preview) || a.transfer || a.signal)
      return displayStand.show(spec.id ?? a.p.roleKey)
    calls.cancel()
    assembly.stop(true)
    const saved={...goal},wasTouched=touched
    const oldScope=scope
    const cancel=event=>{
      if(!stageEscape(event))return
      event.preventDefault()
      calls.cancel()
    }
    const ok=await calls.preview(a,spec,()=>{
      demoTag.hidden=true
      delete canvas.dataset.demo
      delete pins.dataset.preview
      window.removeEventListener('keydown',cancel)
      if(scope===oldScope && crew.get(id)===a){
        Object.assign(goal,saved)
        touched=wasTouched
        if(!wasTouched)overview()
        aim(manual)
      }
      dirty=true
      schedule()
    })
    if(!ok)return false
    if(a.at!==a.base || a.phase!=='settled'){
      crewDirector.settle(a,a.base)
      a.riding=false
      a.partner=null
      a.until=0
    }
    focus(id)
    goal.zoom=Math.max(1,Math.min(8,Math.min(w/5.55,h/5.95)/fit.scale))
    goal.pitch=.408
    goal.yaw=a.base.yaw<0?-.265:.282
    const lift=(a.base.y+2.55)/Math.tan(goal.pitch)
    goal.x=a.base.x-Math.sin(goal.yaw)*lift
    goal.z=a.base.z-Math.cos(goal.yaw)*lift
    aim(manual)
    canvas.dataset.demo=a.p.model.id
    pins.dataset.preview='true'
    const zh=document.documentElement.lang.startsWith('zh')
    demoTag.textContent=(zh?'演示 · ':'Preview · ')+a.p.name+' · '+label+'   ×'
    demoTag.setAttribute('aria-label',(zh?'关闭演示 · ':'Close preview · ')+a.p.name+' · '+label)
    demoTag.hidden=false
    listen(window, 'keydown',cancel)
    halt();due=0;dirty=true;schedule()
    return true
  }
  /** Give the graphics memory back now, not whenever the page is collected. */
  function close() {
    if (closed) return
    closed = true
    attempt++
    clearTimeout(releaseTimer)
    clearTimeout(visitTimer)
    clearTimeout(countdownTimer)
    clearTimeout(highlightTimer)
    resize.disconnect()
    events.abort()
    cancelGesture()
    stow()
    cancelDress()
    skills.clear()
    fx.close()
    sky.dispose()
    displayStand.destroy()
    clockTip.remove()
    visit.dispose()
    scan.close()
    assembly.close();beacon.remove()
    halt()
    calls.close();clearTimeout(fading);clearTimeout(noticing)
    demoTag.remove()
    stopObserving()
    clearTags()
    for (const { pin } of spots) {
      clearTimeout(pin.rung)
      pin.remove()
    }
    for (const actor of crew.values()) {
      actor.pin.remove()
      actor.dispose()
    }
    crew.clear()
    room?.dispose()
    stats.close()
    layers.dispose()
    illuminate.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {
    show, prepareOutfit,
    warmBottle,
    warmFestival,
    get bottleMotion(){return !manual && !reduced.matches && shown()},
    bottleSent(id,queued){
      nextDress(true)
      if (!this.bottleMotion || !coast() || !opened) return false
      if(!crew.has(id)) everybody()
      const a=crew.get(id)
      if(!atHand(a)||coast().mailing()||trips.active||scan.active)return false
      yieldFestival()
      if(a.away){overview();aim()}
      layers.prepare(coast().prepareBottle())
      hold(coast().post(t,a,{
        queued,
        ok: () => atHand(a) && !a.star && !trips.active,
        open: at => {
          if(!queued&&!a.p.busy&&!a.inside&&!a.road&&!a.skill)
            a.cue={from:at-.34,until:at+1.05,sit:'raise',stand:'cheer'}
        },
      }))
      schedule()
      return true
    },
    /** Only the bell. People who are already on their way need no second call. */
    strikeBell(){
      const bell=room?.station?.bell
      if(!bell)return
      if(quietSkills()){
        // Nothing swings in a still picture, so the bell lights up instead.
        const {pin}=spots.find(s=>s.rings)??{}
        if(!pin)return
        pin.classList.add('rung')
        clearTimeout(pin.rung)
        pin.rung=setTimeout(()=>pin.classList.remove('rung'),1600)
        return
      }
      bell.strike()
      hold(5)
      dirty=true;schedule()
    },
    ring(done){
      nextDress(true)
      if(!crewDirector||!opened||trips.active||assembly.preview||calls.previewing)return false
      visit.dismiss()
      scan.stop()
      if (festivalShow()) holidayState.replay = false
      room?.newyear?.stopCamera()
      room?.newyear?.dismiss(crewDirector)
      everybody()
      assembly.dismissLive()
      trips.gather(done)
      this.strikeBell()
      overview();aim(manual)
      if(!manual){hold(6);activeUntil=performance.now()+6000}
      dirty=true;schedule()
      return true
    },
    // The review sheet can also open from the keyboard, without a pointerdown outside the house.
    stopScan(){visit.dismiss();scan.stop()},
    skipRoll(){trips.skip();dirty=true;schedule()},
    dismissRoll(){assembly.dismissLive();trips.dismiss(everyone,crew);overview();aim(manual);dirty=true;schedule()},
    timeChanged,
    location(id){return crew.get(id)?.visit},
    get shapeMode(){return choices.at(canvas.clientWidth, canvas.clientHeight)},
    setShapeMode(value) {
      choices.pick(canvas.clientWidth, canvas.clientHeight, value)
      if (updatePicture() && plan) layout()
    },
    get nameMode(){return allNames ? 'all' : 'calm'},
    setNameMode(value) {
      allNames = value === 'all'
      try { localStorage.setItem(namesKey, value) } catch {}
      invalidateNames()
    },
    expandName(id) {
      if (id === expandedName) return
      expandedName = id
      dirty = true
      schedule()
    },
    sync:stats.sync,
    get awaitingResume(){return !document.hidden&&(resumePending||stalled())},
    relabel,
    close,
    dress,
    get playingFestival(){return playingFestival()},
    get showReady(){return !changing && !turn && room?.lit && room.newyear && theme.festival},
    get showCue(){return room?.newyear?.cue},
    get showStatic(){return manual || reduced.matches},
    resetShowView(){
      assembly.stop(true)
      calls.cancel()
      perks.stop()
      scan.stop()
      visit.dismiss()
      overview()
      aim(true)
    },
    stopFestival,
    replayNewYear(){
      const arriving = changing && changing.next.festival !== theme?.festival
      if (room?.harbor && !arriving) return
      visit.dismiss()
      scan.stop()
      perks.stop()
      coast()?.cancelBottle()
      activity()
      const request = { replay: true, keepView: false, stoppedOn: null }
      if (arriving) changing.show = request
      else Object.assign(holidayState, request)
      dirty=true
      schedule()
    },
    magnify,
    memberButton(id){return crew.get(id)?.face},
    seeBay,
    focus,
    leaveReview,
    received(id, message, answer=false) {
      const a=crew.get(id)
      if(!a)return
      if(answer&&shown()&&!displayStand.active)skills.reply(id)
      else if(!quietSkills())a.replyAt=t
      if(!quietSkills())hold(1.1)
      dirty=true
      schedule()
      a.pin.dataset.receipt=message
      a.pin.style.setProperty('--receipt-rise',a.speech.style.bottom || '44px')
      clearTimeout(a.receiptTimer)
      a.receiptTimer=setTimeout(()=>{delete a.pin.dataset.receipt},2200)
    },
    perform,
    showSkill,
    tour(view){
      if(view==='talk')startConversation()
      else return displayStand.show(view)
    },
    get handoff(){return handoff},
    /** Finished helpers this window has seen come back, newest first. */
    get slips(){const flying=homeward();return slips.filter(s=>!flying.has(s.id))},
    // The canvas fills the viewport. These are the same coordinates used in
    // label(), so a moving review card never has to measure the DOM.
    selectDesk(id) {
      if (deskSelection === id) return
      crew.get(deskSelection)?.pin.removeAttribute('data-desk-selected')
      deskSelection = id
      const a = crew.get(id)
      if (!a) return
      a.pin.setAttribute('data-desk-selected', '')
      if (!shown() || a.at?.kind !== 'desk') return
      const span = quietSkills() ? 0 : crewDirector?.glance(a, t, false, true)
      if (span) {
        hold(span)
        activity()
      }
      // A still scene supplies this selection with one fresh set of obstacles.
      dirty = true
      schedule()
    },
    reviewBounds(id){
      const s=fit.scale*frameView.zoom
      if(!id){
        const spot=spots.find(p=>p.act==='board')
        if(!spot)return null
        const [x,y]=project(spot.x,spot.y,spot.z)
        const u=Math.max(spot.least??24,s*spot.w)/2,v=Math.max(spot.least??24,s*spot.h)/2
        return {left:x-u,right:x+u,top:y-v,bottom:y+v,x,y}
      }
      const a=crew.get(id)
      if(!a?.mesh||a.sx===undefined)return null
      const x=a.sx,u=Math.max(13,.6*s)
      const box={x,y:(a.sy+a.foot)/2,left:x-u,right:x+u,top:a.sy-4,bottom:a.foot}
      if(a.dom.visible&&a.plate&&a.plateX!=null){
        box.left=Math.min(box.left,a.plateX-a.plate.width/2)
        box.right=Math.max(box.right,a.plateX+a.plate.width/2)
        box.top=Math.min(box.top,a.plateY)
        box.bottom=Math.max(box.bottom,a.plateY+a.plate.height)
      }
      return box
    },
    /** Where to hang a menu for somebody, in window coordinates. */
    anchor(id) {
      const a = crew.get(id)
      if (!a?.mesh || a.sx === undefined) return null
      const r = canvas.getBoundingClientRect()
      return {
        x: r.left + a.sx,
        y: r.top + a.sy,
        foot: r.top + a.foot,
        half: 0.6 * fit.scale * frameView.zoom,
      }
    },
  }
}
