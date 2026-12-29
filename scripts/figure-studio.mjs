// The page behind `npm run figure:check`: one desk, one chair, and the office's own models.
import * as T from '../assets/vendor/three.mjs'
import { model } from '../src/models.mjs'
import { podChair } from '../src/harbor.mjs'
import { cue, duration, theatre, gesture } from '../src/summoning.mjs'
import { DESK } from '../src/plan.mjs'
import { MOTIONS, SEATS } from '../src/templates.mjs'

export async function studio(canvas, manifest) {
  const W = 960, H = 720
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.setSize(W, H)
  renderer.shadowMap.enabled = true
  renderer.toneMapping = T.ACESFilmicToneMapping ?? renderer.toneMapping
  const scene = new T.Scene()
  scene.background = new T.Color('#e8efec')
  scene.add(new T.HemisphereLight(0xfff6e7, 0xb7c8d6, 2))
  const sun = new T.DirectionalLight(0xffefd8, 2.6)
  sun.position.set(-4, 7, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 })
  scene.add(sun)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40)
  const solid = (w, h, d, color, x, y, z, parent = scene) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, roughness: 0.7 }))
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  solid(60, 0.1, 60, '#d9e2dd', 0, -0.05, 0)
  // The desk as the office builds it: in front of the chair, screen at the far edge.
  const desk = new T.Group()
  scene.add(desk)
  solid(1.98, 0.06, 1.05, '#c79763', 0, DESK - 0.03, 0.87, desk)
  for (const s of [-1, 1]) solid(0.07, DESK - 0.06, 0.8, '#1f6775', s * 0.9, (DESK - 0.06) / 2, 0.9, desk)
  solid(0.72, 0.03, 0.22, '#f4efe4', 0, DESK + 0.018, 0.55, desk)
  solid(0.95, 0.62, 0.05, '#153447', 0, 1.34, 1.32, desk)
  const chairs = new Map()
  const chair = (seat) => {
    for (const g of chairs.values()) g.visible = false
    if (!chairs.has(seat)) {
      const g = new T.Group()
      podChair(g, SEATS[seat].chair)
      scene.add(g)
      chairs.set(seat, g)
    }
    chairs.get(seat).visible = true
  }
  let now = null
  async function take(key) {
    if (now?.key === key) return now
    now?.player.dispose()
    now?.lead.dispose()
    now?.helper.dispose()
    const skill = manifest.skills[key], spec = (id) => manifest.models.find((m) => m.id === id)
    const [lead, helper] = await Promise.all([model(spec(skill.lead), manifest), model(spec(skill.helper), manifest)])
    if (!lead.file || !helper.file) throw Error(`${key}: a model could not be loaded`)
    scene.add(lead.body, helper.body)
    return (now = { key, skill, lead, helper, player: theatre(scene, skill.motion, helper) })
  }
  const run = (m, seconds, options) => {
    for (let t = 0; t < seconds; t += 0.05) m.tick(t, 0.05, options)
  }
  const reset = (m) => {
    m.body.position.set(0, 0, 0)
    m.body.rotation.set(0, 0, 0)
    m.body.scale.setScalar(1)
    m.body.visible = true
  }
  /** Shares of the seated vertices that end up inside the chair back or the desk. */
  async function measure(key) {
    const { lead, helper, skill } = await take(key), out = {}, v = new T.Vector3()
    for (const [part, m] of [['lead', lead], ['helper', helper]]) {
      const bad = { chair: 0, desk: 0, sunk: 0, wide: 0 }
      reset(m)
      const each = (fn) => {
        m.body.updateMatrixWorld(true)
        let n = 0, hit = 0
        m.body.traverse((o) => {
          if (!o.isSkinnedMesh) return
          for (let i = 0; i < o.geometry.attributes.position.count; i++, n++) hit += fn(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld)) ? 1 : 0
        })
        return hit / Math.max(1, n)
      }
      for (const pose of ['type', 'relax']) {
        run(m, 1.6, { pose })
        // podChair type 5 ends at the cushion. There is no backrest above it.
        if (part !== 'lead' || skill.seat !== 'lily') {
          bad.chair = Math.max(bad.chair, each((p) => Math.abs(p.x) < 0.42 && p.y > 0.5 && p.y < 1.25 && p.z < -0.42 && p.z > -0.6))
        }
        bad.desk = Math.max(bad.desk, each((p) => Math.abs(p.x) < 0.98 && p.y > DESK - 0.06 && p.y < DESK && p.z > 0.36 && p.z < 1.38))
        let left = 0, right = 0
        each((p) => { left = Math.min(left, p.x); right = Math.max(right, p.x) })
        bad.wide = Math.max(bad.wide, right - left)
      }
      let low = 9
      for (let i = 0; i < 12; i++) {
        m.tick(3 + i * 0.1, 0.1, { pose: 'stand', walk: 1, distance: m.stride / 12 })
        each((p) => { low = Math.min(low, p.y) })
      }
      bad.sunk = low
      out[part] = bad
    }
    return out
  }
  async function pose(key, kind) {
    const { lead, helper, player, skill } = await take(key)
    for (const m of [lead, helper]) reset(m)
    desk.visible = kind === 'sit'
    if (kind === 'sit') chair(skill.seat)
    else for (const g of chairs.values()) g.visible = false
    let look = [0, 1.2, 0.3], size = 3.5, from = [5.2, 3.1, 5.6]
    helper.body.visible = kind !== 'sit'
    // Nothing of the summoning is left in the other two pictures.
    player.frame(0.001, 0.05, new T.Vector3(), new T.Vector3(1, 0, 0), 1, 0)
    if (kind === 'sit') run(lead, 1.6, { pose: 'type' })
    if (kind === 'walk') {
      for (const [m, x] of [[lead, -0.6], [helper, 0.85]]) {
        reset(m)
        for (let i = 0; i < 33; i++) m.tick(i * 0.05, 0.05, { pose: 'stand', walk: 1, distance: (m.stride * 2.3) / 33 })
        m.body.position.x = x
        m.body.rotation.y = 0.5
      }
      look = [0, 1.15, 0]
      from = [0.6, 2.3, 8]
    }
    if (kind === 'dispatch') {
      const time = 3.4, sign = -1
      lead.body.position.set(0.68, 0, 0)
      lead.body.rotation.y = -0.2
      const act = gesture(skill.motion, 1.35)
      for (let i = 0; i < 34; i++) lead.tick(i * 0.05, 0.05, { pose: 'stand', mirror: skill.motion === 'paper', signal: act.arm, quip: act.quip, smash: act.smash, nod: act.nod, look: -0.15 })
      const origin = (lead.trim?.anchor ?? lead.emitter).getWorldPosition(new T.Vector3())
      const target = new T.Vector3(-0.98, MOTIONS[skill.motion].at === 'air' ? 0.3 : 0.006, 0.2)
      for (let t = 0.05; t <= time; t += 0.05) player.frame(t, 0.05, origin, target, sign, 0, 1.05)
      look = [-0.1, 1.15, 0]
      from = [0.4, 2.2, 8]
    }
    const tall = Math.max(size, lead.height * 1.5)
    Object.assign(camera, { left: (-tall * W) / H / 2, right: (tall * W) / H / 2, top: tall / 2, bottom: -tall / 2 })
    camera.position.set(...from)
    camera.lookAt(...look)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    await new Promise((ok) => requestAnimationFrame(ok))
    renderer.render(scene, camera)
  }
  async function motion(key) {
    const { lead, helper, player, skill } = await take(key)
    for (const actor of [lead, helper]) reset(actor)
    const origin = new T.Vector3()
    const anchor = lead.trim?.anchor ?? lead.emitter
    const target = new T.Vector3(-0.98, MOTIONS[skill.motion].at === 'air' ? 0.3 : 0.006, 0.2)
    const samples = new Map()
    const dt = 0.05
    for (let i = 0; i <= Math.round(duration / dt); i++) {
      const t = i * dt
      const act = gesture(skill.motion, t)
      lead.tick(t, dt, { pose: 'stand', signal: act.arm, quip: act.quip, smash: act.smash, nod: act.nod })
      anchor.getWorldPosition(origin)
      player.frame(t, dt, origin, target, -1, 0)
      const stage = cue(skill.motion, t).stage
      helper.body.updateMatrixWorld(true)
      const finite = origin.toArray().every(Number.isFinite) &&
        helper.body.matrixWorld.elements.every(Number.isFinite) &&
        helper.body.getObjectsByProperty('isBone', true).every(b => b.matrixWorld.elements.every(Number.isFinite))
      if (!finite) return { ok: false, reason: `Invalid transform during ${stage}.` }
      samples.set(stage, Boolean(samples.get(stage) || helper.body.visible))
    }
    const states = [...samples.keys()]
    const expected = ['ready', 'dispatch', 'work', 'return', 'rest']
    const off = expected.find(stage => samples.get(stage) !== !['ready', 'rest'].includes(stage))
    return off ? { ok: false, reason: `Unexpected helper visibility during ${off}.`, states } : { ok: true, states }
  }

  return { measure, pose, motion }
}
