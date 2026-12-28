import { createHash } from 'node:crypto'
import { privateBot } from './confirm.mjs'
import { homeChat } from './roll.mjs'

const DAY = 86_400_000
const key = 'bottles.1'
const fingerprint = (text) => createHash('sha256').update(text.trim().replaceAll('\r\n', '\n')).digest('hex')
const valid = (id) => typeof id === 'string' && /^[a-z0-9-]{16,80}$/i.test(id)
const terminal = new Set(['done', 'chat', 'failed'])

// agent read has no request id. Only show a verified, separate, completed
// turn from the same conversation. Never substitute the latest chat text.
function excerpt(page, row, match) {
  if (!match || page?.orcaSessionId !== row.chat || page.kind !== 'chat' || page.state !== 'done') return null
  const entries = page.entries
  if (!Array.isArray(entries)) return null
  const from = entries.findLastIndex((e) => e.kind === 'message' && e.role === 'user')
  const prompt = entries[from],
    answer = entries.at(-1)
  if (!prompt || prompt.shortened || typeof prompt.text !== 'string' || fingerprint(prompt.text) !== match)
    return null
  if (
    entries
      .slice(0, from)
      .some((e) => e.role === 'user' && typeof e.text === 'string' && fingerprint(e.text) === match)
  )
    return null
  if (entries.slice(from + 1).some((e) => e.pending || e.kind === 'error' || e.role === 'system')) return null
  if (answer?.kind !== 'message' || answer.role !== 'assistant' || !answer.text?.trim() || answer.shortened)
    return null
  const chars = Array.from(answer.text.trim())
  return chars.slice(0, 500).join('') + (chars.length > 500 ? '…' : '')
}

export function bottleDesk({ cli, storage, deliver, people, hosts, now = Date.now }) {
  const sending = new Set(),
    uncertain = new Map(),
    runtime = new Map()
  const bot = (id) => people().find((p) => p.kind === 'bot' && p.id === id)
  function address(id, forChat = false) {
    const p = bot(id)
    if (!p || p.unknown || p.offline || p.lost || (!forChat && (p.paused || privateBot(p)))) return null
    return hosts.find((h) => h.name === p.host)?.env
  }

  // All text stays out of plugin storage, snapshots and web endpoints.
  // The original-message fingerprint is volatile, scoped to one worker.
  let records = [],
    writing = Promise.resolve()
  const ready = storage
    .get(key)
    .then((value) => {
      if (Array.isArray(value)) records = value
    })
    .catch(() => {})
  function save() {
    const copy = records.map((row) => ({ ...row }))
    writing = writing.then(() => storage.set(key, copy)).catch(() => {})
    return writing
  }
  function prune() {
    for (const [key, at] of uncertain) if (at + DAY <= now()) uncertain.delete(key)
    const before = records.length
    records = records.filter((row) => {
      if (row.at + DAY > now()) return true
      runtime.delete(row.token)
      return false
    })
    if (records.length !== before) void save()
  }
  function details(row) {
    if (!runtime.has(row.token)) runtime.set(row.token, { state: 'waiting', checked: 0 })
    return runtime.get(row.token)
  }
  async function send(input) {
    const { id, requestId: token, text } = input ?? {}
    if (
      !valid(token) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.includes('\0') ||
      Array.from(text).length > 500 ||
      Object.keys(input).some((k) => !['id', 'text', 'requestId'].includes(k))
    )
      return { state: 'invalid' }
    const env = address(id)
    if (!env) return { state: 'unavailable' }
    if (sending.has(token)) return { state: 'pending' }
    sending.add(token)
    const signature = JSON.stringify([env, id, fingerprint(text)])
    let attempted = false,
      queued = false
    try {
      await ready
      prune()
      const previous = records.find((row) => row.token === token)
      if (previous) return { state: previous.id === id ? 'sent' : 'invalid' }
      if (uncertain.has(signature)) return { state: 'unknown' }
      const chat = await homeChat(cli, env, id)
      if (!chat || address(id) !== env) return { state: 'unavailable' }
      attempted = true
      const state = await deliver({
        env,
        person: id,
        chat,
        text: text.trim(),
        requestId: token,
        async onReceipt(receipt) {
          const row = {
            token,
            id,
            env,
            chat,
            requestId: receipt.requestId,
            at: now(),
            read: false,
          }
          queued = receipt.delivery === 'admitted_queued'
          const info = details(row)
          info.match = fingerprint(text)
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
  async function check(row) {
    const info = details(row)
    if (info.pending || terminal.has(info.state) || address(row.id) !== row.env) return
    info.checked = now()
    info.pending = true
    try {
      const result = await cli(row.env, 'agent', 'wait', row.requestId, '--timeout', '1')
      if (result?.requestId !== row.requestId || result.orcaSessionId !== row.chat) info.state = 'chat'
      else if (result.status === 'timed_out') {
        info.state = result.blockedOn
          ? 'question'
          : result.stage === 'queued'
            ? 'queued'
            : result.stage === 'turn_running'
              ? 'running'
              : 'waiting'
      } else if (result.status === 'done') {
        info.state = result.outcome !== 'success' ? 'failed' : result.turn === 'own' ? 'done' : 'chat'
      } else info.state = result.status === 'refused' ? 'failed' : 'chat'
    } catch {
      info.state = 'disconnected'
    } finally {
      info.pending = false
    }
  }
  async function list() {
    await ready
    prune()
    const queue = records
      .filter((row) => {
        const info = details(row)
        return (
          !row.read &&
          address(row.id) === row.env &&
          !terminal.has(info.state) &&
          !info.pending &&
          (!info.checked || now() - info.checked >= 4500)
        )
      })
      .sort((a, b) => details(a).checked - details(b).checked)
    await Promise.all(queue.slice(0, 3).map(check))
    return records
      .filter((row) => !row.read)
      .map((row) => ({
        id: row.id,
        token: row.token,
        at: row.at,
        state:
          address(row.id) === row.env
            ? details(row).state
            : bot(row.id) && privateBot(bot(row.id))
              ? 'chat'
              : 'disconnected',
      }))
  }
  async function read({ token } = {}) {
    await ready
    prune()
    const row = records.find((r) => r.token === token)
    if (!row || row.read) return null
    const p = bot(row.id)
    if (!p || (!privateBot(p) && address(row.id) !== row.env)) return null
    const info = details(row)
    let text = null
    if (address(row.id) === row.env) {
      if (!terminal.has(info.state)) return null
      if (info.state === 'done' && info.match) {
        try {
          const page = await cli(row.env, 'agent', 'read', 'orca_session_id:' + row.chat, '--limit', '100')
          if (address(row.id) === row.env) text = excerpt(page, row, info.match)
        } catch {}
      }
    }
    if (!privateBot(p) && address(row.id) !== row.env) return null
    row.read = true
    await save()
    return text ? { text } : { chat: true }
  }
  async function open({ id, token } = {}, navigate) {
    await ready
    prune()
    const env = address(id, true)
    if (!env) return false
    const p = bot(id)
    const chat = !privateBot(p) && records.findLast(row => row.env === env && row.id === id &&
      (!token || row.token === token))?.chat
    return navigate({person:id, host:p.host, chat})
  }
  return { send, list, read, open }
}
