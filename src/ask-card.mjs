// Drafts live only as long as the open list. A page and its batch checkbox
// always reference the same entry, even when the host interleaves several bots.
export function draft(row) {
  return {row,choices:row.decisions?.map(()=>[]),notes:row.decisions?.map(()=>'')}
}

// Retain every character. A clock time or URL inside a label is not a heading.
export function optionParts(label) {
  if(label.length<16)return [label]
  const match=/^([^：:\n]{1,44}[：:])([^/][\s\S]*)$/u.exec(label)
  if(!match || /\d:$/.test(match[1])&&/^\d/.test(match[2]) || !match[2].trim())return [label]
  return [match[1],match[2]]
}
export const handled = entry => entry.done || entry.row.kind === 'sent'
export const actionable = entry => !handled(entry) && !entry.row.until && !entry.row.job

export function groupReviews(entries) {
  const groups = new Map()
  for (const entry of entries) {
    const {row} = entry
    if (!groups.has(row.person)) groups.set(row.person, {person:row.person,items:[],count:0,since:0})
    const group = groups.get(row.person)
    group.items.push(entry)
    if (handled(entry)) continue
    group.count += row.kind === 'private' ? row.count : 1
    if (row.since) {
      const stamp = Number(row.since) || Date.parse(row.since)
      if (stamp && (!group.since || stamp < group.since)) group.since = stamp
    }
  }
  return [...groups.values()]
}

export function firstReview(rows, who) {
  return rows.findIndex(entry => (!who||entry.row.person===who)&&actionable(entry))
}

// Advance in visual order. If the user started in the middle, wrap within
// this bot before crossing over to the next one. Skip snoozed and queued work.
export function nextReview(rows, current, who) {
  const groups = groupReviews(rows.filter(e=>!e.row.until&&(!who||e.row.person===who)))
  const start = groups.findIndex(g=>g.items.includes(rows[current]))
  if (start < 0) return firstReview(rows,who)
  const here = groups[start].items, at = here.indexOf(rows[current])
  for (let i=1; i<here.length; i++) {
    const entry = here[(at+i) % here.length]
    if (actionable(entry)) return rows.indexOf(entry)
  }
  for (let i=1; i<groups.length; i++) {
    const next = groups[(start+i) % groups.length].items.find(actionable)
    if (next) return rows.indexOf(next)
  }
  return -1
}

// Reserve space for the body, the nameplate and a little context around the desk.
const portraitScale = box => Math.min((box.right-box.left)/4, (box.bottom-box.top)/3.6)

// This is only called by the explicit locate control after the sheet is in place.
export function visibleOffice(dialog, w = innerWidth, h = innerHeight) {
  const {left, right, top, bottom} = dialog.getBoundingClientRect()
  const ceiling = w < 560 ? 52 : 60, floor = h - 54, gap = 16
  // A very long, thin strip has room for scenery but not for a face and nameplate.
  const boxes = [
    {left:gap, right:left-gap, top:ceiling, bottom:floor},
    {left:right+gap, right:w-gap, top:ceiling, bottom:floor},
    {left:gap, right:w-gap, top:ceiling, bottom:top-gap},
    {left:gap, right:w-gap, top:bottom+gap, bottom:floor},
  ]
  return boxes.reduce((best, box) => portraitScale(box) > portraitScale(best) ? box : best)
}

// Invert the orthographic projection at the centre of the unobstructed rectangle.
export function reviewFocus(area, w, h, scale, {yaw, pitch}, target) {
  const zoom = Math.min(8, Math.max(1.65, portraitScale(area)/scale))
  const dx = (w-area.left-area.right)/(2*scale*zoom)
  const dz = (h-area.top-area.bottom)/(2*scale*zoom*Math.sin(pitch)) - target.y/Math.tan(pitch)
  return {
    zoom,
    x: target.x + Math.cos(yaw)*dx + Math.sin(yaw)*dz,
    z: target.z + Math.cos(yaw)*dz - Math.sin(yaw)*dx,
  }
}
