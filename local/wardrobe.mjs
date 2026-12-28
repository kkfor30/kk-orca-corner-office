// Only the trusted worker chooses this directory. No frame-supplied paths and no writes.
import {homedir} from 'node:os'
import {join} from 'node:path'
import {lstatSync,openSync,closeSync,fstatSync,readSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileInside} from './inside.mjs'
import {ID,review,tidy} from './casts.mjs'
import {figureChecks,picture} from './figure-quality.mjs'
import {LIMITS} from '../src/templates.mjs'

const digest=data=>createHash('sha256').update(data).digest('hex')
const invalid=()=>{throw Error('Invalid personal figure pack')}
const check=figureChecks((path,what)=>{throw Error(path+' '+what)})
export const folder=home=>join(home,'.corner-office','figures')
function directory(dir){
  if(!lstatSync(dir).isDirectory())invalid()
  return dir
}
function read(dir,path,max){
  const parts=path.split('/')
  let base=dir
  for(const part of parts.slice(0,-1))base=directory(join(base,part))
  const entry=lstatSync(join(dir,path))
  if(!entry.isFile()||entry.nlink!==1||!entry.size||entry.size>max)invalid()
  const fd=openSync(fileInside(dir,path),'r')
  try{
    const stat=fstatSync(fd)
    if(stat.dev!==entry.dev||stat.ino!==entry.ino||stat.size!==entry.size)invalid()
    const bytes=Buffer.alloc(stat.size)
    if(readSync(fd,bytes,0,bytes.length,0)!==bytes.length)invalid()
    return bytes
  }finally{closeSync(fd)}
}

// The installer validates exactly the same bytes as the reader. Do not copy
// the recipe, scripts, extra files or paths supplied by a panel.
export function readOutfits(dir,id){
  if(!ID.test(id))invalid()
  directory(dir)
  const files=new Map()
  let used=0
  function load(path,max){
    if(!files.has(path)){
      const data=read(dir,path,max)
      used+=data.length
      if(used>32*1024*1024)invalid()
      files.set(path,data)
    }
    return files.get(path)
  }
  const raw=JSON.parse(load('cast.json',256*1024).toString('utf8').replace(/^\uFEFF/,''))
  if(raw.id!==id||review(raw).length)invalid()
  const pack=tidy(raw)
  const models=[]
  function body(b,kind){
    const binary=load(b.file,LIMITS[kind].bytes.most)
    const face=load(b.portrait,LIMITS.portrait.bytes.most)
    check(b,kind,b.id,name=>files.get(name))
    const {rig,style,gait,height,color,emitter}=b
    const model={
      id:'custom-'+digest(id+'/'+b.id).slice(0,32), personal:true,
      name:b.name.zh??b.name,en:b.name.en??b.name,rig,style,gait,height,color,emitter,
      file:'personal:'+digest(binary),portrait:digest(face),
      junior:kind==='helper',sharedWalk:rig==='walker',collection:'custom',auto:false
    }
    models.push(model)
    return model
  }
  if(!pack.figures.length||pack.extras?.length)invalid()
  const partners=new Map()
  for(const f of pack.figures){
    const lead=body(f.lead,'lead')
    lead.motion=f.skill.motion
    if(f.helper){
      if(f.helper.height>f.lead.height*LIMITS.ratio)invalid()
      lead.partner=body(f.helper,'helper').id
      partners.set(f.helper.id,lead.partner)
    }else if(f.helperId)lead.partner=f.helperId
    if(f.photo){
      const {w,h}=picture(load(f.photo,2e6))
      if(!w||!h||w>2048||h>2048)invalid()
    }
  }
  for(const model of models)if(partners.has(model.partner)){
    model.partner=partners.get(model.partner)
    if(models.find(m=>m.id===model.partner).height>model.height*LIMITS.ratio)invalid()
  }
  return {models,files,size:used}
}

export function wardrobe(home=homedir()){
  let assets=new Map(),revision
  function list(input){
    const models=[],next=new Map()
    let skipped=0,total=0
    const root=folder(home)
    let tag=0
    try{
      directory(join(home,'.corner-office'))
      directory(root)
      tag=lstatSync(root).mtimeMs
      if(input?.revision===tag && revision===tag)return null
      for(const id of readdirSync(root).sort()){
        if(!ID.test(id))continue
        try{
          const pack=readOutfits(join(root,id),id)
          if(pack.size+total>48*1024*1024)invalid()
          total+=pack.size
          const wanted=new Set(pack.models.flatMap(m=>[m.file.slice(9),m.portrait]))
          for(const bytes of pack.files.values()){
            const key=digest(bytes)
            if(wanted.has(key))next.set(key,bytes)
          }
          models.push(...pack.models)
        }catch{skipped++}
      }
    }catch(error){if(error.code!=='ENOENT')skipped++}
    assets=next
    revision=tag
    return {models,skipped,revision}
  }
  function part({key,offset}={}){
    const bytes=assets.get(key)
    if(!bytes||!Number.isInteger(offset)||offset<0||offset>=bytes.length)return null
    const end=Math.min(bytes.length,offset+48*1024)
    return {data:bytes.toString('base64',offset,end),next:end===bytes.length?0:end}
  }
  return {list,part}
}
