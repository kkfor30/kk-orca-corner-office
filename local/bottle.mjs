import { createHash } from 'node:crypto'
import { privateBot } from './confirm.mjs'
import { homeChat } from './roll.mjs'
import { workingChat } from './team.mjs'
import { fitsMessage, messageLimit, replyPreview } from '../src/message-size.mjs'

const DAY = 86_400_000
const key = 'bottles.1'
const hash = text => createHash('sha256').update(text).digest('hex')
const fingerprint = text => hash(text.trim().replaceAll('\r\n', '\n'))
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
  const runtime = new Map()
  const replies = new Map(), prompts = new Map()
  const drafts = new Map()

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
    for (const [key, at] of uncertain) if (at + DAY <= now()) uncertain.delete(key)
    const before = records.length
    records = records.filter(row => {
      if (row.at + DAY > now()) return true
      runtime.delete(row.token)
      replies.delete(row.token)
      prompts.delete(row.token)
      return false
    })
    if (records.length !== before) void save()
  }
  function details(row) {
    if (!runtime.has(row.token)) runtime.set(row.token, { state: 'waiting', checked: 0 })
    return runtime.get(row.token)
  }
  async function send(input) {
    const { id, host, requestId: token, text, desk, previous } = input ?? {}
    if (!valid(token) || typeof text !== 'string' || !fitsMessage(text) ||
        desk !== undefined && (desk !== true || typeof host !== 'string' || !host) ||
        previous !== undefined && (desk !== true || !valid(previous)) ||
        Object.keys(input).some(k => !['id', 'host', 'text', 'requestId', 'desk', 'previous'].includes(k)))
      return { state: 'invalid' }
    const env = address(id, host)
    if (!env) return { state: 'unavailable' }
    if (sending.has(token)) return { state: 'pending' }
    sending.add(token)
    const signature = JSON.stringify([env, id, fingerprint(text)])
    let attempted = false, queued = false
    try {
      await ready
      prune()
      const existing = records.find(row => row.token === token)
      if (existing) return { state: existing.id === id && existing.env === env && (!existing.host || existing.host === host) ? 'sent' : 'invalid' }
      if (uncertain.has(signature)) return { state: 'unknown' }
      const chat = await homeChat(cli, env, id)
      if (!chat || address(id, host) !== env) return { state: 'unavailable' }
      if (previous && !records.some(row => row.token === previous && row.id === id &&
        (!row.host || row.host === host) && row.env === env && row.chat === chat)) return { state: 'changed' }

      let before = null
      if (desk) {
        try {
          before = boundary(await cli(env, 'agent', 'read', 'orca_session_id:' + chat, '--limit', '6'), chat)
        } catch { /* Sending still works when lookup cannot prove a preview. */ }
        if (address(id, host) !== env) return { state: 'unavailable' }
        if (await homeChat(cli, env, id) !== chat || address(id, host) !== env) return { state: 'changed' }
      }

      attempted = true
      const state = await deliver({
        env, person: id, chat, text: text.trim(), requestId: token,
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
        },
      })
      if (state === 'unknown') uncertain.set(signature, now())
      return state === 'accepted' ? { state, queued } : { state }
    } catch {
      if (attempted) uncertain.set(signature, now())
      return { state: attempted ? 'unknown' : 'unavailable' }
    } finally {
      sending.delete(token)
    }
  }
  function signal(row) {
    const p = bot(row.id, row.host)
    return p && [p.busy, p.idleSince, p.asks, p.offline, p.paused, p.unknown].join('/')
  }
  async function check(row) {
    const info = details(row)
    if (info.pending || terminal.has(info.state) || !rowAddress(row)) return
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
    }
  }
  async function list({ watch } = {}) {
    await ready
    prune()
    const queue = records.filter(row => {
      const info = details(row)
      return !row.read && (!row.desk || row.token === watch) && rowAddress(row) &&
        !terminal.has(info.state) && !info.pending &&
        (!info.checked || now() - info.checked >= 4500 || row.desk && info.signal !== signal(row))
    }).sort((a, b) => Number(b.token === watch) - Number(a.token === watch) || details(a).checked - details(b).checked)
    await Promise.all(queue.slice(0, 3).map(check))
    return records.filter(row => !row.read).filter(row => !row.host || bot(row.id, row.host)).map(row => ({
      id: row.id, ...(row.host ? { host: row.host } : {}), token: row.token, at: row.at,
      ...(row.desk ? { desk: true } : {}),
      state: rowAddress(row) ? details(row).state : bot(row.id, row.host) && privateBot(bot(row.id, row.host))
        ? 'chat' : 'disconnected',
    }))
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
        if (!rowAddress(row)) return null
      }
      if (text === null) return { chat: true }
      if (full) return { text, full: true }
      return replyPreview(text)
    }
    if (!row.read) {
      row.read = true
      await save()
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
    let current = drafts.get(name) ?? { text: '', version: 0 }
    if (draft !== undefined) {
      if (typeof draft !== 'string' || draft.length > messageLimit || draft.includes('\0') ||
          !Number.isSafeInteger(version) || version !== current.version) return { conflict: true }
      current = { text: draft, version: version + 1 }
      drafts.delete(name)
      drafts.set(name, current)
      if (drafts.size > 24) drafts.delete(drafts.keys().next().value)
      return { version: current.version }
    }
    const turns = records.filter(row => row.id === id && row.env === env && (!row.host || row.host === host))
      .slice(-12).map(row => {
        const info = details(row)
        return { id, host, token: row.token, at: row.at, state: info.state, read: row.read,
          ...(row.desk ? { desk: true } : {}), ...(prompts.has(row.token) ? { prompt: prompts.get(row.token) } : {}) }
      })
    return { draft: current, turns }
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
  return { send, list, read, open, context }
}
