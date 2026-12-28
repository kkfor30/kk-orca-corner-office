// Read-only, privacy-bounded local collaboration event adapter for Bay Studio.
//
// Security & privacy invariants:
// 1. Uses ONLY current active roster IDs (`people[].id`).
// 2. Never calls `orca orchestration check` (never consumes mail), never calls unbounded
//    host-wide `orca orchestration inbox` or `orca bot chats`, never touches SQLite stores,
//    remote hosts, private networks, or online snapshots. This module only sanitizes data.
//    The local server hands in a separate read-only source when the settings ask for it.
// 3. Never guesses discussions from simultaneous `busy` flags or `stateStartedAt` timestamps.
// 4. Until Orca exposes a roster-scoped, headers-only (body/subject-free) read-only API with
//    stable handle -> personId mapping, default `recentEvents(people)` honestly reports
//    `{ available: false, events: [] }` with explicit missing-capability diagnostics.
// 5. When an explicit read-only `provider` is supplied (e.g. labeled experience mode, local
//    verification fixtures, or future official headers-only bridge), results are cached per
//    roster key and strictly scrubbed down to `{ id, from, to, topic, at, kind }` headers.

const DEFAULT_TTL_MS = 5_000
const MAX_CACHE_ENTRIES = 16

export const MISSING_CAPABILITIES = Object.freeze([
  'scoped_headers_only_inbox: `orca orchestration inbox` has no read-only mode limited to a roster and free of subjects and bodies',
  'handle_to_person_id_map: no public way to lead a run, dispatch or session handle back to people[].id without reading task titles',
  'verifiable_thread_topic: ordinary messages between agents often have no thread_id, and a subject or a run id must not stand in for one',
  'plugin_message_header_event: the plugin API reports agent status and tools, not message headers',
])

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Extract deduplicated, valid roster IDs from `people` without reading any external state.
 * Only `bot` and `agent` entries with non-empty exact string IDs are accepted.
 */
export function extractRosterIds(people) {
  if (!Array.isArray(people)) return []
  const ids = new Set()
  for (const person of people) {
    if (!person || typeof person !== 'object') continue
    if (person.kind !== 'bot' && person.kind !== 'agent') continue
    if (typeof person.id !== 'string' || !person.id.trim() || person.id.trim() !== person.id) continue
    ids.add(person.id)
  }
  return [...ids].sort(cmp)
}

/**
 * Strip every non-contract field (including any accidental body, subject, title, prompt, preview,
 * path, link, or token) and retain only events whose `from` and `to` both belong to `allowedIds`.
 */
export function sanitizeEventHeaders(rawEvents, allowedIds) {
  if (!Array.isArray(rawEvents) || !(allowedIds instanceof Set) || allowedIds.size < 2) return []
  const out = []
  const seenIds = new Set()
  for (const item of rawEvents) {
    if (!item || typeof item !== 'object') continue
    if (typeof item.id !== 'string' || !item.id.trim()) continue
    const id = item.id.trim()
    if (seenIds.has(id)) continue
    if (typeof item.from !== 'string' || typeof item.to !== 'string') continue
    if (item.from === item.to) continue
    if (!allowedIds.has(item.from) || !allowedIds.has(item.to)) continue
    if (typeof item.kind !== 'string' || !item.kind.trim()) continue
    if (typeof item.at !== 'number' || !Number.isFinite(item.at) || item.at <= 0) continue
    const topic = typeof item.topic === 'string' ? item.topic.trim() : ''
    seenIds.add(id)
    out.push({
      id,
      from: item.from,
      to: item.to,
      topic,
      at: item.at,
      kind: item.kind.trim(),
    })
  }
  return out
}

function unavailableResult(checkedAt, reason = 'missing_scoped_headers_only_api') {
  return {
    available: false,
    events: [],
    reason,
    missing: [...MISSING_CAPABILITIES],
    checkedAt,
  }
}

/**
 * Create a cached, roster-scoped read-only event reader.
 */
export function createEventReader({
  ttlMs = DEFAULT_TTL_MS,
  maxCacheEntries = MAX_CACHE_ENTRIES,
  provider = null,
  now = () => Date.now(),
} = {}) {
  const cache = new Map()
  const inflight = new Map()
  const effectiveTtl = Number.isFinite(ttlMs) && ttlMs >= 0 ? ttlMs : DEFAULT_TTL_MS

  function pruneCache(currentNow) {
    for (const [k, entry] of cache) {
      if (currentNow - entry.at >= effectiveTtl) cache.delete(k)
    }
    while (cache.size >= maxCacheEntries) {
      const oldestKey = cache.keys().next().value
      if (oldestKey === undefined) break
      cache.delete(oldestKey)
    }
  }

  return async function readRecentEvents(people) {
    const currentNow = now()
    const ids = extractRosterIds(people)
    const cacheKey = ids.join('\0')

    const cached = cache.get(cacheKey)
    if (cached && currentNow - cached.at < effectiveTtl) {
      return {
        ...cached.value,
        events: cached.value.events.map((e) => ({ ...e })),
      }
    }

    if (typeof provider !== 'function') {
      const res = unavailableResult(currentNow, 'missing_scoped_headers_only_api')
      pruneCache(currentNow)
      cache.set(cacheKey, { at: currentNow, value: res })
      return { ...res, events: [] }
    }

    if (ids.length < 2) {
      const res = { available: true, events: [], reason: 'insufficient_roster', checkedAt: currentNow }
      pruneCache(currentNow)
      cache.set(cacheKey, { at: currentNow, value: res })
      return { ...res, events: [] }
    }

    const pending = inflight.get(cacheKey)
    if (pending) {
      const shared = await pending
      return { ...shared, events: shared.events.map((e) => ({ ...e })) }
    }

    const allowedSet = new Set(ids)
    const task = (async () => {
      try {
        const raw = await provider({ ids: [...ids] })
        const doneAt = now()
        if (!raw || typeof raw !== 'object' || raw.available === false) {
          const reason =
            typeof raw?.reason === 'string' && raw.reason ? raw.reason : 'provider_unavailable'
          return unavailableResult(doneAt, reason)
        }
        const list = Array.isArray(raw.events) ? raw.events : []
        const events = sanitizeEventHeaders(list, allowedSet)
        return {
          available: true,
          events,
          checkedAt: doneAt,
        }
      } catch {
        // Never leak internal error texts, CLI paths, or payload fragments.
        return unavailableResult(now(), 'provider_error')
      }
    })()

    inflight.set(cacheKey, task)
    try {
      const result = await task
      pruneCache(result.checkedAt)
      cache.set(cacheKey, { at: result.checkedAt, value: result })
      return { ...result, events: result.events.map((e) => ({ ...e })) }
    } finally {
      inflight.delete(cacheKey)
    }
  }
}

const defaultReader = createEventReader()

/**
 * Query recent sanitized collaboration events strictly scoped to the current `people` roster IDs.
 *
 * By default (no custom `options.provider`), returns `{ available: false, events: [], ... }`
 * without invoking any unbounded Orca CLI commands or external/network calls.
 *
 * @param {Array<{id:string,kind:'bot'|'agent'}>} people
 * @param {{provider?:Function,ttlMs?:number,now?:()=>number}} [options]
 * @returns {Promise<{available:boolean,events:Array<{id:string,from:string,to:string,topic:string,at:number,kind:string}>,reason?:string,missing?:string[],checkedAt:number}>}
 */
export async function recentEvents(people, options) {
  if (options && typeof options === 'object' && ('provider' in options || 'ttlMs' in options || 'now' in options)) {
    return createEventReader(options)(people)
  }
  return defaultReader(people)
}
