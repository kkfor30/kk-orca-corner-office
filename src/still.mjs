// The house takes 14 of the 16 milliseconds of a frame, and it never moves while
// nobody turns it. So it is drawn once each time the camera comes to rest and kept
// as a picture. Every frame after that lays the picture down and draws only what is
// alive on top: people, chairs, screens, snow. Same models, same light, same place.
import * as T from '../assets/vendor/three.mjs'
import { indexScenery } from './geometry.mjs'
const LIVE = 1,
  HOUSE = 2,
  GLASS = 4,
  PICTURE = 8,
  MIX = 16,
  ALL = LIVE | HOUSE | GLASS

const on = { value: 0 },
  // How deep the house is at every pixel, for things that may stand behind it.
  deep = { value: null },
  // Window within the retained orthographic view, in its pixel/depth units.
  crop = { value: new Float32Array([1, 1, 0, 0]) },
  range = { value: new Float32Array([1, 0]) },
  // Shadows of everything alive, kept apart from the shadow of the house.
  living = { value: null }

function forget() {
  this.array = new this.array.constructor(0)
}

// ---- Materials ---------------------------------------------------------
const housed = new WeakSet(),
  twins = new WeakMap(),
  ready = new WeakSet()
// Material.clone omits shader hooks. Carry their preparation state with them,
// or meet() will inject the retained-house depth uniforms a second time.
export function cloneLiveMaterial(source) {
  const copy = source.clone()
  copy.onBeforeCompile = source.onBeforeCompile
  copy.customProgramCacheKey = source.customProgramCacheKey
  if (ready.has(source)) ready.add(copy)
  return copy
}
/** Teach a material to hide behind the kept house. */
function behind(m) {
  if (ready.has(m)) return m
  ready.add(m)
  if (!m.depthTest) return m
  const before = m.onBeforeCompile,
    key = 'behind ' + m.customProgramCacheKey()
  m.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer)
    Object.assign(shader.uniforms, { houseDeep: deep, houseOn: on, houseCrop: crop, houseRange: range })
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `uniform highp sampler2D houseDeep;
      uniform float houseOn;
      uniform vec4 houseCrop;
      uniform vec2 houseRange;
      void main() {
        if (houseOn > 0.5) {
          vec2 p = gl_FragCoord.xy * houseCrop.xy + houseCrop.zw;
          float d = texelFetch(houseDeep, ivec2(p), 0).r;
          if (d < 1.0 && gl_FragCoord.z * houseRange.x + houseRange.y > d) discard;
        }`,
    )
  }
  m.customProgramCacheKey = () => key
  m.needsUpdate = true
  return m
}
/** For whatever moves among people and should be shaded by them: chairs, laptops. */
export function shared(material) {
  const m = cloneLiveMaterial(material)
  const before = m.onBeforeCompile, key = 'living ' + m.customProgramCacheKey()
  m.customProgramCacheKey = () => key
  m.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer)
    Object.assign(shader.uniforms, { livingMap: living, livingOn: on })
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <shadowmap_pars_fragment>',
      `#include <shadowmap_pars_fragment>
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform sampler2DShadow livingMap;
        uniform float livingOn;
        float bothShadows( sampler2DShadow map, vec2 size, float k, float bias, float radius, vec4 at ) {
          float s = getShadow( map, size, k, bias, radius, at );
          return livingOn > 0.5 ? min( s, getShadow( livingMap, size, k, bias, radius, at ) ) : s;
        }
        #define getShadow bothShadows
      #endif`,
    )
  }
  return m
}

export function layered(renderer, scene, camera, key) {
  const pages = []
  const sheet = new T.PlaneGeometry(2, 2),
    flat = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }'
  function page(layer, uniforms, fragmentShader) {
    const m = new T.Mesh(
      sheet,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: flat,
        fragmentShader,
        toneMapped: false,
        depthTest: false,
        depthWrite: false,
      }),
    )
    m.frustumCulled = false
    m.renderOrder = -1000
    m.layers.mask = layer
    m.userData.page = true
    pages.push(m)
    scene.add(m)
    return m.material.uniforms
  }
  const paper = page(
    PICTURE,
    { base: { value: null }, crop, on },
    `uniform sampler2D base;
    uniform vec4 crop;
    uniform float on;
    void main() {
      vec2 p = gl_FragCoord.xy;
      vec3 rgb = on > 1.5
        ? texture(base, (p * crop.xy + crop.zw) / vec2(textureSize(base, 0))).rgb
        : texelFetch(base, ivec2(p), 0).rgb;
      gl_FragColor = vec4(rgb, 1.0);
    }`,
  )
  // The house in the sun, and the same house as if it were all in shadow. A shadow
  // that somebody casts is a matter of choosing between the two, pixel by pixel.
  const u = page(
    MIX,
    {
      lit: { value: null },
      shade: { value: null },
      deep,
      living,
      toSun: { value: new T.Matrix4() },
      reach: { value: 0 },
      bias: { value: 0 },
    },
    `precision highp sampler2DShadow;
    uniform sampler2D lit, shade;
    uniform highp sampler2D deep;
    uniform sampler2DShadow living;
    uniform mat4 toSun;
    uniform float reach, bias;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy);
      vec3 a = texelFetch(lit, p, 0).rgb, b = texelFetch(shade, p, 0).rgb;
      float s = 1.0;
      if (dot(abs(a - b), vec3(1.0)) > 0.012) {
        vec2 at = gl_FragCoord.xy / vec2(textureSize(deep, 0));
        vec3 c = (toSun * vec4(vec3(at, texelFetch(deep, p, 0).r) * 2.0 - 1.0, 1.0)).xyz;
        c.z += bias;
        if (all(greaterThan(c.xy, vec2(0.0))) && all(lessThan(c, vec3(1.0)))) {
          // The very same soft edge the renderer gives every other shadow.
          float phi = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          s = 0.0;
          for (int i = 0; i < 5; i++) {
            float a = float(i) * 2.3999632 + phi;
            s += texture(living, vec3(c.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 5.0) * reach, c.z));
          }
          s *= 0.2;
        }
      }
      gl_FragColor = vec4(mix(b, a, s), 1.0);
    }`,
  )
  // Pushed back by its own slope, so what lies flat on a floor stays on top of it.
  const depth = new T.MeshBasicMaterial({
    side: 2,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })

  // Two shadow maps of the same sun. The house hardly ever changes its own.
  // Depth is all that counts, so the colour half is as thin as it gets.
  const { x: side } = key.shadow.mapSize
  const shadowMap = () => {
    const map = new T.WebGLRenderTarget(side, side, { format: 1028, magFilter: 1003, minFilter: 1003 })
    map.depthTexture = new T.DepthTexture(side, side)
    Object.assign(map.depthTexture, { compareFunction: 515, minFilter: 1006, magFilter: 1006 })
    return map
  }
  const maps = { house: shadowMap(), living: shadowMap() }
  let casting = null,
    using = 'living'
  // A renderer that starts over brings a new shadow pass along, so this is said again then.
  function follow() {
    const sun = renderer.shadowMap,
      cast = sun.render
    sun.render = function (lights, s, view) {
      if (casting) {
        const { into, who } = casting,
          mask = view.layers.mask
        casting = null
        key.shadow.map = maps[into]
        view.layers.mask = who
        sun.needsUpdate = true
        cast.call(this, lights, s, view)
        view.layers.mask = mask
        maps[into] = key.shadow.map
        if (into === 'living') living.value = maps.living.depthTexture
      }
      key.shadow.map = maps[using] ?? maps.living
    }
  }
  follow()

  let lit,
    shade,
    base,
    w = 0,
    h = 0,
    still = null,
    seen = false,
    moved = true,
    whole = true,
    checked = 0
  // Opaque seat frames are part of the house until their instance matrices
  // change. Transparent canopies always stay in the live pass with the people.
  let seats = [], seated = false, settleAt = 0
  // What hangs still between two short moments of moving, like the muster bell.
  let parked = []
  function chairs(now, calm) {
    let changed = false
    for (const seat of seats) {
      const version = seat.mesh.instanceMatrix.version
      if (version !== seat.version) {
        seat.version = version
        changed = true
      }
    }
    if (changed) settleAt = now + 950
    const bake = calm && now >= settleAt
    if (seated === bake) return
    seated = bake
    for (const {mesh} of seats) mesh.layers.mask = bake ? HOUSE : LIVE
    seen = false
    moved = whole = true
  }
  function paint(mask, use) {
    camera.layers.mask = mask
    using = use
    renderer.render(scene, camera)
  }
  // The room owns its decorations and the town. Residents, helpers and
  // transient effects live beside it and must never be baked into a wipe.
  function scenery(world, render) {
    const hidden = scene.children.filter(o => o.visible && o !== world && !o.isLight && !o.userData.page)
    for (const o of hidden) o.visible = false
    try { render() } finally { for (const o of hidden) o.visible = true }
  }
  function drop() {
    lit?.dispose()
    base?.dispose()
    shade?.depthTexture.dispose()
    shade?.dispose()
    lit = shade = base = undefined
    deep.value = u.lit.value = u.shade.value = paper.base.value = null
    seen = false
  }
  // Only generated images are disposable. The scene, its uploaded geometry
  // and the decoded actors remain usable even when there is no network.
  function release() {
    drop()
    for (const map of Object.values(maps)) map.dispose()
    living.value = key.shadow.map = casting = null
    moved = whole = true
    renderer.shadowMap.needsUpdate = true
  }
  function size() {
    const c = renderer.domElement
    if (lit && c.width === w && c.height === h) return
    drop()
    w = c.width
    h = c.height
    const plain = { magFilter: 1003, minFilter: 1003 }
    u.lit.value = lit = new T.FramebufferTexture(w, h)
    shade = new T.WebGLRenderTarget(w, h, plain)
    shade.depthTexture = new T.DepthTexture(w, h)
    base = new T.WebGLRenderTarget(w, h, { depthBuffer: false })
    u.shade.value = shade.texture
    paper.base.value = base.texture
  }
  const fromClip = new T.Matrix4(), toClip = new T.Matrix4(), transform = new T.Matrix4()
  function zoomWindow() {
    // Old clip = old projection * new inverse projection * new clip. Zoom
    // and pan are exact scale/translation for an orthographic camera. Only
    // reuse a matching angle, fully inside the old picture, at modest zoom.
    const m = transform.copy(toClip)
      .multiply(camera.matrixWorld)
      .multiply(camera.projectionMatrixInverse).elements
    if (m[0] < .7 || m[5] < .7 || m[10] <= 0 ||
        m[0] + Math.abs(m[12]) > 1 || m[5] + Math.abs(m[13]) > 1 ||
        Math.abs(m[1])+Math.abs(m[2])+Math.abs(m[4])+Math.abs(m[6])+Math.abs(m[8])+Math.abs(m[9]) > 1e-6)
      return false
    const c = crop.value, r = range.value
    c[0] = m[0]
    c[1] = m[5]
    c[2] = (1 + m[12] - m[0]) * w / 2
    c[3] = (1 + m[13] - m[5]) * h / 2
    r[0] = m[10]
    r[1] = (1 + m[14] - m[10]) / 2
    return true
  }
  function look() {
    size()
    fromClip.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    toClip.copy(fromClip).invert()
    // Trees out of sight are not drawn at all, so even this depends on the view.
    if (moved) casting = { into: 'house', who: HOUSE }
    moved = false
    on.value = 0
    deep.value = null
    // Depth first: its target lends the colour half to the shaded picture later.
    scene.overrideMaterial = depth
    renderer.setRenderTarget(shade)
    paint(HOUSE, 'house')
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
    paint(HOUSE | GLASS, 'house')
    renderer.copyFramebufferToTexture(lit)
    const power = key.intensity
    key.intensity = 0
    paint(HOUSE | GLASS, 'house')
    renderer.copyFramebufferToTexture(shade.texture)
    key.intensity = power
    deep.value = shade.depthTexture
    seen = true
  }
  /** Whatever joined since the last look around learns to hide behind the house. */
  function meet(o) {
    if (o === still || o.isBone || o.isLight || o.userData.page) return
    if (o.isMesh && !ready.has(o.material)) {
      if (housed.has(o.material)) {
        const m = o.material
        if (!twins.has(m)) {
          const twin = behind(cloneLiveMaterial(m))
          twins.set(m, twin)
          m.addEventListener('dispose', function forgetTwin() {
            m.removeEventListener('dispose', forgetTwin)
            twins.delete(m)
            twin.dispose()
          })
        }
        o.material = twins.get(m)
      } else behind(o.material)
    }
    for (const c of o.children) meet(c)
  }
  for (const o of scene.children) if (o.isLight) o.layers.mask = ALL | PICTURE | MIX
  return {
    prepare: meet,
    capture(world, target) {
      const previous = renderer.getRenderTarget(), mask = camera.layers.mask, old = on.value
      try {
        on.value = 0
        renderer.setRenderTarget(target)
        scenery(world, () => paint(ALL, using))
      } finally {
        renderer.setRenderTarget(previous)
        camera.layers.mask = mask
        on.value = old
      }
    },
    turn(world, effect, render) {
      scenery(world, render)
      const bg = scene.background, clear = renderer.autoClear, mask = camera.layers.mask
      try {
        renderer.autoClear = false
        scene.background = null
        camera.layers.mask = LIVE
        renderer.render(effect.cover, camera)
        world.visible = false
        paint(LIVE, using)
        renderer.render(effect.light, camera)
      } finally {
        world.visible = true
        camera.layers.mask = mask
        scene.background = bg
        renderer.autoClear = clear
      }
    },
    /** Tell apart what stands still in a freshly built room. */
    sort(room) {
      still = room
      seats = room.parent.children.filter(o => o.userData.swivel).map(mesh => ({
        mesh, version: mesh.instanceMatrix.version
      }))
      for (const {mesh} of seats) mesh.layers.mask = LIVE
      seated = false
      settleAt = 0
      parked = room.parent.children.filter(o => o.userData.parks)
      for (const o of parked) o.traverse(m => { if (m.isMesh) m.layers.mask = HOUSE })
      still.traverse((o) => {
        if (!o.isMesh) return
        if (o.userData.loose) return behind(o.material)
        o.layers.mask = o.material.transparent ? GLASS : HOUSE
        housed.add(o.material)
        // The graphics card has its own copy from here on.
        if (!o.isInstancedMesh) {
          if (indexScenery(o)) o.geometry.index.onUpload(forget)
          for (const a of Object.values(o.geometry.attributes)) a.onUpload(forget)
        }
      })
      seen = false
      moved = true
      checked = 0
    },
    /** The camera, the sun or the house itself changed. With `flat` only something
     * without a shadow did, like the level of the sea, and the sun's map still holds. */
    spoil(flat = false) {
      seen = false
      if (!flat) moved = true
    },
    /** Take something parked out of the house while it moves, and put it back afterwards. */
    lend(o, out) {
      const mask = out ? LIVE : HOUSE
      o.traverse(m => {
        if (!m.isMesh || m.layers.mask === mask) return
        m.layers.mask = mask
        seen = false
        moved = whole = true
      })
    },
    get kept() {
      return seen && !whole
    },
    /** One frame. `calm` while the camera rests, `shadows` when people's are out of date.
     * `area` is the part of the picture, in pixels from the bottom left, they can reach. */
    draw(calm, shadows, now = performance.now(), area = null, zooming = false, singleFrame = false) {
      if (singleFrame || now > checked) {
        checked = now + 400
        meet(scene)
      }
      const resized = w !== renderer.domElement.width || h !== renderer.domElement.height
      if (resized) seen = false
      // A busy GPU may have lowered the resolution before the gesture. Rebuild
      // once at full resolution, so the rest of this zoom has a valid source.
      const prime = zooming && resized
      chairs(now, calm || prime || (zooming && seen))
      const reuse = !calm && zooming && seen && !whole && zoomWindow()
      if (!reuse && on.value === 2) {
        crop.value.set([1, 1, 0, 0])
        range.value.set([1, 0])
      }
      if (!calm && !reuse && !prime) {
        // Somebody turns the room: draw everything, the way it always was.
        if (shadows || !whole) casting = { into: 'living', who: ALL }
        whole = true
        on.value = 0
        return paint(ALL, 'living')
      }
      const fresh = !seen
      if (fresh) look()
      on.value = reuse ? 2 : 1
      if (fresh || shadows || whole) {
        if (shadows || whole) casting = { into: 'living', who: LIVE }
        // The first shadows after a turn have to be laid down everywhere.
        const part = !fresh && !whole && !reuse && area
        whole = false
        u.toSun.value
          .copy(fromClip)
          .premultiply(key.shadow.matrix)
        u.reach.value = key.shadow.radius / key.shadow.mapSize.x
        u.bias.value = key.shadow.bias
        base.scissorTest = !!part
        if (part) base.scissor.set(...area)
        renderer.setRenderTarget(base)
        paint(MIX, 'house')
        renderer.setRenderTarget(null)
      }
      paint(LIVE | PICTURE, 'house')
    },
    release,
    dispose() {
      release()
      for (const page of pages) {
        page.removeFromParent()
        page.material.dispose()
      }
      sheet.dispose()
      depth.dispose()
    },
    /** The graphics card lost its memory: both shadow maps and the kept picture start over. */
    renew() {
      drop()
      casting = null
      moved = whole = true
      follow()
    },
  }
}
