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

// This is only called by the explicit locate control after the sheet is in place.
export function visibleOffice(dialog) {
  const {left, top} = dialog.getBoundingClientRect()
  return !dialog.hasAttribute('data-bottom')
    ? {width:left, top:56, bottom:innerHeight}
    : {width:innerWidth, top:50, bottom:top}
}
