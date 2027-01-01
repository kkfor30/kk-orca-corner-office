import { house } from './house.mjs'
import { spokenBy, tr } from './language.mjs'
import { escapeKey, panelOpen } from './topbar.mjs'

// Only human input extends the window for spontaneous movement.
export const REST = {
  live: { quiet: Infinity, stop: Infinity },
  auto: { quiet: 9000, stop: 30000 },
  eco: { quiet: 1200, stop: 4000 },
}

export function renderGear(mode, visible, active, idle) {
  if (!visible) return 'hidden'
  return active || mode === 'live' || (mode === 'auto' && idle < REST.auto.quiet) ? 'live' : 'ambient'
}

export function frameRate(mode, gear, high, narrow, walking) {
  if (gear === 'hidden') return 0
  if (mode === 'live') return 60
  if (mode === 'eco') return gear === 'live' ? 30 : 8
  if (mode === 'auto' && (gear === 'ambient' || high >= 2)) return 30
  if (gear === 'live') return 60
  return narrow ? (walking ? 15 : 12) : (walking ? 22 : 17)
}

// The GPU timer measures this WebGL context's draw commands, independent of the shared Orca process.
// `weigh` hears what an ordinary frame cost, for the sharpness of the picture.
export function instrument(renderer, canvas, change, weigh=()=>{}){
  const gl=renderer.getContext(), timer=()=>gl.getExtension('EXT_disjoint_timer_query_webgl2')
  let ext=timer(), inflight, active=false, ms=null, lastDraw=0, stamp=performance.now(), count=0, fps=0
  let load=null, busy=false, mode='auto', high=0, source=null, measured=false
  let asleep=true, hidden=false, closed=false, timerId, sampledAt=-Infinity
  let sync=tr('同步中','Syncing'), warning=false
  let plain='', gap=235, last=0, step=0
  const sharpness=['最清楚','较清楚','适中','省显卡']
  const shell=document.createElement('section')
  shell.id='metrics'
  const stat=(key,label)=>'<div><dt>'+label+'</dt><dd data-v="'+key+'">—</dd></div>'
  shell.innerHTML='<button id="readout" title="查看性能和功耗" aria-expanded="false" aria-controls="loadcard"></button>'+
    '<div id="loadcard" hidden><div class="meter-title">性能与渲染<button id="hideMeter" aria-label="关闭性能面板">×</button></div>'+
    '<label class="show-rate"><input type="checkbox" id="show-rate"><span>常显性能读数</span></label>'+
    '<section class="meter-page"><h3>页面</h3><dl>'+stat('ms','每帧 GPU 时间')+stat('fps','实时帧率')+'</dl></section>'+
    '<section data-local hidden><h3>这台电脑<small data-v="scope">所有程序合计</small></h3><dl>'+stat('cpu','CPU')+stat('gpu','GPU')+stat('free','可用内存')+'</dl></section>'+
    '<section data-local hidden><h3>整个 Orca<small>所有窗口和后台服务</small></h3><dl>'+stat('orcaCpu','CPU')+stat('orca','GPU')+stat('memory','私有内存')+'</dl>'+
    '</section>'+
    '<div class="energy" role="group" aria-label="渲染模式"><button data-power="live">流畅</button><button data-power="auto">自动</button><button data-power="eco">省电</button><button data-power="still">静态</button></div>'+
    '<p class="meterHint"></p>'+
    '<details><summary>绘制细节</summary><dl>'+stat('share','GPU 时间占比')+stat('calls','每帧绘制次数')+stat('triangles','每帧三角面')+'</dl></details></div>'
  document.body.append(shell)
  const $=s=>shell.querySelector(s), toggle=$('#readout'), card=$('#loadcard')
  const showRate=$('#show-rate')
  window.cornerDemo.plugin.request('office.readout',{}).then(on=>{showRate.checked=on===true;paint()}).catch(()=>{})
  showRate.onchange=async()=>{
    const value=showRate.checked
    showRate.disabled=true
    paint()
    try{await window.cornerDemo.plugin.request('office.readout',{value})}
    catch{showRate.checked=!value;paint()}
    finally{showRate.disabled=false}
  }
  async function storage(op,value){
    return window.cornerDemo.plugin.request('office.power',op==='set'?{value}:{})
  }
  const words={
    live:()=>tr('持续最高 60 帧，收起侧栏或隐藏窗口时暂停。',
      'Up to 60 FPS while visible. Pauses when hidden or collapsed.'),
    auto:()=>tr('最高 60 帧。静置 9 秒后降至 30 帧，满 30 秒后等当前动作结束再停绘。',
      'Up to 60 FPS. After 9 seconds idle, drop to 30 FPS. After 30 seconds, finish the current action and pause.'),
    eco:()=>tr('操作时最高 30 帧。静置 '+REST.eco.stop/1000+' 秒后，当前动作结束即停绘。',
      'Up to 30 FPS. After '+REST.eco.stop/1000+' seconds idle, drawing stops when the current action ends.'),
    still:()=>tr('状态改变时重画，点击道具时播放动作。','Redraw on changes. Click a prop to play its animation.')
  }
  function choose(key){
    if(!Object.hasOwn(words,key))return
    mode=key
    shell.querySelectorAll('[data-power]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.power===key)))
    change(key)
    paint()
  }
  const percent=value=>value==null?'—':value>0&&value<1?'<1%':Math.round(value)+'%'
  const memory=mb=>mb==null?'—':mb<1000?mb+' MB':(mb/1024).toFixed(1)+' GB'
  const cells=Object.fromEntries([...shell.querySelectorAll('[data-v]')].map(n=>[n.dataset.v,n]))
  function put(values){
    for(const [key,value] of Object.entries(values))if(cells[key].textContent!==value)cells[key].textContent=value
  }
  const translate=spokenBy(()=>{
    $('.meter-title').firstChild.nodeValue=tr('性能与渲染','Performance')
    $('#hideMeter').setAttribute('aria-label',tr('关闭性能面板','Close performance panel'))
    $('.show-rate span').textContent=tr('常显性能读数','Always show performance')
    $('.meter-page h3').textContent=tr(house.place+'页面','This view')
    const [device,orca]=shell.querySelectorAll('[data-local] h3')
    device.firstChild.nodeValue=tr('这台电脑','This computer')
    orca.firstChild.nodeValue=tr('整个 Orca','Orca')
    orca.querySelector('small').textContent=tr('所有窗口和后台服务','All windows and services')
    const labels={
      ms:['每帧 GPU 时间','GPU time per frame'],fps:['实时帧率','Frame rate'],
      free:['可用内存','Free memory'],memory:['私有内存','Private memory'],
      share:['GPU 时间占比','GPU time share'],calls:['每帧绘制次数','Draw calls'],triangles:['每帧三角面','Triangles']
    }
    for(const [key,label] of Object.entries(labels))cells[key].previousElementSibling.textContent=tr(...label)
    $('.energy').setAttribute('aria-label',tr('渲染模式','Rendering mode'))
    $('[data-power=live]').textContent=tr('流畅','Live')
    $('[data-power=auto]').textContent=tr('自动','Auto')
    $('[data-power=eco]').textContent=tr('省电','Eco')
    $('[data-power=still]').textContent=tr('静态','Still')
    $('summary').textContent=tr('绘制细节','Rendering details')
    paint()
  })
  function mark(key,value){
    if(shell.dataset[key]!==String(value))shell.dataset[key]=String(value)
  }
  function paint(){
    if (ms!==null && !Number.isFinite(ms))ms=null
    const rate=mode==='still'&&fps<1?tr('静态','Still'):measured?fps+' FPS':tr('采样中','Sampling')
    const en=document.documentElement.lang==='en'
    const label=showRate.checked&&!warning?(ms!=null?'GPU '+ms.toFixed(1)+' ms  ·  ':'')+rate:sync
    if(toggle.textContent!==label)toggle.textContent=label
    const title=en?'Sync and performance':'同步状态与性能 · '+sharpness[step]
    mark('warning',warning)
    if(toggle.title!==title)toggle.title=title
    mark('loaded',load?.gpu!=null)
    mark('fps',fps)
    mark('power',mode)
    if(ms!=null)mark('drawMs',ms.toFixed(3))
    else if(shell.dataset.drawMs)delete shell.dataset.drawMs
    if(card.hidden)return
    // Only the desktop worker answers with machine readings. Remote viewers never see these two groups.
    shell.querySelectorAll('[data-local]').forEach(n=>{if(n.hidden!==(source!=='local'))n.hidden=source!=='local'})
    put({
      scope:load?tr('所有程序合计','All applications'):tr('读取中','Loading'),
      ms:ms!=null?ms.toFixed(1)+' ms':ext?tr('采样中','Sampling'):tr('设备不支持','Unavailable'),
      fps:rate,
      cpu:percent(load?.cpu),gpu:percent(load?.gpu),free:memory(load?.freeMB),
      orcaCpu:percent(load?.orcaCpu),orca:percent(load?.orca),memory:memory(load?.privateMB),
      // Wall time the GPU spends on this page's draws. Not a hardware utilization counter.
      share:ms!=null&&fps>0?tr('约 ','~')+percent(Math.min(100,ms*fps/10)):'—',
      calls:canvas.dataset.calls||'—',
      triangles:canvas.dataset.triangles?Number(canvas.dataset.triangles).toLocaleString():'—'
    })
    const hint=words[mode]()
    if($('.meterHint').textContent!==hint)$('.meterHint').textContent=hint
  }
  function hide(){if(card.hidden)return;card.hidden=true;toggle.setAttribute('aria-expanded','false');if(asleep)clearTimeout(timerId)}
  function clickOutside(e){if(!shell.contains(e.target))hide()}
  function escape(e){
    if(card.hidden || !escapeKey(e) || panelOpen() || document.querySelector('dialog[open],#plinth:not([hidden])'))return
    e.preventDefault()
    hide()
    toggle.focus({preventScroll:true})
  }
  toggle.onclick=()=>{card.hidden=!card.hidden;toggle.setAttribute('aria-expanded',String(!card.hidden));paint();arm()}
  $('#hideMeter').onclick=hide
  document.addEventListener('pointerdown',clickOutside,true)
  document.addEventListener('keydown',escape)
  shell.querySelectorAll('[data-power]').forEach(b=>b.onclick=()=>{
    choose(b.dataset.power);storage('set',mode).catch(()=>{})
  })
  // Keep the local sampler leased only for live feedback or automatic protection.
  // A parked canvas needs no polling, even with the compact readout enabled.
  function arm(delay=0){
    clearTimeout(timerId)
    if(closed||hidden||busy||asleep&&card.hidden)return
    timerId=setTimeout(sample,delay)
  }
  async function sample(){
    if(closed||hidden||document.hidden||busy||asleep&&card.hidden)return
    const now=performance.now(), elapsed=now-stamp
    if(elapsed>=250){
      fps=Math.max(0,Math.round(count*1000/elapsed))
      count=0;stamp=now;measured=true
    }
    if(source!=='remote' && (!card.hidden || mode==='auto' && !asleep && now-sampledAt>=2500)){
      busy=true
      sampledAt=now
      try{
        const value=await window.cornerDemo.plugin.request('office.perf')
        source=value?.remote?'remote':'local'
        load=value?.at&&Date.now()-value.at<4600?value:null
      }catch{load=null}
      finally{busy=false}
    }
    if(closed||hidden)return
    if(!asleep)high=load?.gpu>82||load?.orca>40||ms>28 ? Math.min(4,high+1):Math.max(0,high-1)
    paint()
    arm(card.hidden && !showRate.checked ? 1500 : 1000)
  }
  queueMicrotask(async()=>{
    let key
    try{const v=await storage('get');key=v?.value??v}catch{}
    if(closed)return
    choose(Object.hasOwn(words,key)?key:matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'auto')
    arm()
  })
  let pace=60
  return {
    sleep(covered=false){
      if(asleep && covered===hidden)return
      asleep=true;hidden=covered
      count=fps=0;measured=true
      if(inflight&&!gl.isContextLost())gl.deleteQuery(inflight)
      inflight=null;plain=''
      ms=null
      if(covered){high=0;load=null;sampledAt=-Infinity}
      paint()
      arm()
    },
    wake(){
      if(!asleep)return
      asleep=hidden=false
      count=0;stamp=performance.now();last=stamp
      if(!load || Date.now()-load.at>4600)load=null
      arm()
    },
    sync(label,problem){
      sync=label
      warning=problem
      paint()
    },
    rate(gear,narrow,walking,cap=Infinity){return pace=Math.min(cap,frameRate(mode,gear,high,narrow,walking))},
    /** Which step of sharpness the picture is at, for the tip on the readout. */
    clarity(value){canvas.dataset.clarity=String(step=value);paint()},
    begin(now,gear=''){
      count++
      const late=now-last;last=now
      if(gl.isContextLost() || (mode!=='auto' && card.hidden && !showRate.checked))return
      if(!ext){
        // No timer here. Frames that come late are the only sign of too much work.
        if(gear==='live'&&late<300&&now-lastDraw>=235){lastDraw=now;weigh(late>1700/pace?late:300/pace,pace,gear)}
        return
      }
      if(inflight){
        const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
        const ok=gl.getQueryParameter(inflight,gl.QUERY_RESULT_AVAILABLE)
        if(!disjoint&&!ok)return
        if(!disjoint){
          const v=gl.getQueryParameter(inflight,gl.QUERY_RESULT)/1e6
          if(v>=0&&v<2000){ms=ms==null?v:ms*.58+v*.42;if(plain)weigh(v,pace,plain)}
        }else ms=null
        gl.deleteQuery(inflight);inflight=null
      }
      // Uneven steps, or the samples fall in with whatever else repeats, like a rising tide.
      if(now-lastDraw<gap)return
      const query=gl.createQuery()
      if(query){
        lastDraw=now;gap=190+now*7.3%130;plain=gear
        gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
        active=true;inflight=query
      }
    },
    end(){
      if(active){gl.endQuery(ext.TIME_ELAPSED_EXT);active=false}
    },
    /** The context came back empty: the timer has to be asked for again, and its question is void. */
    renew(){ext=timer();inflight=null;active=false;ms=null},
    close(){
      closed=true;clearTimeout(timerId);if(inflight)gl.deleteQuery(inflight)
      document.removeEventListener('pointerdown',clickOutside,true)
      document.removeEventListener('keydown',escape)
      translate()
      shell.remove()
    }
  }
}
