import { house } from './house.mjs'
// The GPU timer measures this WebGL context's draw commands, independent of the shared Orca process.
// `weigh` hears what an ordinary frame cost, for the sharpness of the picture.
export function instrument(renderer, canvas, change, weigh=()=>{}){
  const gl=renderer.getContext(), timer=()=>gl.getExtension('EXT_disjoint_timer_query_webgl2')
  let ext=timer(), inflight, active=false, ms=null, lastDraw=0, stamp=performance.now(), count=0, fps=0
  let load=null, busy=false, mode='auto', high=0, source=null, measured=false
  let sync='同步中', warning=false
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
    '<div class="energy" role="group" aria-label="渲染模式"><button data-power="auto">自动</button><button data-power="eco">省电</button><button data-power="still">静态</button></div>'+
    '<p class="meterHint"></p>'+
    '<details><summary>绘制细节</summary><dl>'+stat('share','GPU 时间占比')+stat('calls','每帧绘制次数')+stat('triangles','每帧三角面')+'</dl></details></div>'
  shell.querySelector('.meter-page h3').textContent=house.place+'页面'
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
  const words={auto:'闲时降低帧率，操作时提速。',eco:'闲时 8 帧，操作时最高 30 帧。',still:'状态改变时重画，点击道具时播放动作。'}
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
  function paint(){
    if (ms!==null && !Number.isFinite(ms))ms=null
    const rate=mode==='still'&&fps<1?'静态':measured?fps+' FPS':'采样中'
    const en=document.documentElement.lang==='en'
    const label=showRate.checked&&!warning?(ms!=null?'GPU '+ms.toFixed(1)+' ms  ·  ':'')+rate:sync
    if(toggle.textContent!==label)toggle.textContent=label
    const title=en?'Sync and performance':'同步状态与性能 · '+sharpness[step]
    shell.dataset.warning=String(warning)
    if(toggle.title!==title)toggle.title=title
    shell.dataset.loaded=String(load?.gpu!=null)
    shell.dataset.fps=String(fps)
    shell.dataset.power=mode
    if(ms!=null)shell.dataset.drawMs=ms.toFixed(3)
    if(card.hidden)return
    // Only the desktop worker answers with machine readings. Remote viewers never see these two groups.
    shell.querySelectorAll('[data-local]').forEach(n=>{n.hidden=source!=='local'})
    put({
      scope:load?'所有程序合计':'读取中',
      ms:ms!=null?ms.toFixed(1)+' ms':ext?'采样中':'设备不支持',
      fps:rate,
      cpu:percent(load?.cpu),gpu:percent(load?.gpu),free:memory(load?.freeMB),
      orcaCpu:percent(load?.orcaCpu),orca:percent(load?.orca),memory:memory(load?.privateMB),
      // Wall time the GPU spends on this page's draws. Not a hardware utilization counter.
      share:ms!=null&&fps>0?'约 '+percent(Math.min(100,ms*fps/10)):'—',
      calls:canvas.dataset.calls||'—',
      triangles:canvas.dataset.triangles?Number(canvas.dataset.triangles).toLocaleString():'—'
    })
    $('.meterHint').textContent=words[mode]
  }
  function hide(){card.hidden=true;toggle.setAttribute('aria-expanded','false')}
  function clickOutside(e){if(!shell.contains(e.target))hide()}
  function escape(e){if(e.key==='Escape')hide()}
  toggle.onclick=()=>{card.hidden=!card.hidden;toggle.setAttribute('aria-expanded',String(!card.hidden));paint()}
  $('#hideMeter').onclick=hide
  document.addEventListener('pointerdown',clickOutside,true)
  document.addEventListener('keydown',escape)
  shell.querySelectorAll('[data-power]').forEach(b=>b.onclick=()=>{
    choose(b.dataset.power);storage('set',mode).catch(()=>{})
  })
  async function sample(){
    const now=performance.now()
    if(!document.hidden&&canvas.dataset.mode!=='hidden'&&!busy){
      // The first storage reply can land in the same timer quantum as construction.
      const elapsed=now-stamp
      if(elapsed>=250){
        fps=Math.max(0,Math.round(count*1000/elapsed))
        count=0;stamp=now;measured=true
      }
      if(source!=='remote'){
        busy=true
        try{
          const value=await window.cornerDemo.plugin.request('office.perf')
          source=value?.remote?'remote':'local'
          load=value?.at&&Date.now()-value.at<4600?value:null
        }catch{load=null}
        finally{busy=false}
      }
      high=load?.gpu>82||load?.orca>40||ms>28 ? Math.min(4,high+1):Math.max(0,high-1)
      paint()
    }
  }
  function reset(){
    count=0;stamp=performance.now();ms=null;fps=0;high=0;measured=false
    if(!document.hidden)sample()
  }
  const interval=setInterval(sample,1000)
  document.addEventListener('visibilitychange',reset)
  queueMicrotask(async()=>{
    let key
    try{const v=await storage('get');key=v?.value??v}catch{}
    choose(Object.hasOwn(words,key)?key:matchMedia('(prefers-reduced-motion: reduce)').matches?'still':'auto')
    await sample()
  })
  const rate=(live,narrow,walking)=>{
      if(mode==='eco')return live?30:8
      if(mode==='auto'&&high>=2)return live?30:narrow?8:10
      if(live)return 60
      return narrow?(walking?15:12):(walking?22:17)
  }
  let pace=60
  return {
    sync(label,problem){
      sync=label
      warning=problem
      $('.show-rate span').textContent=document.documentElement.lang==='en'?'Always show performance':'常显性能读数'
      paint()
    },
    rate(live,narrow,walking,cap=Infinity){return pace=Math.min(cap,rate(live,narrow,walking))},
    /** Which step of sharpness the picture is at, for the tip on the readout. */
    clarity(value){canvas.dataset.clarity=String(step=value);paint()},
    begin(now,gear=''){
      count++
      const late=now-last;last=now
      if(gl.isContextLost())return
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
      clearInterval(interval);if(inflight)gl.deleteQuery(inflight)
      document.removeEventListener('visibilitychange',reset)
      document.removeEventListener('pointerdown',clickOutside,true)
      document.removeEventListener('keydown',escape)
      shell.remove()
    }
  }
}
