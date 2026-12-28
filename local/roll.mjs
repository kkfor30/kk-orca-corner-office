import { createHash } from 'node:crypto'
import { privateBot as privateMember } from './confirm.mjs'

// The worker resolves the destination. Persist only a stable opaque receipt.
// Changing the wording or reopening the same chat never changes a request ID.
export function assignmentDelivery(deliver) {
  return ({ env, person, chat, text, requestId, onReceipt }) => {
    const digest = createHash('sha256').update(JSON.stringify([env, person, requestId])).digest('hex')
    const key = (onReceipt ? 'bottle-' : 'roll-') + digest
    return deliver(key, async () => ({ env, chat, text, ...(onReceipt ? {onReceipt} : {}) }))
  }
}

// This module ships only in the desktop worker. A roster is read on demand,
// never attached to office.get or retained by the background reader.
export async function homeChat(cli, env, id) {
  const { chats } = await cli(env, 'bot', 'chats', '--bot', id)
  const homes = chats.filter((c) => c.home === true && !c.closed)
  const chat = homes[0]?.id
  return homes.length === 1 && typeof chat === 'string' && /^[a-z0-9-]{1,100}$/i.test(chat) ? chat : null
}
const available = (p) => p.kind === 'bot' && !p.paused && !p.unknown && !p.offline && !privateMember(p)
export function rollDesk({ people, hosts, cli, deliver }) {
  const sending = new Set()
  const address = (id) => {
    const p = people().find((person) => person.id === id && available(person))
    return p && hosts.find((h) => h.name === p.host)?.env
  }
  async function read(p) {
    const id = p.id,
      env = address(id)
    if (!env) return { id, ...(privateMember(p) ? { private: true } : {}) }
    const row = { id }
    let cursor,
      latest = 0,
      planned = 0
    do {
      const page = await cli(
        env,
        'bot',
        'item',
        'list',
        '--bot',
        id,
        '--status',
        'planned,done',
        '--limit',
        '100',
        ...(cursor ? ['--cursor', cursor] : []),
      )
      for (const item of page.items) {
        if (item.assignee?.botId !== id) continue
        if (item.status === 'planned') planned++
        if (item.status === 'done' && item.closedAt > latest) {
          latest = item.closedAt
          row.done = typeof item.title === 'string' ? item.title.trim() : ''
        }
      }
      cursor = page.nextCursor
    } while (cursor && address(id) === env)
    if (address(id) !== env) return { id }
    if (planned) row.planned = planned
    return row
  }
  async function list() {
    const queue = people().filter((p) => p.kind === 'bot'),
      rows = []
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        for (let p; (p = queue.shift());) {
          try {
            rows.push(await read(p))
          } catch {
            rows.push({ id: p.id })
          }
        }
      }),
    )
    return rows
  }
  async function assign(input) {
    const { id, text, requestId } = input ?? {}
    if (
      !input ||
      Object.keys(input).some((k) => !['id', 'text', 'requestId'].includes(k)) ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.length > 1000 ||
      typeof requestId !== 'string' ||
      !/^[a-z0-9-]{16,80}$/i.test(requestId)
    )
      return 'invalid'
    const env = address(id)
    if (!env) return 'unavailable'
    // Integration supplies the same receipt-first transport as confirm.mjs.
    // Keep the branch disconnected when that adapter is absent.
    if (!deliver) return 'unavailable'
    const key = JSON.stringify([env, id, requestId])
    if (sending.has(key)) return 'pending'
    sending.add(key)
    let attempted = false
    try {
      const chat = await homeChat(cli, env, id)
      if (!chat || address(id) !== env)
        return 'unavailable'
      attempted = true
      return await deliver({ env, person: id, chat, text: text.trim(), requestId })
    } catch {
      return attempted ? 'unknown' : 'unavailable'
    } finally {
      sending.delete(key)
    }
  }
  return { list, assign }
}
