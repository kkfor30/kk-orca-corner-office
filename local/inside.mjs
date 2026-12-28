// Where a file really is. Packs, settings and requests all name files, and a name, a link or
// a junction can lead anywhere. Everything that opens or writes such a file asks here first.
import { lstatSync, mkdirSync, readdirSync, realpathSync, rmdirSync, statSync, unlinkSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'

const real = realpathSync.native
// Plain relative names only: no drive, no "..", no stream of a file, no control characters.
const named = (path) => typeof path === 'string' && path !== '' && !/[\0-\x1f:]/.test(path) && !isAbsolute(path) && !/^[\\/]/.test(path) && !path.split(/[\\/]/).includes('..')
const within = (base, at) => {
  const way = relative(base, at)
  return way !== '' && way !== '..' && !way.startsWith('..' + sep) && !isAbsolute(way)
}
const refuse = (path) => { throw Object.assign(Error(`${JSON.stringify(String(path).slice(0, 120))} is not a file inside its folder`), { code: 'OUTSIDE' }) }

/** To read: the real path of an ordinary file below `base`. Throws when it is missing, no file, or elsewhere. */
export function fileInside(base, path) {
  if (!named(path)) refuse(path)
  let at
  try { at = real(join(base, path)) } catch { refuse(path) }
  if (!within(real(base), at) || !statSync(at).isFile()) refuse(path)
  return at
}
/**
 * To write: the path of a file below `base`, which has to exist. Makes the folders on the way.
 * Throws when a link on the way leads out, or when the file itself is a link or a folder.
 */
export function spotInside(base, path) {
  if (!named(path)) refuse(path)
  const home = real(base), at = join(home, path)
  if (!within(home, at)) refuse(path)
  // Folder by folder, so nothing is ever made on the far side of a link.
  let folder = home
  for (const part of relative(home, dirname(at)).split(sep).filter(Boolean)) {
    folder = join(folder, part)
    try { mkdirSync(folder) } catch (error) { if (error.code !== 'EEXIST') throw error }
    folder = real(folder)
    if (!within(home, folder) || !statSync(folder).isDirectory()) refuse(path)
  }
  const file = join(folder, at.slice(dirname(at).length + 1)), there = lstatSync(file, { throwIfNoEntry: false })
  if (there && !there.isFile()) refuse(path)
  return file
}
/**
 * Deletes a file or a folder, and a link without touching what it leads to. Not `rmSync`: with
 * `recursive`, Node 24 on Windows can end without a word when the path is not plain ASCII.
 */
export function clear(path) {
  const there = lstatSync(path, { throwIfNoEntry: false })
  if (!there) return
  if (!there.isDirectory()) return unlinkSync(path)
  for (const name of readdirSync(path)) clear(join(path, name))
  rmdirSync(path)
}
