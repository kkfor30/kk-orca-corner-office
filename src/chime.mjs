// The one sound in the house: the muster bell, made on the spot, no audio file. It only
// answers a click in this window. Whether it may is remembered on this device.
import { storageKey } from './storage-key.mjs'
import { BEAT } from './bay-bell.mjs'
const key = storageKey('tide.bell.sound')
let on = true
try {
  on = localStorage.getItem(key) !== 'off'
} catch {}
let audio = null,
  voice = null,
  noise = null,
  sleep = 0
// A small brass hand bell. [multiple of the note, loudness, seconds to die away, a hair out
// of tune in Hz]: cast metal is never quite round, so every tone comes as a pair that beats.
const partials = [
  [1, 0.42, 1.15, 2.6],
  [1.51, 0.1, 0.6, 3.7],
  [2.03, 0.26, 0.95, 4.3],
  [2.79, 0.24, 0.65, 6.1],
  [4.12, 0.12, 0.28, 8.5],
  [5.47, 0.07, 0.16, 11],
]
const NOTE = 1530,
  LOUD = 0.1
/** One touch of the tongue: the metal rings, and a click of contact gives it an edge. */
function touch(out, t, force) {
  const hits = []
  for (const [ratio, loud, span, off] of partials)
    for (const side of [-0.5, 0.5]) {
      const tone = audio.createOscillator(),
        level = audio.createGain()
      tone.frequency.value = NOTE * ratio + off * side
      level.gain.setValueAtTime(0, t)
      level.gain.linearRampToValueAtTime(loud * force * (side < 0 ? 0.72 : 0.28), t + 0.001)
      level.gain.exponentialRampToValueAtTime(0.0012, t + span)
      tone.connect(level).connect(out)
      tone.start(t)
      tone.stop(t + span)
      hits.push(tone)
    }
  if (!noise) {
    noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.03), audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const click = audio.createBufferSource(),
    edge = audio.createBiquadFilter(),
    level = audio.createGain()
  click.buffer = noise
  edge.type = 'bandpass'
  edge.frequency.value = 6200
  edge.Q.value = 0.8
  level.gain.setValueAtTime(0.9 * force, t)
  level.gain.exponentialRampToValueAtTime(0.001, t + 0.022)
  click.connect(edge).connect(level).connect(out)
  click.start(t)
  hits.push(click)
  return hits
}
export const chime = {
  get on() {
    return on
  },
  set on(value) {
    on = !!value
    try {
      localStorage.setItem(key, on ? 'on' : 'off')
    } catch {}
    if (!on) hush()
  },
  /** Ding-ding, once on each side of the swing. Whatever still rings makes way. */
  strike() {
    if (!on) return
    try {
      audio ??= new AudioContext()
      if (audio.state !== 'running') audio.resume().catch(() => {})
      hush()
      const t = audio.currentTime + 0.01,
        out = audio.createGain()
      out.gain.value = LOUD
      out.connect(audio.destination)
      voice = { out, tones: [...touch(out, t, 1), ...touch(out, t + BEAT, 0.62)] }
      // An open audio device keeps drawing power. Let go of it once the bell has died away.
      clearTimeout(sleep)
      sleep = setTimeout(() => {
        voice = null
        out.disconnect()
        audio.suspend().catch(() => {})
      }, 2200)
    } catch {
      // No audio here. The bell still swings.
    }
  },
}
function hush() {
  if (!voice) return
  const { out, tones } = voice,
    t = audio.currentTime
  voice = null
  out.gain.setTargetAtTime(0, t, 0.012)
  for (const tone of tones)
    try {
      tone.stop(t + 0.08)
    } catch {}
}
