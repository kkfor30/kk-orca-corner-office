import { enginePets, engineLabel } from '../registry.mjs'

export const catalog = new Map([
  ['boat', { name: '纸船', en: 'Boat' }],
  ['bottle', { name: '漂流瓶', en: 'Bottle' }],
  ['lantern', { name: '小灯笼', en: 'Lantern' }],
  ['shell', { name: '海螺', en: 'Shell' }],
  ['sub', { name: '小潜艇', en: 'Sub' }],
  ['buoy', { name: '浮标', en: 'Buoy' }],
  ['chip-clam', { name: '芯片蚌', en: 'Chip Clam' }],
  ['fiddler-qa', { name: '招潮蟹', en: 'Fiddler Crab' }],
  ['clap-gull', { name: '拍板鸥', en: 'Clap Gull' }],
  ['beacon-kid', { name: '灯塔仔', en: 'Beacon Kid' }],
])
export const defaultStyle = 'bottle'

// Keep the printed overview sheet and the deterministic "each" rotation in their original order.
export const partners = new Map([
  ['call-polar', '巡航帆', 'Sail'], ['call-breeze', '信使云', 'Cloud'],
  ['call-beat', '小鼓手', 'Drummer'], ['call-surf', '声呐鳐', 'Sonar ray'],
  ['call-rudder', '扳手蟹', 'Rivet crab'], ['call-star', '环星', 'Ringed star'],
  ['call-focus', '小胶卷', 'Roll'], ['call-orca', '泡泡水母', 'Bubbles'],
  ['call-ink', '墨斗章鱼', 'Inkling'], ['call-flare', '回声蝠', 'Echo'],
  ['call-cargo', '快递箱', 'Parcel'], ['call-sprout', '豆苗', 'Sprout'],
  ['call-dash', '飞毛腿', 'Dash'], ['call-wake-bell', '响叮当', 'Ting'],
].map(([id, name, en]) => [id, { name, en }]))

const titles = {
  claude: ['像素橘蟹', 'Pixel Crab'], codex: ['蓝白小机', 'Blue Bot'],
  gemini: ['悬浮霓虹蕉', 'Neon banana'], deepseek: ['大胖蓝鲸', 'Bubble Whale'],
  antigravity: ['反重力四角星灵', 'Four-point star'], kimi: ['月球宇航兔', 'Lunar Bunny'],
  opencode: ['终端积木仔', 'Brick Terminal'], grok: ['星环小红熊猫', 'Orbit Red Panda'],
  qwen: ['紫云小瑞龙', 'Cloud dragon'], glm: ['赛博智牛', 'Cyber bull'],
}
export const pets = new Map([...enginePets].map(([agent, id]) => {
  const [name, en] = titles[agent]
  return [id, { name, en, engine: engineLabel({ agent }) }]
}))
export const fixedStyles = new Map([...pets, ...partners, ...catalog])
export const selectable = id => id === 'auto' || fixedStyles.has(id)
export function portraitPath(id) {
  const pack = !partners.has(id) ? 'buddies'
    : ['call-sprout', 'call-dash', 'call-wake-bell'].includes(id) ? 'makers' : 'wild'
  return 'casts/' + pack + '/portraits/' + id + '.webp'
}
export function tokenURL(id) {
  return new URL(catalog.has(id) ? './' + id + '.webp' : '../../' + portraitPath(id), import.meta.url).href
}
export const tokenLabels = {
  auto: ['智能匹配', 'Smart match'], pets: ['模型宠物', 'Model pets'],
  partners: ['海湾小搭档', 'Bay pals'], tokens: ['通用信物', 'Tokens'],
}
export const autoNote = ['按子 Worker 的引擎匹配宠物立牌，无法识别时用漂流瓶。',
  'Each worker gets a pet based on its engine, or a bottle if the engine is unknown.']
