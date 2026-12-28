// Layout is independent of the camera in use. Both the proof shots and
// the moving show use the same waterline, boat sizes and town anchors.
import * as T from '../assets/vendor/three.mjs'
import { addLight, bake, group, lit, ball, mesh } from './geometry.mjs'
import { showFrame } from './bay-show-frame.mjs'
import { motion } from './bay-harbor-motion.mjs'
import { harbor } from './bay-harbor.mjs'
import { paintChannel } from './bay-fest-water.mjs'

export const designers = {
  cny: () => import('./bay-iron.mjs'),
  christmas: () => import('./bay-sleigh.mjs'),
  halloween: () => import('./bay-haunt.mjs'),
}
const V = T.Vector3
export const tau = 2 * Math.PI
export const noise = (n) => Math.abs(Math.sin(n * 914.11 + 12.161) * 5829.45) % 1

// The clock panorama still fits every terrace. Only a performance uses
// the shorter, office-centred camera move.
export function frame(stage, peak) {
  const { room, plan, view, fit, w, h, theme } = stage
  if (peak) return showFrame(plan, fit.scale, w, h, theme.festival)
  const small = w / h < 1.2
  const top = theme.festival === 'cny' ? (plan.narrow ? 0.243 : 0.202) : plan.narrow ? 0.22 : 0.152
  const base = plan.narrow ? 0.859 : 0.844, x = .485
  const pitch = plan.narrow ? 0.613 : 0.511, yaw = .047
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    sn = Math.sin(pitch),
    cs = Math.cos(pitch)
  const sky = Math.max(...room.town.homes.map(({ ridge: [x, y, z] }) => cs * y - sn * (x * s + z * c)))
  const floor = -plan.depth * 0.5 * c * sn
  const scale = Math.min(
    fit.scale,
    ((base - top) * h) / (sky - floor),
    (w * (small ? 0.585 : 0.57)) / plan.width,
  )
  const depth = (((base - 0.5) * h) / scale + floor) / sn,
    dx = ((0.5 - x) * w) / scale
  return { ...view, pitch, yaw, x: dx * c - depth * s, z: -dx * s - depth * c, zoom: scale / fit.scale }
}

// One additive pass for all the lamp pools. Their centres follow real geometry.
function lighting(root, own, water, extra) {
  const lamps = []
  function pool(parent, x, y, z, w, h, color, opacity = 0.6) {
    let bucket = 0
    for (let p = parent; p && p !== root; p = p.parent) {
      if (p === water) bucket = 2
      if (p === extra) bucket = 1
    }
    lamps.push({ parent, x, y, z, w, h, color, opacity, bucket })
  }
  function finish() {
    if (!lamps.length) return
    const geo = new T.InstancedBufferGeometry(),
      quad = new T.PlaneGeometry(2, 2)
    geo.setAttribute('position', quad.attributes.position)
    geo.setIndex(quad.index)
    lamps.sort((a, b) => a.bucket - b.bucket)
    const permanent = lamps.filter((l) => !l.bucket).length
    const ashore = lamps.filter((l) => l.bucket !== 2).length
    const tide = { value: 0 }
    const origin = [],
      size = [],
      tint = []
    for (const { parent, x, y, z, w, h, color, opacity, bucket } of lamps) {
      const p = root.worldToLocal(parent.localToWorld(new V(x, y, z)))
      const scale = parent.getWorldScale(new V())
      origin.push(...p.toArray(), Number(bucket === 2))
      size.push((w * scale.x) / 2, (h * scale.y) / 2)
      tint.push(...new T.Color(color).convertLinearToSRGB().toArray(), opacity)
    }
    for (const [key, values, n] of [
      ['origin', origin, 4],
      ['size', size, 2],
      ['tint', tint, 4],
    ])
      geo.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(values), n))
    geo.instanceCount = lamps.length
    geo.computeBoundingSphere()
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      ...addLight,
      uniforms: { tide },
      vertexShader: `attribute vec4 origin;uniform float tide;attribute vec2 size;attribute vec4 tint;
    varying vec4 c; varying vec2 pos;
    void main() { c=tint;pos=position.xy;vec4 v=modelViewMatrix*vec4(origin.xyz+vec3(0.,origin.w*tide,0.),1.);
     v.xy+=pos*size;v.z+=min(.33,size.x*.32);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying vec4 c; varying vec2 pos;
    void main() {float f=max(0.,1.-length(pos));gl_FragColor=vec4(c.rgb, (f*f+pow(f,8.))*c.a);}`,
    })
    own.push(m)
    const glow = mesh(root, geo, m, 0, 0, 0)
    glow.frustumCulled = false
    glow.renderOrder = 7
    const full = lamps.length
    lamps.length = 0
    return (show, rise, clear) => {
      geo.instanceCount = show ? permanent : clear ? ashore : full
      tide.value = rise
    }
  }
  return { pool, finish }
}

export function layout(stage, peak) {
  const { room, fit, w, h } = stage,
    { station } = room
  const view = frame(stage, peak)
  const scale = fit.scale * view.zoom,
    level = -2.06 + station.sea
  const c = Math.cos(view.yaw),
    s = Math.sin(view.yaw)
  const at = (u, v, y = level) => {
    const a = ((u - 0.5) * w) / scale
    const b = (((v - 0.5) * h) / scale + y * Math.cos(view.pitch)) / Math.sin(view.pitch)
    return [view.x + a * c + b * s, y, view.z - a * s + b * c]
  }
  const project = (x, y, z) => [
    w * 0.5 + ((x - view.x) * c - (z - view.z) * s) * scale,
    h * 0.5 +
      (((x - view.x) * s + (z - view.z) * c) * Math.sin(view.pitch) - y * Math.cos(view.pitch)) * scale,
  ]
  return { view, at, project, scale, level, w, h, small: w / h < 1.2 }
}
export function dress(stage, designer) {
  const { room, plan, theme } = stage,
    { homes, anchors } = room.town,
    fest = theme.festival
  const { view, at, project, scale, level, w, h } = layout(stage, false)
  const model = group(room.still)
  const world = group(model)
  const water = group(model, 0, level, 0)
  const extra = group(model)
  const rig = motion()
  room.cabin?.mount(rig)
  const glows = lighting(model, room.townMaterials, water, extra)
  const sky = stage.backdrop ?? paintChannel(stage)
  // Most things are built on the water or above it. Optical highlights are
  // placed with local coordinates so that the ropes, lamps and masts line up.
  function float(u, v, width = 1) {
    const [x, , z] = at(u, v)
    const g = group(water, x, 0, z)
    g.rotation.y = view.yaw
    g.scale.setScalar(width / scale)
    return g
  }
  function light(p, x, y, z, r, color = '#ffe67c', alpha = 0.6) {
    ball(p, x, y, z, r, r, r, lit(color))
    glows.pool(p, x, y, z, 11 * r, 11 * r, color, alpha)
  }
  function reflect(p, x, z, width, height, tint, alpha) {
    const v = p.localToWorld(new V(x, 0, z)),
      k = scale * p.getWorldScale(new V()).x
    sky.reflect(...project(v.x, level, v.z), width * k, height * k, tint, alpha)
  }
  const kit = {
    room,
    plan,
    stage,
    homes,
    anchors,
    at,
    w,
    h,
    scale,
    project,
    view,
    level,
    small: w / h < 1.2,
    world,
    water,
    extra,
    move: rig.move,
    rock: rig.rock,
    float,
    light,
    reflect,
    pool: theme.evening ? glows.pool : () => {},
    sky,
  }
  room.town.light(...designer.windows())
  designer.decorate?.(kit)
  harbor(kit, fest)
  const lights = glows.finish()
  const animate = rig.finish(model, room.townMaterials)
  bake(world, false)
  bake(water, false)
  bake(extra, false)
  const back = sky.finish(water, at, level)
  const base = level + 2.06
  // The exterior settles into a softer rhythm in the desk framing. Accumulate
  // deltas so a pan never changes phase. Cabin poses and the sand use real time.
  let harborTime = 0, last
  water.name = 'bay.harbor-water'
  return (t, date, quiet, show) => {
    const tide = room.station.water.position.y - base
    water.position.y = level + tide
    back.position.y = tide
    // The jump and the breaking wave use the same channel as the wreck
    // and the holiday boats. Keep the tower, pier and hill dressed.
    const clear = show || !!room.clearChannel
    lights?.(show, tide, clear)
    if (last !== undefined && !quiet && !show) harborTime += (t - last) * (1 - .38 * (room.officeEmphasis ?? 0))
    last = t
    animate?.(harborTime, date, quiet, show, clear)
    if (water.visible === clear || extra.visible === show) {
      water.visible = !clear
      extra.visible = !show
      if (room.town.dragon) room.town.dragon.visible = !show
      room.town.redraw()
    }
  }
}
