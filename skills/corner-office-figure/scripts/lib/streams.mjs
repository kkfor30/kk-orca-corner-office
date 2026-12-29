// EXT_meshopt_compression. One embedded buffer stores the compressed streams
// and inverse bind matrices. Buffer 1 is the specification's virtual target
// for decompression. It has no URI and is never requested from the network.
import {MeshoptDecoder} from '../../../../assets/vendor/meshopt_decoder.mjs'
import {textModel} from '../../../../local/gltf.mjs'
const ext='EXT_meshopt_compression'
export async function encodeFigure(json,fig,inverse){
  // Only authors and the exporter need the encoder. Viewing needs JS only.
  const {MeshoptEncoder:encoder}=await import('meshoptimizer')
  await encoder.ready
  const indices=new Uint32Array(fig.index)
  const [remap,n]=encoder.reorderMesh(indices,true,true)
  const chunks=[], views=[], accessors=[], attributes={}
  let cursor=0, offset=0
  function append(bytes){
    chunks.push(bytes)
    const start=cursor,padding=(4-bytes.length%4)%4
    if(padding)chunks.push(Buffer.alloc(padding))
    cursor+=bytes.length+padding
    return start
  }
  function stream(input,count,stride,mode,filter){
    const compressed=encoder.encodeGltfBuffer(input,count,stride,mode)
    const block={buffer:0,byteOffset:append(compressed),byteLength:compressed.length,byteStride:stride,count,mode,filter}
    const v={buffer:1,byteOffset:offset,byteLength:count*stride,target:mode==='ATTRIBUTES'?34962:34963,extensions:{[ext]:block}}
    if(mode==='ATTRIBUTES')v.byteStride=stride
    offset+=Math.ceil(v.byteLength/4)*4
    views.push(v)
    return views.length-1
  }
  function floats(name,values,size,bits) {
    const a=new Float32Array(n*size)
    for(let i=0;i<remap.length;i++)if(remap[i]<n)
      for(let k=0;k<size;k++)a[remap[i]*size+k]=values[i*size+k]
    const bytes=bits ? encoder.encodeFilterExp(a,n,size*4,bits,'SharedComponent') : new Uint8Array(a.buffer)
    const bufferView=stream(bytes,n,size*4,'ATTRIBUTES',bits?'EXPONENTIAL':undefined)
    const accessor={bufferView,count:n,type:size===1?'SCALAR':'VEC'+size,componentType:5126}
    if(name==='POSITION'){
      // Bounds must describe the positions after the exponential filter.
      const output=new Uint8Array(n*12)
      MeshoptDecoder.decodeGltfBuffer(output,n,12,chunks[0],'ATTRIBUTES','EXPONENTIAL')
      const xyz=new Float32Array(output.buffer)
      accessor.min=[Infinity,Infinity,Infinity]
      accessor.max=[-Infinity,-Infinity,-Infinity]
      for(let i=0;i<xyz.length;i++) {
        accessor.min[i%3]=Math.min(accessor.min[i%3],xyz[i])
        accessor.max[i%3]=Math.max(accessor.max[i%3],xyz[i])
      }
    }
    attributes[name]=accessors.push(accessor)-1
  }
  floats('POSITION',fig.position,3,17)
  // Store unit normals as signed normalized shorts and filter them on the sphere.
  // Keeping the 4th component as padding satisfies glTF alignment.
  const normals=new Float32Array(n*4)
  for(let i=0;i<remap.length;i++)if(remap[i]<n){
    const v=remap[i]*4
    normals[v]=fig.normal[i*3]
    normals[v+1]=fig.normal[i*3+1]
    normals[v+2]=fig.normal[i*3+2]
    if(!normals[v]&&!normals[v+1]&&!normals[v+2])normals[v+1]=1
  }
  const oct=encoder.encodeFilterOct(normals,n,8,12)
  attributes.NORMAL=accessors.push({bufferView:stream(oct,n,8,'ATTRIBUTES','OCTAHEDRAL'),type:'VEC3',componentType:5122,count:n,normalized:true})-1
  floats('COLOR_0',fig.color.map(v=>Math.max(0,Math.min(1,v))),3,16)
  floats('_FINISH',fig.finish,3,14)
  floats('_LIDS',fig.lids,3,14)
  if(fig.slot)floats('_SLOT',fig.slot,1)
  const joints=new Uint8Array(n*4)
  for(let i=0;i<remap.length;i++)if(remap[i]<n)for(let k=0;k<4;k++){
    if(fig.joints[i*4+k]>255)throw Error('Joint index exceeds 255')
    joints[remap[i]*4+k]=fig.joints[i*4+k]
  }
  attributes.JOINTS_0=accessors.push({bufferView:stream(joints,n,4,'ATTRIBUTES'),type:'VEC4',count:n,componentType:5121})-1
  floats('WEIGHTS_0',fig.weights,4)
  const narrow=n<=65535
  function triangles(list){
    const bytes=new Uint8Array(narrow ? Uint16Array.from(list).buffer : list.buffer)
    return accessors.push({bufferView:stream(bytes,list.length,narrow?2:4,'TRIANGLES'),type:'SCALAR',componentType:narrow?5123:5125,count:list.length})-1
  }
  // Only the clear visor needs blending. Keep the skin, eyes and suit opaque.
  // The negative glow marker survives a dress round trip in _FINISH.
  const visor=new Set()
  for(let i=0;i<remap.length;i++)if(Math.abs(fig.finish[i*3+2]+.07)<.0001)visor.add(remap[i])
  let index
  if(visor.size){
    const opaque=[], glass=[]
    for(let i=0;i<indices.length;i+=3){
      const group=visor.has(indices[i])?glass:opaque
      group.push(indices[i],indices[i+1],indices[i+2])
    }
    index=triangles(Uint32Array.from(opaque))
    json.materials.push({name:'Visor',alphaMode:'BLEND',pbrMetallicRoughness:{baseColorFactor:[1,1,1,.07],metallicFactor:0,roughnessFactor:.13}})
    json.meshes[0].primitives.push({attributes,indices:triangles(Uint32Array.from(glass)),material:json.materials.length-1,mode:4})
  }else index=triangles(indices)
  const matrices=views.push({buffer:0,byteOffset:append(inverse),byteLength:inverse.length})-1
  json.skins[0].inverseBindMatrices=accessors.push({type:'MAT4',componentType:5126,count:json.skins[0].joints.length,bufferView:matrices})-1
  const primitive=json.meshes[0].primitives[0]
  delete primitive.extensions
  Object.assign(primitive,{attributes,indices:index})
  Object.assign(json,{accessors,bufferViews:views,extensionsUsed:[ext,'KHR_mesh_quantization'],extensionsRequired:[ext,'KHR_mesh_quantization'],
    buffers:[{byteLength:cursor},{byteLength:offset,extensions:{[ext]:{fallback:true}}}]})
  return textModel(json,Buffer.concat(chunks))
}
