import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { filesFor, id, packDir } from './files.mjs'
import { packs } from './home.mjs'

export async function roster(office, extraDir, note = () => {}) {
  const { readPack, fileInside } = await filesFor(office)
  const { packs: list } = await packs(office)
  const dirs = [...new Set([...list(office).map(name => join(office, 'casts', name)), ...(extraDir ? [extraDir] : [])])]
  const rows = []
  for (const dir of dirs) {
    if (!existsSync(join(dir, 'cast.json'))) continue
    let pack
    try {
      packDir(office, dir)
      pack = readPack(dir)
    } catch (error) {
      const message = `${basename(dir)}/cast.json: ${error.message}`
      if (dir === extraDir) throw Error(message)
      note(message)
      continue
    }
    const add = (body, kind, figure) => {
      const name = basename(dir)
      rows.push({ body, kind, figure, pack, name, dir, get file() { return fileInside(dir, body.file) } })
    }
    for (const figure of pack.figures) {
      add(figure.lead, 'lead', figure)
      if (figure.helper) add(figure.helper, 'helper', figure)
    }
    // General roles are outfits rather than pairs. Borrow a small generic
    // helper and its motion when turning one into a personal figure.
    for (const body of pack.id === 'roles' ? pack.extras ?? [] : []) {
      add(body, 'lead', { lead: body, desk: body.desk, seat: body.seat, helperId: 'call-beat' })
    }
  }
  return rows
}

export function baseOf(rows, value, kind, field = 'base') {
  try { id(value) } catch {
    throw Error(`${field} must be a lowercase ID with single hyphens, e.g. ${kind === 'helper' ? 'call-beat' : 'buddy-open'}. Run figure.mjs bases.`)
  }
  const options = rows.filter(row => !kind || row.kind === kind)
  const base = options.find(row => row.body.id === value)
  if (base) return base
  const example = options.slice(0, 3).map(row => row.body.id).join(', ')
  throw Error(`${field} "${value}" is not a known ${kind ?? 'figure'} ID. Choose ${example || 'an existing ID'} or run figure.mjs bases for all IDs.`)
}

export function pairedHelper(rows, dir, pack, figure) {
  const value = figure.helper?.id ?? figure.helperId
  const matches = rows.filter(row => row.kind === 'helper' && row.body.id === value &&
    (row.dir === dir || (!figure.helper && pack.needs?.includes(row.name))))
  if (matches.length !== 1) {
    const providers = rows.filter(row => row.kind === 'helper' && row.body.id === value).map(row => row.name)
    throw Error(`${figure.lead.id}.helperId "${value}" ${matches.length ? 'is ambiguous' : 'is missing'}. ${providers.length ? `Keep exactly one provider in cast.json needs: ${providers.join(', ')}.` : 'Choose a helper ID from figure.mjs bases.'}`)
  }
  return matches[0]
}
