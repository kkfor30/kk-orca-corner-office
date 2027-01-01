// tide.config.json: which computers, which figures, who wears what. The file is optional.
import { author, name, pluginId, figureSource } from './product.mjs'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { isAbsolute, resolve } from 'node:path'
import { note, readJson, word } from './note.mjs'

export const root = fileURLToPath(new URL('..', import.meta.url))
// Settings that swap a module, a script or a file are not settings. Whoever wants that
// writes code, in a file of this name. The office comes without one.
const extra = new URL('./private.cjs', import.meta.url)
export const own = existsSync(extra) ? createRequire(import.meta.url)(fileURLToPath(extra)) : null

const plugin = {
  id: pluginId,
  name,
  description: '把多台设备上的 Orca Bot 放进同一间 3D 海湾办公室。看进度、聊任务，直接在工位处理审批。 See your Orca bots across devices in one 3D seaside office. Check progress, chat and approve requests at their desks.',
  author,
  panel: pluginId,
  editor: pluginId + '-wide',
  extension: '.' + pluginId.replaceAll('-', ''),
  desktop: 'local',
  documents: ['Office'],
  screenshots: {
    cover: '暮色下，Bot 和助手分坐海湾办公室两层，看板显示一项待确认。 At dusk, bots and helpers work on two floors. A board shows one pending request.',
    '01-desk-chat-approve': {
      alt: '工位对话展示标题、列表和行内代码，金圈标出待审批的测试 Bot。 Desk chat shows formatted text. A gold ring marks the bot awaiting release approval.',
      caption: '在工位接着聊，原地审批 Chat and approve requests at the desk',
    },
    '02-team-collab': {
      alt: '三个 Bot 围桌，另两位聊天。旁边是跨层飞信、漂流瓶和集合名单。 Three bots meet, two chat, and an envelope flies past a bottle and roll call list.',
      caption: '从两人碰头到全员集合 From quick chats to team roll call',
    },
    '03-figures-pets': {
      alt: '展台上的虎鲸抛接蓝球，右侧有子 Worker 宠物和橘蟹。 An orca juggles blue balls beside a separate helper picker and an orange crab.',
      caption: '给主角和搭档分别挑形象 Pick separate looks for bots and helpers',
    },
    '04-perks-whale-knock': {
      alt: '虎鲸跃出海面，办公室洒落金雨。小象在窗前挥手，下方列出六种道具。 An orca leaps as gold falls. An elephant waves above six boss perks.',
      caption: '庆功看鲸跃，查房敲敲门 Celebrate with an orca leap or knock on a door',
    },
    '05-festivals': {
      alt: '烟花拼出 2027，下方是极光雪橇、南瓜灯塔和春节舞龙。 Fireworks spell 2027 above an aurora sleigh, a pumpkin lighthouse and a Lunar New Year dragon.',
      caption: '海湾四季有戏，烟花迎接 2027 Four holiday shows and fireworks for 2027',
    },
    '06-modes-2d-skill': {
      alt: '2D 视图按楼层列出八人，右侧是四档渲染模式和 Skill 小象手办。 The 2D view lists eight members by floor beside four render modes and a Skill-made elephant.',
      caption: '切换渲染模式，也能自己捏手办 Switch views and make your own 3D figures',
    },
  },
}
export const DEFAULTS = {
  title: '',
  place: '办公室',
  wall: 'ORCA',
  owner: '你',
  privateMembers: [],
  language: 'auto',
  casts: ['wild', 'makers', 'buddies', ...['roles', 'moe'].filter(id => !own && existsSync(new URL(`../casts/${id}/cast.json`, import.meta.url)))],
  computers: [{ env: 'local', name: 'local' }],
  members: [],
  messageHeaders: false,
  icon: 'assets/store/icon.webp',
  store: pluginId + '.1',
  plugin,
}
const KEYS = ['owner', 'privateMembers', 'dataDir', 'title', 'wall', 'place', 'language', 'casts', 'computers', 'members', 'messageHeaders', 'orca']
const text = (v, most) => typeof v === 'string' && v.trim().length > 0 && v.length <= most && !/[\0-\x1f]/.test(v)
const mapping = (v) => !!v && typeof v === 'object' && !Array.isArray(v)

/** Settings with every gap filled. What cannot be used is left out and named in `warnings`. */
export function settle(raw = {}) {
  const warnings = [], h = { ...structuredClone(DEFAULTS), warnings }
  const warn = (zh, en) => warnings.push(note('设置 ' + zh, en))
  if (!mapping(raw)) {
    warn('tide.config.json 最外层要是一对花括号 { }', 'tide.config.json must be a JSON object')
    return h
  }
  const take = (key, ok, zh, en) => {
    if (raw[key] === undefined) return
    if (ok(raw[key])) h[key] = structuredClone(raw[key])
    else warn(`${key} 没生效：${zh}`, `${key}: ${en}`)
  }
  take('owner', (v) => text(v, 40), '请写称呼', 'use a short name')
  take('dataDir', (v) => text(v, 512) && isAbsolute(v), '请写数据目录的完整路径', 'use an absolute directory')
  const member = (m) => mapping(m) && (text(m.id, 200) || text(m.includes, 200)) && (m.computer === undefined || text(m.computer, 40))
  if (raw.privateMembers !== undefined && (!Array.isArray(raw.privateMembers) || !raw.privateMembers.every(member))) {
    throw Error('privateMembers 设置有误，已暂停读取 / Invalid privateMembers. Collection stopped.')
  }
  if (raw.privateMembers) h.privateMembers = structuredClone(raw.privateMembers)
  take('title', (v) => v === '' || text(v, 40), '要写成 40 个字以内的文字', 'is a text of up to 40 characters')
  take('wall', (v) => v === '' || text(v, 12), '要写成 12 个字以内的文字', 'is a text of up to 12 characters')
  take('place', (v) => typeof v === 'string' && /^[^<>"&\0-\x1f]{0,12}$/.test(v), '要写成 12 个字以内的文字', 'is a text of up to 12 characters')
  take('language', (v) => ['auto', 'zh', 'en'].includes(v), '只能是 auto、zh 或 en', 'is auto, zh or en')
  take('casts', (v) => Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === 'string'), '要写成 casts/ 里的文件夹名列表，例如 ["wild"]', 'is a list of folder names under casts/, like ["wild"]')
  take('messageHeaders', (v) => typeof v === 'boolean', '只能是 true 或 false，不加引号', 'is true or false, without quotes')
  take('orca', (v) => text(v, 300) && isAbsolute(v), '要写 Orca 命令的完整路径', 'is the full path of the Orca command')
  if (raw.computers !== undefined) {
    const list = Array.isArray(raw.computers) ? raw.computers : [], seen = new Set(), good = []
    for (const c of list) {
      const name = c?.name ?? c?.env
      if (mapping(c) && text(c.env, 120) && !c.env.startsWith('-') && text(name, 40) && !seen.has(name) && [undefined, 1, 2].includes(c.floor) && (c.label === undefined || c.label === '' || text(c.label, 40))) {
        seen.add(name)
        good.push({ env: c.env, name, ...(c.label && { label: c.label }), ...(c.floor && { floor: c.floor }), ...own?.computer(c) })
      } else warn(`computers 第 ${list.indexOf(c) + 1} 项没生效：要有 env 和不重复的 name，floor 只能是 1 或 2`, `computers: entry ${list.indexOf(c) + 1} needs an env, a name of its own and, if any, floor 1 or 2`)
    }
    if (good.length) h.computers = good
    else if (!list.length) warn('computers 没生效：要写成列表，现在只看这台电脑', 'computers: is a list with at least one entry, using this computer')
  }
  // Two computers and no storeys named: one each, in the order they are listed.
  if (h.computers.length === 2 && h.computers.every((c) => !c.floor)) h.computers = h.computers.map((c, i) => ({ ...c, floor: i + 1 }))
  if (raw.members !== undefined) {
    const list = Array.isArray(raw.members) ? raw.members : [], opt = (v, most) => v === undefined || text(v, most)
    if (list !== raw.members) warn('members 没生效：要写成列表', 'members: is a list')
    for (const [i, m] of list.entries()) {
      if (mapping(m) && (text(m.bot, 200) || text(m.id, 200)) && opt(m.bot, 200) && opt(m.id, 200) && opt(m.computer, 40) && text(m.figure, 80)) {
        // Preserve legacy helper IDs verbatim for Reset. Only the page has the
        // resolved catalogue (including aliases and optional packs).
        const { bot, id, computer, figure } = m
        h.members.push({ ...(bot && { bot }), ...(id && { id }), ...(computer && { computer }), figure })
      } else warn(`members 第 ${i + 1} 项没生效：要有 bot 或 id，再加一个 figure`, `members: entry ${i + 1} needs a bot name or an id, and a figure`)
    }
  }
  own?.settle(raw, h, warn)
  for (const key of Object.keys(raw)) if (!KEYS.includes(key) && !own?.KEYS.includes(key)) warn(`里没有 ${word(key)} 这一项，已跳过`, `${word(key)} is not a setting, it is skipped`)
  return h
}

export function loadHouse(at = root) {
  const name = process.env.TIDE_CONFIG || 'tide.config.json', file = resolve(at, name)
  if (!existsSync(file)) {
    if (own) throw Error('Private installation requires a settings file')
    return settle()
  }
  const raw = readJson(file, 'tide.config.json')
  if (own && !raw?.privateMembers?.length) throw Error('Private installation requires privateMembers')
  return settle(raw)
}

/** Only command-line entry points print configuration errors and exit. */
export function terminalHouse() {
  try { return loadHouse() } catch (error) {
    if (!error.note) throw error
    console.error(error.note.zh + ' / ' + error.note.en)
    process.exit(1)
  }
}

/** Only the failed selector can be shown locally. Never expose the list of paired environments. */
export function unpairedSettings(house, snapshot) {
  const missing = snapshot.lost?.flatMap((name, i) => {
    if (snapshot.why?.[i] !== 'unpaired') return []
    const computer = house.computers.find(c => c.name === name)
    return computer ? [{ name, env: computer.env }] : []
  })
  return missing?.length ? { unpaired: missing } : {}
}

/** The part a page may know. No module paths, and of a computer only the names its owner gave it. */
export function publicHouse(h) {
  return {
    owner: h.owner, title: h.title || h.plugin.name, place: h.place, wall: h.wall, language: h.language, icon: h.icon, store: h.store, desktop: h.plugin.desktop,
    computers: h.computers.map(({ name, label, floor, deck, env }) => ({ name, ...(env==='local' && {local:true}), label: label ?? '', floor: floor ?? 0, ...(deck && { deck }) })),
    members: h.members.map(({ bot, id, computer, figure }) => ({ bot, id, computer, figure })),
    figureSource, welcome: !own, reviewComputer: h.computers.find(c=>c.env===h.reviewHost)?.name, fixedRoles: !!h.fixedRoles, opening: h.opening ?? '', ...(h.footprint && { footprint: h.footprint }),
    warnings: h.warnings.map(({ zh, en }) => ({ zh, en })),
  }
}

// The worker is authoritative. A panel cannot clear a restriction by sending a flag.
export function isPrivate(house, person) {
  return !!person && (person.private === true || house.privateMembers.some(rule =>
    (!rule.computer || rule.computer === person.host) &&
    (rule.id ? rule.id === person.id : person.name?.includes(rule.includes))))
}
