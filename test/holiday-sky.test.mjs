import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paintChannel } from '../src/bay-fest-water.mjs'

test('Christmas curtains preserve faint edges and clamp overlapping light on the sky', t => {
  let band
  const noop = () => {}
  const gradient = () => ({ addColorStop: noop })
  const ctx = {
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    getImageData(x, y, width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(180) }
    },
    putImageData(image) {
      band = image
    },
  }
  for (const op of ['scale', 'translate', 'save', 'restore', 'fillRect', 'beginPath', 'moveTo', 'lineTo', 'stroke'])
    ctx[op] = noop
  globalThis.document = {
    createElement: () => ({
      set width(value) { this.w = Math.trunc(value) },
      get width() { return this.w },
      getContext: () => ctx,
    }),
  }
  t.after(() => { delete globalThis.document })
  const pixel = (x, y) => {
    const at = (y * band.width + x) * 4
    return [...band.data.subarray(at, at + 4)]
  }
  paintChannel({ w: 97, h: 63, theme: { festival: 'christmas', evening: true, dark: true } })
  assert.deepEqual([band.width, band.height], [262, 41])
  assert.deepEqual(pixel(0, 7), [180, 180, 180, 180])
  assert.deepEqual(pixel(0, 8), [180, 180, 182, 180])
  assert.deepEqual(pixel(20, 23), [232, 255, 255, 180])
  assert.deepEqual(pixel(20, 30), [180, 181, 181, 180])
  assert.deepEqual(pixel(261, 29), [180, 180, 181, 180])
})
