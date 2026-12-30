// Pure ES module for Bay Studio collaboration visualization.
// Zero DOM, zero Node built-ins, zero third-party dependencies.
// Consumes only verified, body-free event headers { id, from, to, topic, at, kind }
// and roster members [{ id, kind: 'bot' | 'agent', offline?, paused?, ... }].

export const WINDOWS = Object.freeze({
  noteMs: 90_000,
  pairMs: 300_000,
  tableMs: 300_000,
  idleMs: 300_000,
})

export const TALK_WINDOWS = Object.freeze({
  questionMs: 900_000,
  askVisitMs: 20_000,
  replyShowMs: 15_000,
  handoffShowMs: 20_000,
})

export const DIALOGUE_KINDS = Object.freeze(['question', 'reply', 'chat', 'group', 'swarm'])
export const RESPONSE_KINDS = Object.freeze(['reply', 'chat'])
export const CANCEL_KINDS = Object.freeze(['cancel', 'cancelled', 'failed', 'closed'])
export const HANDOFF_KIND = 'handoff'

const DIALOGUE_SET = new Set(DIALOGUE_KINDS)
const RESPONSE_SET = new Set(RESPONSE_KINDS)
const CANCEL_SET = new Set(CANCEL_KINDS)
const ALLOWED_KINDS = new Set([HANDOFF_KIND, ...DIALOGUE_KINDS, ...CANCEL_KINDS])

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

function compareIds(a, b) {
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const d = cmp(a[i], b[i])
    if (d) return d
  }
  return a.length - b.length
}

function none() {
  return { kind: 'none', ids: [], at: 0 }
}

/**
 * Extract verifiable, active roster members.
 * Any member that is offline, paused, marked unknown/lost, not a bot/agent,
 * or duplicated with conflicting state/kind is excluded immediately.
 */
function buildEligibleRoster(people) {
  const eligible = new Map()
  const blocked = new Set()
  for (const person of people) {
    if (!person || typeof person !== 'object') continue
    const id = person.id
    if (typeof id !== 'string' || !id.trim() || id.trim() !== id) continue
    if (blocked.has(id)) continue
    const validKind = person.kind === 'bot' || person.kind === 'agent'
    const unavailable =
      !validKind || person.asks > 0 || person.askUnknown || person.private ||
      Boolean(person.offline) ||
      Boolean(person.paused) ||
      Boolean(person.unknown) ||
      Boolean(person.lost) ||
      person.state === 'unknown' ||
      person.status === 'unknown'
    if (unavailable) {
      blocked.add(id)
      eligible.delete(id)
      continue
    }
    const existing = eligible.get(id)
    if (existing) {
      if (existing.kind !== person.kind) {
        blocked.add(id)
        eligible.delete(id)
      }
      continue
    }
    eligible.set(id, {
      id,
      kind: person.kind,
      rank: person.kind === 'bot' ? 0 : 1,
    })
  }
  return eligible
}

function sortParticipantIds(ids, eligible) {
  return [...ids].sort((a, b) => {
    const pa = eligible.get(a)
    const pb = eligible.get(b)
    return (pa.rank - pb.rank) || cmp(a, b)
  })
}

function compareEventTuple(a, b) {
  return (
    (a.at - b.at) ||
    cmp(a.topic, b.topic) ||
    cmp(a.kind, b.kind) ||
    cmp(a.from, b.from) ||
    cmp(a.to, b.to) ||
    cmp(a.id, b.id)
  )
}

/**
 * Validate, sanitize to header-only fields, deduplicate deterministically,
 * and sort chronologically in a way completely invariant to input array order.
 */
function normalizeEvents(events, eligible, now) {
  const byId = new Map()
  const conflictedIds = new Set()

  for (const raw of events) {
    if (!raw || typeof raw !== 'object') continue
    if (typeof raw.id !== 'string') continue
    const id = raw.id.trim()
    if (!id || conflictedIds.has(id)) continue
    if (typeof raw.kind !== 'string' || !ALLOWED_KINDS.has(raw.kind)) continue
    if (typeof raw.from !== 'string' || typeof raw.to !== 'string') continue
    if (raw.from === raw.to) continue
    if (!eligible.has(raw.from) || !eligible.has(raw.to)) continue
    if (typeof raw.at !== 'number' || !Number.isFinite(raw.at) || raw.at <= 0 || raw.at > now) continue

    const topic = typeof raw.topic === 'string' ? raw.topic.trim() : ''
    // Without a verifiable non-empty topic, dialogue events cannot upgrade.
    if (raw.kind !== HANDOFF_KIND && !topic) continue

    const clean = {
      id,
      from: raw.from,
      to: raw.to,
      topic,
      at: raw.at,
      kind: raw.kind,
    }

    const prev = byId.get(id)
    if (prev) {
      const samePayload =
        prev.from === clean.from &&
        prev.to === clean.to &&
        prev.topic === clean.topic &&
        prev.at === clean.at &&
        prev.kind === clean.kind
      if (!samePayload) {
        // Ambiguous/corrupted reuse of the same event ID: refuse to trust either copy.
        byId.delete(id)
        conflictedIds.add(id)
      }
      continue
    }
    byId.set(id, clean)
  }

  const sorted = [...byId.values()].sort(compareEventTuple)
  // Collapse exact same-millisecond 5-tuple duplicates even if emitted with distinct IDs.
  const deduped = []
  for (const ev of sorted) {
    const prev = deduped.at(-1)
    if (
      prev &&
      prev.at === ev.at &&
      prev.topic === ev.topic &&
      prev.kind === ev.kind &&
      prev.from === ev.from &&
      prev.to === ev.to
    ) {
      continue
    }
    deduped.push(ev)
  }
  return deduped
}

// A room event marks one verified speaker. Its peer only identifies another
// roster member in that room. Never count a passive recipient as a speaker.
function discussion(topic, events, eligible, now) {
  const win = events.filter(e => now - e.at <= WINDOWS.tableMs)
  if (win.length < 2 || win.some(e => e.kind === 'question' && e.id === topic)) return
  const ids = sortParticipantIds(new Set(win.map(e => e.from)), eligible)
  if (ids.length < 2) return
  const room = ['group', 'swarm'].includes(win[0].kind)
  if (room) {
    if (!win.every(e => e.kind === win[0].kind)) return
  } else {
    if (!win.some(e => RESPONSE_SET.has(e.kind) && win.some(prev =>
      prev.at <= e.at && prev.to === e.from && ids.includes(prev.from)))) return
    if (ids.length === 2 && (ids.some(id => eligible.get(id).kind !== 'bot') ||
        win.some(e => !ids.includes(e.to)))) return
  }
  const kind = room || ids.length >= 3 ? 'table' : 'pair'
  return { kind, topic, ids, room, at: win.at(-1).at }
}

function compareDiscussionCandidates(a, b) {
  return (
    (b.at - a.at) ||
    (b.ids.length - a.ids.length) ||
    cmp(a.topic, b.topic) ||
    compareIds(a.ids, b.ids)
  )
}

function compareNoteEvents(a, b) {
  return (
    (b.at - a.at) ||
    cmp(a.topic, b.topic) ||
    cmp(a.from, b.from) ||
    cmp(a.to, b.to) ||
    cmp(a.id, b.id)
  )
}

// Keep verified bot handoffs alongside the chosen discussion. A table or a
// pair may be in the foreground when an unrelated handoff arrives. Keep the
// public classifier result and the discussion UI free of event metadata.
const mail = new WeakMap()

/** A baseline per visible connection. Ordinary unchanged polls may be skipped
 * by the host. Missing feeds, sleep, and a newly visible bot start fresh. */
export function watchMail(){
  let known=new Map(), seen=new Map()
  return (signal,people,resume,now=Date.now())=>{
    if(!signal){known.clear();seen.clear();return false}
    const online=buildEligibleRoster(people)
    const next=new Map()
    for(const [id,p] of online)if(p.kind==='bot')next.set(id,resume?now:known.get(id)??now)
    let launch=false
    for(const e of mail.get(signal)??[]){
      if(!seen.has(e.id) && e.at>next.get(e.from) && e.at>next.get(e.to) && now-e.at<=WINDOWS.noteMs)launch=true
      seen.set(e.id,e.at)
    }
    for(const [key,at] of seen)if(now-at>WINDOWS.noteMs)seen.delete(key)
    known=next
    return launch
  }
}

function uniqueSpeaker(events, at) {
  const senders = new Set()
  for (const e of events) if (e.at === at) senders.add(e.from)
  return senders.size === 1 ? [...senders][0] : null
}

function interactionRank(item) {
  if (item.kind === 'table') return 0
  if (item.kind === 'reply') return 1
  if (item.kind === 'handoff') return 2
  if (item.kind === 'question' && item.phase === 'ask') return 3
  if (item.kind === 'pair') return 4
  return 5
}

function compareInteractions(a, b) {
  return (
    (interactionRank(a) - interactionRank(b)) ||
    (b.at - a.at) ||
    cmp(a.topic, b.topic) ||
    cmp(a.from ?? '', b.from ?? '') ||
    cmp(a.to ?? '', b.to ?? '') ||
    compareIds(a.ids, b.ids) ||
    cmp(a.id, b.id)
  )
}

/**
 * Determine all concurrently active, verified collaboration interactions from sanitized event headers.
 * Separate questions on distinct topics never merge into a single table even when they share a participant.
 *
 * @param {Array<{id:string,from:string,to:string,topic?:string|null,at:number,kind:string}>} events
 * @param {Array<{id:string,kind:'bot'|'agent',offline?:boolean,paused?:boolean}>} people
 * @param {number} [now=Date.now()]
 * @returns {Array<{id:string,kind:'table'|'question'|'reply'|'handoff'|'pair',ids:string[],from:string,to:string,topic:string,at:number,phase?:'ask'|'wait',askedAt?:number,questionId?:string,speaker?:string|null}>}
 */
export function interactions(events, people, now = Date.now()) {
  if (typeof now !== 'number' || !Number.isFinite(now)) return []
  if (!Array.isArray(events) || !Array.isArray(people) || !events.length || !people.length) return []

  const eligible = buildEligibleRoster(people)
  if (eligible.size < 2) return []

  const normalized = normalizeEvents(events, eligible, now)
  if (!normalized.length) return []

  const dialogueByTopic = new Map()
  const allByTopic = new Map()
  const recentHandoffs = []
  const mailHandoffs = []

  for (const ev of normalized) {
    if (ev.kind === HANDOFF_KIND) {
      if (now - ev.at <= WINDOWS.noteMs) mailHandoffs.push(ev)
      if (now - ev.at <= TALK_WINDOWS.handoffShowMs) recentHandoffs.push(ev)
      continue
    }
    if (!ev.topic) continue
    let topicAll = allByTopic.get(ev.topic)
    if (!topicAll) {
      topicAll = []
      allByTopic.set(ev.topic, topicAll)
    }
    topicAll.push(ev)
    if (DIALOGUE_SET.has(ev.kind)) {
      let list = dialogueByTopic.get(ev.topic)
      if (!list) {
        list = []
        dialogueByTopic.set(ev.topic, list)
      }
      list.push(ev)
    }
  }

  const out = []
  const discussionSets = new Map()

  for (const [topic, list] of dialogueByTopic) {
    const item = discussion(topic, list, eligible, now)
    if (!item) continue
    const { kind, ids, at } = item
    const speaker = uniqueSpeaker(list, at)
    const from = speaker ?? ids[0]
    out.push({ ...item, id: kind + ':' + topic + ':' + ids.join(','),
      from, to: ids.find(id => id !== from), speaker })
    discussionSets.set(topic, [new Set(ids)])
  }

  const inDiscussion = (topic, from, to) => {
    const sets = discussionSets.get(topic)
    return !!sets && sets.some((s) => s.has(from) && s.has(to))
  }

  for (const [topic, list] of allByTopic) {
    const pending = new Map()
    const replied = new Map()

    for (const ev of list) {
      if (inDiscussion(topic, ev.from, ev.to)) continue
      const dirKey = ev.from + '\0' + ev.to
      const revKey = ev.to + '\0' + ev.from

      if (ev.kind === 'question') {
        pending.set(dirKey, ev)
      } else if (CANCEL_SET.has(ev.kind)) {
        const direct = pending.get(dirKey)
        if (direct && ev.at >= direct.at) pending.delete(dirKey)
        const reverse = pending.get(revKey)
        if (reverse && ev.at >= reverse.at) pending.delete(revKey)
      } else if (RESPONSE_SET.has(ev.kind)) {
        const open = pending.get(revKey)
        if (open && ev.at >= open.at) {
          pending.delete(revKey)
          replied.set(revKey, {
            id: ev.id,
            questionId: open.id,
            kind: 'reply',
            ids: [ev.from, ev.to],
            from: ev.from,
            to: ev.to,
            topic,
            askedAt: open.at,
            at: ev.at,
          })
        } else if (ev.kind === 'chat' && now - ev.at <= TALK_WINDOWS.handoffShowMs) {
          recentHandoffs.push(ev)
        }
      }
    }

    for (const open of pending.values()) {
      if (now - open.at > TALK_WINDOWS.questionMs) continue
      out.push({
        id: open.id,
        kind: 'question',
        phase: now - open.at <= TALK_WINDOWS.askVisitMs ? 'ask' : 'wait',
        ids: [open.from, open.to],
        from: open.from,
        to: open.to,
        topic: open.topic,
        at: open.at,
      })
    }

    for (const [revKey, rep] of replied) {
      const newer = pending.get(revKey)
      if (newer && newer.at >= rep.at) continue
      if (now - rep.at > TALK_WINDOWS.replyShowMs) continue
      out.push(rep)
    }

  }

  for (const ev of recentHandoffs) {
    out.push({
      id: ev.id,
      kind: 'handoff',
      ids: [ev.from, ev.to],
      from: ev.from,
      to: ev.to,
      topic: ev.topic,
      at: ev.at,
    })
  }

  out.sort(compareInteractions)
  if (mailHandoffs.length) {
    mail.set(
      out,
      mailHandoffs.filter((e) => eligible.get(e.from).kind === 'bot' && eligible.get(e.to).kind === 'bot'),
    )
  }
  return out
}

export function shortPersonName(person, shorten = text => text) {
  if (!person) return ''
  const raw = person.display || (person.kind === 'agent' && person.agent ? person.agent : person.name) || ''
  return shorten(raw.replace(/\s*负责人(?=\s|$)/, '')).trim() || raw
}

function waitPhraseZh(target) {
  return /[A-Za-z0-9]$/.test(target) ? `等${target} 回复` : `等${target}回复`
}

/**
 * Format an interaction item into concise tag text (for in-scene pills) and one-line summary text
 * (for `#bay-live` and the simple plain view). Pure, zero-DOM, deterministic.
 */
export function describeInteraction(item, nameOf, lang = 'zh', phaseOverride = null) {
  const en = lang === 'en'
  const from = nameOf(item.from)
  const to = nameOf(item.to)
  if (item.kind === 'question') {
    const phase = phaseOverride ?? item.phase
    if (phase === 'ask') {
      return {
        tag: en ? `Asking ${to}` : `问 ${to}`,
        line: en ? `${from} asking ${to}` : `${from} 问 ${to}`,
      }
    }
    const waitTag = en ? `Waiting for ${to}` : waitPhraseZh(to)
    return {
      tag: waitTag,
      line: en ? `${from} waiting for ${to}` : `${from} ${waitTag}`,
    }
  }
  if (item.kind === 'reply') {
    return {
      tag: en ? `${from} replied` : `${from} 回复了`,
      line: en ? `${from} replied to ${to}` : `${from} 回复了 ${to}`,
    }
  }
  if (item.kind === 'handoff') {
    return {
      tag: en ? `Handoff → ${to}` : `交接 → ${to}`,
      line: en ? `${from} → ${to} handoff` : `${from} 交接给 ${to}`,
    }
  }
  if (item.kind === 'table') {
    const names = item.ids.slice(0, 3).map(nameOf)
    const joined = names.join(en ? ', ' : '、') + (item.ids.length > 3 ? (en ? '…' : ' 等') : '')
    return {
      tag: en ? 'Table discussion' : '围桌讨论',
      line: en ? `Discussion: ${joined}` : `围桌讨论：${joined}`,
    }
  }
  return {
    tag: en ? `${from} ↔ ${to}` : `${from} ↔ ${to}`,
    line: en ? `${from} ↔ ${to}` : `${from} ↔ ${to}`,
  }
}

/**
 * Determine the current verified collaboration visualization state from sanitized event headers.
 *
 * @param {Array<{id:string,from:string,to:string,topic?:string|null,at:number,kind:string}>} events
 * @param {Array<{id:string,kind:'bot'|'agent',offline?:boolean,paused?:boolean}>} people
 * @param {number} [now=Date.now()]
 * @returns {{kind:'none'|'note'|'pair'|'table',ids:string[],at:number}}
 */
export function dialogue(events, people, now = Date.now()) {
  if (typeof now !== 'number' || !Number.isFinite(now)) return none()
  if (!Array.isArray(events) || !Array.isArray(people) || !events.length || !people.length) {
    return none()
  }

  const eligible = buildEligibleRoster(people)
  if (eligible.size < 2) return none()

  const normalized = normalizeEvents(events, eligible, now)
  if (!normalized.length) return none()

  const byTopic = new Map()
  const handoffs = []
  for (const ev of normalized) {
    if (ev.kind === HANDOFF_KIND) {
      if (now - ev.at <= WINDOWS.noteMs) handoffs.push(ev)
      continue
    }
    if (DIALOGUE_SET.has(ev.kind) && ev.topic) {
      let list = byTopic.get(ev.topic)
      if (!list) {
        list = []
        byTopic.set(ev.topic, list)
      }
      list.push(ev)
    }
  }

  const result=bestSignal(byTopic,handoffs,eligible,now)
  if(handoffs.length)mail.set(result,handoffs.filter(e=>
    eligible.get(e.from).kind==='bot' && eligible.get(e.to).kind==='bot'))
  return result
}
function bestSignal(byTopic,handoffs,eligible,now){
  const tables = [], pairs = []
  for (const [topic, list] of byTopic) {
    const item = discussion(topic, list, eligible, now)
    if (item?.kind === 'table') tables.push(item)
    else if (item) pairs.push(item)
  }
  if (tables.length) {
    tables.sort(compareDiscussionCandidates)
    const best = tables[0]
    return { kind: 'table', ids: best.ids, at: best.at }
  }

  if (pairs.length) {
    pairs.sort(compareDiscussionCandidates)
    const best = pairs[0]
    return { kind: 'pair', ids: best.ids, at: best.at }
  }

  if (handoffs.length) {
    handoffs.sort(compareNoteEvents)
    const best = handoffs[0]
    return { kind: 'note', ids: [best.from, best.to], at: best.at }
  }

  return none()
}
