// Live pictures for every monitor. Each channel paints one small shared canvas,
// a few times a second, and only while somebody has it open.
import { house } from './house.mjs'
import * as T from '../assets/vendor/three.mjs'
const W = 320,
  H = 180
const zh = () => document.documentElement.lang.startsWith('zh')
const fill = (g, c, x = 0, y = 0, w = W, h = H) => {
  g.fillStyle = c
  g.fillRect(x, y, w, h)
}
const disc = (g, c, x, y, r, from = 0, to = 7) => {
  g.fillStyle = c
  g.beginPath()
  g.moveTo(x, y)
  g.arc(x, y, r, from, to)
  g.fill()
}
const line = (g, c, w, pts) => {
  g.strokeStyle = c
  g.lineWidth = w
  g.lineJoin = g.lineCap = 'round'
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}
const text = (g, s, x, y, size, c, align = 'center') => {
  g.fillStyle = c
  g.font = '800 ' + size + 'px ui-monospace, Menlo, "PingFang SC", sans-serif'
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(s, x, y)
}
const noise = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5
  return s - Math.floor(s)
}
const inks = ['#5fe3bd', '#ffb560', '#e49cfa', '#f3f2ff']

function code(g, t, rows = 9) {
  fill(g, '#202646')
  const top = Math.floor(t * 2.2)
  for (let i = 0; i < rows; i++) {
    const n = top + i,
      y = 10 + i * 19
    fill(g, '#4b5684', 8, y, 11, 9)
    let x = 30 + Math.floor(noise(n) * 3) * 18
    for (let k = 0; k < 3; k++) {
      let len = 24 + noise(n * 3 + k) * 56
      // The last line is still being typed.
      if (i === rows - 1) len *= Math.max(0, Math.min(1, ((t * 2.2) % 1) * 3 - k))
      fill(g, inks[(n + k) % 4], x, y, len, 9)
      x += len + 9
    }
  }
}

function trail(n) {
  // Rows left to right and back again, closing through the first column.
  const cols = 14,
    rows = 6,
    at = ((n % 84) + 84) % 84
  if (at >= cols - 1 + (rows - 1) * (cols - 1) + 1) return [0, 84 - at]
  const row = at < cols ? 0 : 1 + Math.floor((at - cols) / (cols - 1))
  const k = at < cols ? at : (at - cols) % (cols - 1)
  return [row % 2 ? cols - 1 - k : at < cols ? k : k + 1, row]
}
const candles = (i) => 118 - i * 3.1 + Math.sin(i * 1.7) * 13 + noise(i) * 14

const paint = {
  work: code,
  canvas(g,t) {
    fill(g,'#203451')
    fill(g,'#ffebc5',44,14,232,152)
    disc(g,'#fa9065',196,62,28)
    for(let i=0;i<2;i++){
      g.beginPath();g.moveTo(44,163)
      for(let j=0;j<=232;j++)g.lineTo(44+j,113+i*29+Math.sin(j*.027+t*.42+i*3)*18)
      g.lineTo(276,165);g.closePath();g.fillStyle=i?'#207c91':'#69b89a';g.fill()
    }
    for(let i=0;i<4;i++)disc(g,inks[i],21,30+i*32,9)
  },
  render(g,t) {
    fill(g,'#172642')
    fill(g,'#38648d',62,10,196,101)
    disc(g,'#83dfcf',158+Math.cos(t*1.5)*55,59,31)
    for(let j=0;j<3;j++)for(let k=0;k<5;k++)
      fill(g,inks[(k+j)%4],25+k*55,119+j*16,53,13)
    fill(g,'#fff7e1',25+((t*63)%267),105,4,65)
  },
  terminal(g, t) {
    fill(g, '#10201d')
    const top = Math.floor(t * 3)
    for (let i = 0; i < 8; i++) {
      const n = top + i,
        ok = noise(n * 7) > 0.18
      text(g, ok ? '✓' : '›', 16, 16 + i * 21, 15, ok ? '#5dfeb0' : '#ffcf66')
      fill(g, ok ? '#3fae84' : '#c99c45', 32, 11 + i * 21, 60 + noise(n) * 190, 9)
    }
    if (t % 1 < 0.5) fill(g, '#c9ffe8', 32, 170, 10, 6)
  },
  chart(g, t) {
    fill(g, '#2a3053')
    for (let i = 0; i < 7; i++) {
      const h = 38 + 50 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.3))
      fill(g, inks[i % 4], 18 + i * 25, 160 - h, 17, h)
    }
    disc(g, '#9485ea', 256, 92, 48)
    disc(g, '#ffb560', 256, 92, 48, -1.57, -1.57 + 2.4 + Math.sin(t * 0.6) * 0.8)
    disc(g, '#2a3053', 256, 92, 25)
    line(
      g,
      '#5fe3bd',
      5,
      Array.from({ length: 9 }, (_, i) => [18 + i * 21, 42 + Math.sin(i + t) * 14]),
    )
  },
  // Two people on one screen: a diff, two cursors and a comment.
  review(g, t) {
    fill(g, '#f7f9ff')
    fill(g, '#7360ba', 0, 0, W, 22)
    text(g, zh() ? '一起评审' : 'PAIR REVIEW', W / 2, 12, 13, '#ffffff')
    for (let i = 0; i < 7; i++) {
      const y = 31 + i * 21
      fill(g, i % 3 ? '#d5f5df' : '#ffdcd8', 0, y, W / 2 - 3, 18)
      fill(g, i % 3 ? '#d5f5df' : '#e9ecf7', W / 2 + 3, y, W / 2, 18)
      fill(g, i % 3 ? '#3da46b' : '#dd6e63', 12, y + 5, 40 + noise(i) * 82, 8)
      fill(g, i % 3 ? '#3da46b' : '#98a2c2', W / 2 + 14, y + 5, 40 + noise(i + 9) * 80, 8)
    }
    const row = Math.floor(t / 2.5) % 6
    g.strokeStyle = '#ff9d2e'
    g.lineWidth = 5
    g.strokeRect(W / 2 + 6, 50 + row * 18, W / 2 - 14, 25)
    for (const [k, c] of ['#ff7a45', '#2f7cf0'].entries()) {
      const x = 90 + k * 130 + Math.sin(t * 1.3 + k * 2) * 34,
        y = 90 + Math.cos(t * 0.9 + k) * 42
      g.fillStyle = c
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + 7, y + 27)
      g.lineTo(x + 13, y + 16)
      g.lineTo(x + 26, y + 14)
      g.fill()
    }
  },
  lagoon(g,t){
    fill(g,'#193955')
    for(let s=0;s<4;s++){
      const y=47+35*s
      line(g,s===0?'#6fded3':'#285474',s===0?6:4,Array.from({length:24},(_,i)=>[i*15,y+5*Math.sin(i*.56+2*t+s)]))
    }
    for(let i=0;i<18;i++){
      const x=333-((i*127+t*68)%360),y=75+85*noise(i)+6*Math.cos(2*t+i)
      disc(g,'#6fccc6',x,y,i%3===0?5:2)
    }
    for(const s of [0,1,2]){
      const x=146-49*s,y=89+27*Math.sin(3*t-s*.8),r=17-s*3
      for(const j of [-1,1])line(g,'#feb35c',6,[[x-r*.64,y],[x-r*1.52,y+j*r*.52]])
      disc(g,s?'#ffb766':'#f8775a',x,y,r)
      disc(g,'#fff9de',x+4,y-r*.25,r*.42)
      disc(g,'#18324b',x+6,y-r*.25,r*.22)
    }
    disc(g,'#ffe08d',249,23,10)
    text(g,String(Math.floor(t*2)%100).padStart(2,'0'),282,24,22,'#fff')
  },
  snake(g, t) {
    fill(g, '#b7d36b')
    fill(g, '#a9c75d', 20, 18, 280, 144)
    const n = Math.floor(t * 8),
      cell = (c, k) => {
        const [x, y] = trail(k)
        fill(g, c, 22 + x * 20, 20 + y * 24, 17, 20)
      }
    const food = Math.ceil((n + 1) / 17) * 17
    const [fx, fy] = trail(food)
    disc(g, '#d8412f', 30 + fx * 20, 30 + fy * 24, 8)
    for (let i = 15; i >= 0; i--) cell(i % 2 ? '#2c5a2b' : '#356b33', n - i)
    const [x, y] = trail(n)
    fill(g, '#fff', 26 + x * 20, 25 + y * 24, 4, 5)
    fill(g, '#fff', 33 + x * 20, 25 + y * 24, 4, 5)
  },
  pearls(g,t){
    fill(g,'#222247')
    const colors=['#ff9862','#e095be','#59c7b5','#ebcb73','#9985d0']
    const phase=t*1.7%7
    for(let x=0;x<7;x++){
      const count=2+((x*3+Math.floor(t/4))%4)
      for(let j=0;j<count;j++){
        const cy=157-j*27, cx=36+41*x
        disc(g,colors[(x+j*2)%5],cx,cy,12)
        disc(g,'#fff9da88',cx-4,cy-4,4)
      }
    }
    const cx=36+41*Math.floor(phase),h=157-27*(2+((Math.floor(phase)*3+Math.floor(t/4))%4))
    line(g,'#47658a',3,[[cx,10],[cx,h-10]])
    disc(g,'#fff3bc',cx,13+(h-13)*(phase%1)**2,11)
  },
  cats(g, t) {
    fill(g, ['#ffd1dc', '#cdeffd', '#fff0b8'][Math.floor(t / 4) % 3])
    const bob = Math.sin(t * 6) * 6,
      x = W / 2,
      y = 92 + bob
    for (const s of [-1, 1]) {
      g.fillStyle = '#f39a3e'
      g.beginPath()
      g.moveTo(x + s * 58, y - 6)
      g.lineTo(x + s * 50, y - 66)
      g.lineTo(x + s * 14, y - 38)
      g.fill()
    }
    disc(g, '#f9b25e', x, y, 58)
    disc(g, '#fff4e4', x, y + 24, 27)
    for (const s of [-1, 1]) {
      if (t % 3 < 0.25)
        line(g, '#33263f', 5, [
          [x + s * 24 - 9, y - 8],
          [x + s * 24 + 9, y - 8],
        ])
      else {
        disc(g, '#33263f', x + s * 24, y - 8, 12)
        disc(g, '#ffffff', x + s * 24 + 4, y - 12, 4)
      }
      for (const k of [-1, 1])
        line(g, '#8a5a35', 3, [
          [x + s * 32, y + 18 + k * 5],
          [x + s * 74, y + 14 + k * 11],
        ])
    }
    disc(g, '#ff7f8a', x, y + 10, 6)
    line(g, '#33263f', 4, [
      [x - 12, y + 22],
      [x, y + 17],
      [x + 12, y + 22],
    ])
    text(g, zh() ? '喵？' : 'MEOW?', 272, 30, 24, '#c24c6a')
  },
  // An endless feed. Every clip is equally pointless.
  video(g, t) {
    fill(g, '#0d0d14')
    const n = Math.floor(t / 3.2),
      slide = Math.max(0, 1 - (t % 3.2) * 4) * H
    for (const k of [0, 1]) {
      const id = n - k,
        y = slide - k * H
      fill(g, ['#ff5d73', '#5b6cff', '#22b59a', '#ff9f43'][((id % 4) + 4) % 4], 92, y, 136, H)
      const dance = Math.sin(t * 9) * 12
      disc(g, '#ffe2c4', 160 + dance, y + 62, 22)
      line(g, '#ffffff', 11, [
        [160 + dance, y + 88],
        [160 - dance, y + 128],
      ])
      line(g, '#ffffff', 9, [
        [122, y + 84 - dance * 1.6],
        [160 + dance * 0.6, y + 98],
        [198, y + 84 + dance * 1.6],
      ])
      line(g, '#ffffff', 9, [
        [140, y + 164],
        [160 - dance, y + 128],
        [180, y + 164],
      ])
    }
    const beat = 9 + Math.abs(Math.sin(t * 5)) * 4
    disc(g, '#ff4668', 250, 78, beat)
    disc(g, '#ff4668', 263, 78, beat)
    g.fillStyle = '#ff4668'
    g.beginPath()
    g.moveTo(240, 84)
    g.lineTo(273, 84)
    g.lineTo(256.5, 104)
    g.fill()
    text(g, '99w', 257, 122, 14, '#ffffff')
  },
  // Green means falling on Chinese markets. Everybody in this office knows.
  stocks(g, t) {
    fill(g, '#0b1a16')
    for (let i = 1; i < 5; i++) fill(g, '#17352c', 0, i * 36, W, 1)
    const off = Math.floor(t * 2)
    for (let i = 0; i < 17; i++) {
      const up = noise(i + off) > 0.78,
        y = 150 - candles(17 - i) * 0.95,
        h = 14 + noise(i * 3 + off) * 26,
        c = up ? '#ff5b57' : '#22d67e'
      fill(g, c, 15 + i * 18, y - 9, 2, h + 18)
      fill(g, c, 10 + i * 18, y, 12, h)
    }
    text(
      g,
      (zh() ? '大盘 -' : 'INDEX -') + (3.2 + (off % 9) / 10).toFixed(1) + '%',
      215,
      22,
      21,
      '#35f59a',
    )
  },
  compile(g, t) {
    fill(g, '#181b2e')
    // Quick to 99, then very, very thorough.
    const k = Math.min(0.99, ((t % 26) / 6) ** 0.6)
    text(g, zh() ? '编译中，真的' : 'BUILDING, HONEST', W / 2, 42, 23, '#ffffff')
    fill(g, '#363c60', 30, 76, 260, 32)
    for (let x = 0; x < 252 * k; x += 14)
      fill(g, (x / 14) % 2 ? '#ffc55c' : '#ffaa33', 34 + x, 80, Math.min(14, 252 * k - x), 24)
    text(g, Math.floor(k * 100) + '%', W / 2, 138, 34, '#ffc55c')
  },
  saver(g, t) {
    fill(g, '#14233c')
    const bounce = (v, m) => Math.abs((((v % (2 * m)) + 2 * m) % (2 * m)) - m)
    text(g, house.wall, 60 + bounce(t * 38, 200), 24 + bounce(t * 27, 132), 34, inks[Math.floor(t / 4) % 4])
  },
  ask(g, t) {
    fill(g, '#ffc55c')
    disc(g, '#fff7e0', W / 2, H / 2, 54 + Math.sin(t * 4) * 4)
    text(g, '!', W / 2, H / 2 + 4, 88, '#c96a12')
  },
}

export const GAMES = ['lagoon', 'snake', 'pearls']
export const ODDITIES = ['cats', 'video', 'stocks', 'compile']
// All channels share one texture, so every screen in the house is one draw.
paint.off = (g) => fill(g, '#2c3553')
const names = Object.keys(paint),
  GRID = Math.ceil(Math.sqrt(names.length)) /* include the workshop channels */
const sheet = document.createElement('canvas')
sheet.width = W * GRID
sheet.height = H * GRID
const pen = sheet.getContext('2d'),
  map = new T.CanvasTexture(sheet)
map.colorSpace = T.SRGBColorSpace
map.anisotropy = 4
export const screenMaterial = new T.MeshBasicMaterial({ map, toneMapped: false })
const seen = names.map(() => -1)
/** Texture corners of a channel: left, bottom, right, top. */
export function frameOf(name) {
  const i = Math.max(0, names.indexOf(name)),
    x = i % GRID,
    y = Math.floor(i / GRID),
    inset = 1.5
  return [
    (x * W + inset) / sheet.width,
    1 - ((y + 1) * H - inset) / sheet.height,
    ((x + 1) * W - inset) / sheet.width,
    1 - (y * H + inset) / sheet.height,
  ]
}
/** Repaint what is being watched, at arcade speed rather than display speed. */
export function broadcast(watched, t, rate = 12) {
  const now = Math.floor(t * rate)
  let fresh = false
  for (const name of watched) {
    const i = names.indexOf(name)
    if (i < 0 || seen[i] === now || ((!rate || name === 'off') && seen[i] >= 0)) continue
    seen[i] = now
    fresh = true
    pen.save()
    pen.translate((i % GRID) * W, Math.floor(i / GRID) * H)
    pen.beginPath()
    pen.rect(0, 0, W, H)
    pen.clip()
    paint[name](pen, t)
    pen.restore()
  }
  if (fresh) map.needsUpdate = true
}
