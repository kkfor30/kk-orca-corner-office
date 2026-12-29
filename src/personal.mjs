// The frame can request only validated, content-addressed bytes from the worker.
// Model data is read on first wear. Simple view needs only the portraits.
const request=(name,input)=>window.cornerDemo.plugin.request('office.'+name,input)
const photos=new Map()
async function bytes(key){
  const parts=[]
  let offset=0
  do{
    const part=await request('figurePart',{key,offset})
    if(!part)throw Error('Figure no longer available')
    parts.push(Uint8Array.from(atob(part.data),c=>c.charCodeAt(0)))
    offset=part.next
  }while(offset)
  return parts
}
export const personalModel=async file=>new Blob(await bytes(file.slice(9))).arrayBuffer()
export const portraitURL=m=>m.personal?photos.get(m.portrait):'../'+m.portrait
export function collection(manifest){
  let stamp=JSON.stringify([[],0]),pending,revision
  async function load(watch){
    const result=await request('outfits',watch?{revision}:undefined)
    if(!result)return false
    const key=JSON.stringify([result.models,result.skipped])
    if(stamp===key){
      revision=result.revision
      return false
    }
    const used=new Set()
    for(const m of result.models){
      used.add(m.portrait)
      if(photos.has(m.portrait))continue
      const data=await bytes(m.portrait)
      const type=data[0][0]===137?'image/png':'image/webp'
      photos.set(m.portrait,URL.createObjectURL(new Blob(data,{type})))
    }
    for(const [key,url] of photos)if(!used.has(key)){
      URL.revokeObjectURL(url)
      photos.delete(key)
    }
    manifest.models=manifest.models.filter(m=>!m.personal).concat(result.models)
    manifest.skipped=result.skipped
    revision=result.revision
    stamp=key
    return true
  }
  return (watch=false)=>pending??=load(watch).finally(()=>{pending=null})
}
