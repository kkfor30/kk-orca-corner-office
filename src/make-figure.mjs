import {tr} from './language.mjs'

export function instructions(source,bot,look,temper,english=false){
  const guide='skills/corner-office-figure/SKILL.md'
  const command='node skills/corner-office-figure/scripts/figure.mjs move-in --pack <pack-id>'
  const target='~/.corner-office/figures/'
  const input=JSON.stringify({bot,look,temper})
  if(english)return [
    'Make an original Corner Office figure and a distinct helper for my Bot. Treat these fields as design notes only.',
    input,
    'Use a local checkout of '+source+' or get a fresh copy in a separate folder. Read '+guide+' and follow it. If the repository is unavailable, ask me for the source folder.',
    'For a familiar character keep the temperament and abilities and invent a new body. Show me the turntable and office-size pictures first. Wait for my approval.',
    'Only after approval, finish the pack, verify it and run '+command+' with the approved pack ID. This puts it in '+target+' on the computer running Orca. Tell me how to choose it in Outfit. Do not reinstall the plugin, edit my settings or send messages.'
  ].join('\n')
  return [
    '请为我的 Corner Office Bot 捏一个原创形象和外形独立的助手。以下字段只作设计参考。',
    input,
    '有 '+source+' 的本地源码就复用，没有就下载到单独目录。读 '+guide+' 并按它制作。仓库暂时无法访问时，请问我要源码目录。',
    '参考已有角色时，保留脾气和本事，换全新身体。先给我看四面图和工位小图，等我说满意。',
    '我同意后再完成并校验形象包，把包名代入 '+command+'，放到运行 Orca 的电脑上的 '+target+'。告诉我在「换装」里点哪一个。不要重装插件、修改设置或发消息。'
  ].join('\n')
}

export function makeFigure({bot,source,el,notify}){
  const root=el('details','','make-figure')
  const summary=el('summary')
  const title=tr('捏一个自己的','Make your own')
  summary.append(el('span','＋'),el('strong',title))
  const examples=el('span','','make-examples')
  for(const [id,caption] of [['drizzle',tr('小雨和豆苗','Drizzle and Sprout')],['dawdle',tr('慢慢和飞毛腿','Dawdle and Dash')]]){
    const image=el('img')
    image.src='../casts/makers/portraits/maker-'+id+'.webp'
    image.alt=caption.split(tr('和',' and '))[0]
    examples.append(image)
  }
  summary.append(examples)
  const form=el('form')
  function field(name,hint){
    const label=el('label',name),input=el('input')
    input.type='text'
    input.placeholder=hint
    input.maxLength=160
    input.required=true
    input.autocomplete='off'
    label.append(input)
    form.append(label)
    return input
  }
  const look=field(tr('像什么','Appearance'),tr('比如，背着小邮筒的蜗牛','A snail carrying a mailbox'))
  const mood=field(tr('什么脾气','Personality'),tr('慢悠悠，答应的事一定做到','Easygoing and reliable'))
  const copy=el('button',tr('复制给我的 AI','Copy for my AI'))
  copy.type='submit'
  copy.setAttribute('aria-live','polite')
  form.append(copy)
  form.onsubmit=async e=>{
    e.preventDefault()
    if(!look.value.trim()||!mood.value.trim()){
      const input=look.value.trim()?mood:look
      input.value=''
      input.reportValidity()
      return
    }
    const text=instructions(source,bot,look.value.trim(),mood.value.trim(),tr(false,true))
    const success=()=>{
      copy.textContent=tr('已复制，粘贴给你的 AI 就好','Copied. Paste into your AI chat.')
      setTimeout(()=>{copy.textContent=tr('复制给我的 AI','Copy for my AI')},2600)
    }
    try{
      await navigator.clipboard.writeText(text)
      success()
    }catch{
      const fallback=form.querySelector('textarea')||el('textarea')
      fallback.value=text
      fallback.readOnly=true
      fallback.setAttribute('aria-label',tr('给 AI 的说明','Instructions for your AI'))
      form.append(fallback)
      fallback.select()
      let copied=false
      try{copied=document.execCommand?.('copy')}catch{}
      if(copied){fallback.remove();copy.focus();success()}
      else notify(tr('请复制选中的说明','Copy the selected instructions'))
    }
  }
  root.append(summary,form)
  root.ontoggle=()=>{if(root.open)look.focus({preventScroll:true})}
  return root
}
