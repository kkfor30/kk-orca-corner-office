// Resolve pack names separately from paths supplied explicitly on the command line.
import { lstatSync, mkdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const stat = (file) => lstatSync(file, { throwIfNoEntry: false })
export function id(value) {
  if (typeof value !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) throw Error('Invalid id: use lowercase letters, digits and single hyphens')
  return value
}

// An existing junction must not silently redefine a pack or output root.
function directory(dir) {
  const there = stat(dir)
  if (there && !there.isDirectory()) throw Error('Expected a directory, not a link: ' + basename(dir))
  return dir
}
export function packDir(office, name) {
  if (name.split(/[\\/]/).includes('..')) throw Error('Invalid pack folder')
  if (/[\\/]/.test(name)) {
    const dir = resolve(name)
    id(basename(dir))
    return directory(dir)
  }
  return directory(join(directory(join(office, 'casts')), id(name)))
}

export function outDir(office, name, explicit) {
  const out = explicit ? resolve(explicit) : ['dist', 'corner-office-figure', id(name)].reduce((dir, part) => directory(join(dir, part)), office)
  mkdirSync(directory(out), { recursive: true })
  return out
}

// Load the same path checks as the target office, including when --office is used.
export async function filesFor(office) {
  const { fileInside, spotInside } = await import(pathToFileURL(join(office, 'local/inside.mjs')))
  const { review, tidy } = await import(pathToFileURL(join(office, 'local/casts.mjs')))

  function output(dir, path) {
    const file = spotInside(dir, path)
    if (stat(file)?.nlink > 1) throw Error('Refusing to overwrite a hard link: ' + path)
    return file
  }

  // Check the whole manifest before opening assets or creating any portraits.
  // A first build may still lack a model (--part) or all its pictures.
  function validate(dir, pack) {
    if (id(pack?.id) !== basename(dir)) throw Error('Pack id must match its folder')
    const [problem] = review(pack)
    if (problem) throw Error(problem.at + ' ' + problem.text)
    const { figures, extras = [] } = tidy(pack)
    const paths = []
    for (const f of figures) {
      paths.push(f.lead.file, f.lead.portrait)
      if (f.helper) paths.push(f.helper.file, f.helper.portrait)
      if (f.photo) paths.push(f.photo)
    }
    for (const b of extras) paths.push(b.file, b.portrait)
    for (const path of paths) {
      const parts = path.split('/')
      const file = parts.pop()
      const folder = parts.reduce((base, part) => directory(join(base, part)), dir)
      const entry = stat(join(folder, file))
      if (entry?.isSymbolicLink()) throw Error('Unexpected link in pack: ' + path)
      if (entry) fileInside(dir, path)
    }
    return pack
  }
  function readPack(dir) {
    const file = fileInside(directory(dir), 'cast.json')
    return validate(dir, JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
  }
  return { readPack, validate, fileInside, output }
}
