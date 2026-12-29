import { decks, house } from './house.mjs'

// A successfully read empty roster is different from an empty search or a lost computer.
export function vacant(data, setup = house) {
  return setup.welcome === true && Array.isArray(data?.people) && !data.people.length &&
    !data.unavailable && !data.partial && !data.lost?.length && !data.unknownHosts?.length
}

// Already dressed and seated. Never enter the saved figure or address allocation.
export function visitors(models, tr) {
  const available = models.filter(m => m.auto && ['wild', 'makers', 'buddies'].includes(m.pack))
  const tasks = ['read', 'code', '', 'plan', '', 'art', 'search', '']
  return available.slice(0, tasks.length).map((m, i) => {
    const deck = decks[i % 2]
    return {
      id: 'preview-' + i, kind: 'bot', name: tr(m.name, m.en || m.name),
      skin: m.id, host: deck.id, computer: house.computers.find(c => c.floor === i % 2 + 1)?.name || house.computers[0].name,
      busy: !!tasks[i], task: tasks[i], asks: 0, canOpen: false, preview: true,
    }
  })
}

// Only the view changes. The live snapshot and the subscription stay attached while watching.
export function welcome(tr, redraw, slot) {
  const card = document.createElement('section'), heading = document.createElement('h2')
  const text = document.createElement('p'), start = document.createElement('button')
  card.className = 'welcome'
  card.hidden = true
  card.append(heading, text, start)
  const bar = document.createElement('dialog'), label = document.createElement('strong')
  const exit = document.createElement('button')
  bar.className = 'demo-bar'
  label.id = 'demo-label'
  bar.setAttribute('aria-labelledby', label.id)
  bar.append(label, exit)
  document.body.append(bar)
  if (slot) slot.before(card)
  else document.body.append(card)
  const leave = () => {
    if (!bar.open) return
    bar.close()
    redraw()
    if (!card.hidden) start.focus({preventScroll:true})
  }
  exit.onclick = leave
  bar.oncancel = e => { e.preventDefault(); leave() }
  if (slot) addEventListener('keydown', e => { if (e.key === 'Escape') leave() })
  start.onclick = () => {
    if (card.hidden) return
    // The 3D scene has many shortcuts and hotspots. Modal presentation makes all
    // of them inert. The list keeps scrolling and allows local filtering.
    if (slot) bar.show()
    else bar.showModal()
    redraw()
    exit.focus({preventScroll:true})
  }
  return {
    get active() { return bar.open },
    get empty() { return !card.hidden },
    roster(data, models) {
      const offer = vacant(data)
      if (!offer && bar.open) bar.close()
      card.hidden = !offer || bar.open
      document.body.classList.toggle('welcoming', !card.hidden)
      document.body.classList.toggle('watching-demo', bar.open)
      if (!offer) return data.people
      const sample = visitors(models, tr)
      heading.textContent = tr('还没有成员', 'No members yet')
      text.textContent = tr('在 Orca 里点「新建 Bot」即可加入。', 'Choose “New Bot” in Orca to get started.')
      start.textContent = tr('看看热闹的样子', 'See a busy office')
      start.hidden = !sample.length
      label.textContent = tr('演示', 'Demo')
      exit.textContent = tr('退出演示', 'Exit demo')
      return bar.open ? sample : data.people
    },
  }
}
