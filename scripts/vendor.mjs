import { build, transform } from 'esbuild'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
// Rebuild the community runtime from the pinned upstream package. Emit readable
// JavaScript with module boundaries; there are no external runtime downloads.
const home=join(import.meta.dirname,'..')
const output=join(home,'assets/vendor')
const require=createRequire(import.meta.url)
const file=join(require.resolve('three/addons/loaders/DRACOLoader.js'),'../../libs/draco/gltf/draco_decoder.js')
mkdirSync(join(output,'draco'), { recursive: true })
const rendered=await build({
  write:false,
  stdin: {
    contents: `
export {Box3, Vector3, Group, Scene, WebGLRenderer, OrthographicCamera, DirectionalLight, HemisphereLight, PointLight, PMREMGenerator, ACESFilmicToneMapping, PCFShadowMap, CanvasTexture, SRGBColorSpace, RepeatWrapping, AdditiveBlending, Shape, ExtrudeGeometry, IcosahedronGeometry, BufferGeometry, Float32BufferAttribute, TextureLoader, Fog, ShaderMaterial, InstancedBufferGeometry, InstancedBufferAttribute, CustomBlending, OneFactor, ZeroFactor, DstColorFactor, OneMinusSrcAlphaFactor, PlaneGeometry, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, MeshStandardMaterial, MeshBasicMaterial, Mesh, InstancedMesh, Quaternion, Matrix4, BufferAttribute, AnimationMixer, Raycaster, Color, LoadingManager, WebGLRenderTarget, DepthTexture, FramebufferTexture} from 'three'
export {MeshoptSimplifier} from './scripts/simplify.mjs'
export const javascriptDraco = true
export {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
export {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
export {clone} from 'three/addons/utils/SkeletonUtils.js'
`,
    resolveDir: home,
  },
  bundle: true,
  format: 'esm',
  minify: false,
  target: 'es2022',
  outfile: join(output,'three.mjs'),
})
// A festival can close after compileAsync but before the first draw. Three
// deletes its shaders on first use, so also release an unused pair on destroy.
const release = '    bindingStates.releaseStatesOfProgram(this);'
const runtime = rendered.outputFiles[0].text
if (!runtime.includes(release)) throw Error('Check shader disposal after updating Three')
// Canonical module label in both the source workspace and a clean export.
writeFileSync(join(output,'three.mjs'),runtime
  .replace(release, `    if (cachedUniforms === void 0) {
      gl.deleteShader(glVertexShader);
      gl.deleteShader(glFragmentShader);
    }
` + release)
  .replace('// open/scripts/simplify.mjs','// scripts/simplify.mjs')
  .replace(/^  \t(?= \*)/gm,'  ').replace(/^[ \t]+$/gm,''))
// The Emscripten glTF JS build uses ArrayBuffer and JavaScript math only.
// Keep the library separate for the worker and the Node-based figure maker.
const {code}=await transform(readFileSync(file,'utf8'), {target:'es2022',minify:false})
writeFileSync(join(output,'draco/draco_decoder.js'),
  '// Google Draco JS decoder, Apache-2.0. Formatted from three/examples/jsm/libs/draco/gltf/draco_decoder.js. See NOTICE.md.\n'+code)
