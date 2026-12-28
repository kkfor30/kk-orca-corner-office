import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {cpSync,existsSync,mkdtempSync,readFileSync,writeFileSync,linkSync,renameSync,symlinkSync} from 'node:fs'
import {folder,wardrobe,readOutfits} from '../local/wardrobe.mjs'
import {clear} from '../local/inside.mjs'
import {skinGroups} from '../src/registry.mjs'
import {outfit} from '../src/identity.mjs'
import {instructions} from '../src/make-figure.mjs'

function studio(t){
  const home=mkdtempSync(join(tmpdir(),'corner-'))
  t.after(()=>clear(home))
  const pack=join(home,'makers')
  const source=resolve('casts/makers')
  const cast=JSON.parse(readFileSync(join(source,'cast.json'),'utf8'))
  cast.figures=cast.figures.slice(0,1)
  const [f]=cast.figures
  for(const file of [f.lead.file,f.lead.portrait,f.helper.file,f.helper.portrait,f.photo])cpSync(join(source,file),join(pack,file))
  writeFileSync(join(pack,'cast.json'),JSON.stringify(cast))
  const manifest=join(pack,'cast.json')
  return {home,pack,manifest,raw:JSON.parse(readFileSync(manifest,'utf8'))}
}

test('move-in installs approved bytes only, a new worker sees the same lead and helper',t=>{
  const {home,pack,raw}=studio(t)
  const extra='notes.txt'
  writeFileSync(join(pack,extra),'not part of the pack')
  const reader=wardrobe(home)
  assert.deepEqual(reader.list().models,[])
  assert.ok(!existsSync(folder(home)))
  const run=args=>spawnSync(process.execPath,args,{encoding:'utf8',windowsHide:true,env:{...process.env,HOME:home,USERPROFILE:home,CORNER_OFFICE_DIR:process.cwd()}})
  assert.equal(run(['-p',"require('node:os').homedir()"]).stdout.trim(),home)
  const install=()=>run(['skills/corner-office-figure/scripts/figure.mjs','move-in','--pack',pack])
  const first=install()
  assert.equal(first.status,0,first.stderr)
  assert.equal(install().status,1)
  assert.ok(!existsSync(join(folder(home),'makers',extra)))
  const {models,skipped,revision}=reader.list()
  assert.equal(skipped,0)
  assert.equal(reader.list({revision}),null)
  assert.deepEqual(wardrobe(home).list().models,models)
  const lead=skinGroups({models,skills:{}}).custom[0]
  assert.equal(lead.name,raw.figures[0].lead.name.zh)
  assert.equal(outfit({kind:'agent',owner:'p'},[{id:'p',kind:'bot',skin:lead.id}],models),lead.partner)
  const key=lead.file.slice(9)
  const buffers=[]
  let offset=0
  do{
    const part=reader.part({key,offset})
    buffers.push(Buffer.from(part.data,'base64'))
    offset=part.next
  }while(offset)
  assert.deepEqual(Buffer.concat(buffers),readFileSync(join(pack,raw.figures[0].lead.file)))
  for(const bad of [{key,offset:-1},{key,offset:0.2},{key:'../notes.txt',offset:0}])assert.equal(reader.part(bad),null)
})

test('one damaged, oversized or redirected file excludes its whole pack',t=>{
  const {home,pack,raw,manifest}=studio(t)
  const lead=raw.figures[0].lead
  const file=join(pack,lead.file)
  const original=readFileSync(file)
  const rejected=()=>assert.throws(()=>readOutfits(pack,'makers'))
  writeFileSync(manifest,'{')
  rejected()
  const changed=structuredClone(raw)
  changed.figures[0].lead.file='../outside.glb'
  writeFileSync(manifest,JSON.stringify(changed))
  rejected()
  writeFileSync(manifest,JSON.stringify(raw))
  const truncated=Buffer.from(original.subarray(0,original.length-4))
  truncated.writeUInt32LE(truncated.length,8)
  for(const bad of [truncated,Buffer.alloc(2000001),Buffer.from('not GLB'),original.subarray(0,original.length-4)]){
    writeFileSync(file,bad)
    rejected()
  }
  writeFileSync(file,original)
  const other=join(home,'elsewhere')
  renameSync(join(pack,'models'),other)
  symlinkSync(other,join(pack,'models'),'junction')
  rejected()
})

test('portrait cannot be a hard link or a renamed text file',t=>{
  const {home,pack,raw}=studio(t)
  const face=join(pack,raw.figures[0].lead.portrait)
  const data=readFileSync(face)
  writeFileSync(face,'<html>')
  assert.throws(()=>readOutfits(pack,'makers'))
  writeFileSync(face,data)
  linkSync(face,join(home,'face.webp'))
  assert.throws(()=>readOutfits(pack,'makers'))
})

test('both prompts include the Bot, source, approval checkpoint and local installation',()=>{
  for(const en of [false,true]){
    const words=instructions('https://github.com/example/repo','Ming','Snail','calm',en)
    for(const part of ['Ming','Snail','calm','https://github.com/example/repo','skills/corner-office-figure/SKILL.md','~/.corner-office/figures/',en?'Wait for my approval':'等我说满意'])assert.ok(words.includes(part))
  }
})
