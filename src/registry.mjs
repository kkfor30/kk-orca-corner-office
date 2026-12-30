// Resolve saved IDs before any automatic allocation. Current IDs take
// precedence over legacy aliases when an old role gets its own sculpt.
export function selectedSkin(models, id) {
  return id && (models.find((m) => m.id === id) ?? models.find((m) => m.aliases?.includes(id)))
}

// Check the resolved packs, including custom ones. A suggestion is never an assignment.
function distance(a, b) {
  const row = Array.from({length:b.length+1}, (_,i)=>i)
  for (let i=1; i<=a.length; i++) {
    let diagonal = row[0]
    row[0] = i
    for (let j=1; j<=b.length; j++) {
      const old = row[j]
      row[j] = Math.min(diagonal + Number(a[i-1] !== b[j-1]), old+1, row[j-1]+1)
      diagonal = old
    }
  }
  return row[b.length]
}

export function figureWarnings(members, {models, hiddenSkins=[]}) {
  const warnings = []
  for (const {bot,id,figure} of members) {
    if (selectedSkin(models, figure)) continue
    let best = Infinity, suggestion = ''
    for (const m of models) {
      if (m.junior || hiddenSkins.includes(m.id)) continue
      const d = distance(figure.toLowerCase(), m.id)
      if (d < best) { best = d; suggestion = m.id }
    }
    const who = bot || id
    warnings.push({
      zh: `${who} 的形象「${figure}」不存在，先用默认形象。${suggestion ? '试试 '+suggestion : ''}`,
      en: `Unknown figure "${figure}" for ${who}. Using the default.${suggestion ? ' Try '+suggestion+'.' : ''}`,
    })
  }
  return warnings
}

// The shelf is a view over the full registry. Saved looks, casting, and
// summoned helpers continue to resolve against every model.
export function skinGroups({models, skills, hiddenSkins}) {
  const groups = {members:[], roles:[], moe:[], custom:[]}
  const leads = new Set(Object.values(skills).map(s => s.lead))
  const hidden = new Set(hiddenSkins)
  for (const model of models) {
    if (hidden.has(model.id) || model.personal && model.junior) continue
    if (model.collection === 'buddy') continue
    if (model.collection === 'moe') groups.moe.push(model)
    else if (leads.has(model.id) || ['wild','caller'].includes(model.collection)) groups.members.push(model)
    else if (model.collection === 'general') groups.roles.push(model)
    else groups.custom.push(model)
  }
  return groups
}

export const deskLabels = {
  crews: ['海湾原创', 'Bay originals'], roles: ['岗位角色', 'Job roles'],
  moe: ['模型萌娘', 'AI heroines'], custom: ['我的形象', 'My figures'],
}
export const slots = [
  ['主 Bot 形象', 'Main Bot'], ['子 Worker 形象', 'Worker'],
]
export const slotNotes = [
  ['设置主 Bot 在工位上的形象。', 'Choose the figure at the Bot’s desk.'],
  ['子 Worker 优先入座，交接或满座时才显示立牌。', 'Standees appear at handoff or when desks are full.'],
]
export function deskGroup(m) {
  if (m.personal) return 'custom'
  if (m.collection === 'buddy') return 'pets'
  if (m.collection === 'moe') return 'moe'
  if (m.collection === 'general' || m.pack === 'roles') return 'roles'
  return ['wild', 'cast', 'caller'].includes(m.collection) ? 'crews' : 'custom'
}

export function hash(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619)
  return h >>> 0
}

/** Every matching word counts once. Between equals, the longest word is the more
 * telling one: "database" beats the "data" inside it. */
function keywordHits({ name, words }, role) {
  const found = (role.keywords ?? [])
    .map((key) => key.toLowerCase())
    .filter((k) => (/^[a-z]{2,3}$/.test(k) ? words.includes(k) : name.includes(k)))
  return found.length && found.length + Math.max(...found.map((k) => k.length)) / 100
}

// Prefer the pack's engine declaration, then the built-in pet for this engine.
export const enginePets = new Map([
  ['claude', 'buddy-coral'], ['codex', 'buddy-capsule'], ['gemini', 'buddy-spectra'],
  ['deepseek', 'buddy-azure'], ['kimi', 'buddy-kimi'], ['antigravity', 'buddy-anti'],
  ['opencode', 'buddy-open'], ['grok', 'buddy-grok'], ['qwen', 'buddy-qwen'], ['glm', 'buddy-glm'],
])

const engines = new Map([
  'Claude', 'Codex', 'Gemini', 'DeepSeek', 'Antigravity', 'Kimi', 'OpenCode', 'Grok', 'Qwen', 'GLM',
].map(name => [name.toLowerCase(), name]))
const moeEngines = new Map([
  ['moe-claude', 'claude'], ['moe-codex', 'codex'], ['moe-gemini', 'gemini'],
  ['moe-deepseek', 'deepseek'], ['moe-anti', 'antigravity'], ['moe-kimi', 'kimi'],
  ['moe-open', 'opencode'], ['moe-grok', 'grok'], ['moe-qwen', 'qwen'], ['moe-glm', 'glm'],
])
export function engineKey(agent) {
  const key = agent?.toLowerCase().replace(/2$/, '')
  return key === 'zcode' ? 'glm' : key
}
export function engineLabel(model) {
  return engines.get(moeEngines.get(model.id) ?? engineKey(model.agent)) ?? ''
}
export function figureCaption(model, name) {
  const engine = engineLabel(model)
  const title = moeEngines.has(model.id) && name ? name.split(' · ').at(-1) : name
  return { title, engine, full: engine ? title + ' · ' + engine : title }
}

// Allocate before filtering, sorting by activity or slicing into rooms. Bots
// get the first round, so idle workspaces cannot displace the visible team.
export function assignModels(models, people) {
  const automatic = models.filter((m) => m.auto)
  const main = automatic.filter((m) => m.collection !== 'buddy')
  // Older installations can explicitly load only the buddies pack.
  const roles = main.length ? main : automatic
  // An engine nobody drew a pet for still gets the same one every time.
  const pets = models.filter((m) => m.agent)
  const assigned = new Map()
  const pending = []
  let free = new Set(roles)
  for (const person of people) {
    const type = person.kind === 'agent' && engineKey(person.agent)
    const fixed = selectedSkin(models, person.skin) || (type && (pets.find(m => m.agent === type) ?? selectedSkin(models, enginePets.get(type)))) ||
      (person.kind === 'agent' && (models.find(m => m.agent === 'pod') ?? pets[hash(type || '') % pets.length]))
    if (fixed) {
      assigned.set(person.id, fixed)
      free.delete(fixed)
    } else {
      const name = [person.name,person.group].filter(Boolean).join(' ').trim().toLowerCase()
      const priority = person.kind === 'bot' ? 0 : person.kind === 'agent' ? 2 : 1
      pending.push({ id: person.id, name, words: name.split(/[^a-z0-9]+/), priority })
    }
  }
  pending.sort((a, b) => a.priority - b.priority)
  for (let offset = 0; offset < pending.length;) {
    if (!free.size) free = new Set(roles)
    if (!free.size) throw Error('The registry needs a default bot model')
    const batch = pending.slice(offset, offset + free.size)
    offset += batch.length
    // An explicit ID breaks ties between otherwise identical display names.
    batch.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    const candidates = []
    for (const p of batch)
      for (const role of free) {
        const hits = keywordHits(p, role)
        if (hits) candidates.push({ p, role, hits })
      }
    // Strongest matches first. Ties for one member follow registry order.
    candidates.sort((a, b) => b.hits - a.hits)
    for (const { p, role } of candidates) {
      if (!assigned.has(p.id) && free.delete(role)) assigned.set(p.id, role)
    }
    for (const p of batch) {
      if (assigned.has(p.id)) continue
      // Everybody ranks the characters in an order of their own, so a change of
      // outfit across the room leaves the others as they were.
      let role,
        best = -1
      for (const r of free) {
        const rank = hash(p.name + '\n' + r.id)
        if (rank > best) [role, best] = [r, rank]
      }
      assigned.set(p.id, role)
      free.delete(role)
    }
  }
  return assigned
}

export function match(models, person) {
  return assignModels(models, [person]).get(person.id)
}

/**
 * People with a reason to be in the room: every bot, plus agents that are
 * working, waiting for you or finished moments ago. Quiet workspaces stay in
 * the roster. Input order is kept, so status changes never reshuffle desks.
 */
export function onSite(people, limit = 24) {
  const bots = people.filter((p) => p.kind === 'bot')
  const weight = (p) => (p.busy ? 4 : 0) + (p.asks ? 2 : 0) + (p.recent || p.unknown || p.failed ? 1 : 0)
  let others = people.filter((p) => p.kind !== 'bot' && weight(p))
  if (!bots.length && !others.length) others = people.slice(0, 8)
  const chosen = new Set([...others].sort((a, b) => weight(b) - weight(a)).slice(0, limit))
  return [...bots, ...others.filter((p) => chosen.has(p))]
}

// Capacity limits 3D seats, not the activity and approval totals. Completed
// dispatches leave the roster but remain available to the handoff ledger.
export function activeRoster(people) {
  return onSite(people.filter(p => p.kind !== 'agent' || !p.owner || p.busy || p.asks ||
    (!p.finished && !p.failed && (p.unknown || p.recent))), Infinity)
}

const jobTerms = {
  studio:'录音 播客 垂耳狗 podcast', builder:'开发 程序员 鼹鼠 扳手 安全帽 developer',
  ops:'部署 devops', painter:'视觉 交互 小羊 调色盘 画笔 ux ui', reader:'文案 写作 熊猫 眼镜 羽毛笔 writer',
  planner:'策划 经理 pm', debug:'排错 bug', architect:'系统 system',
  qa:'质量 质检 斑点犬 夹板 test', data:'分析 长颈鹿 analytics',
  'ai-dev':'芯片 猞猁 算法', video:'剪辑 场记板 鹈鹕', research:'实验 水獭 试管',
  operations:'推广 海鹦 扩音器', 'buddy-glm':'zcode', 'buddy-qwen':'千问',
}
export function matchesFigure(m, query) {
  return [m.name,m.en,m.title,m.titleEn,m.id,m.signature,m.agent,engineLabel(m),figureCaption(m,m.name).full,figureCaption(m,m.en??m.name).full,jobTerms[m.id],
    m.collection==='moe'?'模型萌娘 moe':'',
    ...(m.keywords??[]),...(m.aliases??[])].join(' ').toLowerCase().includes(query.trim().toLowerCase())
}
