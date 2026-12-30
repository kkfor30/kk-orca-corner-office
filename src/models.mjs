import {MeshoptDecoder} from '../assets/vendor/meshopt_decoder.mjs'
import {personalModel} from './personal.mjs'
import * as T from '../assets/vendor/three.mjs'
import { companion } from './companions.mjs'
import { fittings } from './bay-motion.mjs'
import { figure } from './figures.mjs'
import { cylinder, box, group, bake } from './geometry.mjs'
import { skeleton, solveRig, animate } from './pose.mjs'
import { floorY, SHADOW_DEPTH } from './plan.mjs'
export { floorY }
// Every path in the manifest starts at the project root: casts/<pack>/… or assets/…
const base = new URL('../', import.meta.url)
const manager = new T.LoadingManager()
manager.setURLModifier((url) => {
  if (url.startsWith('blob:') || url.startsWith('data:')) return url
  const resource = new URL(url, base)
  if (!['casts/', 'assets/'].some((folder) => resource.href.startsWith(base.href + folder)))
    throw Error('External resources are not allowed')
  return resource.href
})
const loader = new T.GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
// Four decoding workers hold on to a lot of memory. They go home once everybody is in.
let decoder,
  busy = 0,
  home = 0
// Orca's asset service can return 503 when the two views load a full roster together.
// Share each slot with the next queued model and retry only that temporary rejection.
const waiting = []
const slots = globalThis.document?.documentElement?.dataset?.desktop ? 3 : 6
async function fetched(url) {
  clearTimeout(home)
  if (busy >= slots) await new Promise(resolve => waiting.push(resolve))
  else busy++
  if (!decoder) {
    decoder = new T.DRACOLoader(manager)
      .setDecoderPath(new URL('../assets/vendor/draco/', import.meta.url).href)
      .setWorkerLimit(T.javascriptDraco ? 2 : 4)
    if (T.javascriptDraco) decoder.decoderConfig.type = 'js'
    loader.setDRACOLoader(decoder)
  }
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        if(url.startsWith('personal:'))return await loader.parseAsync(await personalModel(url),'')
        return await loader.loadAsync(url)
      } catch (error) {
        if (error?.response?.status !== 503 || attempt >= 3) throw error
        await new Promise(resolve => setTimeout(resolve, 240 * 2 ** attempt))
      }
    }
  } finally {
    const next = waiting.shift()
    if (next) next()
    else if (!--busy)
      home = setTimeout(() => {
        decoder.dispose()
        loader.setDRACOLoader(null)
        decoder = undefined
      }, 4000)
  }
}
// A sculpt has about 25,000 triangles and is usually a hundred pixels tall. Lighter
// copies share its vertices, so skin, texture and pose stay exactly the same.
const LEVELS = [
  { until: 96, keep: 0.21 },
  { until: 190, keep: 0.33 },
  { until: 420, keep: 0.6 },
]
// Only the copy that somebody's size on screen asks for is worked out, one at a time and
// between frames, so nobody waits for it: the full sculpt stands in meanwhile.
const drafts = new WeakMap(),
  orders = []
let working = false
async function lighter(geometry, keep) {
  await T.MeshoptSimplifier.ready
  const { position, normal, uv, _lids } = geometry.attributes,
    n = position.count,
    direct = !position.isInterleavedBufferAttribute && !position.normalized &&
      position.itemSize === 3 && position.array instanceof Float32Array,
    at = direct ? position.array : new Float32Array(n * 3),
    // Shortest-edge reduction can erase an entire eye before touching the head.
    // Keep sparse anchors on the blinking surfaces within the same triangle budget.
    locked = _lids ? new Uint8Array(n) : null,
    more = new Float32Array(n * 5)
  for (let i = 0; i < n; i++) {
    if (locked && _lids.getZ(i) > 0.5 && (keep >= 0.6 || i % 2 === 0)) locked[i] = 1
    if (!direct) {
      at[3*i] = position.getX(i)
      at[3*i+1] = position.getY(i)
      at[3*i+2] = position.getZ(i)
    }
    more[5*i] = normal.getX(i)
    more[5*i+1] = normal.getY(i)
    more[5*i+2] = normal.getZ(i)
    if (uv) {
      more[5*i+3] = uv.getX(i)
      more[5*i+4] = uv.getY(i)
    }
  }
  const raw = geometry.index.array
  const full = raw instanceof Uint8Array ? new Uint16Array(raw) : raw
  const [index] = T.MeshoptSimplifier.simplifyWithAttributes(
    full,
    at,
    3,
    more,
    5,
    [0.5, 0.5, 0.5, 1, 1],
    locked,
    Math.floor((full.length * keep) / 3) * 3,
    0.02,
  )
  const g = new T.BufferGeometry()
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a)
  g.setIndex(new T.BufferAttribute(n > 65535 || index instanceof Uint16Array ? index : new Uint16Array(index), 1))
  g.boundingBox = geometry.boundingBox
  g.boundingSphere = geometry.boundingSphere
  return g
}
const spare = (run) => (globalThis.requestIdleCallback ? requestIdleCallback(run, { timeout: 400 }) : setTimeout(run, 40))
async function work() {
  const order = orders.shift()
  if (!order) return (working = false)
  const { full, i, light } = order
  // Nobody wears it any more.
  if (drafts.get(full) !== light) return spare(work)
  light[i] = await lighter(full, LEVELS[i].keep).catch(() => full)
  spare(work)
}
/** The lighter copy for level `i`, or the best there is until it is ready. */
function draft(full, i) {
  let light = drafts.get(full)
  if (!light) drafts.set(full, (light = []))
  if (light[i] === undefined) {
    light[i] = null
    orders.push({ full, i, light })
    if (!working) {
      working = true
      spare(work)
    }
  }
  return light[i] ?? light.find((g, k) => k > i && g) ?? full
}
const cache = new Map(),
  rigs = new Map(),
  strides = new Map(),
  rigid = new WeakSet()
// Rigid pieces are often exported with four floats per vertex for a single
// joint. Only narrow exact zero/one weights. Blended joints keep every bit.
function compactSculpt({scene, animations}) {
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return
    const g = o.geometry, weights = g.attributes.skinWeight
    if (weights?.array instanceof Float32Array && !weights.isInterleavedBufferAttribute &&
        weights.itemSize === 4 && weights.count === g.attributes.position.count &&
        weights.array.every((w, i) => w === (i % 4 ? 0 : 1))) {
      rigid.add(g)
      g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(weights.array), weights.itemSize))
    }
    if (g.index?.array instanceof Uint32Array && g.attributes.position.count <= 65535 &&
        g.index.array.every(i => i < 65535)) {
      g.setIndex(new T.BufferAttribute(new Uint16Array(g.index.array), 1))
    }
  })
  return {scene, animations}
}
export async function registry() {
  return (await fetch(new URL('casts/manifest.json', base))).json()
}
function asset(file) {
  const personal=/^personal:[a-f0-9]{64}$/.test(file)
  if (!personal && (!/^(casts|assets)\/[a-z0-9_./-]+\.(?:glb|gltf)$/i.test(file ?? '') || file.includes('..')))
    throw Error('Invalid model path')
  // Do not pin the loader parser, source buffers and embedded data URLs for
  // the entire lifetime of a resident. Only these two fields are consumed.
  if (!cache.has(file)) cache.set(file, fetched(personal?file:new URL(file, base).href)
    .then(compactSculpt)
    .catch(error => {
      cache.delete(file)
      throw error
    }))
  return cache.get(file)
}
// Sculpts looked at once, on the figure stand or on a helper long gone, take their
// vertices and pictures with them a while after the last one has left the scene.
const using = new Map(),
  leaving = new Map()
const REST = 30000
// The original image is closed after upload. A later visit to the street can
// still sample its coat, even when this character first appeared in a filter.
const coats = new WeakMap()
export function headPaint(map) {
  if (!map?.image) return
  if (coats.has(map)) return coats.get(map)
  const { image } = map
  if (!image.width) return
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 256 / Math.max(image.width, image.height))
  canvas.width = Math.max(2, Math.round(image.width * scale))
  canvas.height = Math.max(2, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const ink = ctx.getImageData(0, 0, canvas.width, canvas.height)
  coats.set(map, ink)
  return ink
}
// Inspect the shared rest pose without cloning a character or changing its bones.
export async function readSculpt(file, inspect) {
  if(!file)return
  borrow(file)
  try {
    const model=await asset(file).catch(()=>null)
    if(model)return inspect(model.scene)
  } finally { giveBack(file) }
}
function borrow(file) {
  clearTimeout(leaving.get(file))
  leaving.delete(file)
  using.set(file, (using.get(file) ?? 0) + 1)
}
function giveBack(file) {
  const left = using.get(file) - 1
  using.set(file, left)
  if (left) return
  leaving.set(file, setTimeout(forget, REST, file))
  // A rapid walk through the wardrobe should not leave the whole catalog
  // resident. Borrowed models, including the current outfit, never enter here.
  if (leaving.size > 6) {
    const oldest = leaving.keys().next().value
    clearTimeout(leaving.get(oldest))
    forget(oldest)
  }
}
async function forget(file) {
  leaving.delete(file)
  const load = cache.get(file)
  const gltf = await load?.catch(() => null)
  if (using.get(file) || cache.get(file) !== load) return
  using.delete(file)
  rigs.delete(file)
  strides.delete(file)
  cache.delete(file)
  if (!gltf) return
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    for (const g of drafts.get(o.geometry) ?? []) g?.dispose()
    drafts.delete(o.geometry)
    o.geometry.dispose()
    for (const m of [o.material].flat()) {
      for (const map of Object.values(m)) if (map?.isTexture) map.dispose()
      m.dispose()
    }
  })
}

/** The graphics card lost everything. Shapes are sent again from here, but the pictures were let
 * go once it had them, so those are fetched anew into the same textures. Nobody changes. */
export async function repaint() {
  const pictures = (scene, visit) => {
    const all = []
    scene.traverse((o) => o.isMesh && all.push(o.material))
    all.forEach((m, i) => {
      for (const [key, map] of Object.entries(m)) if (map?.isTexture) visit(map, i, key)
    })
    return all
  }
  await Promise.all([...cache].map(async ([file, load]) => {
    const gltf = await load.catch(() => null),
      spent = []
    if (gltf) pictures(gltf.scene, (map, i, key) => map.userData.spent && spent.push([map, i, key]))
    if (!spent.length) return
    // Off stage already and due to be forgotten: no need to fetch it for nobody.
    if (!using.get(file)) return forget(file)
    const again = pictures((await fetched(file.startsWith('personal:')?file:new URL(file, base).href)).scene, () => {})
    for (const [map, i, key] of spent) {
      // One picture may serve two slots, and only the slots of the file have a new one.
      const next = again[i]?.[key]
      if (!next?.isTexture || !map.userData.spent) continue
      map.image = next.image
      map.userData.spent = false
      map.needsUpdate = true
    }
  }))
}

// Transfer the source joint's change in rotation to each sculpt's own rest
// orientation. Copying the source's translations would change limb lengths.
function walkFor(root, shared) {
  const clip = shared?.animations[0]?.clone()
  if (!clip) return
  clip.tracks = clip.tracks.filter((track) => {
    const [name, prop] = track.name.split('.')
    const from = shared.scene.getObjectByName(name)
    const to = root.getObjectByName(name)
    if (prop !== 'quaternion' || !from?.isBone || !to?.isBone) return false
    const offset = to.quaternion.clone().multiply(from.quaternion.clone().invert())
    const sample = offset.clone()
    for (let i = 0; i < track.values.length; i += 4) {
      sample.fromArray(track.values, i).premultiply(offset).normalize().toArray(track.values, i)
    }
    return true
  })
  if (clip.tracks.length >= 10) return clip
}

// The soles are the only vertices that can touch the floor during the walk.
// Track them after skinning. Measuring a rest-pose box once leaves the figure
// hovering on the back step, especially for short legs.
function contact(root, bounds, articulated=false, roundPaws=false) {
  const point = new T.Vector3()
  const meshes = []
  const threshold = bounds.min.y + (bounds.max.y - bounds.min.y) * 0.145
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return
    const vertices = []
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      if (mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).y < threshold) vertices.push(i)
    }
    if (articulated && vertices.length) {
      // Boot toe, heel and outside edges bound the support plane during
      // a stride. Sample them once instead of skinning entire boots each frame.
      const supports=new Set()
      for(const side of [-1,1]){
        // Rounded paws also touch the ground mid-roll between the toe and heel.
        const slopes=roundPaws ? [-3,-1.4,-.63,-.31,0,.31,.63,1.4,3] : [-3,-1.4,-.63,0,.63,1.4,3]
        const minima=Array(3*slopes.length).fill(Infinity),at=[]
        for(const i of vertices){
          const v=mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
          if(v.x*side<0)continue
          let n=0
          for(const x of [-.43,0,.43])for(const z of slopes){
            const q=v.x*x+v.y+v.z*z
            if(q<minima[n]){minima[n]=q;at[n]=i}
            n++
          }
        }
        for(const i of at)if(i!==undefined)supports.add(i)
      }
      if(supports.size)meshes.push({mesh,vertices:[...supports]})
    }else if (vertices.length) meshes.push({ mesh, vertices })
  })
  if (!meshes.length) return
  return (body) => {
    body.updateMatrixWorld(true)
    let low = Infinity
    for (const { mesh, vertices } of meshes) {
      for (const i of vertices) {
        const y = mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).y
        if (y < low) low = y
      }
    }
    return low - body.matrixWorld.elements[13]
  }
}
export function displayHeight(spec) {
  return spec.height ?? (spec.agent ? 2.16 : 2.56)
}

/** A paper cup with a lid and sleeve, resting on y. */
export function takeaway(p, y = 0) {
  cylinder(p, 0, y + 0.15, 0, 0.115, 0.3, '#f6f1e7', 0.085, 18)
  cylinder(p, 0, y + 0.15, 0, 0.116, 0.13, '#8a5a38', 0.103, 18)
  cylinder(p, 0, y + 0.315, 0, 0.122, 0.035, '#26282b', 0.122, 18)
  cylinder(p, 0, y + 0.335, 0, 0.09, 0.02, '#26282b', 0.1, 18)
}
export function slice(p, y = 0) {
  cylinder(p, 0, y + 0.02, 0.04, 0.24, 0.035, '#c98a43', 0.24, 3)
  cylinder(p, 0, y + 0.042, 0.05, 0.19, 0.014, '#efc25d', 0.19, 3)
  for (const [x, z] of [
    [0, 0.12],
    [-0.06, 0],
    [0.07, 0.01],
  ])
    cylinder(p, x, y + 0.052, z, 0.036, 0.01, '#a83b28', 0.036, 12)
  box(p, 0, y + 0.03, -0.08, 0.36, 0.05, 0.05, '#b5762f', 0.02)
}

// All hands use the same two shapes. Only transforms and visibility belong
// to the individual model. Cloning the group shares its geometry and paint.
const handheld = new Map()
function takeProp(kind) {
  if (!handheld.has(kind)) {
    const shape = new T.Group()
    if (kind === 'cup') takeaway(shape, -0.06)
    else slice(shape)
    bake(shape)
    handheld.set(kind, { shape, users: 0 })
  }
  const entry = handheld.get(kind)
  entry.users++
  return entry.shape.clone()
}
function releaseProp(kind) {
  const entry = handheld.get(kind)
  if (--entry.users) return
  handheld.delete(kind)
  for (const mesh of entry.shape.children) mesh.geometry.dispose()
}

// Metres covered by one cycle, so the walking pace always matches the feet.
function strideOf(file, root, bones, live, clip, scale) {
  if (strides.has(file)) return strides.get(file)
  const foot = bones.find((b) => b.name === 'LeftFoot'),
    p = new T.Vector3()
  let low = Infinity,
    high = -Infinity
  for (let i = 0; i < 24; i++) {
    live.update('stand', 0, { walk: 1, phase: i / 24, snap: true })
    root.updateMatrixWorld(true)
    const z = foot.getWorldPosition(p).z
    low = Math.min(low, z)
    high = Math.max(high, z)
  }
  const stride = clip ? Math.max(0.5, (high - low) * 2) : scale
  strides.set(file, stride)
  return stride
}

const seatedPoses = new Set([
  'type',
  'mouse',
  'think',
  'raise',
  'relax',
  'sip',
  'stretch',
  'doze',
  'game',
])
// The shadow map is a few frames old, so a moving head would dip in and out of
// the shadow it cast a moment ago. People look past anything within three units
// towards the light: themselves. Walls and floors still shade them.
const REACH = 3
function withoutOwnShadow(material, finish, lid, oneJoint) {
  // One skinned draw per sculpt. Each vertex carries its own surface response:
  // satin enamel, brushed metal, dark rubber, skin, or optically active glass.
  const program = lid ? 'tide:fur:1' : finish ? 'tide:surface:3' : 'tide:legacy:2'
  material.customProgramCacheKey = () => oneJoint ? program + ':rigid' : program
  material.onBeforeCompile = (shader) => {
    // These vertices have exactly [1,0,0,0] weights. Avoid twelve texture
    // lookups per vertex while keeping the regular bind and normal transforms.
    if (oneJoint) shader.vertexShader = shader.vertexShader.replace(
      '#include <skinbase_vertex>',
      `#ifdef USE_SKINNING
        mat4 boneMatX = getBoneMatrix(skinIndex.x);
        const mat4 boneMatY = mat4(0.0), boneMatZ = mat4(0.0), boneMatW = mat4(0.0);
      #endif`)
    if (finish) {
      shader.vertexShader = 'attribute vec3 _finish; varying vec3 vCoat; varying vec3 vWeave;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n vCoat = _finish; vWeave = position;')
      shader.fragmentShader = 'varying vec3 vCoat; varying vec3 vWeave;\n' + shader.fragmentShader
        .replace('#include <opaque_fragment>', `
          if(vCoat.x>.762){
            float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
            vec3 f=vWeave*256.;
            float visible=1.-smoothstep(.85,3.8,length(fwidth(f)));
            vec3 p3=fract(floor(f)*vec3(.11369,.13787,.10531));
            p3+=dot(p3,p3.yzx+19.19);
            float grain=fract((p3.x+p3.y)*p3.z);
            outgoingLight *= .963+visible*(grain-.5)*.148;
            outgoingLight += (.008+sqrt(diffuseColor.rgb)*.182)*pow(grazing,2.75);
          }
          #include <opaque_fragment>`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = max(vCoat.x, 0.13);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vCoat.y;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * max(vCoat.z, 0.);')
    }
    if(lid){
      shader.uniforms.figureBlink=lid
      shader.vertexShader = 'attribute vec3 _lids; uniform float figureBlink; varying float vLid;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n vLid=step(.5,_lids.z)*figureBlink; transformed.yz=mix(transformed.yz,_lids.xy,vLid);')
      shader.fragmentShader = 'varying float vLid;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.012,.022),smoothstep(.42,.87,vLid));')
    }
    shader.vertexShader = shader.vertexShader.replace(
      '#include <shadowmap_vertex>',
      `#include <shadowmap_vertex>
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        vDirectionalShadowCoord[ 0 ].z -= ${(REACH / SHADOW_DEPTH).toFixed(5)};
      #endif`,
    )
  }
}
export async function model(spec, manifest) {
  let root,
    file,
    clip,
    shared = false
  try {
    file = spec.file
    let gltf
    borrow(file)
    try {
      gltf = await asset(file)
    } catch (e) {
      giveBack(file)
      if (!spec.alternate) throw e
      file = spec.alternate
      borrow(file)
      try {
        gltf = await asset(file)
      } catch (again) {
        giveBack(file)
        throw again
      }
    }
    root = T.clone(gltf.scene)
    if (spec.sharedWalk) {
      clip = walkFor(root, await asset(manifest.walk).catch(() => null))
      shared = !!clip
    }
    clip ??= gltf.animations[0]
  } catch (error) {
    console.warn('Orca model fallback',spec.id,error?.message ?? String(error))
    file = ''
    root = figure({ ...spec, shape: spec.shape ?? 0, color: spec.color || '#ffbe5c' }, new T.Group())
  }
  const lid={value:0},materials=[]
  const beatOffset=Math.random()*2.31, blinkPeriod=4.32+Math.random()*1.79
  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (o.isSkinnedMesh) o.frustumCulled = false
    if (o.isSkinnedMesh){
      const fleece=!!o.geometry.attributes._lids
      o.material=o.material.clone()
      materials.push(o.material)
      withoutOwnShadow(o.material, !!o.geometry.attributes._finish, fleece?lid:null, rigid.has(o.geometry))
    }
    // Retain a small colour sample for the sign, not the decoded image or actor.
    for (const map of Object.values(o.material))
      if (map?.isTexture && map.image?.close) {
        const coat = map === o.material.map && !spec.junior && !spec.agent
        map.onUpdate = () => {
          const { image } = map
          map.userData.spent = true
          setTimeout(() => {
            if (coat) headPaint(map)
            image.close()
          }, 2000)
        }
      }
  })
  const skins = []
  for (const o of root.getObjectsByProperty('isSkinnedMesh', true)) {
    const full = o.geometry
    if (!full.index || !full.attributes.normal) continue
    skins.push({ mesh: o, full })
  }
  root.updateMatrixWorld(true)
  const bounds = new T.Box3().setFromObject(root, true)
  const height = bounds.max.y - bounds.min.y
  const jointed=!!file&&!!spec.rig&&spec.rig!=='walker'
  // A missing glTF file uses the procedural figure, which has no custom joints.
  const actor=!!file&&spec.rig==='humanoid', swimmer=!!file&&spec.pivot==='hull', frog=!!file&&!!spec.soles
  const outfit=jointed&&spec.gait==='carry', quadruped=jointed&&spec.gait==='trot'
  const plant=actor||frog||outfit||quadruped
  const sole = !jointed||plant ? contact(root, bounds,plant,outfit||quadruped) : null
  const hips=actor||swimmer?root.getObjectByName('Hull')?.getWorldPosition(new T.Vector3()):null
  const body = new T.Group(),
    pivot = new T.Group()
  const scale = displayHeight(spec) / height
  body.add(pivot)
  pivot.add(root)
  pivot.scale.setScalar(scale)
  pivot.position.set(
    actor&&hips ? -hips.x*scale : (-(bounds.max.x + bounds.min.x) * scale) / 2,
    -bounds.min.y * scale,
    hips ? -hips.z*scale : (-(bounds.max.z + bounds.min.z) * scale) / 2,
  )
  body.updateMatrixWorld(true)
  const friend=jointed ? companion(root,spec) : null
  const trim=friend?fittings(root,spec):null
  const restZ=pivot.position.z
  let foot=0
  const bones = friend ? null : skeleton(root)
  let live, rig
  if (bones) {
    if (!rigs.has(file)) rigs.set(file, solveRig(root, bones, displayHeight(spec) / 3.08, spec))
    rig = rigs.get(file)
    live = animate(bones, rig, clip)
  }
  const stride = live ? strideOf(file, body, bones, live, clip, 1.2) : 1.2
  const hand = friend?.hand ?? bones?.find((b) => b.name === 'RightHand') ?? root.getObjectByName('Right')
  const props = {}
  let heldProp
  function equip(name) {
    if (!name) return
    const kind = name === 'cup' ? 'cup' : 'slice'
    if (!props[kind]) {
      props[kind] = takeProp(kind)
      body.add(props[kind])
    }
    return props[kind]
  }
  const point = new T.Vector3()
  let phase = 0,
    first = true,
    gone = false
  return {
    body,
    file,
    shared,
    posed: !!(live||friend),
    customRig: !!friend,
    stride,
    rig,
    emitter:friend?.emitter??hand??body,
    other:friend?.other,
    trim,
    get foot(){return foot},
    restHeight: height,
    restFloor: bounds.min.y,
    height: displayHeight(spec),
    seatDrop: friend?.seatDrop ?? rig?.seatDrop ?? 0.4,
    /** Only as many triangles as this many pixels of height can show. */
    detail(pixels) {
      const i = LEVELS.findIndex((l) => pixels < l.until)
      for (const { mesh, full } of skins) mesh.geometry = i < 0 ? full : draft(full, i)
    },
    /** Lamplight on people: a hint of warmth from all around, instead of real lamps. */
    warm({ glow, lamps }) {
      root.traverse((o) => {
        const m = o.isMesh && o.material
        if (!m?.map) return
        m.emissiveMap = m.map
        m.emissive.set(glow).multiplyScalar(Math.min(0.085, lamps * 0.00146))
      })
    },
    /** Distance is the ground covered since the last frame. No distance, no walk cycle. */
    tick(
      t,
      dt,
      {
        pose = 'type',
        walk = 0,
        distance = 0,
        look = 0,
        nod = 0,
        hop = false,
        prop = '',
        groove = 0,
        leap = 0,
        rush = false,
        signal = 0,
        mirror = false,
        quip = 0,
        smash = 0,
      } = {},
    ) {
      const seated = seatedPoses.has(pose)
      // Eyelids close along the face, with a slightly different rhythm per member.
      const b = (t+beatOffset)%blinkPeriod
      const blink = Math.max(0,Math.min(1,(.119-Math.abs(b-.177))/.073))
      lid.value = pose==='doze' ? 1 : blink*blink*(3-2*blink)
      phase = (phase + distance / stride) % 1
      if (live) {
        live.update(pose, dt, { walk, phase, snap: first })
        const calm = 1 - walk
        const breath = Math.sin(t * 1.7) * 0.012 * calm
        live.pitch('Spine01', breath)
        live.yaw('Head', look * calm)
        live.pitch('Head', (nod + Math.sin(t * 1.1) * 0.02) * calm)
        if (groove > 0.01) {
          // The record plays at one tempo, so the whole room moves together.
          const beat = groove * calm
          live.roll('Spine01', 0.1 * beat * Math.sin(t * 4))
          live.roll('Head', 0.13 * beat * Math.sin(t * 4 + 0.5))
          live.pitch('Head', 0.09 * beat * Math.max(0, Math.sin(t * 8)))
        }
        if (calm > 0.5) {
          if (pose === 'clap')
            for (const [side, k] of [
              ['Left', 1],
              ['Right', -1],
            ])
              live.yaw(side + 'ForeArm', 0.28 * k * Math.max(0, Math.sin(t * 15)))
          if (pose === 'type') {
            for (const [side, k] of [
              ['Left', 0],
              ['Right', 1.9],
            ]) {
              const tap = Math.max(
                0,
                Math.sin(t * (rush ? 27 : 13) + k) * (rush ? 1.5 : Math.sin(t * 2.3 + k * 2)),
              )
              live.pitch(side + 'ForeArm', -0.13 * tap)
              live.yaw(side + 'ForeArm', 0.07 * Math.sin(t * 3.1 + k))
            }
          } else if (pose === 'game' || pose === 'play') {
            // Button mashing, with the whole head following the action.
            for (const [side, k] of [
              ['Left', 0],
              ['Right', 1.3],
            ]) {
              live.pitch(side + 'ForeArm', -0.17 * Math.max(0, Math.sin(t * 24 + k)))
              live.yaw(side + 'ForeArm', 0.12 * Math.sin(t * 7 + k))
            }
            live.roll('Spine', 0.07 * Math.sin(t * 2.9))
            live.roll('Head', 0.09 * Math.sin(t * 3.7))
          } else if (pose === 'lean') live.pitch('Head', 0.1 * Math.max(0, Math.sin(t * 4.2)))
          else if (pose === 'point') live.yaw('RightArm', 0.09 * Math.sin(t * 3.6))
          else if (pose === 'mouse') live.yaw('RightForeArm', 0.1 * Math.sin(t * 2.2))
          else if (pose === 'raise') live.roll('RightArm', 0.13 * Math.sin(t * 5))
          else if (pose === 'cheer') {
            live.roll('RightArm', 0.2 * Math.sin(t * 9))
            live.roll('LeftArm', 0.2 * Math.sin(t * 9 + 1))
          } else if (pose === 'talk') live.pitch('LeftForeArm', 0.22 * Math.sin(t * 3.4))
          else if (pose === 'sip' || pose === 'standSip')
            live.pitch('RightArm', -0.16 * Math.max(0, Math.sin(t * 0.9)))
        }
      }
      // Keep the visible bracer on the open side of the island.
      const flip=mirror && spec.rig==='humanoid'
      if(actor)pivot.scale.x=flip?-scale:scale
      const offset=friend?.tick(t,dt,first,pose,seated,walk,phase,flip?-look:look,nod,groove,prop,signal,mirror,quip,smash)??0
      first = false
      pivot.position.y = -bounds.min.y * scale
      if(swimmer)pivot.position.z=restZ+.012*friend.seated
      if(actor)pivot.position.z=restZ+(spec.style==='heavy'?-.071:spec.style==='twin'?.009:.019)*friend.seated
      if(frog)pivot.position.z=restZ-.018*friend.seated
      // Keep instruments and forepaws behind the front edge of the desk.
      if(outfit||quadruped)pivot.position.z=restZ-.16*friend.seated
      else if(jointed&&spec.gait==='levitate')pivot.position.z=restZ-.076*friend.seated
      let ground = friend ? offset : walk > 0 ? -(sole?.(body) ?? 0) * walk : live || !seated ? 0 : -0.36
      if(actor&&spec.style==='heavy'&&!seated&&walk<=.002)ground=.003-(sole?.(body)??0)
      if(plant&&walk>.002&&!seated)ground=Math.max(ground,Math.min(1,walk*5)*.007-(sole?.(body)??0))
      foot=ground
      if(trim?.lively)trim.play(t,1,Math.max(0,Math.cos(t*7.1))**7)
      pivot.position.y += ground + leap + (hop ? 0.22 * Math.abs(Math.sin(t * 5)) : 0)
      const held = walk < 0.5 ? prop || (pose === 'sip' || pose === 'standSip' ? 'cup' : '') : ''
      const item = equip(held)
      if (heldProp !== item) {
        if (heldProp) heldProp.visible = false
        heldProp = item
        if (item) item.visible = true
      }
      if (item && hand) {
        body.updateMatrixWorld(true)
        // Just past the fingertips, where the whole cup or slice can be seen.
        item.position.copy(body.worldToLocal(hand.getWorldPosition(point)))
        item.position.z += 0.1
        item.scale.setScalar(1.12)
      }
    },
    dispose() {
      if (gone) return
      gone = true
      if (file) giveBack(file)
      body.removeFromParent()
      for(const m of materials)m.dispose()
      for (const kind of Object.keys(props)) releaseProp(kind)
      root.traverse((o) => o.skeleton?.dispose())
      if (!file)
        root.traverse((o) => {
          if (o.isMesh) o.geometry.dispose()
        })
    },
  }
}
