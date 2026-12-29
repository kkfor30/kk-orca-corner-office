// Runs in a headless browser: photographs figures with the office's own loader, rig and shader.
import * as T from '/assets/vendor/three.mjs'
import { model } from '/src/models.mjs'

const NEUTRAL = 7
let renderer, scene, camera, key, rim, fill, hemi
function setup() {
  if (renderer) return
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
  scene = new T.Scene(); camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
  const room = new T.RoomEnvironment(), blur = new T.PMREMGenerator(renderer); scene.environment = blur.fromScene(room, 0.04).texture; room.dispose()
  const sun = (color, power, at) => { const l = new T.DirectionalLight(color, power); l.position.set(...at); scene.add(l); return l }
  key = sun('#fff0dc', 2, [-4, 7, 6]); rim = sun('#cfe4ff', 1, [4, 5, -6]); fill = sun('#ffe9dc', 0.3, [5, 2, 6]); hemi = new T.HemisphereLight('#fffaf2', '#c9c2cf', 0.7); scene.add(hemi)
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.02; key.shadow.bias = -0.0004; key.shadow.radius = 3
}
/** office: how it looks at a desk. studio: the calmer light of a portrait. */
function mood(kind) {
  const office = kind === 'office'
  renderer.toneMapping = office ? T.ACESFilmicToneMapping : NEUTRAL; renderer.toneMappingExposure = office ? 1 : 1.02
  scene.environmentIntensity = office ? 0.3 : 0.50; key.intensity = office ? 3.15 : 1.75; rim.intensity = office ? 1.15 : 1.0; fill.intensity = office ? 0.26 : 0.28; hemi.intensity = office ? 0.64 : 0.55
}
/** Averages jittered exposures: soft shadows and clean edges on any machine. */
function expose(w, h, frame, passes = 16, spread = 1.1) {
  renderer.setSize(w, h, false); const gl = renderer.getContext(), sum = new Float32Array(w * h * 4), px = new Uint8Array(w * h * 4), home = key.position.clone()
  Object.assign(camera, { left: -frame.w / 2, right: frame.w / 2, top: frame.h / 2, bottom: -frame.h / 2 }); camera.position.set(...frame.from); camera.lookAt(...frame.look)
  const s = Math.max(frame.w, frame.h) * 0.8 + 0.6; Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 40 }); key.shadow.camera.updateProjectionMatrix(); key.target.position.set(...frame.look); key.target.updateMatrixWorld()
  for (let i = 0; i < passes; i++) {
    const a = i * 2.39996, r = Math.sqrt((i + 0.5) / passes); key.position.copy(home).add(new T.Vector3(Math.cos(a) * r * spread, Math.sin(a * 1.7) * r * spread * 0.5, Math.sin(a) * r * spread))
    camera.setViewOffset(w, h, ((i * 0.618) % 1) - 0.5, ((i * 0.755) % 1) - 0.5, w, h); camera.updateProjectionMatrix(); renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    for (let k = 0; k < sum.length; k++) sum[k] += px[k]
  }
  key.position.copy(home); camera.clearViewOffset()
  const out = new ImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, al = sum[i + 3] / passes; for (let c = 0; c < 3; c++) out.data[o + c] = al ? (sum[i + c] / passes / al) * 255 : 0; out.data[o + 3] = al }
  const c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(out, 0, 0); return c
}
const canvas = (w, h, color) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (color) { g.fillStyle = color; g.fillRect(0, 0, w, h) } return [c, g] }
const data = (c, type = 'image/png', q = 0.92) => c.toDataURL(type, q).split(',')[1]
const word = (g, text, x, y, size = 15, color = '#41525c', align = 'center') => { g.font = `600 ${size}px system-ui, "Microsoft YaHei", sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(text, x, y) }

async function actor(spec, options = { pose: 'stand' }, seconds = 1.2) {
  const a = await model(spec, { models: [] }); if (!a.file) throw Error(`${spec.id} did not load`)
  // Past a second the blink is over, whatever its rhythm.
  for (let t = 0; t < seconds; t += 0.05) a.tick(t, 0.05, options)
  a.body.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true }); return a
}
/** Open eyes: the office blinks at random moments. */
const awake = (a) => a.body.traverse((o) => { if (o.isMesh && o.material) { const old = o.material.onBeforeCompile; o.material.onBeforeCompile = (s, r) => { old?.(s, r); if (s.uniforms.figureBlink) s.uniforms.figureBlink = { value: 0 } }; o.material.customProgramCacheKey = () => 'awake' + !!o.geometry.attributes._lids + !!o.geometry.attributes._finish } })
const size = (a) => { const b = new T.Box3().setFromObject(a.body, true); return { b, w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z, y: (b.max.y + b.min.y) / 2 } }
const clear = (...list) => { for (const a of list) { scene.remove(a.body); a.dispose() } }

/** Four sides, then the face from close by. */
export async function around(specs) {
  setup(); mood('office'); const S = 400, H = 500, [c, g] = canvas(S * 5, H * specs.length, '#e6ece8')
  for (const [row, spec] of specs.entries()) {
    const a = await actor(spec); awake(a); scene.add(a.body); const m = size(a), tall = Math.max(m.h * 1.14, (Math.max(m.w, m.d) * 1.1 * H) / S)
    for (const [i, [name, yaw]] of [['front', 0], ['left side', -Math.PI / 2], ['back', Math.PI], ['right side', Math.PI / 2]].entries()) {
      a.body.rotation.y = yaw; g.drawImage(expose(S, H, { w: (tall * S) / H, h: tall, from: [0, m.y + 1.6, 12], look: [0, m.y, 0] }, 8), i * S, row * H); word(g, name, i * S + S / 2, row * H + H - 12)
    }
    a.body.rotation.y = 0.42; const close = m.h * (spec.junior ? 1.02 : 0.72)
    g.drawImage(expose(S, H, { w: close, h: (close * H) / S, from: [0, m.b.max.y - m.h * (spec.junior ? 0.5 : 0.36) + 1.2, 12], look: [0, m.b.max.y - m.h * (spec.junior ? 0.5 : 0.36), 0] }, 8), 4 * S, row * H); word(g, 'face', 4 * S + S / 2, row * H + H - 12); word(g, spec.id, 14, row * H + 26, 18, '#22333d', 'left'); clear(a)
  }
  return data(c)
}

/** The size people really see, beside everyone who already lives there. Then only the outlines. */
export async function small(mine, others) {
  setup(); mood('office'); const all = [...mine, ...others], PX = 38, cell = 96, per = 14, rows = Math.ceil(all.length / per), block = rows * 100 + 34, [c, g] = canvas(cell * per, block * 2 + 178, '#e6ece8')
  const cuts = []
  for (const spec of all) {
    const a = await actor(spec); awake(a); scene.add(a.body); a.body.rotation.y = 0.35; const m = size(a), w = 3.0, h = 3.0
    cuts.push({ spec, pic: expose(228, 228, { w, h, from: [0, 1.3 + 3.2, 11.5], look: [0, 1.3, 0] }, 4), m }); clear(a)
  }
  for (const [i, k] of [0, 1].entries()) {
    const top = 178 + i * block; word(g, k ? 'outlines only' : 'office size, about 80 px. New ones are framed', 10, top + 18, 14, '#41525c', 'left')
    cuts.forEach(({ pic, spec }, n) => {
      const x = (n % per) * cell, y = top + 26 + Math.floor(n / per) * 100; if (n < mine.length) { g.strokeStyle = '#e2705a'; g.lineWidth = 2; g.strokeRect(x + 3, y + 1, cell - 6, 94) }
      if (!k) return g.drawImage(pic, x - 9, y - 10, 114, 114)
      const [t, q] = canvas(228, 228); q.drawImage(pic, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#22333d'; q.fillRect(0, 0, 228, 228); g.drawImage(t, x - 9, y - 10, 114, 114)
    })
  }
  let x = 16; for (const { pic } of cuts.slice(0, mine.length)) for (const s of [160, 92, 56]) { g.drawImage(pic, x - s * 0.1, 168 - s * 1.02, s * 1.2, s * 1.2); x += s * 0.95 + 8 }
  word(g, 'close, normal, zoomed out', x + 6, 100, 14, '#41525c', 'left'); return data(c)
}

export async function portrait(spec) {
  setup(); mood('studio'); const a = await actor(spec); awake(a); scene.add(a.body); a.body.rotation.y = spec.gait === 'glide' ? -.46 : .3
  a.body.updateMatrixWorld(true)
  const m = size(a)
  // Tiny buddies carry identifying details at their extremities (ears, claws and fins).
  const full = spec.junior || spec.rig === 'buddy' || spec.gait === 'carry'
  const side = full ? Math.max(m.w, m.h) * 1.08
    : Math.min(Math.max(m.w * 1.04, m.h * 0.66), m.h * 0.86)
  const y = full ? m.y : m.b.max.y + side * 0.04 - side / 2
  const x = (m.b.max.x + m.b.min.x) / 2
  const [c, g] = canvas(384, 384); g.drawImage(expose(768, 768, { w: side, h: side, from: [x, y + 1.5, 12], look: [x, y, 0] }, 16), 0, 0, 384, 384); clear(a); return data(c, 'image/webp', 0.9)
}

const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
/** Lead and helper on their own little stand. */
export async function photo(lead, helper, stage) {
  setup(); mood('studio'); renderer.toneMappingExposure = 0.94; const W = 1170, H = 783, props = []
  const disc = (r0, r1, h, y, color, rough = 0.6, metal = 0) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, 128), new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal })); m.position.y = y; m.receiveShadow = m.castShadow = true; scene.add(m); props.push(m); return m }
  const a = await actor(lead), b = await actor(helper); awake(a); awake(b); const p = size(a), q = size(b), gap = 0.14, span = Math.min(p.w, p.h * 0.95) + gap + q.w * 0.95, R = Math.max(span * 0.58, 1.5)
  a.body.position.set(-span / 2 + Math.min(p.w, p.h * 0.95) / 2 + 0.05, 0, -0.1); a.body.rotation.y = 0.24; b.body.position.set(span / 2 - q.w * 0.46, 0, 0.42); b.body.rotation.y = -0.34; scene.add(a.body, b.body)
  // feet meet the stand in a soft pool of shade, stretched away from the light
  const [pool, ink] = canvas(256, 256), fall = ink.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [t, o] of [[0, 0.62], [0.35, 0.44], [0.7, 0.12], [1, 0]]) fall.addColorStop(t, `rgba(70,48,44,${o})`); ink.fillStyle = fall; ink.fillRect(0, 0, 256, 256)
  for (const [f, m] of [[a, p], [b, q]]) for (const [grow, dx, dz, o] of [[0.86, 0.02, 0, 1], [1.35, 0.16, -0.1, 0.55]]) { const w = Math.min(m.w, m.h * 0.8) * grow, s = new T.Mesh(new T.PlaneGeometry(w, Math.max(w * 0.72, m.d * 0.9 * grow)), new T.MeshBasicMaterial({ map: new T.CanvasTexture(pool), transparent: true, opacity: o, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.set(f.body.position.x + dx, 0.006 + grow * 0.002, f.body.position.z + dz); scene.add(s); props.push(s) }
  const back = mix(stage.paper, '#f2efe8', 0.6), floor = disc(30, 30, 0.02, -0.52, back, 1); floor.castShadow = false
  disc(R * 0.975, R, 0.05, -0.025, '#fbf4e8', 0.5); disc(R, R, 0.1, -0.1, '#fbf4e8', 0.5); disc(R * 1.004, R * 1.004, 0.03, -0.165, '#dba447', 0.3, 0.7); disc(R * 0.995, R * 0.985, 0.13, -0.245, stage.ink, 0.5)
  scene.background = new T.Color(back); const w = Math.max(R * 2.16, (Math.max(p.h, q.h) * 1.32 * W) / H), h = (w * H) / W, y = p.h * 0.45
  const [c, g] = canvas(W, H); g.drawImage(expose(1560, 1044, { w, h, from: [0, y + 4.4, 13], look: [0, y, 0] }, 20, 1.6), 0, 0, W, H)
  const v = g.createRadialGradient(W / 2, H * 0.42, H * 0.35, W / 2, H / 2, W * 0.72); v.addColorStop(0, '#ffffff00'); v.addColorStop(1, mix(stage.ink, stage.paper, 0.5) + '40'); g.fillStyle = v; g.fillRect(0, 0, W, H)
  scene.background = null; for (const m of props) { scene.remove(m); m.geometry.dispose(); m.material.dispose() } clear(a, b); return data(c, 'image/webp', 0.88)
}

/** Every part of a figure on its own, numbered, for choosing what to repaint. masks[i] is a part number per vertex. */
export async function parts(spec, list) {
  setup(); mood('office'); const S = 230, per = 6, [c, g] = canvas(S * per, Math.ceil((list.length + 1) / per) * (S + 34), '#e6ece8'), a = await actor(spec); awake(a); scene.add(a.body); a.body.rotation.y = 0.4; const m = size(a), f = { w: m.h * 1.1, h: m.h * 1.1, from: [0, m.y + 1.5, 12], look: [0, m.y, 0] }
  let mesh; a.body.traverse((o) => { if (o.isSkinnedMesh) mesh = o }); const index = mesh.geometry.index, full = Uint32Array.from(index.array)
  const draw = (i, name, only) => { const x = (i % per) * S, y = Math.floor(i / per) * (S + 34); if (only) { g.globalAlpha = 0.16; g.drawImage(whole, x, y); g.globalAlpha = 1 } const e = expose(S, S, f, 4); g.drawImage(e, x, y); word(g, name, x + S / 2, y + S + 18, 15); return e }
  const whole = draw(0, spec.id); const p = mesh.geometry.attributes.position

  for (const [n, part] of list.entries()) {
    const set = new Set(part.middles.map((m) => m.map((v) => Math.round(v * 500)).join())), keep = []; for (let i = 0; i < full.length; i += 3) { const x = (p.getX(full[i]) + p.getX(full[i + 1]) + p.getX(full[i + 2])) / 3, y = (p.getY(full[i]) + p.getY(full[i + 1]) + p.getY(full[i + 2])) / 3, z = (p.getZ(full[i]) + p.getZ(full[i + 1]) + p.getZ(full[i + 2])) / 3; if (set.has([x, y, z].map((v) => Math.round(v * 500)).join())) keep.push(full[i], full[i + 1], full[i + 2]) }
    mesh.geometry = mesh.geometry.clone(); mesh.geometry.setIndex(keep); draw(n + 1, part.name, true)
  }
  clear(a); return data(c)
}
