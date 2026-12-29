// Borrow the resident already asleep behind this window. Nothing is cloned,
// and the commute still owns their location and whether they are inside.
import * as T from '../assets/vendor/three.mjs'

const ease = (x, a, b) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
// Share the original skin and textures, with a small index buffer for the part
// above the sill. Feet, the tail and tools worn at the hip stay indoors.
const portraits = new WeakMap()
function portrait(skin) {
  const source = skin.geometry
  if (portraits.has(source)) return portraits.get(source)
  const { position, skinIndex } = source.attributes
  const lower = skin.skeleton.bones.map((b) =>
    /^(?:Hip|Knee|Foot|Tail|Hammer|Strike|Reel|Shield|Scabbard|Hem)/.test(b.name),
  )
  const indices = source.index.array
  const kept = new Uint32Array(indices.length)
  let n = 0
  for (let i = 0; i < indices.length; i += 3) {
    if (
      lower[skinIndex.getX(indices[i])] ||
      lower[skinIndex.getX(indices[i + 1])] ||
      lower[skinIndex.getX(indices[i + 2])]
    )
      continue
    kept[n++] = indices[i]
    kept[n++] = indices[i + 1]
    kept[n++] = indices[i + 2]
  }
  let visible = kept.subarray(0, n)
  const limit = 5100 * 3
  if (n > limit) {
    const positions = new Float32Array(3 * position.count)
    for (let i = 0; i < position.count; i++) {
      positions[i * 3] = position.getX(i)
      positions[i * 3 + 1] = position.getY(i)
      positions[i * 3 + 2] = position.getZ(i)
    }
    ;[visible] = T.MeshoptSimplifier.simplify(visible, positions, 3, limit, 0.08)
    if (visible.length > limit) [visible] = T.MeshoptSimplifier.simplifySloppy(visible, positions, 3, null, limit, 0.15)
  }
  const crop = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(source.attributes)) crop.setAttribute(name, attribute)
  crop.setIndex(new T.BufferAttribute(visible, 1))
  crop.boundingBox = source.boundingBox
  crop.boundingSphere = source.boundingSphere
  portraits.set(source, crop)
  source.addEventListener('dispose', () => crop.dispose())
  return crop
}
function casements(home, scene) {
  const [x, y, z] = home.window
  const m = home.lights[0]
  const dims = new T.Vector3().setFromMatrixScale(m)
  const w = dims.x,
    h = dims.y
  const frame = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 14)
  frame.name = 'bay.open-window'
  frame.position.set(x, y, z)
  frame.rotation.y = home.yaw
  frame.frustumCulled = false
  scene.add(frame)
  const hinge = new T.Matrix4(),
    bar = new T.Matrix4(),
    turn = new T.Matrix4()
  const color = new T.Color()
  function tile(i, x, y, z, a, b, c, tint) {
    bar.makeScale(a, b, c).setPosition(x, y, z).premultiply(hinge)
    frame.setMatrixAt(i, bar)
    frame.setColorAt(i, color.set(tint))
  }
  return {
    open(k) {
      hinge.identity()
      const pine = '#80553a',
        wood = '#fce3ab'
      // A warm recess just in front of the original window mullions.
      tile(0, 0, 0, 0.043, w + 0.039, h + 0.031, 0.022, '#714c36')
      tile(1, 0, -h / 2 - 0.022, 0.114, w + 0.145, 0.057, 0.194, wood)
      for (const s of [-1, 1]) {
        const i = s < 0 ? 2 : 8
        hinge.makeTranslation((s * w) / 2, 0, 0.069).multiply(turn.makeRotationY(s * 1.97 * k))
        const mid = (-s * w) / 4
        tile(i, mid, 0, 0, w * 0.5, h, 0.045, '#f6cd77')
        for (let j = 0; j < 2; j++) {
          tile(i + 1 + j, -s * w * 0.5 * j, 0, 0, 0.033, h + 0.045, 0.06, pine)
          tile(i + 3 + j, mid, (j - 0.5) * h, 0, w * 0.5, 0.036, 0.06, pine)
        }
        tile(i + 5, mid, 0.059, 0, w * 0.5, 0.03, 0.056, pine)
      }
      frame.instanceMatrix.needsUpdate = true
      frame.instanceColor.needsUpdate = true
    },
    release() {
      frame.removeFromParent()
      frame.dispose()
      frame.geometry.dispose()
      frame.material.dispose()
    },
  }
}

export function answerAtWindow(home, a, still) {
  const { mesh, anchor, blob } = a
  const sleeping = a.visit === 'sleep'
  const started = performance.now()
  const panels = casements(home, anchor.parent)
  const rest = {
    scale: anchor.scale.clone(),
    pos: anchor.position.clone(),
    turn: anchor.quaternion.clone(),
    body: mesh.body.scale.clone(),
    shadow: blob.visible,
  }
  const [x, y, z] = home.window
  const size = new T.Vector3().setFromMatrixScale(home.lights[0]).y
  const swimmer = a.p.model.pivot === 'hull'
  const high = size * (swimmer ? 0.926 : 1.97)
  const scale = high / mesh.height
  const rub = mesh.body.getObjectByName('SleeveR')
  const shoulderY = rub?.position.y
  const elbow = mesh.body.getObjectByName('ElbowR')
  const paw = mesh.body.getObjectByName('PawR')
  const helmet = mesh.body.getObjectByName('Face')
  const restArm = mesh.body.getObjectByName('SleeveL')
  const restElbow = mesh.body.getObjectByName('ElbowL')
  const point = new T.Vector3()
  const q = new T.Quaternion()
  const facing = new T.Quaternion()
  // Orient each arm link in the resident's own frame, even on angled houses.
  function pointAt(joint, link, direction, k) {
    joint.parent.getWorldQuaternion(q).invert().multiply(facing)
    point.copy(direction).applyQuaternion(q).normalize()
    q.setFromUnitVectors(link.clone().normalize(), point)
    joint.quaternion.slerp(q, k)
  }
  const dawn = sleeping ? 0.35 : 0
  const hello = sleeping ? 1.79 : 0.84
  const duration = hello + 2.15
  let prior = 0
  const skin = mesh.body.getObjectByProperty('isSkinnedMesh', true)
  const oldGeometry = skin?.geometry
  const casts = skin?.castShadow
  if (skin) {
    skin.castShadow = false
    skin.geometry = portrait(skin)
  }
  return {
    duration,
    tick(quiet) {
      if (a.dead || a.mesh !== mesh || !a.inside || home.status) return ''
      const freeze = still || quiet
      const age = freeze ? hello + 0.52 : (performance.now() - started) * 0.001
      if (age >= duration) return ''
      const swing = ease(age, dawn, dawn + 0.4) * (1 - ease(age, duration - 0.43, duration))
      panels.open(swing)
      const peek = ease(age, dawn + 0.22, dawn + 0.82) * (1 - ease(age, duration - 0.91, duration - 0.23))
      const wake = sleeping ? ease(age, 0.81, 1.1) * (1 - ease(age, 1.55, 1.84)) : 0
      if (rub) rub.position.y = shoulderY + 0.063 * mesh.restHeight * wake
      const waving = age >= hello && age < duration - 0.8
      const wave = waving ? Math.sin((age - hello) * 9.4) : 0
      const move =
        age < dawn
          ? 'light'
          : age < dawn + 0.41
            ? 'open'
            : age < hello - 0.74
              ? 'peek'
              : wake > 0.13
                ? 'rub'
                : waving
                  ? 'wave'
                  : age < hello
                    ? 'peek'
                    : 'return'
      anchor.visible = peek > 0.005
      blob.visible = false
      if (anchor.visible) {
        const out = (swimmer ? 0.196 : 0.06) * peek - 0.38 * (1 - peek)
        anchor.scale.setScalar(scale)
        anchor.position.set(
          x + out * Math.sin(home.yaw),
          y - high * 0.529 - (1 - peek) * 0.174,
          z + out * Math.cos(home.yaw),
        )
        anchor.rotation.set(swimmer ? -0.2 : 0.17 * peek, home.yaw + wave * 0.067, -0.049 * wave, 'YXZ')
        mesh.body.scale.setScalar(1)
        mesh.tick(age, freeze ? 1 : Math.min(age - prior, 0.16), {
          pose: waving ? 'raise' : 'stand',
          walk: 0,
          nod: -0.665 * peek + 0.36 * wake + 0.043 * wave,
          look: wave * 0.086,
        })
        if (restArm && restElbow) {
          restArm.rotateX(-0.43)
          restElbow.rotateX(-0.94)
        }
        const gesture = ease(age, hello - 0.14, hello + 0.24) * (1 - ease(age, duration - 1, duration - 0.68))
        if (rub && elbow && paw && helmet && (wake || gesture)) {
          anchor.getWorldQuaternion(facing)
          const down = new T.Vector3(0, -1, 0)
          if (wake) {
            const sweep = Math.sin(age * 21.6)
            const eye = helmet.localToWorld(
              new T.Vector3(-0.094, 0.187 + 0.024 * sweep, 0.185).multiplyScalar(mesh.restHeight),
            )
            const reach = eye
              .sub(rub.getWorldPosition(new T.Vector3()))
              .applyQuaternion(facing.clone().invert())
              .normalize()
            pointAt(rub, elbow.position, reach.clone().add(new T.Vector3(-0.16, -0.18, 0.14)), wake)
            pointAt(elbow, paw.position, reach.clone().add(new T.Vector3(0.12, 0.19, -0.11)), wake)
            pointAt(paw, down, reach.clone().add(new T.Vector3(0.08 * sweep, 0.05, 0)), wake)
            helmet.rotateZ(-0.13 * wake + 0.048 * sweep * wake)
          } else {
            pointAt(rub, elbow.position, new T.Vector3(-0.78, 0.56, 0.18), gesture)
            pointAt(elbow, paw.position, new T.Vector3(-0.17 + 0.43 * wave, 0.94, -0.16), gesture)
            pointAt(paw, down, new T.Vector3(0.42 * wave, 0.94, -0.14), gesture)
          }
        } else if (wake) {
          const scrub = Math.sin(age * 21.6) * wake
          paw?.rotateZ(1.35 * wake + 0.24 * scrub)
          helmet?.rotateZ(-0.13 * wake + 0.048 * scrub)
        } else if (waving) {
          paw?.rotateZ(0.42 * wave)
        }
      }
      prior = age
      return move
    },
    close() {
      panels.release()
      if (rub) rub.position.y = shoulderY
      if (skin) {
        skin.castShadow = casts
        if (!a.dead && a.mesh === mesh) skin.geometry = oldGeometry
      }
      if (a.dead || a.mesh !== mesh) return
      if (!a.inside) {
        // Work or the roll call may have reclaimed the anchor this very frame.
        // Keep the new route's position, scale and heading, remove only our lean.
        anchor.rotation.x = anchor.rotation.z = 0
        return
      }
      anchor.visible = false
      anchor.position.copy(rest.pos)
      anchor.scale.copy(rest.scale)
      anchor.quaternion.copy(rest.turn)
      mesh.body.scale.copy(rest.body)
      blob.visible = rest.shadow
    },
  }
}
