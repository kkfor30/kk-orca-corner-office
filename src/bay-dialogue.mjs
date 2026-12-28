// Pure ES module for Bay Studio collaboration visualization.
// Zero DOM, zero Node built-ins, zero third-party dependencies.
// Consumes only verified, body-free event headers { id, from, to, topic, at, kind }
// and roster members [{ id, kind: 'bot' | 'agent', offline?, paused?, ... }].

export const WINDOWS = Object.freeze({
  noteMs: 90_000,
  pairMs: 90_000,
  tableMs: 120_000,
  idleMs: 90_000,
})

export const TALK_WINDOWS = Object.freeze({
  questionMs: 900_000,
  askVisitMs: 20_000,
  replyShowMs: 15_000,
  handoffShowMs: 20_000,
})

export const DIALOGUE_KINDS = Object.freeze(['question', 'reply', 'chat'])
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
      !validKind ||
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

/**
 * Segment sorted events into uninterrupted sessions; any silence > idleMs starts a fresh session
 * so an already-exited conversation cannot be resurrected by a single late message.
 */
function latestActiveSession(sortedEvents, now, idleMs) {
  if (!sortedEvents.length) return null
  let start = 0
  for (let i = 1; i < sortedEvents.length; i++) {
    if (sortedEvents[i].at - sortedEvents[i - 1].at > idleMs) start = i
  }
  const lastAt = sortedEvents.at(-1).at
  if (now - lastAt > idleMs) return null
  return sortedEvents.slice(start)
}

/** Tarjan's Strongly Connected Components over a directed edge list on vertex set `vertices`. */
function tarjanSCC(vertices, edges) {
  const adj = new Map()
  for (const v of vertices) adj.set(v, [])
  for (const e of edges) {
    if (adj.has(e.from) && adj.has(e.to)) adj.get(e.from).push(e.to)
  }

  let index = 0
  const indices = new Map()
  const lowlink = new Map()
  const onStack = new Set()
  const stack = []
  const sccs = []

  function strongConnect(v) {
    indices.set(v, index)
    lowlink.set(v, index)
    index++
    stack.push(v)
    onStack.add(v)

    for (const w of adj.get(v)) {
      if (!indices.has(w)) {
        strongConnect(w)
        lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w)))
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)))
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const comp = new Set()
      while (stack.length) {
        const w = stack.pop()
        onStack.delete(w)
        comp.add(w)
        if (w === v) break
      }
      sccs.push(comp)
    }
  }

  for (const v of vertices) {
    if (!indices.has(v)) strongConnect(v)
  }
  return sccs
}

function canReach(adj, start, target, blockedVertexA, blockedVertexB) {
  if (start === blockedVertexA || start === blockedVertexB) return false
  if (target === blockedVertexA || target === blockedVertexB) return false
  if (start === target) return true
  const seen = new Set([start])
  const queue = [start]
  while (queue.length) {
    const cur = queue.shift()
    for (const nxt of adj.get(cur) ?? []) {
      if (nxt === blockedVertexA || nxt === blockedVertexB || seen.has(nxt)) continue
      if (nxt === target) return true
      seen.add(nxt)
      queue.push(nxt)
    }
  }
  return false
}

/**
 * Verify that `u` participates in a genuine simple cycle containing at least one verified
 * causal response edge (x -> y), and is not merely attached via an unanswered question loop
 * hanging off a single cut-vertex.
 */
function onVerifiedResponseCycle(u, vertices, winEdges, responseEdges) {
  if (!responseEdges.length) return false
  const adj = new Map()
  for (const v of vertices) adj.set(v, new Set())
  for (const e of winEdges) {
    if (adj.has(e.from) && adj.has(e.to)) adj.get(e.from).add(e.to)
  }

  for (const resp of responseEdges) {
    const x = resp.from
    const y = resp.to
    if (u === x || u === y) return true
    if (!canReach(adj, y, u, x, null) || !canReach(adj, u, x, y, null)) continue

    let separatedByCutVertex = false
    for (const w of vertices) {
      if (w === u || w === x || w === y) continue
      if (!canReach(adj, y, u, x, w) || !canReach(adj, u, x, y, w)) {
        separatedByCutVertex = true
        break
      }
    }
    if (!separatedByCutVertex) return true
  }
  return false
}

function findTableCandidatesForTopic(topic, topicEvents, eligible, now) {
  if (topicEvents.length < 3) return []
  const initial = new Set()
  for (const e of topicEvents) {
    initial.add(e.from)
    initial.add(e.to)
  }
  if (initial.size < 3) return []

  const results = []
  const seenSubsets = new Set()
  const worklist = [initial]

  while (worklist.length) {
    const subset = worklist.pop()
    if (subset.size < 3) continue
    const key = [...subset].sort(cmp).join('\0')
    if (seenSubsets.has(key)) continue
    seenSubsets.add(key)

    const subEvents = topicEvents.filter((e) => subset.has(e.from) && subset.has(e.to))
    if (subEvents.length < 3) continue

    const session = latestActiveSession(subEvents, now, WINDOWS.idleMs)
    if (!session || session.length < 3) continue

    const lastAt = session.at(-1).at
    const win = session.filter((e) => e.at >= lastAt - WINDOWS.tableMs)
    if (win.length < 3) continue

    const sccs = tarjanSCC(subset, win)
    if (sccs.length !== 1 || sccs[0].size !== subset.size) {
      for (const comp of sccs) {
        if (comp.size >= 3) worklist.push(comp)
      }
      continue
    }

    // Identify causal response edges within the 2-minute table window: recipient of an earlier
    // (or same-millisecond non-identical) session message responds within 120s.
    const responseEdges = []
    let latestResponseAt = -Infinity
    for (const ev of win) {
      if (!RESPONSE_SET.has(ev.kind)) continue
      const hasPrompt = session.some(
        (prev) =>
          prev !== ev &&
          prev.to === ev.from &&
          prev.at <= ev.at &&
          ev.at - prev.at <= WINDOWS.tableMs,
      )
      if (hasPrompt) {
        responseEdges.push(ev)
        if (ev.at > latestResponseAt) latestResponseAt = ev.at
      }
    }

    // At least one verified response must have occurred within the 90s idle cutoff,
    // so unilateral unanswered question spam cannot keep an old table open forever.
    if (!responseEdges.length || now - latestResponseAt > WINDOWS.idleMs) continue

    const verified = new Set()
    for (const u of subset) {
      if (onVerifiedResponseCycle(u, subset, win, responseEdges)) verified.add(u)
    }
    if (verified.size < 3) continue
    if (verified.size < subset.size) {
      worklist.push(verified)
      continue
    }

    results.push({
      kind: 'table',
      topic,
      ids: sortParticipantIds(subset, eligible),
      at: lastAt,
    })
  }

  return results
}

function findPairCandidatesForTopic(topic, topicEvents, eligible, now) {
  if (topicEvents.length < 2) return []
  const byPair = new Map()
  for (const ev of topicEvents) {
    const [u, v] = ev.from < ev.to ? [ev.from, ev.to] : [ev.to, ev.from]
    let inner = byPair.get(u)
    if (!inner) {
      inner = new Map()
      byPair.set(u, inner)
    }
    let list = inner.get(v)
    if (!list) {
      list = []
      inner.set(v, list)
    }
    list.push(ev)
  }

  const results = []
  for (const [u, inner] of byPair) {
    for (const [v, subEvents] of inner) {
      if (subEvents.length < 2) continue
      const session = latestActiveSession(subEvents, now, WINDOWS.idleMs)
      if (!session || session.length < 2) continue

      const lastAt = session.at(-1).at
      const win = session.filter((e) => e.at >= lastAt - WINDOWS.pairMs)
      if (win.length < 2) continue

      let uSpoke = false
      let vSpoke = false
      for (const e of win) {
        if (e.from === u) uSpoke = true
        else if (e.from === v) vSpoke = true
      }
      if (!uSpoke || !vSpoke) continue

      // Verify a causal response (reply or chat) after the other person spoke within 90s,
      // and ensure the latest causal response has not expired past the 90s idle cutoff.
      const hasActiveCausalResponse = session.some(
        (ev) =>
          RESPONSE_SET.has(ev.kind) &&
          now - ev.at <= WINDOWS.idleMs &&
          session.some(
            (prev) =>
              prev !== ev &&
              prev.from !== ev.from &&
              prev.at <= ev.at &&
              ev.at - prev.at <= WINDOWS.pairMs,
          ),
      )

      if (!hasActiveCausalResponse) continue

      results.push({
        kind: 'pair',
        topic,
        ids: sortParticipantIds([u, v], eligible),
        at: lastAt,
      })
    }
  }
  return results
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
  const tableSetsByTopic = new Map()

  for (const [topic, list] of dialogueByTopic) {
    const tables = findTableCandidatesForTopic(topic, list, eligible, now)
    if (!tables.length) continue
    const sets = []
    for (const table of tables) {
      const set = new Set(table.ids)
      sets.push(set)
      const sub = list.filter((e) => set.has(e.from) && set.has(e.to))
      const lastEv = sub.findLast((e) => e.at === table.at) ?? sub.at(-1)
      out.push({
        id: 'table:' + topic + ':' + table.ids.join(','),
        kind: 'table',
        ids: table.ids,
        from: lastEv?.from ?? table.ids[0],
        to: lastEv?.to ?? table.ids[1],
        speaker: uniqueSpeaker(sub, table.at),
        topic,
        at: table.at,
      })
    }
    tableSetsByTopic.set(topic, sets)
  }

  const inSameTable = (topic, from, to) => {
    const sets = tableSetsByTopic.get(topic)
    return !!sets && sets.some((s) => s.has(from) && s.has(to))
  }

  for (const [topic, list] of allByTopic) {
    const pending = new Map()
    const replied = new Map()
    const pairUsed = new Set()
    const chatOnly = []

    for (const ev of list) {
      if (inSameTable(topic, ev.from, ev.to)) continue
      const dirKey = ev.from + '\0' + ev.to
      const revKey = ev.to + '\0' + ev.from
      const pairKey = ev.from < ev.to ? dirKey : revKey

      if (ev.kind === 'question') {
        pending.set(dirKey, ev)
        pairUsed.add(pairKey)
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
          pairUsed.add(pairKey)
        } else if (ev.kind === 'chat') {
          chatOnly.push(ev)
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

    if (chatOnly.length >= 2) {
      for (const pair of findPairCandidatesForTopic(topic, chatOnly, eligible, now)) {
        const pairKey = pair.ids[0] < pair.ids[1] ? pair.ids[0] + '\0' + pair.ids[1] : pair.ids[1] + '\0' + pair.ids[0]
        if (pairUsed.has(pairKey)) continue
        const set = new Set(pair.ids)
        const sub = chatOnly.filter((e) => set.has(e.from) && set.has(e.to))
        const speaker = uniqueSpeaker(sub, pair.at)
        const from = speaker ?? pair.ids[0]
        const to = pair.ids.find((id) => id !== from) ?? pair.ids[1]
        out.push({
          id: 'pair:' + topic + ':' + pair.ids.join(','),
          kind: 'pair',
          ids: pair.ids,
          from,
          to,
          speaker,
          topic,
          at: pair.at,
        })
      }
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
  const tables = []
  for (const [topic, list] of byTopic) {
    tables.push(...findTableCandidatesForTopic(topic, list, eligible, now))
  }
  if (tables.length) {
    tables.sort(compareDiscussionCandidates)
    const best = tables[0]
    return { kind: 'table', ids: best.ids, at: best.at }
  }

  const pairs = []
  for (const [topic, list] of byTopic) {
    pairs.push(...findPairCandidatesForTopic(topic, list, eligible, now))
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
