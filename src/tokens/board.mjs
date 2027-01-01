export function handoffRows(rows, who, tr, ago) {
  const labels = {
    busy: tr('在忙', 'Working'),
    ask: tr('等确认', 'Needs review'),
    failed: tr('失败', 'Failed'),
    done: tr('已回来', 'Back'),
  }
  return rows
    .filter((r) => !who || r.owner === who)
    .map((r) => {
      const id = r.tone === 'done' || !r.model ? r.owner : r.id
      return {
        id,
        // Returned helpers share a destination. Preserve both the row and its action.
        key: JSON.stringify([r.owner, r.id, id]),
        owner: r.owner,
        ownerName: r.ownerName,
        badge: r.badge,
        color: r.color,
        model: r.model,
        name: r.name,
        tone: r.tone,
        text: [labels[r.tone], r.ownerName, r.at && ago(r.at)].filter(Boolean).join(' · '),
      }
    })
}

export function groupRows(rows, head, reading, refresh, tr, button, el, focus) {
  const toggle = button(
    tr('按主人', 'Group'),
    () => {
      reading.grouped = !reading.grouped
      refresh()
    },
    'group-helpers',
  )
  toggle.setAttribute('aria-pressed', String(!!reading.grouped))
  focus.track(toggle, 'group')
  head.insertBefore(toggle, head.lastChild)
  if (!reading.grouped) return rows
  const groups = new Map()
  for (const row of rows) {
    if (!groups.has(row.owner)) groups.set(row.owner, [])
    groups.get(row.owner).push(row)
  }
  return [...groups.values()].flatMap((group) => {
    const r = group[0]
    const header = el(
      'h3',
      (r.badge === r.ownerName ? r.ownerName : r.badge + ' · ' + r.ownerName) + '  ×' + group.length,
      'helper-owner',
    )
    header.style.borderColor = r.color
    return [header, ...group]
  })
}
