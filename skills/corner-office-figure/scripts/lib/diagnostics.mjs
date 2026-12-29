import { parseArgs } from 'node:util'

export const figureCLI = 'node skills/corner-office-figure/scripts/figure.mjs'
const fixes = {
  'is taken': 'Remove --port to use a free loopback port.',
  browser: 'Set CHROME to the Edge or Chrome executable and rerun doctor --mode dress.',
  webgl: 'Use an Edge or Chrome executable with WebGL enabled and rerun doctor --mode dress.',
  node_modules: 'Run npm ci in the Corner Office checkout.',
  blender: 'Run doctor --mode build and pass --blender with the executable for Blender 4.2+.',
  checkout: 'Pass --office with the folder containing src/templates.mjs and scripts/figure-check.mjs.',
}

export function failure(error, next) {
  const reason = String(error.message ?? error).split(/\r?\n/).find(Boolean)
  const lower = reason?.toLowerCase() ?? ''
  const hint = error.fix ?? Object.entries(fixes).find(([word]) => lower.includes(word))?.[1]
  console.error('[FAIL] ' + (reason ?? 'Unknown error.'))
  console.error('[FIX] ' + (hint ?? next))
}

export function problem(message, fix) {
  return Object.assign(Error(message), { fix })
}

export function args(options) {
  return parseArgs({ allowPositionals: true, options: { help: { type: 'boolean' }, ...options } })
}
