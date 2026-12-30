// Floor plan, desk allocation and walking routes. Pure data, no rendering.
import { lower as lowerDeck, upper as upperDeck } from './house.mjs'
export const floorY = 0.122
/** How far the sun's shadow camera sees, from near to far. */
export const SHADOW_DEPTH = 94.5
export const DESK = 0.86
export const SEAT = 0.37
const PX = 6.2,
  TILT = 0.33
/** Height of the upper floor, depth of the bar tucked under it, and the stair run. */
export const RISE = 4.2
export const TOP = RISE + 4
export const ALCOVE = 2.5
export const RUN = 5.2
const turn = (x, z, yaw, dx, dz) => [
  x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
  z - dx * Math.sin(yaw) + dz * Math.cos(yaw),
]

/**
 * A cut-away loft: desks, long table and lounge downstairs, a gallery upstairs,
 * one staircase between them. Narrow panels get the same house in portrait.
 */
export function floorPlan(people, narrow = false, harbor = false, zones = null, focused = false, square = false) {
  if (harbor && zones) return bayPlan(zones, narrow, focused, square)
  // Slight chevrons keep the screens, keys and hands together and reveal both faces.
  const tilt = harbor ? TILT : 0
  const spacing = harbor ? PX + .52 : PX
  // Islands of two, face to face, with an aisle on every side.
  let pairs = Math.max(4, Math.ceil(people / 2))
  let cols = 2,
    upCols = 2,
    width = 14.4 + (spacing - PX) * 2,
    lower = pairs - Math.min(pairs - 1, 2 * Math.ceil((pairs - 1) / 4))
  if (zones) {
    // In overview leave a spare place on each deck so a new helper need not move a whole row.
    const capacity = n => n===0 ? 0 : Math.ceil((n+(focused?0:1))/2)
    lower=capacity(zones[lowerDeck()])
    const top=capacity(zones[upperDeck()])
    pairs=lower+top
    if(!narrow){
      cols=Math.max(2,Math.ceil(lower/2))
      upCols=Math.max(2,Math.min(top,Math.max(cols+1,Math.ceil(top/2))))
      width=.8 + Math.max(cols*spacing+15,upCols*spacing+4.8)
    }
  } else if (!narrow) {
    // Balance width against depth, so the house fills a landscape window.
    let best = Infinity
    for (let c = 1; c <= 6; c++)
      for (let u = 2; u <= 7; u++) {
        const down = Math.min(pairs - 1, c * 2),
          wide = 0.8 + Math.max(c * spacing + 15, u * spacing + 4.8)
        const score = Math.max(wide / 1.75, Math.ceil((pairs - down) / u) * 4.6 + 17.5) + wide * 0.05
        if (score < best) [best, cols, upCols, width, lower] = [score, c, u, wide, down]
      }
  }
  const upper = pairs - lower
  if(narrow && focused){
    if(upper<=4)upCols=1
    if(lower<=4)cols=1
  }
  const upRows = Math.max(1, Math.ceil(upper / upCols))
  const PZ = (narrow ? 4 : 4.6) + (harbor ? .44 : 0)
  const deep = upRows * PZ + 1.9,
    rows = narrow ? Math.ceil((lower - 1) / cols) : 2
  const open = narrow ? 6.2 + rows * PZ + 7.6 : 1.4 + rows*PZ
  const depth = deep + open
  const X = -width / 2,
    Z = -depth / 2,
    edge = Z + deep
  const pod = [],
    desks = [],
    blocks = [[], []]
  const island = (x, z, floor) => {
    pod.push({ x, z, floor })
    blocks[floor].push([x - 1.25, z - 1, x + 1.25, z + 1])
    for (const side of [-1, 1])
      desks.push({
        kind: 'desk',
        host: zones ? (floor ? upperDeck() : lowerDeck()) : '',
        floor,
        x: x + side * (harbor ? 1.78 : 1.6),
        z: z - 0.1 - 0.86 * Math.sin(tilt),
        yaw: -side * (Math.PI / 2 - tilt),
        out: side * (2.45 - tilt),
      })
  }
  const stairs = {
    x: narrow ? X + width - 3 : X + 0.5 + cols * spacing + 1.5,
    top: edge,
    foot: edge + RUN,
  }
  blocks[0].push([stairs.x - 1.2, edge - 0.6, stairs.x + 1.2, edge + RUN])
  if (narrow) {
    if(lower) island(X + 0.6 + spacing / 2, edge + 3.7, 0)
    for (let i = 1; i < lower; i++)
      island(X + 0.6 + spacing * (((i - 1) % cols) + 0.5), edge + 6.2 + PZ * (Math.floor((i - 1) / cols) + 0.5), 0)
  } else
    for (let i = 0; i < lower; i++)
      island(X + 0.5 + spacing * ((i % cols) + 0.5), edge + 1.2 + PZ * (Math.floor(i / cols) + 0.5), 0)
  for (let i = 0; i < upper; i++)
    island(X + 0.5 + spacing * ((i % upCols) + 0.5), Z + 0.7 + PZ * (Math.floor(i / upCols) + 0.5), 1)

  const table = narrow
    ? { x: X + 4, z: Z + depth - 4.1, length: 5.8 }
    : { x: stairs.x + 5.1, z: edge + 6, length: 5.8 }
  blocks[0].push([table.x - 0.95, table.z - 2.9, table.x + 0.95, table.z + 2.9])
  const meeting = []
  // The lead takes the far corner, so nobody smaller is hidden behind it.
  for (const [side, row] of [
    [-1, -1],
    [-1, 0],
    [1, 0],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    meeting.push({
      kind: 'table',
      floor: 0,
      x: table.x + side * 1.32,
      z: table.z + row * 1.9,
      yaw: (-side * Math.PI) / 2,
      out: (side * (row || 1) > 0 ? 1 : -1) * 2.45,
    })
  const lounges = [
    narrow
      ? { x: X + width - 3.2, z: Z + depth - 4, floor: 0 }
      : { x: X + width - 3.1, z: edge + 4.7, floor: 0 },
  ]
  if (!narrow) lounges.push({ x: X + width - 2.8, z: Z + 2, floor: 1 })
  const sofa = []
  for (const { x, z, floor } of lounges) {
    blocks[floor].push([x - 2, z - 1.45, x + 2, z + 0.1], [x - 0.8, z + 1.3, x + 0.8, z + 1.95])
    for (const d of [-1, 1])
      sofa.push({ kind: 'sofa', floor, x: x + d * 0.78, z: z - 0.35, yaw: 0, out: 0 })
  }
  const kitchen = { x: X + (narrow ? 3.7 : 5), z: edge - ALCOVE + 1.05 }
  const coffee = [-1.5, 0.75, 2.2].map((d, i) => ({
    kind: 'coffee',
    floor: 0,
    x: kitchen.x + d,
    z: edge + 0.35,
    yaw: [1.25, -0.95, -1.15][i],
  }))
  // The corner kept free for whatever the season brings.
  const festive = narrow ? { x: X + 8.2, z: Z + depth - 1.35 } : { x: stairs.x, z: edge + 8.7 }
  blocks[0].push([festive.x - 0.85, festive.z - 0.85, festive.x + 0.85, festive.z + 0.85])
  // Places to do nothing in particular.
  const arcade = {
    kind: 'arcade',
    floor: 0,
    x: narrow ? X + 6.9 : stairs.x + 8.3,
    z: edge - 0.5,
    yaw: Math.PI,
  }
  const turntable = { x: narrow ? X + 8.8 : stairs.x + 6 }
  // Low storage fills the wall on both sides of the stairs.
  const gap = [kitchen.x + 2.4, stairs.x - 1.6]
  const storage = [stairs.x + 3.2]
  if (gap[1] - gap[0] > 2.6) storage.push((gap[0] + gap[1]) / 2)
  const views = [
    { kind: 'window', floor: 1, x: X + 0.5 + PX, z: Z + 1.25, yaw: Math.PI - 0.5 },
    { kind: 'window', floor: 1, x: X + width - (narrow ? 3.2 : 7), z: Z + 1.25, yaw: Math.PI + 0.45 },
    { kind: 'rail', floor: 1, x: X + (narrow ? 3 : 5), z: edge - 0.8, yaw: 0.25 },
    { kind: 'rail', floor: 1, x: X + (narrow ? 7.5 : width - 9), z: edge - 0.8, yaw: -0.2 },
  ]
  // Downstairs ends at the bar wall. Upstairs ends at the railing.
  blocks[0].push([X, Z, X + width, edge - ALCOVE + 1.8])
  blocks[1].push(
    [X, edge - 0.1, X + width, Z + depth],
    [-1.8, Z, 1.8, Z + 1.05],
    [X, edge - 1.4, X + 1.3, edge],
  )
  blocks[0].push(
    [X, Z + depth - 1.4, X + 1.4, Z + depth],
    [X + width - 1.3, Z + depth - 1.4, X + width, Z + depth],
  )
  for (const s of [...desks, ...meeting])
    blocks[s.floor].push([s.x - 0.42, s.z - 0.42, s.x + 0.42, s.z + 0.42])
  for (const s of [...desks, ...meeting, ...sofa, ...coffee, ...views, arcade]) s.y = s.floor * RISE
  return {
    narrow,
    harbor,
    focused,
    zoned:!!zones,
    lower,
    upper,
    plot: narrow ? { side: 1.5, front: 3.6, back: 2.6 } : { side: 3.3, front: 4.3, back: 3 },
    width,
    depth,
    edge,
    pairs,
    pod,
    desks,
    meeting,
    table,
    lounges,
    sofa,
    kitchen,
    coffee,
    arcade,
    festive,
    turntable,
    storage,
    views,
    stairs,
    blocks,
    door: { kind: 'door', floor: 0, y: 0, x: X + width - (narrow ? 0.9 : 2.4), z: edge + 0.3, yaw: 0 },
  }
}

/**
 * The bay studio. Upstairs: grouped desks, a review bay with the
 * big screen, and a hand-off counter where the lift arrives. Downstairs:
 * command and discussion on one side of the lift, coffee and sofas on the other.
 */
function bayPlan(zones, narrow, focused, square) {
  const compact = narrow || square
  const S = PX + 0.52,
    PZ = (compact ? 4 : 4.6) + 0.44
  // One spare place on each deck in use, so a new helper never moves the house.
  const capacity = (n) => (n ? Math.ceil((n + 1) / 2) : 0)
  const lower = zones.lower ?? capacity(zones[lowerDeck()]),
    upper = zones.upper ?? capacity(zones[upperDeck()])
  const pod = [],
    desks = [],
    blocks = [[], []]
  const island = (x, z, floor) => {
    pod.push({ x, z, floor })
    blocks[floor].push([x - 1.25, z - 1, x + 1.25, z + 1])
    for (const side of [-1, 1])
      desks.push({
        kind: 'desk',
        host: floor ? upperDeck() : lowerDeck(),
        floor,
        x: x + side * 1.78,
        z: z - 0.1 - 0.86 * Math.sin(TILT),
        yaw: -side * (Math.PI / 2 - TILT),
        out: side * (2.45 - TILT),
      })
  }
  const block = (floor, x, z, w, d) => blocks[floor].push([x - w / 2, z - d / 2, x + w / 2, z + d / 2])

  // ---- Measure ------------------------------------------------------------
  let width, deep, open, X, Z, edge
  let downCols = 1,
    upCols = 2
  const odd = upper % 2
  const rowsUp = Math.ceil(upper / 2)
  // Narrow: both screens stand where nothing is in front of them. Upstairs that is the
  // first place by the windows, downstairs the foot of the lift, with the chart table below.
  const rows = Math.ceil((upper + 1) / 2),
    beside = Math.min(2, lower)
  const fullRows = square && lower > 5
  if (square) {
    // Three bays. The first by the windows is the cinema, the last by the lift
    // is the dispatch counter. Leave a landing if the last desk fills the row.
    width = 3 * S + 2
    deep = Math.max(13.85, Math.ceil((upper + 1) / 3) * PZ + (upper % 3 === 2 ? 3.65 : 2))
    open = 15.5 + Math.max(0, Math.ceil((lower - 6) / 3)) * PZ
  } else if (narrow) {
    width = 2 * S + 2
    deep = rows * PZ + (odd ? 3.2 : 2)
    open = 16.2 + Math.ceil((lower - beside) / 2) * PZ
  } else {
    downCols = Math.max(1, Math.ceil((lower - 1) / 2))
    upCols = Math.max(1, rowsUp)
    width = Math.max((downCols + 1) * S + 13.7, upCols * S + 7.9)
    deep = 2 * PZ + 1.9
    open = 1.4 + 2 * PZ
  }
  const depth = deep + open
  X = -width / 2
  Z = -depth / 2
  edge = Z + deep
  const R = X + width,
    F = Z + depth
  const stairs = { x: compact ? R - 3 : X + 0.5 + (downCols + 1) * S + 1.5, top: edge, foot: edge + RUN }
  blocks[0].push([stairs.x - 1.2, edge - 0.6, stairs.x + 1.2, edge + RUN])

  // ---- Upstairs -------------------------------------------------------------
  let review, handoff
  if (square) {
    const slot = (i) => [S * (i % 3 - 1), Z + 0.8 + PZ * (Math.floor(i / 3) + 0.5)]
    for (let i = 0; i < upper; i++) island(...slot(i + 1), 1)
    review = { x: -S, z: Z + 1.14 }
    handoff = upper % 3 === 2 ? { x: 0, z: edge - 1.25 }
      : { x: slot(upper + 1)[0], z: edge - 3.3 }
  } else if (narrow) {
    const slot = (i) => [X + 0.6 + S * ((i % 2) + 0.5), Z + 0.8 + PZ * (Math.floor(i / 2) + 0.5)]
    for (let i = 0; i < upper; i++) island(...slot(i + 1), 1)
    review = { x: X + 3.05, z: Z + 1.2 }
    const [hx, hz] = slot(upper + 1)
    handoff = odd ? { x: X + 7.9, z: edge - 1.7 } : { x: hx - 0.4, z: hz + 0.5 }
  } else {
    // Columns fill from the left. An odd island leaves the place by the lift to the counter.
    for (let i = 0; i < upper; i++)
      island(X + 0.5 + S * (Math.floor(i / 2) + 0.5), Z + 0.7 + PZ * ((i % 2) + 0.5), 1)
    const free = X + 0.5 + Math.max(upCols, 2) * S
    review = { x: (free + R) / 2 + 0.1, z: Z + 1.5 }
    handoff = odd && upper > 1 ? { x: free - S / 2, z: Z + 0.9 + PZ * 1.5 } : { x: review.x, z: Z + 8.7 }
  }
  Object.assign(review, { floor: 1, w: narrow ? 3.7 : 4.7 })
  block(1, review.x, review.z, review.w + 0.3, 0.7)
  Object.assign(handoff, { floor: 1 })
  block(1, handoff.x, handoff.z, 3.7, 1.15)
  const watch = narrow ? 1.95 : 2.35
  const viewing = [-1, 1].map((d) => ({
    kind: 'sofa',
    scene: 'review',
    floor: 1,
    x: review.x + d * watch,
    z: review.z + (narrow ? 1.9 : 2.15),
    yaw: -d * 2.25,
    out: 0,
  }))
  for (const s of viewing) block(1, s.x, s.z, 0.96, 0.96)
  const receiving = [-0.95, 0.95].map((d) => ({
    kind: 'handoff',
    floor: 1,
    x: handoff.x + d,
    z: handoff.z - 1.02,
    yaw: -d * 0.4,
  }))

  // ---- Downstairs -----------------------------------------------------------
  let table, board, lounge, festive
  if (fullRows) {
    // At six islands move the chart table back against the west wall. This
    // opens the whole front for three pairs abreast without a fourth row.
    for (let i = 0; i < lower; i++)
      island(S * (i % 3 - 1), edge + 8.55 + Math.floor(i / 3) * PZ, 0)
    table = { x: -S, z: edge + 3.64, length: 5.8 }
    board = { x: -S, z: edge - 1.15 }
    lounge = { x: 0, z: edge + 3.67, floor: 0 }
    festive = { x: 4.09, z: edge + 4.5 }
  } else if (square) {
    // Keep the right bay free for the lift and chart table.
    for (let i = 0; i < lower; i++) {
      if (i === 4) island(0, edge + 3.65, 0)
      else {
        const middle = i % 2 === 1
        const start = middle && lower < 5 ? 6.35 : 7.94
        island(middle ? 0.68 : -6.48, edge + start + Math.floor(i / 2) * 4.68, 0)
      }
    }
    table = { x: 7.28, z: edge + 11.65, length: 5.8 }
    board = { x: 7.28, z: edge + 7.35 }
    lounge = { x: -S, z: edge + 3.5, floor: 0 }
    festive = { x: 3.86, z: edge + 3.3 }
  } else if (narrow) {
    for (let i = 0; i < beside; i++) island(X + 0.6 + S * 0.5, edge + 6.2 + PZ * (i + 0.5), 0)
    for (let i = beside; i < lower; i++)
      island(X + 0.6 + S * ((i % 2) + 0.5), edge + 15.7 + PZ * (Math.floor((i - 2) / 2) + 0.4), 0)
    table = { x: R - 3.9, z: edge + 12.3, length: 5.8 }
    // Far enough from the lift that whoever steps off is seen over the top of it.
    board = { x: table.x, z: edge + 8.2 }
    lounge = { x: X + 3.6, z: edge + 3.7, floor: 0 }
    festive = { x: X + 8.3, z: edge + 4.1 }
  } else {
    const command = X + 0.5 + (downCols + 0.5) * S
    for (let i = 0; i < lower; i++)
      if (i < downCols * 2) island(X + 0.5 + S * (Math.floor(i / 2) + 0.5), edge + 1.2 + PZ * ((i % 2) + 0.5), 0)
      else island(stairs.x + 0.3, F - 1.85, 0) // across the foot of the lift, clear of the chart table
    table = { x: command, z: edge + 4.9, length: 5.8 }
    board = { x: command, z: edge - 1.15 }
    lounge = { x: (stairs.x + R) / 2 + 0.6, z: edge + 5.6, floor: 0 }
    festive = { x: R - 2.1, z: edge + 9 }
  }
  Object.assign(board, { floor: 0, w: narrow ? 3.7 : 4.3 })
  block(0, board.x, board.z, board.w + 0.3, 0.6)
  blocks[0].push([table.x - 0.95, table.z - 2.9, table.x + 0.95, table.z + 2.9])
  blocks[0].push([festive.x - 0.85, festive.z - 0.85, festive.x + 0.85, festive.z + 0.85])
  const meeting = []
  // The lead takes the far corner, so nobody smaller is hidden behind it.
  for (const [side, row] of [
    [-1, -1],
    [-1, 0],
    [1, 0],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    meeting.push({
      kind: 'table',
      floor: 0,
      x: table.x + side * 1.32,
      z: table.z + row * 1.9,
      yaw: (-side * Math.PI) / 2,
      out: (side * (row || 1) > 0 ? 1 : -1) * 2.45,
    })
  const briefing = [-1, 1].map((d) => ({
    kind: 'board',
    floor: 0,
    x: board.x + d * (narrow ? 2.4 : 2.75),
    z: board.z + 0.95,
    yaw: -d * 2.25,
  }))
  const lounges = [lounge]
  blocks[0].push(
    [lounge.x - 2, lounge.z - 1.45, lounge.x + 2, lounge.z + 0.1],
    [lounge.x - 0.8, lounge.z + 1.3, lounge.x + 0.8, lounge.z + 1.95],
  )
  const sofa = [-1, 1].map((d) => ({
    kind: 'sofa',
    floor: 0,
    x: lounge.x + d * 0.78,
    z: lounge.z - 0.35,
    yaw: 0,
    out: 0,
  }))
  const kitchen = { x: fullRows ? -0.8 : compact ? X + 3.7 : stairs.x + 4.05, z: edge - ALCOVE + 1.05 }
  const coffee = [-1.5, 0.75, 2.2].map((d, i) => ({
    kind: 'coffee',
    floor: 0,
    x: kitchen.x + d,
    z: edge + 0.35,
    yaw: [1.25, -0.95, -1.15][i],
  }))
  const turntable = { x: square ? 2.95 : narrow ? X + 8.8 : stairs.x + 7.6 }
  const arcade = {
    kind: 'arcade',
    floor: 0,
    x: fullRows ? 5.1 : square ? -1.5 : narrow ? X + 6.9 : stairs.x + 9.4,
    z: edge - 0.5,
    yaw: Math.PI,
  }
  const rail = (x, yaw) => ({ kind: 'rail', floor: 1, x, z: edge - 0.8, yaw })
  const window = (x, yaw) => ({ kind: 'window', floor: 1, x, z: Z + (narrow ? 1.55 : 1.25), yaw: Math.PI + yaw })
  const views = narrow
    ? [window(R - 1.2, 0.45), rail(X + 2.6, 0.25), rail(X + 4.4, -0.2)]
    : [window(X + 0.5 + S, -0.5), rail(X + 5, 0.25), rail(R - 5, -0.2)]

  // Downstairs ends at the bar wall. Upstairs ends at the railing.
  blocks[0].push([X, Z, R, edge - ALCOVE + 1.05])
  block(0, kitchen.x, kitchen.z, 4.7, 1.5)
  block(0, turntable.x, edge - ALCOVE + 0.6, 2, 1.3)
  block(0, arcade.x, edge - ALCOVE + 0.75, 1.2, 1.5)
  blocks[1].push(
    [X, edge - 0.1, R, F],
    [-1.8, Z, 1.8, Z + 1.05],
    [X, edge - 1.4, X + 1.3, edge],
    [R - 1.2, edge - 1.4, R, edge],
  )
  blocks[0].push([X, F - 1.4, X + 1.4, F], [R - 1.3, F - 1.4, R, F])
  for (const s of [...desks, ...meeting])
    blocks[s.floor].push([s.x - 0.42, s.z - 0.42, s.x + 0.42, s.z + 0.42])
  const studio = { review, handoff, board, viewing, receiving, briefing }
  for (const s of [...desks, ...meeting, ...sofa, ...coffee, ...views, ...viewing, ...receiving, ...briefing, arcade])
    s.y = s.floor * RISE
  return {
    narrow,
    square,
    harbor: true,
    focused,
    zoned: true,
    studio,
    lower,
    upper,
    plot: square ? { side: 2.85, front: 3.6, back: 3 } :
      narrow ? { side: 1.5, front: 3.6, back: 2.6 } : { side: 3.3, front: 4.3, back: 3 },
    width,
    depth,
    edge,
    pairs: lower + upper,
    pod,
    desks,
    meeting,
    table,
    lounges,
    sofa,
    kitchen,
    coffee,
    arcade,
    festive,
    turntable,
    storage: compact ? [] : [X + 5.5],
    views,
    stairs,
    blocks,
    door: { kind: 'door', floor: 0, y: 0, x: compact ? R - 0.9 : X + 2.2, z: edge + 0.3, yaw: 0 },
  }
}

// Keep the worktop, screen and aisle fixed. The wider seated rigs need more
// room for their front paws or the lens under their hull.
export function fitChair(seat, model, turn = 0) {
  let gap = 0
  if (model && seat.kind === 'table') {
    // At the chart table people turn to face one another. Pull the chair
    // farther out during entry and exit so backpacks clear the curved edge.
    const { gait } = model
    const room = gait === 'crawl' ? .92 : gait === 'walk' || gait === 'wings' ? .69
      : gait === 'swim' ? .48 : gait === 'glide' || gait === 'scuttle' ? .61 : .55
    gap = room + (.94 - room) * Math.min(1, Math.abs(turn) / 1.35)
  } else if (model) {
    gap = model.rig === 'buddy' ? (model.gait === 'glide' ? .4 : .24)
      : model.gait === 'crawl' ? .64
      : model.rig === 'animal' && ['walk', 'wings', 'swim'].includes(model.gait) ? .43 : .11
  }
  const x = seat.x - gap * Math.sin(seat.yaw), z = seat.z - gap * Math.cos(seat.yaw)
  if (seat.chairX === x && seat.chairZ === z) return false
  seat.chairX = x
  seat.chairZ = z
  return true
}

/** Where a person stands right after leaving a chair, and which way they face. */
export function exitOf(seat) {
  if (seat.out === undefined) return { ...seat }
  const yaw = seat.yaw + seat.out
  const [x, z] = turn(seat.x, seat.z, yaw, 0, 0.95)
  return { x, z, yaw, floor: seat.floor, y: seat.y }
}

/** Where a second person stands to share the screen: beside the far end of the desk, so both faces stay in view. */
export function shoulderOf(seat) {
  const side = Math.sign(seat.yaw)
  const [x, z] = turn(seat.x, seat.z, seat.yaw, side * 1.42, 0.62)
  const [sx, sz] = turn(seat.x, seat.z, seat.yaw, 0, 1.06)
  return { kind: 'pair', floor: seat.floor, y: seat.y, x, z, yaw: Math.atan2(sx - x, sz - z) }
}

/** Keep everyone at their own desk. New workers take the free desk closest to their lead. */
export function assignDesks(desks, people, previous = new Map()) {
  const next = new Map(),
    free = new Set(desks.keys())
  for (const p of people) {
    const i = previous.get(p.id)
    if (desks[i] && (!desks[i].host || desks[i].host===p.host) && free.delete(i)) next.set(p.id, i)
  }
  const ordered = []
  const add = (p) => {
    if (ordered.includes(p)) return
    ordered.push(p)
    for (const q of people) if (q.lead === p.id) add(q)
  }
  for (const p of people) if (!p.lead || !people.some((q) => q.id === p.lead)) add(p)
  for (const p of people) add(p)
  for (const p of ordered) {
    if (next.has(p.id)) continue
    const lead = desks[next.get(p.lead)]
    let best,
      score = Infinity
    for (const i of free) {
      if(desks[i].host && desks[i].host!==p.host)continue
      const d = lead
        ? Math.hypot(desks[i].x - lead.x, desks[i].z - lead.z) +
          40 * Number(desks[i].floor !== lead.floor)
        : i
      if (d < score) [best, score] = [i, d]
    }
    if (best === undefined) break
    free.delete(best)
    next.set(p.id, best)
  }
  return next
}

/** The largest lead-plus-workers team shares the long table. Smaller teams use neighbouring desks. */
export function gather(people, places = 6) {
  let best = []
  for (const lead of people) {
    const team = people.filter((p) => p.lead === lead.id && p.busy)
    if (team.length >= 2 && team.length + 1 > best.length) best = [lead, ...team]
  }
  return best.slice(0, places).map((p) => p.id)
}

export const SPACE = 1.4
const CELL = 0.36,
  BODY = 0.27
function level(plan, blocks, anchor) {
  const cols = Math.ceil(plan.width / CELL),
    rows = Math.ceil(plan.depth / CELL)
  const x0 = -plan.width / 2,
    z0 = -plan.depth / 2
  const solid = new Uint8Array(cols * rows)
  const px = (i) => x0 + ((i % cols) + 0.5) * CELL,
    pz = (i) => z0 + (Math.floor(i / cols) + 0.5) * CELL
  const hit = (x, z) =>
    x < x0 + 0.4 ||
    z < z0 + 0.4 ||
    x > -x0 - 0.4 ||
    z > -z0 - 0.4 ||
    blocks.some(([a, b, c, d]) => x > a - BODY && x < c + BODY && z > b - BODY && z < d + BODY)
  for (let i = 0; i < solid.length; i++) solid[i] = hit(px(i), pz(i)) ? 1 : 0
  // Pockets closed off by furniture are not destinations.
  const reached = new Set([nearest(anchor.x, anchor.z)])
  for (const at of reached)
    for (const n of [at - 1, at + 1, at - cols, at + cols]) if (solid[n] === 0) reached.add(n)
  for (let i = 0; i < solid.length; i++) if (!reached.has(i)) solid[i] = 1
  function nearest(x, z, blocked = solid) {
    let best = -1,
      score = Infinity
    for (let i = 0; i < solid.length; i++) {
      if (blocked[i]) continue
      const d = (px(i) - x) ** 2 + (pz(i) - z) ** 2
      if (d < score) [best, score] = [i, d]
    }
    return best
  }
  function clear(a, b, obstructed) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12)
    for (let i = 1; i < n; i++)
      if (obstructed(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false
    return true
  }
  function route(from, to, people = []) {
    // Reservations are temporary. Keep the furniture grid immutable, and use
    // the same clearance during path smoothing so corners cannot cut through a visitor.
    const blocked = people.length ? solid.slice() : solid
    const near = (x, z) => people.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < SPACE ** 2)
    if (people.length) {
      for (let i = 0; i < blocked.length; i++)
        if (!blocked[i] && near(px(i), pz(i))) blocked[i] = 1
    }
    const obstructed = people.length ? (x, z) => hit(x, z) || near(x, z) : hit
    const start = nearest(from.x, from.z, blocked),
      goal = nearest(to.x, to.z, blocked)
    if (start < 0 || goal < 0) return null
    const cost = new Float32Array(solid.length).fill(Infinity),
      parent = new Int32Array(solid.length).fill(-1),
      open = new Set([start])
    cost[start] = 0
    const guess = (i) => Math.hypot(px(i) - px(goal), pz(i) - pz(goal)) / CELL
    while (open.size) {
      let at = -1,
        low = Infinity
      for (const i of open) {
        const f = cost[i] + guess(i)
        if (f < low) [at, low] = [i, f]
      }
      if (at === goal) break
      open.delete(at)
      const c = at % cols,
        r = Math.floor(at / cols)
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if ((!dr && !dc) || c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue
          const n = (r + dr) * cols + c + dc
          if (blocked[n] || (dr && dc && (blocked[r * cols + c + dc] || blocked[(r + dr) * cols + c])))
            continue
          const next = cost[at] + (dr && dc ? 1.414 : 1)
          if (next >= cost[n]) continue
          cost[n] = next
          parent[n] = at
          open.add(n)
        }
    }
    if (parent[goal] < 0 && goal !== start) return null
    const cells = []
    for (let i = goal; i >= 0; i = parent[i]) cells.push([px(i), pz(i)])
    cells.reverse()
    const path = []
    let at = cells[0]
    for (let i = 1; i < cells.length; i++)
      if (i === cells.length - 1 || !clear(at, cells[i + 1], obstructed)) path.push((at = cells[i]))
    path.push([to.x, to.z])
    return path
  }
  return { route, hit }
}

/** Routes on both floors. Points are [x, z, height] and only the stairs change height. */
export function navigator(plan) {
  const { stairs } = plan
  const ends = [
    { x: stairs.x, z: stairs.foot + 0.5 },
    { x: stairs.x, z: stairs.top - 0.6 },
  ]
  const floors = plan.blocks.map((blocks, i) => level(plan, blocks, ends[i]))
  function route(from, to, people = []) {
    const on = (floor) => people.filter(p => p.floor === floor)
    const lift = (path, floor) => path?.map(([x, z]) => [x, z, floor * RISE])
    if (from.floor === to.floor) return lift(floors[from.floor].route(from, to, on(from.floor)), from.floor)
    // Keep right, so people going up and down pass each other.
    const up = to.floor > from.floor,
      x = stairs.x + (up ? 0.45 : -0.45)
    const first = floors[from.floor].route(from, { x, z: ends[from.floor].z }, on(from.floor)),
      second = floors[to.floor].route({ x, z: ends[to.floor].z }, to, on(to.floor))
    if (!first || !second) return null
    const flight = [
      [x, stairs.foot + 0.15, 0],
      [x, stairs.top + 0.05, RISE],
    ]
    if (!up) flight.reverse()
    return [
      ...lift(first, from.floor),
      ...flight,
      [x, ends[to.floor].z, to.floor * RISE],
      ...lift(second, to.floor),
    ]
  }
  return { route, hit: (x, z, floor) => floors[floor].hit(x, z) }
}
