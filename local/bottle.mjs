import { createHash, randomUUID } from 'node:crypto'
import { createDelivery, privateBot } from './confirm.mjs'
import { assignmentDelivery, homeChat } from './roll.mjs'
import { workingChat } from './team.mjs'
import { fitsMessage, messageLimit, replyPreview } from '../src/message-size.mjs'

const DAY = 86_400_000
const key = 'bottles.1'
const hash = text => createHash('sha256').update(text).digest('hex')
// Use a single mirrored key: the paired storage bridge only offers get/set.
// Legacy undated IDs still use the original permanent delivery receipts.
// Bound the handover payload without ever evicting uncertain deliveries.
export const journalLimit = 4096
export const journalKey = 'bottle-' + hash('timed bottle receipts v1')
const issuedAt = token => /^v2-(\d+)-[a-z0-9-]{16,64}$/i.exec(token)?.[1]
const normalized = text => text.trim().replaceAll('\r\n', '\n')
const fingerprint = text => hash(normalized(text))
const valid = id => typeof id === 'string' && /^[a-z0-9-]{16,80}$/i.test(id)
const terminal = new Set(['done', 'chat', 'failed'])
const belongs = (page, chat) => page?.orcaSessionId === chat && page.kind === 'chat' && Array.isArray(page.entries)
const message = entry => entry?.kind === 'message' && ['user', 'assistant'].includes(entry.role)
const stamp = entry => message(entry) && !entry.pending && !entry.shortened && typeof entry.text === 'string'
  ? entry.role + ':' + fingerprint(entry.text) : null

// The CLI can wait for a specific request but reads conversation entries, not
// request bodies. For desk turns, retain a pre-send boundary in memory. A
// later history must contain it uniquely before we can attribute a reply.
function boundary(page, chat) {
  if (!belongs(page, chat)) return null
  const messages = page.entries.filter(message)
  if (!messages.length && page.entries.length >= 6) return null
  const marks = messages.map(stamp).filter(Boolean)
  return messages.length && !marks.length ? null : marks.slice(-2)
}

function verifiedReply(page, row, info) {
  if (!info.match || !belongs(page, row.chat) || page.state !== 'done') return null
  const entries = page.entries
  const messages = entries.map((entry, index) => ({ entry, index })).filter(({ entry }) => message(entry))
  let start = -1
  if (row.desk) {
    if (!info.boundary) return null
    if (!info.boundary.length) {
      if (entries.length >= 100) return null
    } else {
      const marks = messages.map(({ entry }) => stamp(entry))
      const ends = marks.flatMap((_, i) => info.boundary.every((mark, j) => mark === marks[i + j])
        ? [i + info.boundary.length - 1] : [])
      if (ends.length !== 1) return null
      start = messages[ends[0]].index
    }
  }
  const from = entries.findLastIndex(entry => message(entry) && entry.role === 'user')
  const prompt = entries[from]
  const answer = entries.at(-1)
  if (from <= start || stamp(prompt) !== 'user:' + info.match) return null
  const earlier = entries.slice(start + 1, from).filter(entry => message(entry) && entry.role === 'user')
  if (earlier.some(entry => stamp(entry) === 'user:' + info.match || row.desk && !stamp(entry))) return null
  if (entries.slice(from + 1).some(entry => entry.pending || entry.kind === 'error' || entry.role === 'system')) return null
  if (answer?.role !== 'assistant' || !stamp(answer) || !answer.text.trim()) return null
  return answer.text
}

export function bottleDesk({ cli, storage, deliver, people, hosts, onDeskDone, now = Date.now }) {
  const sending = new Set()
  const uncertain = new Map()
  // Only the addressed desktop editor receives the live duplicate guards.
  // Keep the same fingerprints and lifetime as the worker's send check.
  function guards(env, id) {
    return [...uncertain.values()].filter(row => row.env === env && row.id === id)
      .map(({ digest, length, until, token }) => ({ digest, length, until, token }))
  }
  const signatureOf = (env, id, text) => JSON.stringify([env, id, fingerprint(text)])
  let draftRevision = 0
  function draftChanged() {
    draftRevision++
    changed()
  }
  const runtime = new Map()
  const replies = new Map(), prompts = new Map()
  const drafts = new Map()
  const versions = new Map(), claiming = new Set()
  const draftOf = name => drafts.get(name) ?? { text: '', version: versions.get(name) ?? 0 }
  function deliveryOf(name, env, id) {
    if (claiming.has(name)) return 'checking'
    const draft = draftOf(name)
    if (!uncertain.size || draft.reviewed) return ''
    if (draft.text && uncertain.has(signatureOf(env, id, draft.text))) return 'unknown'
    // The bounded text cache may evict a body before its receipt expires.
    if (!draft.text) for (const row of uncertain.values()) {
      if (row.name === name && row.version === draft.version) return 'unknown'
    }
    return ''
  }
  function writeDraft(name, text, reviewed = false) {
    const version = draftOf(name).version + 1
    versions.set(name, version)
    drafts.delete(name)
    drafts.set(name, { text, version, ...(reviewed ? { reviewed } : {}) })
    if (drafts.size > 24) drafts.delete(drafts.keys().next().value)
    return version
  }
  const belongsTo = (row, id, env, host) => row.id === id && row.env === env && (!row.host || row.host === host)
  const sessionOf = (name, chat) => hash(JSON.stringify([name, chat]))

  // Serialize the read-modify-write across different request IDs. Persist the
  // unknown marker before sending, using the same transport as legacy bottles.
  let journal, journalWrite = Promise.resolve(), nextExpiry = 0
  function editJournal(change) {
    const update = journalWrite.then(async () => {
      journal ??= new Map(await storage.get(journalKey) ?? [])
      const next = new Map(journal)
      if (change(next)) {
        if (next.size > journalLimit) throw Error('Bottle receipt journal full')
        await storage.set(journalKey, [...next])
        journal = next
      }
      nextExpiry = Infinity
      for (const entry of journal.values()) if (entry.state !== 'unknown')
        nextExpiry = Math.min(nextExpiry, entry.at + DAY)
    })
    journalWrite = update.catch(() => {})
    return update
  }
  function timedDelivery(issued) {
    return async input => {
      let marked
      const store = {
        async get(id) {
          if (!journal) await editJournal(() => false)
          if (issued + DAY <= now()) return 'unknown'
          return journal.get(id)?.state
        },
        async set(id, state) {
          await editJournal(entries => state === false ? entries.delete(id)
            : entries.set(id, { state, at: Math.max(issued, now()) }))
          marked = state === false ? undefined : id
        },
      }
      const send = assignmentDelivery(createDelivery({ cli, storage: store }))
      const state = await send(input)
      // A changed route or an explicit refusal means nothing was sent.
      // A transport error must remain unknown.
      if (marked && state === 'unavailable') await store.set(marked, 'refused').catch(() => {})
      return state
    }
  }

  function bot(id, host) {
    const matches = people().filter(p => p.kind === 'bot' && p.id === id && (!host || p.host === host))
    return matches.length === 1 ? matches[0] : null
  }
  function address(id, host, forChat = false) {
    const p = bot(id, host)
    if (!p || p.unknown || p.offline || p.lost || (!forChat && (p.paused || privateBot(p)))) return null
    return hosts.find(h => h.name === p.host)?.env
  }
  const rowAddress = row => address(row.id, row.host) === row.env

  // Receipts retain identifiers and read state only. Drafts, the matching
  // boundary and a small cache of verified replies live in memory.
  let records = [], writing = Promise.resolve()
  const ready = storage.get(key).then(value => { if (Array.isArray(value)) records = value }).catch(() => {})
  function save() {
    const copy = records.map(row => ({ ...row }))
    writing = writing.then(() => storage.set(key, copy)).catch(() => {})
    return writing
  }
  function prune() {
    if (nextExpiry <= now()) {
      nextExpiry = Infinity
      void editJournal(entries => {
        const before = entries.size
        for (const [id, entry] of entries)
          if (entry.state !== 'unknown' && entry.at + DAY <= now()) entries.delete(id)
        return before !== entries.size
      }).catch(() => { nextExpiry = 0 })
    }
    for (const [key, row] of uncertain) if (row.until <= now()) uncertain.delete(key)
    const before = records.length
    records = records.filter(row => {
      if (row.at + DAY > now()) return true
      runtime.delete(row.token)
      replies.delete(row.token)
      prompts.delete(row.token)
      return false
    })
    if (records.length !== before) { void save(); changed() }
  }
  function details(row) {
    if (!runtime.has(row.token)) runtime.set(row.token, { state: 'waiting', checked: 0 })
    return runtime.get(row.token)
  }
  async function send(input) {
    const { id, host, requestId: token, text, desk, previous, draftVersion, sessionVersion } = input ?? {}
    if (!valid(token) || typeof text !== 'string' || !fitsMessage(text) ||
        desk !== undefined && (desk !== true || typeof host !== 'string' || !host) ||
        previous !== undefined && (desk !== true || !valid(previous)) ||
        draftVersion !== undefined && (!Number.isSafeInteger(draftVersion) || !host) ||
        sessionVersion !== undefined && (!desk || typeof sessionVersion !== 'string') ||
        Object.keys(input).some(k => !['id', 'host', 'text', 'requestId', 'desk', 'previous', 'draftVersion', 'sessionVersion'].includes(k)))
      return { state: 'invalid' }
    const issued = issuedAt(token)
    if (/^v2-/i.test(token) && (!issued || !Number.isSafeInteger(+issued) || +issued > now() + 30000)) return { state: 'invalid' }
    if (issued && +issued + DAY <= now()) return { state: 'expired' }
    const env = address(id, host)
    if (!env) return { state: 'unavailable' }
    if (sending.has(token)) return { state: 'pending' }
    sending.add(token)
    const digest = fingerprint(text)
    const signature = JSON.stringify([env, id, digest])
    const name = JSON.stringify([env, id, host || bot(id, host)?.host])
    let claimed, session
    const remember = () => uncertain.set(signature, {
      env, id, token, digest, name, version: claimed, length: normalized(text).length, until: now() + DAY,
    })
    const response = state => ({
      state, ...(claimed !== undefined ? { draftVersion: claimed } : {}),
      ...(state === 'unknown' && address(id, host) === env ? { guards: guards(env, id) } : {}),
      ...(session ? { sessionVersion: session } : {}),
    })
    let attempted = false, queued = false
    try {
      await ready
      prune()
      const existing = records.find(row => row.token === token)
      if (existing) return { state: existing.id === id && existing.env === env && (!existing.host || existing.host === host) ? 'sent' : 'invalid' }
      if (address(id, host) !== env) return { state: 'unavailable' }
      const delivery = deliveryOf(name, env, id)
      if (uncertain.has(signature)) return { ...response('unknown'), duplicate: true, delivery }
      if (delivery) return { state: 'conflict', delivery }
      if (draftVersion !== undefined) {
        if (draftVersion !== draftOf(name).version) return { state: 'conflict' }
        claiming.add(name)
        claimed = writeDraft(name, text)
        draftChanged()
      } else if (desk && versions.has(name)) return { state: 'conflict' }
      const chat = await homeChat(cli, env, id)
      if (!chat || address(id, host) !== env) return response('unavailable')
      if (host) session = sessionOf(name, chat)
      if (desk) {
        if (sessionVersion && sessionVersion !== session) return response('changed')
        const last = records.findLast(row => belongsTo(row, id, env, host))
        if (previous && !last && sessionVersion === session) return response('expired')
        if (previous && (last?.token !== previous || last.chat !== chat)) return response('changed')
        if (draftVersion !== undefined && !previous && last && !sessionVersion) return response('conflict')
      }

      let before = null
      if (desk) {
        try {
          before = boundary(await cli(env, 'agent', 'read', 'orca_session_id:' + chat, '--limit', '6'), chat)
        } catch { /* Sending still works when lookup cannot prove a preview. */ }
        if (address(id, host) !== env) return response('unavailable')
        if (await homeChat(cli, env, id) !== chat || address(id, host) !== env) return response('changed')
      }

      if (issued && +issued + DAY <= now()) return response('expired')
      attempted = true
      const dispatch = issued ? timedDelivery(+issued) : deliver
      const state = await dispatch({
        env, person: id, chat, text: text.trim(), requestId: token,
        current: () => address(id, host) === env,
        async onReceipt(receipt) {
          const row = { token, id, env, chat, requestId: receipt.requestId, at: now(), read: false }
          if (host) row.host = host
          if (desk) row.desk = true
          queued = receipt.delivery === 'admitted_queued'
          const info = details(row)
          info.match = fingerprint(text)
          prompts.set(token, text.trim())
          if (prompts.size > 24) prompts.delete(prompts.keys().next().value)
          info.boundary = before
          info.state = queued ? 'queued' : 'waiting'
          records.push(row)
          await save()
          changed()
        },
      })
      if (state === 'unknown') remember()
      if (claimed !== undefined && (state === 'accepted' || state === 'sent')) claimed = writeDraft(name, '')
      return state === 'accepted' ? { ...response(state), queued } : response(state)
    } catch {
      if (attempted) remember()
      return response(attempted ? 'unknown' : 'unavailable')
    } finally {
      if (claimed !== undefined) {
        claiming.delete(name)
        draftChanged()
      }
      sending.delete(token)
    }
  }
  function signal(row) {
    const p = bot(row.id, row.host)
    return p && [p.busy, p.idleSince, p.asks, p.offline, p.paused, p.unknown].join('/')
  }
  // A visible view holds one cancellable change request, independent of how
  // many desks it opened. A dead view expires without leaving a worker loop.
  const views = new Map()
  let revision = randomUUID(), timer
  function changed() {
    revision = randomUUID()
    for (const finish of views.values()) finish()
  }
  function schedule() {
    clearTimeout(timer)
    if (!views.size) return
    let next = Infinity
    for (const row of records) {
      const info = details(row)
      if (!row.desk || row.read || info.pending || terminal.has(info.state) || !rowAddress(row)) continue
      next = Math.min(next, info.next ?? row.at + 4800)
    }
    if (next === Infinity) return
    timer = setTimeout(() => {
      if (!views.size) return
      prune()
      if (!views.size) return
      const due = records.filter(row => row.desk && !row.read && rowAddress(row) &&
        !terminal.has(details(row).state) && !details(row).pending && (details(row).next ?? row.at + 4800) <= now())
      void Promise.all(due.slice(0, 3).map(check)).finally(schedule)
    }, Math.max(0, next - now()))
    timer.unref?.()
  }
  function listen(view, since) {
    views.get(view)?.()
    if (since !== revision) return { revision }
    return new Promise(resolve => {
      const timeout = setTimeout(finish, 25000)
      function finish() {
        clearTimeout(timeout)
        views.delete(view)
        if (!views.size) clearTimeout(timer)
        resolve({ revision })
      }
      views.set(view, finish)
      schedule()
    })
  }
  async function check(row) {
    const info = details(row)
    if (info.pending || terminal.has(info.state) || !rowAddress(row)) return
    const prior = info.state
    info.checked = now()
    if (row.desk) info.signal = signal(row)
    info.pending = true
    const working = row.desk && bot(row.id, row.host)?.[workingChat]
    try {
      const result = await cli(row.env, 'agent', 'wait', row.requestId, '--timeout', '1')
      if (result?.requestId !== row.requestId || result.orcaSessionId !== row.chat) info.state = 'chat'
      else if (result.status === 'timed_out') {
        info.state = result.blockedOn ? 'question'
          : result.stage === 'queued' ? 'queued'
          : result.stage === 'turn_running' ? 'running' : 'waiting'
      } else if (result.status === 'done') {
        info.state = result.outcome !== 'success' ? 'failed' : result.turn === 'own' ? 'done' : 'chat'
        if (info.state === 'done' && working?.chat === row.chat && rowAddress(row)) onDeskDone?.(row, working)
      } else info.state = result.status === 'refused' ? 'failed' : 'chat'
    } catch {
      info.state = 'disconnected'
    } finally {
      info.pending = false
      info.delay = Math.min(60000, prior === info.state && info.delay ? info.delay * 2 : 6500)
      info.next = now() + info.delay
      if (prior !== info.state) changed()
    }
  }
  async function list({ watch, view, since, pause, resume, snapshot } = {}) {
    if (valid(view)) {
      if (pause) { views.get(view)?.(); return true }
      if (typeof since === 'string') return listen(view, since)
    }
    await ready
    prune()
    const queue = records.filter(row => {
      const info = details(row)
      return !row.read && (resume || !row.desk || row.token === watch) && rowAddress(row) &&
        !terminal.has(info.state) && !info.pending &&
        (!info.checked || now() - info.checked >= 4500 || row.desk && info.signal !== signal(row))
    }).sort((a, b) => Number(b.token === watch) - Number(a.token === watch) || details(a).checked - details(b).checked)
    await Promise.all(queue.slice(0, 3).map(check))
    const rows = records.filter(row => !row.read && bot(row.id, row.host) &&
      (row.host || address(row.id, undefined, true) === row.env)).map(row => ({
      id: row.id, host: row.host ?? bot(row.id).host, token: row.token, at: row.at,
      ...(row.desk ? { desk: true } : {}),
      state: rowAddress(row) ? details(row).state : bot(row.id, row.host) && privateBot(bot(row.id, row.host))
        ? 'chat' : 'disconnected',
    }))
    return snapshot ? { rows, revision, draftRevision } : rows
  }
  async function loadReply(row, info) {
    if (replies.has(row.token)) return replies.get(row.token)
    if (!info.match || info.state !== 'done') return null
    info.reading ??= (async () => {
      try {
        const page = await cli(row.env, 'agent', 'read', 'orca_session_id:' + row.chat, '--limit', '100')
        const text = rowAddress(row) ? verifiedReply(page, row, info) : null
        if (text !== null) {
          replies.set(row.token, text)
          if (replies.size > 12) replies.delete(replies.keys().next().value)
        } else if (rowAddress(row)) info.state = 'chat'
        return text
      } catch {
        return null
      }
    })().finally(() => { delete info.reading })
    return info.reading
  }
  async function read({ token, full = false, peek = false, acknowledge = false } = {}) {
    await ready
    prune()
    const row = records.find(r => r.token === token)
    if (!row) return null
    const p = bot(row.id, row.host), info = details(row)
    if (!p || !rowAddress(row) || !terminal.has(info.state) || row.read && !full && !peek && !acknowledge) return null
    if (!acknowledge) {
      const text = await loadReply(row, info)
      if (!rowAddress(row)) return null
      if (!peek && !row.read) {
        row.read = true
        await save()
        changed()
        if (!rowAddress(row)) return null
      }
      if (text === null) return { chat: true }
      if (full) return { text, full: true }
      return replyPreview(text)
    }
    if (!row.read) {
      row.read = true
      await save()
      changed()
    }
    return { read: true }
  }
  async function context(input) {
    const { id, host, draft, version } = input ?? {}
    const env = typeof host === 'string' && host && address(id, host)
    if (!env) return null
    await ready
    prune()
    if (address(id, host) !== env) return null
    const name = JSON.stringify([env, id, host])
    const current = draftOf(name)
    if (input.review !== undefined) {
      if (input.review !== current.version || deliveryOf(name, env, id) !== 'unknown') return { conflict: true }
      // Preserve the claimed text and journal. Only the next editor starts blank.
      const version = writeDraft(name, current.text, true)
      draftChanged()
      return { version, guards: guards(env, id) }
    }
    if (draft !== undefined) {
      const delivery = deliveryOf(name, env, id)
      if (typeof draft !== 'string' || draft.length > messageLimit || draft.includes('\0') ||
          !Number.isSafeInteger(version) || version !== current.version) return { conflict: true, delivery }
      if (uncertain.size && uncertain.has(signatureOf(env, id, draft))) return { duplicate: true, guards: guards(env, id), delivery }
      if (delivery) return { conflict: true, delivery }
      return { version: writeDraft(name, draft) }
    }
    // A blocked draft can only show receipt review, never reset the chat.
    const verify = input.verify && !deliveryOf(name, env, id)
    const verified = verify ? await homeChat(cli, env, id) : null
    if (address(id, host) !== env || verify && !verified) return null
    const rows = records.filter(row => belongsTo(row, id, env, host))
    const turns = rows
      .slice(-12).map(row => {
        const info = details(row)
        return { id, host, token: row.token, at: row.at, state: info.state, read: row.read,
          ...(row.desk ? { desk: true } : {}), ...(prompts.has(row.token) ? { prompt: prompts.get(row.token) } : {}) }
      })
    const last = rows.at(-1)
    const chat = verified || last?.chat
    const previous = last && last.chat === chat ? last.token : null
    const latest = draftOf(name)
    const delivery = deliveryOf(name, env, id)
    return { draft: latest, delivery, guards: guards(env, id), turns, previous, sessionVersion: chat ? sessionOf(name, chat) : null }
  }
  async function open({ id, host, token } = {}, navigate) {
    await ready
    prune()
    const env = address(id, host, true)
    if (!env) return false
    const p = bot(id, host)
    const row = !privateBot(p) && records.findLast(row => row.env === env && row.id === id &&
      (!row.host || row.host === p.host) && (!token || row.token === token))
    if (token && !row) return false
    let chat = row?.chat
    if (!chat && host && !privateBot(p) && env === 'local') {
      try { chat = await homeChat(cli, env, id) } catch {}
      if (address(id, host, true) !== env) return false
    }
    return navigate({ person: id, host: p.host, chat })
  }
  function pause() {
    for (const finish of views.values()) finish()
    clearTimeout(timer)
  }
  return { send, list, read, open, context, pause }
}
