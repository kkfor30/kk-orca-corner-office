const cast=new Map()
for(const [routine,ids] of Object.entries({
  'backflip-star':'wild-spark ali-squirrel qa buddy-grok moe-deepseek',
  'levitate-halo':'wild-breeze maker-drizzle ai-dev buddy-spectra moe-anti',
  'holo-strike':'architect data buddy-capsule moe-codex moe-open',
  'radar-crouch':'wild-map maker-nightwatch debug ops buddy-open',
  'whirlwind-spark':'wild-surf wild-rudder painter buddy-azure moe-qwen',
  'flag-charge':'wild-polar operations buddy-coral moe-claude',
  'spotlight-pose':'wild-focus studio video buddy-kimi moe-gemini',
  'bounce-juggle':'wild-orca maker-dawdle planner buddy-qwen buddy-glm',
  'hammer-shock':'wild-cargo builder research buddy-anti moe-glm',
  'zen-orbit':'wild-ink wild-flare reader moe-kimi moe-grok'
}))for(const id of ids.split(' '))cast.set(id,routine)
const routines=new Set(cast.values())
const engines={claude:'#ed7656',codex:'#2586ff',gemini:'#9662ff',deepseek:'#1264d8',
  anti:'#28b9ac',kimi:'#4776e7',open:'#048e87',grok:'#53566c',qwen:'#9352ee',glm:'#197dda'}
const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)
export function signature(spec,skill){
  const id=spec?.id,custom=skill?.emote??spec?.emote
  const fallback=spec?.rig==='buddy'?'bounce-juggle':'zen-orbit'
  const routine=routines.has(custom?.routine)?custom.routine:cast.get(id)??fallback
  const engine=id?.startsWith('moe-')?engines[id.slice(4)]:id?.startsWith('buddy-')?spec.color:null
  const color=[custom?.color,engine,spec?.ink,skill?.stage?.ink,spec?.color].find(hex)??'#1aaab9'
  const accent=[custom?.color,engine,skill?.stage?.rim,spec?.color].find(hex)??color
  return {routine,color,accent,explicit:cast.has(id)}
}

const labels = {
  'backflip-star': ['星光后空翻', 'Starlight flip'],
  'levitate-halo': ['光环悬浮', 'Halo levitation'],
  'holo-strike': ['全息操控', 'Holographic console'],
  'radar-crouch': ['雷达扫描', 'Radar sweep'],
  'whirlwind-spark': ['旋风转身', 'Whirlwind spin'],
  'flag-charge': ['挥旗冲刺', 'Flag dash'],
  'spotlight-pose': ['聚光亮相', 'Spotlight pose'],
  'bounce-juggle': ['弹跳杂耍', 'Juggling bounce'],
  'hammer-shock': ['重锤冲击', 'Hammer strike'],
  'zen-orbit': ['星轨冥想', 'Orbital meditation'],
}
export const moveLabel = (spec, skill) => labels[signature(spec, skill).routine]
