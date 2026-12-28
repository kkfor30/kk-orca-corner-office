// What the owner should know about the settings and the packs, in both languages. Shown on the
// page and in the terminal, so a note never carries a full path or a piece of somebody's file.
import { readFileSync } from 'node:fs'

class Note {
  constructor(zh, en) { this.zh = zh; this.en = en }
  toString() { return this.en }
}
export const note = (zh, en) => new Note(zh, en)
/** The user's own word, short enough for a sentence. */
export const word = (v) => '"' + String(typeof v === 'string' ? v : JSON.stringify(v) ?? v).replace(/[\0-\x1f]/g, ' ').slice(0, 40) + '"'
/** A JSON file by a short name. An error says where to look and quotes nothing. */
export function readJson(file, name) {
  let text
  try { text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '') } catch (error) {
    throw said(error.code === 'ENOENT' ? note(`${name} 不存在`, `${name} does not exist`) : note(`${name} 读不了`, `${name} cannot be read`))
  }
  try { return JSON.parse(text) } catch (error) {
    const at = Number(/position (\d+)/.exec(error.message)?.[1] ?? (/end of/i.test(error.message) ? text.length : NaN))
    const line = Number.isNaN(at) ? 0 : text.slice(0, at).split('\n').length
    throw said(note(`${name} 不是合法的 JSON${line ? `，看第 ${line} 行附近` : ''}`, `${name} is not valid JSON${line ? `, look near line ${line}` : ''}`))
  }
}
export const said = (n) => Object.assign(Error(n.en), { note: n })
