import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas'
import { library } from '../src/game/codex-data.ts'
import { woodcut } from '../src/game/codex-art.ts'
import { binding, width, height } from '../src/game/bookbinding.ts'
import { typeset, plates } from '../src/game/codex-pages.ts'
import { curl, turnMs } from '../src/game/page-turn.ts'

const dir = process.argv[2]
if (!dir) throw Error('请指定输出目录')
mkdirSync(dir, { recursive: true })
globalThis.Path2D = Path2D
for (const [path, font] of [
  ['C:/Windows/Fonts/simkai.ttf', 'KaiTi'],
  ['C:/Windows/Fonts/msyh.ttc', 'Microsoft YaHei'],
  ['src/game/moon-type.woff2', 'Moon Type'],
]) {
  if (existsSync(path)) GlobalFonts.registerFromPath(path, font)
}
const paper = createCanvas(width, height),
  page = createCanvas(width, height),
  prev = createCanvas(width, height),
  out = createCanvas(width, height)
const g = out.getContext('2d'),
  sheet = page.getContext('2d')
binding(paper.getContext('2d'))
const images = new Map()
for (const f of library.flat()) {
  const svg = woodcut(f)
  if (svg) images.set(f, await loadImage(Buffer.from(svg)))
}
const examples = [
  [0, 0, 'monster'],
  [0, 13, 'archer'],
  [0, 22, 'higher'],
  [0, 31, 'queen'],
  [1, 0, 'element'],
  [1, 69, 'knight'],
  [2, 0, 'tarot'],
  [3, 0, 'gear'],
  [4, 1, 'trait'],
  [3, 2, 'long'],
  [0, 34, 'core'],
  [4, 22, 'last'],
]
function spread(r) {
  sheet.drawImage(paper, 0, 0)
  typeset(sheet, r)
}
function paint(r, time) {
  g.drawImage(page, 0, 0)
  plates(g, r, images, time)
}
for (const [chapter, index, name] of examples) {
  const r = { chapter, index }
  spread(r)
  paint(r, 1.18)
  writeFileSync(join(dir, name + '.png'), out.toBuffer('image/png'))
}
if (process.argv.includes('--frames')) {
  const folder = join(dir, 'frames')
  mkdirSync(folder, { recursive: true })
  const small = createCanvas(936, 520),
    brush = small.getContext('2d')
  const fps = 18
  let count = 0,
    last
  for (const [chapter, index] of [
    examples[0],
    examples[1],
    examples[3],
    examples[4],
    examples[6],
    examples[7],
    examples[8],
    examples[0],
  ]) {
    const reading = { chapter, index }
    prev.getContext('2d').drawImage(out, 0, 0)
    spread(reading)
    for (let tick = 0; tick < (last ? 27 : 19); tick++) {
      paint(reading, count / fps)
      if (last)
        curl(g, prev, ((tick + 1) * 1000) / fps / turnMs, chapter < last.chapter ? -1 : 1, () =>
          paint(reading, count / fps),
        )
      brush.drawImage(out, 0, 0, small.width, small.height)
      writeFileSync(join(folder, String(count++).padStart(3, '0') + '.png'), small.toBuffer('image/png'))
    }
    last = reading
  }
}
