// Node only. One physical glTF 2.0 buffer, either a GLB BIN chunk or an embedded data URI.
// This parser never follows a URI. Old packs can continue to use binary glTF.
const prefix='data:application/octet-stream;base64,'
export function parseModel(bytes) {
  let json, bin
  if (bytes.toString('ascii',0,4)==='glTF') {
    if(bytes.length<28 || bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length ||
        bytes.readUInt32LE(16)!==0x4e4f534a) throw Error('invalid GLB header')
    const end=20+bytes.readUInt32LE(12)
    if(end+8>bytes.length || bytes.readUInt32LE(end+4)!==0x004e4942 ||
        end+8+bytes.readUInt32LE(end)!==bytes.length) throw Error('invalid GLB binary chunk')
    json=JSON.parse(bytes.toString('utf8',20,end))
    bin=bytes.subarray(end+8)
  } else {
    json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
  }
  const buffer=json.buffers?.[0]
  if(json.asset?.version!=='2.0'||!Array.isArray(json.buffers)||![1,2].includes(json.buffers.length)||
      !Number.isSafeInteger(buffer?.byteLength)||buffer.byteLength<1)throw Error('expected one embedded glTF 2.0 buffer')
  const n=buffer.byteLength
  if(bin){
    if(buffer.uri!==undefined||bin.length<n||bin.length-n>3)throw Error('invalid GLB buffer length')
    bin=bin.subarray(0,n)
  } else {
    const uri=buffer.uri
    const header=/^data:application\/(?:octet-stream|gltf-buffer);base64,/.exec(uri)?.[0]
    if(!header || typeof uri!=='string')throw Error('expected an embedded glTF buffer')
    const data=uri.slice(header.length)
    if(data.length!==4*Math.ceil(n/3))throw Error('invalid glTF buffer length')
    bin=Buffer.from(data,'base64')
    if(bin.length!==n||bin.toString('base64')!==data)throw Error('invalid glTF base64')
  }
  const fallback=json.buffers[1]
  const ext='EXT_meshopt_compression'
  if(json.buffers.length===2&&(!fallback?.extensions?.[ext]?.fallback||fallback.uri!==undefined||
      !Number.isSafeInteger(fallback.byteLength)||fallback.byteLength<1||fallback.byteLength>16*1024*1024||
      !json.extensionsRequired?.includes(ext)))throw Error('invalid meshopt target')
  let expanded=0
  for(const view of json.bufferViews??[]){
    const at=view.byteOffset??0
    const stream=view.extensions?.[ext]
    if (view.buffer===1||stream) {
      if(!fallback||view.buffer!==1||stream?.buffer!==0||
          !Number.isSafeInteger(stream.byteOffset??0)||(stream.byteOffset??0)<0||
          !Number.isSafeInteger(stream.byteLength)||stream.byteLength<=0||(stream.byteOffset??0)+stream.byteLength>n||
          !Number.isSafeInteger(stream.count)||stream.count<1||!Number.isSafeInteger(stream.byteStride)||
          stream.byteStride<1||stream.byteStride>256||stream.count*stream.byteStride!==view.byteLength||
          !['TRIANGLES','ATTRIBUTES'].includes(stream.mode)||!['NONE','EXPONENTIAL','OCTAHEDRAL',undefined].includes(stream.filter)||
          (stream.filter==='OCTAHEDRAL'&&![4,8].includes(stream.byteStride))||
          (stream.mode==='TRIANGLES' ? ![2,4].includes(stream.byteStride)||stream.count%3 : stream.byteStride%4)||
          (expanded+=view.byteLength)>fallback.byteLength)throw Error('invalid meshopt stream')
    }
    if(![0,1].includes(view.buffer)||!Number.isSafeInteger(at)||at<0||!Number.isSafeInteger(view.byteLength)||
        view.byteLength<1||at+view.byteLength>json.buffers[view.buffer].byteLength)throw Error('invalid buffer view')
  }
  if((json.images??[]).some(i=>i.uri!==undefined&&!/^data:image\/(?:png|jpeg|webp);base64,/.test(i.uri)))
    throw Error('external glTF image')
  return {json,bin}
}
export function textModel(json,bin) {
  const buffers=[{...json.buffers[0],byteLength:bin.length,uri:prefix+bin.toString('base64')},...json.buffers.slice(1)]
  return Buffer.from(JSON.stringify({...json,buffers})+'\n')
}
