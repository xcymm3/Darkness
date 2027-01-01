import type { Brush } from './ink.ts'
import { star } from './codex-art.ts'
import { chapters } from './codex-data.ts'

export const width = 1440,
  height = 800,
  spine = 787,
  left = 491,
  right = 1083
export const ink = '#291b19',
  crimson = '#9d1d22',
  bone = '#ffedcb'
export const tabY = (i: number) => 211 + i * 96
type Paint = string | CanvasGradient
export function path(g: Brush, d: string, fill: Paint | null, stroke?: Paint, w = 1) {
  const p = new Path2D(d)
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = w
    g.stroke(p)
  }
}
export function rule(g: Brush, x: number, y: number, x2: number, y2: number, stroke: Paint, w = 1) {
  g.strokeStyle = stroke
  g.lineWidth = w
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x2, y2)
  g.stroke()
}
export function ring(g: Brush, x: number, y: number, r: number, fill: Paint | null, color?: string, w = 1) {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (color) {
    g.strokeStyle = color
    g.lineWidth = w
    g.stroke()
  }
}
export function mix(g: Brush, x: number, y: number, x2: number, y2: number, ...colors: string[]) {
  const gr = g.createLinearGradient(x, y, x2, y2)
  colors.forEach((color, i) => gr.addColorStop(i / (colors.length - 1), color))
  return gr
}
export function label(
  g: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  limit = 600,
  display = true,
  align: CanvasTextAlign = 'center',
) {
  g.fillStyle = color
  g.textAlign = align
  g.textBaseline = 'middle'
  g.font = font(size, display)
  g.fillText(s, x, y, limit)
}
export function font(size: number, display: boolean) {
  const face = display
    ? '"KaiTi","STKaiti","Kaiti SC","Moon Type","Songti SC",serif'
    : '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
  return `${display ? 'bold' : '500'} ${size}px ${face}`
}
// All wear uses a separate deterministic stream. Browsing never advances the run RNG.
export function noise(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function sprig(g: Brush, x: number, y: number, angle: number, size: number, color: string) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(size, size)
  path(g, 'M0 0Q33 -3 94 -36Q39 0 0 3Z', color)
  for (let i = 1; i <= 5; i++) {
    g.save()
    g.translate(i * 14, -i * i * 1.02)
    g.rotate(-0.24 - 0.04 * i)
    path(g, 'M-3 0Q7 -5 11 -24Q-6 -12 -3 0M3 0Q10 4 29 8Q12 14 3 0M-2 0L-4 -13 2 -2Z', color)
    g.restore()
  }
  path(g, 'M72 -24Q87 -38 111 -42Q95 -29 72 -24', color)
  g.restore()
}
function night(g: Brush) {
  g.fillStyle = mix(g, 0, 0, 0, height, '#040b11', '#19303a', '#07121a', '#040911')
  g.fillRect(0, 0, width, height)
  const rand = noise(91)
  for (let i = 0; i < 220; i++) {
    const x = rand() * width,
      y = rand() * height
    if (i % 9 === 0) star(g, x, y, rand() * 9 + 4, '#f3d5a8a6')
    else ring(g, x, y, rand() * 1.5, '#ccdfc46b')
  }
  for (const side of [0, 1]) {
    g.save()
    if (side) {
      g.translate(width, height)
      g.rotate(Math.PI)
    }
    path(
      g,
      'M-10 206Q33 79 131 49L295 -10H209L128 32L141 13L172 0H151L134 6L85 48L57 63L71 31L69 -5L58 29L19 80L33 27L-10 65',
      '#10272d',
    )
    for (let i = 0; i < 11; i++)
      sprig(g, rand() * 210 - 26, rand() * 85, rand() * 2.6 - 1, rand() + 0.65, '#0b2029')
    for (let i = 0; i < 7; i++) sprig(g, rand() * 142, 805 - rand() * 30, rand() * 1.9 - 2.8, 1 + rand(), '#193338')
    for (let i = 0; i < 5; i++)
      sprig(g, rand() * 82 - 16, 821 - rand() * 42, rand() * 1.9 - 2.9, 1 + rand() * 0.7, '#0a1c25')
    g.restore()
  }
}
const badges = [
  'M-5 -8Q-17 -11 -16 -21Q-25 -5 -14 1L-12 10L-7 14L-5 20L-2 16L0 20L2 16L5 20L7 14L12 10L14 1Q25 -5 16 -21Q17 -11 5 -8L0 -13ZM-12 -1L-3 4L-8 7L-12 4ZM12 -1L3 4L8 7L12 4ZM0 7L-2 12H2Z',
  'M0 -22L17 -2L0 21L-17 -2ZM0 -16L-7 -2L0 14L7 -2ZM-18 7L-11 15L-21 14ZM18 7L11 15L21 14Z',
  'M-17 -10L-14 -11V12H1L0 15H-18ZM-11 -15H-7V5H7L5 9H-11ZM-4 -20H18V3H-4ZM7 -17L5 -10L-1 -8L5 -6L7 0L9 -6L15 -8L9 -10Z',
  'M-16 16L-12 10L-14 6L-18 5L-15 1L-9 5L7 -15L19 -19L15 -7L-5 9L-1 15L-5 18L-6 14L-10 12L-16 18L-19 19ZM-6 5L13 -11L-4 7Z',
  'M-19 20L-13 10L-12 -3L-9 3L-8 -8Q-2 -17 18 -21L12 -8L4 -4L10 -4L1 4L-8 8L11 -13Z',
]
export function tabs(g: Brush, index: number) {
  path(g, 'M35 97L19 109L35 122L32 113L51 109L32 106Z', bone)
  label(g, '返回', 101, 111, 30, bone)
  chapters.forEach((name, i) => {
    const active = index === i
    g.save()
    g.translate(0, tabY(i))
    const cloth = mix(
      g,
      0,
      -42,
      0,
      42,
      ...(active ? ['#650e19', '#bb2630', '#9e1b28', '#5f0e1b'] : ['#090f17', '#203039', '#192630', '#070d15']),
    )
    g.translate(active ? 0 : 10, 0)
    const outline = 'M191 -42L14 -42L32 0L14 42L191 42Z'
    g.shadowColor = '#000b'
    g.shadowBlur = 8
    g.shadowOffsetY = 6
    path(g, outline, cloth)
    g.shadowColor = 'transparent'
    path(g, outline, null, active ? '#d89f6b' : '#796047', 1.7)
    g.setLineDash([5, 3])
    path(g, 'M177 -35H25L40 0L25 35H177', null, active ? '#eeb37b' : '#ac9774', 1)
    g.setLineDash([])
    const c = active ? bone : '#eadab9'
    g.save()
    g.translate(63, 0)
    g.fillStyle = c
    g.fill(new Path2D(badges[i]!), 'evenodd')
    g.restore()
    label(g, name, 126, 1, active ? 32 : 30, c, 70)
    if (active) path(g, 'M179 -12L168 0L179 12Z', bone)
    g.restore()
  })
}
// One slightly bowed sheet, in coordinates relative to the binding.
const edge = 'M0 0C146 -33 359 -8 578 -16L582 88L580 172L583 341L580 482L582 576L579 680C429 692 144 668 0 703Z'
function sheet(g: Brush) {
  for (let i = 5; i >= 1; i--) {
    g.save()
    g.translate(2 * i, 3 * i)
    path(g, edge, i % 2 ? '#b58955' : '#e8ca8f', '#56321e', 1.3)
    g.restore()
  }
  const paper = g.createLinearGradient(0, 0, 586, 0)
  for (const [p, c] of [
    [0, '#60452f'],
    [0.017, '#906741'],
    [0.05, '#c8a470'],
    [0.115, '#e4c696'],
    [0.36, '#f5e3bd'],
    [0.76, '#efdab1'],
    [0.935, '#e0c397'],
    [0.996, '#b18853'],
  ] as const)
    paper.addColorStop(p, c)
  path(g, edge, paper, '#70411e', 2)
  g.save()
  g.clip(new Path2D(edge))
  g.fillStyle = mix(g, 0, -19, 0, 688, '#85431762', '#fdedc700', '#ffebc410', '#e0b37109', '#884f1d42')
  g.fillRect(0, -24, 586, 733)
  const rand = noise(980 + Math.round(g.getTransform().a * 10))
  // Tide marks build up at the edges. Tear lines and fibers stay fixed as the sprites move.
  for (let i = 0; i < 150; i++) {
    const x = rand() * 592,
      y = rand() * 735 - 20,
      r = 5 + rand() * 61
    const haze = g.createRadialGradient(x, y, 0, x, y, r)
    haze.addColorStop(0, '#86451012')
    haze.addColorStop(0.83, '#9d58240d')
    haze.addColorStop(1, '#98511700')
    ring(g, x, y, r, haze)
  }
  for (let i = 0; i < 21000; i++) {
    g.fillStyle = i % 3 ? '#5e32171a' : '#fffae448'
    g.fillRect(rand() * 589, rand() * 735 - 23, rand() * 2 + 0.15, rand() * 1.7 + 0.2)
  }
  for (let i = 0; i < 560; i++) {
    const x = rand() * 590,
      y = i % 2 ? rand() ** 3 * 705 - 23 : 702 - rand() ** 3 * 705
    ring(g, x, y, rand() ** 4 * 2.6 + 0.22, '#65310c38')
  }
  for (let i = 0; i < 60; i++) {
    const y = rand() * 680
    path(g, `M583 ${y}l-${rand() * 16} ${rand() * 11 - 6}L584 ${y + rand() * 7}Z`, '#72421e59')
  }
  path(g, 'M33 9Q148 -4 554 3L560 659Q110 656 33 673', null, '#81421c75', 1.3)
  path(g, 'M36 14L36 668M551 8L555 652', null, '#7b491363', 0.9)
  for (const y of [5, 656]) {
    g.save()
    g.translate(554, y)
    g.scale(-0.58, y === 5 ? 0.75 : -0.75)
    path(g, 'M0 60V0H75L37 3L15 15L3 38ZM17 0L0 17L17 34L34 17Z', '#744826')
    star(g, 17, 17, 12, '#66401c')
    sprig(g, 2, 7, 0.38, 0.61, '#714820')
    sprig(g, 8, 2, 1.85, 0.54, '#714820')
    g.restore()
  }
  g.restore()
}
export function binding(g: Brush, includeRibbon = true) {
  night(g)
  g.save()
  g.translate(spine, 57)
  g.shadowColor = 'black'
  g.shadowBlur = 23
  g.shadowOffsetY = 11
  path(
    g,
    'M-621 -14Q-619 -32 -603 -32H-62Q0 -45 61 -32H601Q620 -32 620 -11V688Q620 707 605 708L67 711Q0 734 -67 711L-603 708Q-621 707 -621 688Z',
    '#2e1318',
    '#100909',
    6,
  )
  g.shadowColor = 'transparent'
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    path(g, 'M17 -22H606V696L38 700', null, '#874331', 4)
    for (const y of [-28, 702]) {
      g.save()
      g.translate(613, y)
      g.scale(-1, y < 0 ? 1 : -1)
      path(g, 'M0 94V0H85L47 13L30 27L16 35Z', '#b17b49', '#482514', 2)
      ring(g, 9, 10, 4, '#563016', '#e8bf77')
      g.restore()
    }
    sheet(g)
    g.restore()
  }
  rule(g, 0, 0, 0, 707, '#321c13bb', 3)
  for (const y of [40, 72, 290, 322, 354, 590, 622]) {
    path(g, `M-12 ${y}q8 6 24 -3`, null, '#3d2717', 4)
    path(g, `M-10 ${y - 1}q8 3 19 -3`, null, '#c49e70', 2)
  }
  g.restore()
  if (includeRibbon) ribbon(g, 1290, 32)
}

// A cut-tail bookmark and a tiny crescent stamped in the cloth.
export function ribbon(g: Brush, x: number, y: number) {
  g.save()
  g.translate(x, y)
  path(g, 'M-21 -12H21V93L0 75L-21 93Z', mix(g, -21, 0, 21, 0, '#4e0e14', '#ad202a', '#761322'), '#4f130f', 2)
  path(g, 'M-16 0V83L0 69L16 83V0', null, '#e2b073', 1.4)
  path(g, 'M4 23A14 14 0 1 0 11 46A13 13 0 0 1 4 23', bone)
  star(g, 7, 32, 6, bone)
  g.restore()
}
