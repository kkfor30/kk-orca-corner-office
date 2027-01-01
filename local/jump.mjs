import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { loadHouse, own } from './house.mjs'
import { openLink as systemLink } from './cli.mjs'
import { privateBot, protectedMember } from './confirm.mjs'

const computers=loadHouse().computers
const run = promisify(execFile)
const valid = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,99}$/i.test(id)
const unavailable = {state:'failed', reason:'unavailable'}

// Single source for the desktop affordance and the worker's final decision.
// A paired Orca window cannot select a chat in this desktop's sidebar.
export const contactMode = p => modeFor(p,computers)
export function modeFor(p, sources) {
  if ((sources.find(c=>c.name===p.host)?.env ?? 'local') === 'local') return 'direct'
  return p.kind==='bot' && !privateBot(p) && !p.paused && !p.offline && !p.unknown && !p.lost
    ? 'message' : 'sidebar'
}

export async function launch(link) {
  if (!own || process.platform!=='win32') return systemLink(link)
  await run(join(process.env.LOCALAPPDATA, 'Programs', 'orca', 'Orca.exe'), [link],
    {windowsHide:true, timeout:5000})
}

// Only these entry points accept panel input. A specific chat, permission or
// item number comes from the worker's own records, never from a request.
export function destinations({people, hosts, cli, openLink = launch, reminderRefs}) {
  const live = p => p && !p.offline && !p.unknown && !p.lost
  async function navigate({person, host, chat, number, address}) {
    const row = people().find(p => p.id === person && p.host === host)
    const env = hosts.find(h => h.name === host)?.env
    if (!live(row) || !env || (row.kind==='agent' && protectedMember(row,people()))) return unavailable
    if (modeFor(row,hosts)!=='direct') return {state:'sidebar'}
    const bot = row.kind === 'agent' ? people().find(p => p.id === row.owner && p.host === host) : row
    const restricted = bot && privateBot(bot)
    // terminal switch supports terminal handles, not native chat sessions.
    // bot chats open --focus targets its host window. Never bring a paired
    // machine's window forward for somebody using this desktop.
    if (env === 'local' && !restricted && address?.startsWith('term_')) {
      try {
        const result = await cli(env, 'terminal','switch','--terminal',address)
        if (result?.focus?.navigated === true) return {state:'opened',target:'chat'}
      } catch {}
    }
    if (!live(bot) || bot.kind !== 'bot' || !valid(bot.id) || !people().some(p => p.id === bot.id && p.host === host && live(p))) return unavailable
    const session = chat || address?.match(/^orca_session_id:([a-z0-9-]+)$/i)?.[1]
      || (env==='local' && !restricted && number && reminderRefs?.(env,bot.id)?.find(r=>r.number===number)?.chat)
    if (env === 'local' && valid(session) && !restricted) {
      try {
        const result = await cli(env, 'bot','chats','open',session,'--bot',bot.id,'--focus')
        if (result?.focused === true && [result.chatId,result.sessionId].some(id =>
          typeof id==='string' && id.replace(/^(?:chat:)?(?:orca_session_id:)?/,'')===session))
          return {state:'opened',target:'chat'}
      } catch {}
    }
    const item = !restricted && Number.isSafeInteger(number) && number > 0
    const link = 'orca://bot/' + bot.id + (item ? '?botItem=' + number : '')
    try {
      if(await openLink(link)===false)return {state:'failed',reason:'launch'}
      return {state:'requested',target:item ? 'item' : 'bot',remote:env !== 'local'}
    } catch { return {state:'failed',reason:'launch'} }
  }
  function member({id, computer} = {}) {
    const matches = people().filter(p => p.id === id && (computer === undefined || p.host === computer))
    if (matches.length !== 1 || !matches[0].canOpen) return unavailable
    const [row] = matches
    const number = row.kind === 'bot' && row.link?.match(/^orca:\/\/bot\/([a-z0-9_-]+)\?botItem=(\d+)$/i)
    return navigate({person:id, host:row.host, number:number?.[1] === id ? Number(number[2]) : undefined})
  }
  return {member, navigate}
}
