// Bake the authored SVGs once, so WebViews never recolor individual fills.
import { readFileSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
const asset = (name) => new URL('../src/game/' + name, import.meta.url)
function save(name, c, quality = 94) {
  const bytes = c.toBuffer('image/webp', quality)
  writeFileSync(asset(name + '.webp'), bytes)
  console.log(name, c.width, c.height, bytes.length)
}
for (const name of ['ink-grove', 'ink-forest', 'ink-greenhouse']) {
  const source = await loadImage(readFileSync(asset(name + '.svg')))
  const surface = createCanvas(source.width, source.height)
  const ctx = surface.getContext('2d')
  if (name !== 'ink-greenhouse') {
    ctx.fillStyle = '#0b0a13'
    ctx.fillRect(0, 0, source.width, source.height)
  }
  ctx.drawImage(source, 0, 0)
  save(name, surface, 98)
}
// Transparent cut corners, opaque interior. The tooltip stretches with its text.
const frame = readFileSync(asset('ink-notice.svg'), 'utf8')
const notice = createCanvas(1260, 1080)
notice.getContext('2d').drawImage(await loadImage(Buffer.from(
  frame.replace('<svg ', '<svg width="1260" height="1080" '),
)), 0, 0)
save('ink-notice', notice, 99)
