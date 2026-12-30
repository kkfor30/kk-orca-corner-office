import { overview } from './overview.mjs'
import { boat } from './boat.mjs'
import { bottle } from './bottle.mjs'
import { lantern } from './lantern.mjs'
import { shell } from './shell.mjs'
import { sub } from './sub.mjs'
import { buoy } from './buoy.mjs'
import chipClam from './chip-clam.mjs'
import fiddlerQa from './fiddler-qa.mjs'
import clapGull from './clap-gull.mjs'
import beaconKid from './beacon-kid.mjs'

import * as T from '../../assets/vendor/three.mjs'
import { bake, cylinder } from '../geometry.mjs'
import { defaultStyle } from './catalog.mjs'
import { ink, milk } from './kit.mjs'
import { standees, standeeIds } from './standees.mjs'

const builders = {
  boat, bottle, lantern, shell, sub, buoy,
  'chip-clam': chipClam,
  'fiddler-qa': fiddlerQa,
  'clap-gull': clapGull,
  'beacon-kid': beaconKid,
}
export const tones = { busy: '#35e4d6', ask: '#ffa82a', failed: '#ff4166', done: '#69ed97' }

export function geometry(style, mini) {
  const g = new T.Group()
  const build = builders[style] ?? builders[defaultStyle]
  build(g, mini)
  if (mini) {
    cylinder(g, 0, -0.06, 0, 0.53, 0.105, ink, 0.48)
    cylinder(g, 0, -0.009, 0, 0.46, 0.035, milk)
  }
  bake(g, false)
  return g.children.find((o) => o.isMesh).geometry
}

export function toys(world, own, places, redraw = () => {}) {
  const batches = new Map()
  const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08 })
  const lamp = new T.MeshBasicMaterial({ toneMapped: false })
  own.push(finish, lamp)
  function add(geo, material, n) {
    const mesh = new T.InstancedMesh(geo, material, n)
    mesh.count = 0
    mesh.frustumCulled = false
    world.add(mesh)
    return mesh
  }
  const lights = add(new T.TorusGeometry(0.885, 0.091, 4, 18).rotateX(Math.PI / 2), lamp, places)
  const matrix = new T.Matrix4(),
    pos = new T.Vector3(),
    size = new T.Vector3(),
    spin = new T.Quaternion(),
    rot = new T.Group().rotation,
    tint = new T.Color()
  const small = overview(world, own, places, redraw)
  let figures
  let entries = [],
    overflow,
    clock = 0,
    far,
    dirty = true
  function lift({ mini, index, start, tone }, t) {
    if (mini) return 0
    if (tone === 'ask') return 0.23 + 0.095 * Math.sin(t * 5)
    if (tone !== 'busy') return 0
    const launch = Math.max(0, 1 - (t - start) / 0.85)
    return (
      Math.sin(launch * Math.PI) * 0.21 +
      (1 - launch) * (0.102 + 0.035 * Math.sin(t * 2.7 + index * 1.3))
    )
  }
  function pose(item, t) {
    const {
      batch,
      index,
      at: [x, y, z],
      tone,
      k,
      start,
      mini,
    } = item
    const tilt = !mini && tone === 'failed' ? 0.57 : 0
    const yaw = item.yaw + (!mini && tone === 'busy' ? Math.max(0, 1 - (t - start) / 0.85) * 0.58 : 0)
    spin.setFromEuler(rot.set(0, yaw, tilt, 'YXZ'))
    matrix.compose(
      pos.set(
        x + tilt * k * 0.42,
        y + (mini ? 0.036 : 0.024) + k * (lift(item, t) + 0.28 * Math.abs(tilt)),
        z,
      ),
      spin,
      size.setScalar(k),
    )
    batch.setMatrixAt(index, matrix)
  }
  const seen = new Map()
  function arrange() {
    for (const batch of batches.values()) batch.visible = false
    lights.visible = !far && !!entries.length
    small.mesh.visible = far && !!entries.length
    const pieces = entries.filter(item => standeeIds.includes(item.style))
    if (pieces.length) figures ??= standees(add, own, places, redraw)
    figures?.set(pieces, far)
    if (far) {
      small.set(entries, overflow, tones)
      return
    }
    for (const batch of batches.values()) batch.count = 0
    lights.count = 0
    for (const item of entries) {
      const {
        at: [x, y, z],
        mini,
        style,
        tone,
      } = item
      if (!standeeIds.includes(style)) {
        const key = style + (mini ? '-mini' : '')
        if (!batches.has(key)) batches.set(key, add(geometry(style, mini), finish, places))
        const batch = (item.batch = batches.get(key))
        item.index = batch.count++
        batch.visible = true
        pose(item, clock)
        batch.instanceMatrix.needsUpdate = true
      }
      const scale = mini ? 0.116 : 0.206,
        n = lights.count++
      lights.setMatrixAt(n, matrix.makeScale(scale, scale, scale).setPosition(x, y + scale * 0.071, z))
      lights.setColorAt(n, tint.set(tones[tone]))
    }
    if (overflow) {
      const [x, y, z] = overflow,
        n = lights.count++
      lights.setMatrixAt(n, matrix.makeScale(0.206, 0.206, 0.206).setPosition(x, y + 0.015, z))
      lights.setColorAt(n, tint.set('#baf3ff'))
    }
    lights.instanceMatrix.needsUpdate = true
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true
  }
  return {
    set(items, tail) {
      const active = new Set()
      entries = items.map(
        ({ at: [x, y, z], id, style = defaultStyle, mini = false, tone, yaw = 0 }, index) => {
          active.add(id)
          if (!seen.has(id)) seen.set(id, clock)
          return {
            at: [x, y, z],
            style,
            index,
            k: mini ? 0.188 : 0.442,
            yaw,
            tone,
            start: seen.get(id),
            mini,
          }
        },
      )
      for (const id of seen.keys()) if (!active.has(id)) seen.delete(id)
      overflow = tail
      dirty = true
    },
    tick(t, camera, scale) {
      clock = t
      const next = scale < 45 && small.ready
      if (dirty || far !== next) {
        far = next
        dirty = false
        arrange()
      }
      figures?.tick(camera, t, lift)
      if (far) return small.tick(entries, camera, t, lift)
      for (const item of entries)
        if (item.batch && !item.mini && (item.tone === 'busy' || item.tone === 'ask')) {
          pose(item, t)
          item.batch.instanceMatrix.needsUpdate = true
        }
    },
  }
}
