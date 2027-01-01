// What the office knows about its owner's setup, and where everybody belongs.
// One copy per page: panel.mjs settles it before the first room is built.
import { tr } from './language.mjs'
export const house = {
  title: '', place: '办公室', owner:'你', wall: 'ORCA', language: 'auto', icon: '', desktop: '', fixedRoles: false, opening: '',
  computers: [{ name: 'local', label: '', floor: 0 }], members: [],
}
/** The two storeys, lower first. `id` is what a person's `host` is set to. */
const defaults = [
  { id: '1F', plate: '1F', short: '1F', zh: '一层', en: 'Floor 1' },
  { id: '2F', plate: '2F', short: '2F', zh: '二层', en: 'Floor 2' },
]
export const decks = [...defaults]
export const lower = () => decks[0].id
export const upper = () => decks[1].id
/** `{ [deck id]: n }` from a count per storey. */
export const zoned = (down, up) => ({ [lower()]: down, [upper()]: up })

export function settle(data) {
  decks.splice(0,2,...defaults)
  if (data && typeof data === 'object') Object.assign(house, data)
  const floors = [1,2].map(n=>house.computers.filter(c=>c.floor===n))
  const paired=house.computers.length===2 && floors.every(f=>f.length===1) &&
    !house.computers.some(c=>defaults.some(d=>d.id===c.name))
  floors.forEach((group,i)=>{
    if (!group.length) return
    const [c]=group, label=called(c.name), full=group.map(pc=>pc.deck||called(pc.name)).join(' · ')
    const short=([...label].length>8?[...label].slice(0,7).join('')+'…':label)+(group.length>1?' +'+(group.length-1):'')
    decks[i]={id:paired?c.name:defaults[i].id,plate:(i+1)+'F   '+short,short,
      zh:(i?'二':'一')+'层 · '+full,en:(i+1)+'F · '+full,full:group.map(pc=>pc.name==='local'?called(pc.name):pc.name).join(' · ')}
  })
  return house
}

export function applySeating(state){
  if(!state)return
  const computers=state.devices.filter(c=>c.enabled)
  settle({computers,mixedSeats:new Map(state.order),revision:state.revision,
    showSource:!state.split&&computers.length>1})
}
const plain = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase()
/** The name without the computer that was added to tell two namesakes apart. */
export function bare(p) {
  for (const c of house.computers)
    for (const end of [c.name, c.label])
      if (end && p.name.toLowerCase().endsWith(' ' + end.toLowerCase())) return p.name.slice(0, -end.length - 1)
  return p.name
}
/** The figure named for somebody in the settings, or ''. */
export function named(p) {
  if (p.kind !== 'bot') return ''
  const name = plain(bare(p)), full = plain(p.name), at = p.computer ?? p.host
  const hit = house.members.filter((m) => m.id ? m.id === (p.sourceId ?? p.id) : plain(m.bot) === name || plain(m.bot) === full)
  return (hit.find((m) => m.computer === at) ?? hit.find((m) => !m.computer))?.figure ?? ''
}
/** A computer's short name for a sentence. */
export const called = (name) => house.computers.find((c) => c.name === name)?.label || (name === 'local' ? tr('本机','This PC') : name)
export function envWarning(snapshot, missing) {
  const names = snapshot.unpaired?.filter(c=>missing.includes(c.name)).map(c=>c.name+' (env: '+c.env+')')
  if (!names?.length) return ''
  return tr('Orca 未配对 '+names.join('、')+'，请核对 tide.config.json', 'Not paired in Orca: '+names.join(', ')+'. Check tide.config.json.')
}

export const shorten = (text) => {
  for (const c of house.computers) if (c.label && c.label !== c.name && text.endsWith(' ' + c.name)) return text.slice(0, -c.name.length) + c.label
  return text
}
