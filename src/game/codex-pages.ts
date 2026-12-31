import type { Brush } from './ink.ts'
import {
  chapters,
  leaf,
  leafCount,
  library,
  selected,
  visibleEntries,
  type Reading,
  type Folio,
} from './codex-data.ts'
import { portrait, qualityInk, star, type Prints } from './codex-art.ts'
import {
  bone,
  crimson,
  font,
  ink,
  label,
  left,
  mix,
  noise,
  path,
  right,
  ring,
  rule,
  sprig,
  tabs,
  tabY,
} from './bookbinding.ts'

const { PI, sin, cos } = Math
const rank = (f: Folio) => (f.art.kind === 'lord' || f.art.kind === 'queen' ? ['Ⅰ', 'Ⅱ', 'Ⅲ'][f.art.phase - 1] : '')
const shortName = (f: Folio) => f.name + rank(f)
const cell = (i: number) => ({ x: left + ((i % 3) - 1) * 172, y: 210 + Math.floor(i / 3) * 177 })
const tint = ['#73634a', '#1c5388', '#733781', '#ab4813']
const relatedName = (f: Folio) =>
  rank(f) ? '阶段 ' + rank(f) : f.art.kind === 'core' ? f.name.slice(0, 2) : f.name
function relatedLayout(f: Folio, i: number) {
  const count = f.related!.length
  const step = count === 4 ? 113 : count === 2 ? 168 : 158
  return { x: right + (i - (count - 1) / 2) * step, w: step - 8 }
}
export function controls(read: Reading) {
  const f = selected(read)
  const buttons: {
    action: string
    label: string
    x: number
    y: number
    w: number
    h: number
    active?: boolean | undefined
    disabled?: boolean | undefined
  }[] = []
  function button(
    action: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    active?: boolean,
    disabled?: boolean,
  ) {
    buttons.push({ action, label, x: x - w / 2, y: y - h / 2, w, h, active, disabled })
  }
  button('home', '返回主菜单', 90, 111, 164, 82)
  chapters.forEach((name, i) => button('c' + i, name, 97, tabY(i), 161, 88, read.chapter === i))
  visibleEntries(read).forEach((entry, i) => {
    const { x, y } = cell(i),
      id = 9 * leaf(read) + i
    button('i' + id, shortName(entry), x, y, 166, 174, read.index === id)
  })
  button('prev', '上一页', left - 150, 691, 163, 80, undefined, leaf(read) === 0)
  button('next', '下一页', left + 150, 691, 163, 80, undefined, leaf(read) === leafCount(read) - 1)
  f.related?.forEach((n, i) => {
    const { x, w } = relatedLayout(f, i)
    button('r' + n, relatedName(library[read.chapter]![n]!), x, 685, w, 74, read.index === n)
  })
  return buttons
}
export function flourish(g: Brush, cx: number, y: number, space: number, len: number) {
  for (const side of [-1, 1]) {
    g.save()
    g.translate(cx, y)
    g.scale(side, 1)
    path(g, `M${space} 0L${space + 9} -4L${space + len} 0L${space + 9} 3Z`, '#764322')
    star(g, space + len - 1, 0, 9, '#673817')
    ring(g, space + len + 12, 0, 2.5, crimson)
    g.restore()
  }
}
function seal(g: Brush, r: number, quality?: number) {
  const edge = quality === undefined ? '#74462a' : tint[quality]!
  ring(g, 0, 0, r + 2, null, edge, 1.7)
  ring(g, 0, 0, r, mix(g, 0, -r, 0, r, '#18212a', '#09141c', '#080a0f'))
  g.save()
  g.setLineDash([2, 6])
  ring(g, 0, 0, r - 3, null, '#d6aa6899', 1.5)
  g.restore()
  if (quality !== undefined) {
    path(g, `M0 -${r + 7}l7 7-7 7-7-7Z`, qualityInk[quality]!, edge, 2)
  }
}
export function panel(g: Brush, f: Folio, active: boolean, x: number, y: number) {
  g.save()
  g.translate(x, y)
  const color = active ? crimson : '#80572f95'
  const cut = 'M-69 -81H69L79 -71V71L69 81H-69L-79 71V-71Z'
  path(g, cut, active ? '#b831221e' : '#f9e8c54a', color, active ? 3 : 1.4)
  if (active) {
    path(g, 'M-75 -62V-76H-64M64 -76H75V-62M-75 63V76H-64M64 76H75V63', null, crimson, 2)
    path(g, 'M-80 -12L-69 0L-80 12M80 -12L69 0L80 12', crimson)
    path(g, 'M-77 46H77V70L68 79H-68L-77 70Z', crimson)
  } else {
    rule(g, -60, 43, 60, 43, '#90552958')
    for (const d of [-1, 1]) star(g, d * 65, 43, 5, '#73422185')
  }
  label(g, shortName(f), 0, 61, 26, active ? bone : ink, 141)
  g.translate(0, -19)
  if (['gear', 'boost', 'spell', 'trait', 'core'].includes(f.art.kind)) seal(g, 50, f.quality)
  else {
    ring(g, 0, 0, 48, '#a5773321')
    g.save()
    g.setLineDash([2, 6])
    ring(g, 0, 0, 53, null, '#854f2855')
    g.restore()
    g.beginPath()
    g.ellipse(0, 43, 52, 7, 0, 0, 2 * PI)
    g.fillStyle = '#53271128'
    g.fill()
  }
  g.restore()
}
export function sky(g: Brush, f: Folio) {
  g.save()
  g.translate(right, 245)
  const rand = noise(195)
  const beast = ['mob', 'lord', 'queen'].includes(f.art.kind)
  if (beast) {
    // The sun is printed in two uneven passes with the paper showing through.
    ring(g, 0, -5, 100, mix(g, 0, -105, 0, 70, '#922528', '#ae3330', '#c25b39', '#d87b4e44'))
    for (let i = 0; i < 400; i++) {
      const a = rand() * PI * 2,
        r = 100 * Math.sqrt(rand())
      g.fillStyle = '#fff4ce40'
      g.fillRect(cos(a) * r, sin(a) * r - 5, rand() * 3, rand() * 2)
    }
    for (let i = 0; i < 18; i++) {
      const y = rand() * 125 - 17,
        x = rand() * 170 - 90
      path(g, `M${x - 88} ${y}l88 -3 72 2 -67 2Z`, '#efd6a593')
    }
  } else seal(g, 106, f.quality)
  ring(g, 0, 0, 120, null, '#5d3315b0', 1.6)
  ring(g, 0, 0, 128, null, '#69391977')
  for (let i = 0; i < 56; i++) {
    const a = (i * 2 * PI) / 56
    const r = i % 7 ? (i % 2 ? 124 : 128) : 143
    rule(g, cos(a) * 116, sin(a) * 116, cos(a) * r, sin(a) * r, '#6a3919a8', i % 7 ? 1 : 2)
  }
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    for (let j = 0; j < 20; j++) {
      const x = rand() * 100 + 119,
        y = rand() * 170 - 85
      if (Math.abs(y) < 22) continue
      if (j % 5) ring(g, x, y, rand() * 2, '#71432778')
      else star(g, x, y, rand() * 7 + 5, '#9d3928ae')
    }
    path(g, 'M105 0L161 -2L207 0L161 2Z', '#75421c')
    star(g, 154, 0, 16, crimson)
    star(g, 193, 0, 8, ink)
    path(
      g,
      'M36 120Q111 108 152 68L184 41L168 60L216 35L221 21L223 32L241 31L209 42L187 57L205 56L225 51L196 65L166 67L148 84L160 81L203 83L159 90L134 89L112 104L136 97L147 102L182 98L151 107L122 106L98 115Z',
      '#442e20b8',
    )
    sprig(g, 103, 109, 0.13, 0.82, '#593522')
    sprig(g, 128, 92, -0.46, 0.57, '#57321e')
    g.restore()
  }
  g.restore()
}
export function wrap(g: Brush, s: string, max: number) {
  const rows: string[] = []
  let line = ''
  for (const part of s.match(/[0-9.+%～×]+|./gu) ?? []) {
    if (line && g.measureText(line + part).width > max && !'，。、；）！'.includes(part)) {
      rows.push(line)
      line = ''
    }
    line += part
  }
  if (line) rows.push(line)
  return rows
}
function details(g: Brush, r: Reading) {
  const f = selected(r)
  const title = 'Nº ' + String(r.index + 1).padStart(3, '0') + '    ' + f.tag
  label(g, title, right, 87, 24, '#6a3721', 276)
  const space = Math.min(g.measureText(title).width / 2 + 14, 145)
  flourish(g, right, 86, space, Math.max(18, 165 - space))
  sky(g, f)
  const length = Math.min(204, f.name.length * 25)
  label(g, f.name, right, 409, 49, ink, 332)
  flourish(g, right, 406, length + 15, 191 - length)
  const [a, b] = f.facts
  label(g, a, right - 17, 458, 26, crimson, 197, true, 'right')
  star(g, right, 457, 10, crimson)
  label(g, b, right + 17, 458, 26, crimson, 213, true, 'left')
  rule(g, right - 228, 485, right + 228, 485, '#81542a83', 1.6)
  for (const d of [-1, 1]) star(g, right + d * 230, 485, 8, '#75431c')
  label(g, f.caption, right, 515, 30, ink, 468)
  g.font = font(27, false)
  const lines = wrap(g, f.text, 477)
  const size = lines.length > 3 ? 24 : 27
  const description = size === 27 ? lines : wrap(g, f.text, 477)
  const spacing = description.length > 3 ? 28 : 34
  description.forEach((s, i) =>
    label(g, s, right, 590 + (i - (description.length - 1) / 2) * spacing, size, '#35221b', 490, false),
  )
  if (f.related) {
    f.related.forEach((n, i) => {
      const { x, w } = relatedLayout(f, i),
        active = n === r.index
      g.save()
      g.translate(x, 686)
      path(
        g,
        `M${-w / 2 + 8} -26H${w / 2 - 8}l8 8V18l-8 8H${-w / 2 + 8}l-8-8V-18Z`,
        active ? crimson : '#ffeac03d',
        active ? '#6f1515' : '#764c29',
        1.9,
      )
      label(g, relatedName(library[r.chapter]![n]!), 0, 1, 25, active ? bone : ink, w - 12)
      g.restore()
    })
  } else {
    flourish(g, right, 663, 14, 180)
    star(g, right, 663, 11, crimson)
    label(g, f.note, right, 696, 23, '#67391d', 432)
  }
}
export function colophon(g: Brush, r: Reading) {
  const count = visibleEntries(r).length
  if (count > 6) return
  g.save()
  g.translate(left, count <= 3 ? 461 : 563)
  const c = '#613b22'
  g.globalAlpha = 0.68
  // A closed chapter ends with the witch's hat, rather than vacant mystery tiles.
  for (const d of [-1, 1]) {
    g.save()
    g.scale(d, 1)
    sprig(g, 63, 4, 0.34, 0.87, c)
    path(g, 'M64 6Q99 20 173 5Q142 20 80 15L127 24L81 18Z', c)
    star(g, 185, 2, 10, c)
    star(g, 143, -19, 6, c)
    g.restore()
  }
  path(
    g,
    'M-39 -12Q-33 -24 -20 -41Q-6 -68 19 -59Q37 -52 26 -39Q25 -49 13 -45Q15 -35 35 -12Q6 -4 -39 -12M-45 -10Q-103 1 -24 8L41 6Q92 2 42 -10Q11 2 -45 -10',
    c,
  )
  path(g, 'M-10 -19A11 11 0 1 0 4 -31A9 9 0 1 1 -10 -19', '#eace9d')
  star(g, 4, -22, 4, '#f6e2b4')
  star(g, -45, -46, 8, c)
  star(g, 47, -23, 6, c)
  label(g, chapters[r.chapter] + '卷终  ·  共 ' + library[r.chapter]!.length + ' 项', 0, 49, 25, c)
  g.restore()
}
export function typeset(g: Brush, r: Reading) {
  tabs(g, r.chapter)
  label(g, chapters[r.chapter] + '图鉴', left, 89, 41, ink)
  flourish(g, left, 87, 100, 90)
  visibleEntries(r).forEach((entry, i) => {
    const { x, y } = cell(i)
    panel(g, entry, i === r.index % 9, x, y)
  })
  colophon(g, r)
  for (const sign of [-1, 1]) {
    const back = sign < 0
    const disabled = back ? leaf(r) === 0 : leaf(r) === leafCount(r) - 1
    const color = disabled ? '#866746' : crimson
    g.save()
    g.translate(left + sign * 145, 690)
    label(g, back ? '上页' : '下页', 0, 0, 28, color)
    g.scale(sign, 1)
    path(g, 'M34 0L56 -4L52 -13L76 0L52 13L56 4Z', color)
    g.restore()
  }
  label(g, `${leaf(r) + 1}  /  ${leafCount(r)}`, left, 690, 31, ink)
  for (const d of [-1, 1]) star(g, left + d * 68, 690, 7, '#854d26')
  details(g, r)
}
export function plates(g: Brush, r: Reading, images: Prints, t: number) {
  visibleEntries(r).forEach((f, i) => {
    const { x, y } = cell(i)
    g.save()
    g.beginPath()
    g.rect(x - 78, y - 79, 156, 121)
    g.clip()
    portrait(g, f, images, x, y - 19, false, t + i * 0.23)
    g.restore()
  })
  g.save()
  g.beginPath()
  g.rect(right - 245, 109, 490, 265)
  g.clip()
  portrait(g, selected(r), images, right, 245, true, t)
  g.restore()
}
