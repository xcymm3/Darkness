// Pack the approved illustrations and the alpha animation sheets for Canvas and CSS.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'

const out = 'public/moon'
mkdirSync(out, { recursive: true })
let bytes = 0
function save(canvas, name, quality = 94) {
  if (canvas.width > 2048 || canvas.height > 2048) throw Error(name + ' exceeds the atlas limit')
  bytes += canvas.width * canvas.height * 4
  writeFileSync(out + '/' + name + '.webp', canvas.toBuffer('image/webp', quality))
}
function surface(w, h) {
  const ctx = createCanvas(w, h).getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  return ctx
}
for (const dir of ['up', 'down', 'left', 'right']) {
  const src = await loadImage('design/art/white-witch/motion/' + dir + '.png')
  // Keep every original pixel. Each direction has a constant crop so the feet never drift.
  const x0 = { down: 22, up: 22, left: 60, right: 18 }[dir]
  const g = surface(148 * 8, 240 * 8)
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      g.drawImage(src, x * 224 + x0, y * 256 + 2, 148, 240, x * 148, y * 240, 148, 240)
  save(g.canvas, dir, 100)
}
for (const name of ['hero', 'garden', 'map']) {
  const src = await loadImage('art/moon/' + name + '.png')
  const g = surface(src.width, src.height)
  g.drawImage(src, 0, 0)
  save(g.canvas, name, 92)
}
// The illustrated sheets have slightly uneven gutters. Preserve one transparent margin per cell.
async function atlas(name, xs, ys, w, h = w, green = false) {
  const src = await loadImage('art/moon/' + name + '.png')
  const c = surface(src.width, src.height)
  c.drawImage(src, 0, 0)
  const pixels = c.getImageData(0, 0, src.width, src.height)
  const a = pixels.data
  for (let j = 0; j < a.length; j += 4) {
    const r = a[j],
      g = a[j + 1],
      b = a[j + 2]
    if (green) {
      const spill = Math.max(0, g - Math.max(r, b) - 12)
      a[j + 3] = 255 - 1.28 * spill
      a[j + 1] -= spill
    } else {
      // Black-backed ink emblems sit on multiple different panel colours.
      a[j + 3] = (Math.max(r, g, b) - 8) * 4
    }
  }
  c.putImageData(pixels, 0, 0)
  xs.push(src.width)
  ys.push(src.height)
  const sheet = surface((xs.length - 1) * w, (ys.length - 1) * h)
  for (let row = 0; row < ys.length - 1; row++)
    for (let col = 0; col < xs.length - 1; col++) {
      let x0 = src.width,
        x1 = 0,
        y0 = src.height,
        y1 = 0
      for (let y = ys[row]; y < ys[row + 1]; y++)
        for (let x = xs[col]; x < xs[col + 1]; x++) {
          if (a[4 * (y * src.width + x) + 3] < 160) continue
          x0 = Math.min(x0, x)
          x1 = Math.max(x, x1)
          y0 = Math.min(y0, y)
          y1 = Math.max(y, y1)
        }
      if (x1 <= x0 || y1 <= y0) throw Error('empty sprite ' + name + ' ' + col + ' ' + row)
      const sw = x1 - x0 + 1,
        sh = y1 - y0 + 1
      const scale = Math.min((w - 6) / sw, (h - 6) / sh)
      sheet.drawImage(
        c.canvas,
        x0,
        y0,
        sw,
        sh,
        col * w + (w - sw * scale) / 2,
        row * h + (h - sh * scale) / 2,
        sw * scale,
        sh * scale,
      )
    }
  save(sheet.canvas, name, 97)
}
await atlas('boss', [0, 770], [0], 384, 384, true)
await atlas('foes', [0, 362, 724, 1086], [0, 362, 724], 176, 176, true)
await atlas('gear', [0, 219, 421, 622, 829, 1042], [0, 218, 416, 632, 830, 1026], 152)
await atlas('boosts', [0, 223, 445, 665, 888, 1105, 1332, 1545], [0, 224, 438, 651], 192)
await atlas('crest', [0], [0], 864, 244)
console.log('Decoded assets:', (bytes / 1048576).toFixed(1), 'MiB')
if (bytes > 64 * 1048576) throw Error('Exceeded 64 MiB texture budget')
