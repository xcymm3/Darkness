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
