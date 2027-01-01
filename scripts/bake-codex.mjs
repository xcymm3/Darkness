// Generate the book textures from the same character rigs as combat.
// Re-run after adding, reordering or redrawing entries in a chapter.
import { writeFileSync } from 'node:fs'
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { binding, left, ribbon, right, rule, tabs, tabY } from '../src/game/bookbinding.ts'
import { colophon, flourish, panel, sky } from '../src/game/codex-pages.ts'
import { rests } from '../src/game/actors.ts'
import { library } from '../src/game/codex-data.ts'
import { portrait, star, woodcut } from '../src/game/codex-art.ts'

globalThis.Path2D = Path2D
const asset = (name) => new URL('../src/game/' + name, import.meta.url)
function save(name, c, quality = 94) {
  const bytes = c.toBuffer('image/webp', quality)
  writeFileSync(asset(name + '.webp'), bytes)
  console.log(name, c.width, c.height, bytes.length)
}
const paper = createCanvas(1440, 800)
const g = paper.getContext('2d')
g.fillText = () => {} // labels come from the current catalog at runtime
binding(g, false)
tabs(g, -1)
flourish(g, left, 87, 100, 90)
flourish(g, right, 86, 146, 19)
flourish(g, right, 406, 122, 69)
rule(g, right - 228, 485, right + 228, 485, '#81542a83', 1.6)
for (const d of [-1, 1]) {
  star(g, right + d * 230, 485, 8, '#75431c')
  star(g, left + d * 68, 690, 7, '#854d26')
}
save('codex-paper', paper)

const cuts = createCanvas(1000, 800),
  pen = cuts.getContext('2d')
pen.fillText = () => {}
function region(x, y, w, h, render) {
  pen.save()
  pen.beginPath()
  pen.rect(x, y, w, h)
  pen.clip()
  pen.translate(x, y)
  render()
  pen.restore()
}
for (let i = 0; i < 5; i++)
  region(i * 200, 0, 200, 96, () => {
    pen.translate(0, 48 - tabY(i))
    tabs(pen, i)
  })
for (let type = 0; type < 2; type++) {
  const f = library[type === 0 ? 0 : 3][0]
  region(type * 500, 96, 500, 300, () => {
    pen.translate(250 - right, 150 - 245)
    sky(pen, f)
  })
  for (let active = 0; active < 2; active++)
    region((type * 2 + active) * 168, 396, 168, 174, () => {
      panel(pen, f, !!active, 84, 87)
    })
}
region(0, 570, 420, 100, () => {
  pen.translate(210 - left, 65 - 563)
  colophon(pen, { chapter: 4, index: 22 })
})
// The cloth stays on the cover when the printed sheet lifts away.
region(800, 580, 64, 120, () => ribbon(pen, 32, 20))
save('codex-cuts', cuts)

// One small, shared animation strip per page. The detail view reuses the same
// texture as the thumbnail. A paused book uses the first cell of each strip.
const [monsters, ...rest] = library
for (let page = 0; page < 4; page++) {
  const w = 200,
    h = 150,
    frames = 10
  const sheet = createCanvas(frames * w, 9 * h),
    ctx = sheet.getContext('2d')
  for (let row = 0; row < 9; row++) {
    const f = monsters[page * 9 + row],
      a = f.art
    const duration = a.kind === 'mob' ? rests[a.family] : a.kind === 'core' ? 64 : a.kind === 'queen' ? 80 : 75
    for (let i = 0; i < frames; i++) {
      ctx.save()
      ctx.translate((i + 0.5) * w, (row + 0.5) * h)
      ctx.beginPath()
      ctx.rect(2 - w / 2, 2 - h / 2, w - 4, h - 4)
      ctx.clip()
      ctx.scale(1.22, 1.22)
      portrait(ctx, f, null, 0, 0, false, (i * duration) / (frames * 25))
      ctx.restore()
    }
  }
  save('codex-life-' + page, sheet, 91)
}
const symbols = createCanvas(1536, 13 * 128),
  ctx = symbols.getContext('2d')
ctx.scale(0.8, 0.8)
let n = 0
for (const f of rest.flat()) {
  const img = await loadImage(Buffer.from(woodcut(f)))
  const size = f.art.kind === 'trait' ? 109 : f.art.kind === 'boost' ? 115 : f.art.kind === 'spell' ? 137 : 143
  const h = f.art.kind === 'boost' ? size * 1.25 : size
  ctx.drawImage(img, (n % 12) * 160 + 80 - size / 2, Math.floor(n / 12) * 160 + 80 - h / 2, size, h)
  n++
}
save('codex-symbols', symbols, 95)
