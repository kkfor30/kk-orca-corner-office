// Off by default. Takes message headers from this computer's Orca database, read-only: who, to
// whom, when. Never a body, a subject, a prompt, an attachment or a payload.
// The database is internal to Orca, so its columns are checked first and a missing one ends the read.
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const home = { win32: process.env.APPDATA ?? '', darwin: join(homedir(), 'Library/Application Support') }[process.platform] ?? process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config')
export const orcaData = home && join(home, 'orca')
export const DB = join(orcaData || 'orca', 'orchestration.db')
export const QUESTION_SECONDS = 900

// Every column this file may touch.
export const ALLOWED = {
  messages: ['id','thread_id','type'],
  peer_mail_messages: ['message_id','sender_label'],
  bot_requests: ['message_id', 'from_bot_id', 'to_bot_id', 'purpose', 'created_at'],
  bot_request_outcomes: ['message_id', 'outcome', 'recorded_at'],
  question_threads: ['message_id', 'dispatch_id', 'status', 'answer_message_id', 'created_at', 'answered_at'],
  dispatch_contexts: ['id', 'assignee_orca_session_id', 'creator_orca_session_id'],
}
const FORBIDDEN = /\b(subject|body|answer_body|payload|record|objective|spec|task_title|display_name|result)\b|(select|,)\s*(\w+\.)?\*/i
const ms = (c) => `CAST(strftime('%s', ${c}) AS INTEGER) * 1000`
const inList = 'IN (SELECT value FROM json_each(:ids))'

export const SQL = {
  // Bot -> Bot：两端就是稳定 Bot ID，与 people[].id 相同。
  // 未回复提问按状态保留到 15 分钟；已取消/失败（outcome 非空且非 answered）直接过滤；
  // 已回复提问在回复落库后的回看窗口内保留（即使原提问早于 220 秒），让慢回复也能配对。
  bots: `
    SELECT r.message_id AS id, COALESCE(NULLIF(r.from_bot_id,''),peer.value) AS "from", r.to_bot_id AS "to", r.purpose AS kind, NULLIF(TRIM(m.thread_id),'') AS thread,
           ${ms('r.created_at')} AS at,
           CASE WHEN o.outcome = 'answered' THEN ${ms('o.recorded_at')} END AS answeredAt
    FROM bot_requests r LEFT JOIN bot_request_outcomes o ON o.message_id = r.message_id
    LEFT JOIN messages m ON m.id=r.message_id
    LEFT JOIN peer_mail_messages p ON p.message_id=r.message_id
    LEFT JOIN json_each(:peer) peer ON peer_key(lower(p.sender_label))=peer.key
    WHERE (
        (r.purpose = 'handoff' AND r.created_at >= datetime('now', :since) AND (o.outcome IS NULL OR o.outcome != 'dropped'))
        OR (r.purpose = 'question' AND o.outcome IS NULL AND r.created_at >= datetime('now', :questionSince))
        OR (r.purpose = 'question' AND o.outcome = 'answered' AND (o.recorded_at >= datetime('now', :since) OR r.created_at >= datetime('now', :since)))
      )
      AND (m.type IS NULL OR m.type = r.purpose)
      AND COALESCE(NULLIF(r.from_bot_id,''),peer.value) ${inList} AND r.to_bot_id ${inList}`,
  // Helper to whoever sent it: session ids lead back to the roster.
  workers: `
    SELECT q.message_id AS id, d.assignee_orca_session_id AS "from", d.creator_orca_session_id AS "to",
           'question' AS kind, ${ms('q.created_at')} AS at,
           CASE WHEN q.status = 'answered' AND q.answer_message_id IS NOT NULL THEN ${ms('q.answered_at')} END AS answeredAt
    FROM question_threads q JOIN dispatch_contexts d ON d.id = q.dispatch_id
    WHERE (
        (q.status = 'pending' AND q.created_at >= datetime('now', :questionSince))
        OR (q.status = 'answered' AND q.answer_message_id IS NOT NULL AND (q.answered_at >= datetime('now', :since) OR q.created_at >= datetime('now', :since)))
      )
      AND d.assignee_orca_session_id ${inList} AND d.creator_orca_session_id ${inList}`,
}

/** Whether this Node can name the columns a query reads. Without that nothing is read. */
export function readable() {
  try { return typeof createRequire(import.meta.url)('node:sqlite').StatementSync.prototype.columns === 'function' } catch { return false }
}
export const busy = error => [5,6].includes(error.errcode & 255) || /database (?:is )?(?:busy|locked)/i.test(error.message)
function guard(db) {
  for (const [table, need] of Object.entries(ALLOWED)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name))
    if (need.some((c) => !have.has(c))) return false
  }
  return true
}

function rows(db, sql, params) {
  if (FORBIDDEN.test(sql)) throw Error('forbidden_column')
  const query = db.prepare(sql)
  for (const c of query.columns()) if (c.table && !ALLOWED[c.table]?.includes(c.column)) throw Error('forbidden_column')
  return query.all(params)
}

/**
 * bots：名单里的 Bot ID；sessions：Map<orcaSessionId, people[].id>，只放当前名单里的会话。
 * seconds 覆盖交接与回复的回看时长；questionSeconds 覆盖未回复提问的保留时长（默认 15 分钟）。
 */
export function readHeaders({ bots, sessions = new Map(), peer = {} }, { file = DB, seconds = 220, questionSeconds = QUESTION_SECONDS } = {}) {
  if (!existsSync(file)) return { available: false, reason: 'no_database', events: [] }
  let db
  try {
    const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite')
    db = new DatabaseSync(file, { readOnly: true, timeout: 120 })
    db.exec('PRAGMA query_only = 1; PRAGMA busy_timeout = 60')
    db.function('peer_key',{deterministic:true},label=>label?createHash('sha256').update(label).digest('hex').slice(0,24):null)
    if (!guard(db)) return { available: false, reason: 'schema_changed', events: [] }
    const baseSeconds = Math.max(1, Math.floor(seconds))
    const pendingSeconds = Math.max(baseSeconds, Math.floor(questionSeconds))
    const since = `-${baseSeconds} seconds`
    const questionSince = `-${pendingSeconds} seconds`
    const found = [
      ...rows(db, SQL.bots, { ids: JSON.stringify([...bots]), peer:JSON.stringify(peer), since, questionSince }),
      ...rows(db, SQL.workers, { ids: JSON.stringify([...sessions.keys()]), since, questionSince })
        .map((e) => ({ ...e, from: sessions.get(e.from), to: sessions.get(e.to) })),
    ]
    const events = []
    const tag = input => createHash('sha256').update(input).digest('hex').slice(0,24)
    for (const { id: original, thread, from, to, kind, at, answeredAt } of found) {
      if (!from || !to || from===to || !at) continue
      const id=tag('message:'+original)
      const topic=thread?tag('thread:'+thread):id
      // A question pairs with its own answer. Only a shared thread may bring more people together.
      events.push({ id, from, to, topic, at, kind })
      if (kind === 'question' && answeredAt && answeredAt >= at) events.push({ id: id + ':reply', from: to, to: from, topic, at: answeredAt, kind: 'reply' })
    }
    return { available: true, events: events.sort((a, b) => a.at - b.at) }
  } catch (e) {
    return { available: false, reason: busy(e) ? 'busy' : e.message === 'forbidden_column' ? e.message : 'read_failed', events: [] }
  } finally {
    db?.close()
  }
}
