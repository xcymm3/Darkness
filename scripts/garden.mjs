import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('public/garden', { recursive: true })
for (const name of ['idle', 'walk', 'map', 'boss', 'foes', 'hero', 'garden', 'gear', 'symbols']) {
  if (process.argv[2] && !process.argv.slice(2).includes(name)) continue
  const src = ['hero', 'garden'].includes(name) ? 'design/ux/preview/art' : 'art/garden'
  const image = await loadImage(src + '/' + name + '.png')
  const w =
    { symbols: 864, gear: 1152, hero: 1024, garden: 1440, boss: 768, foes: 960, idle: 960, walk: 960 }[
      name
    ] || image.width
  const c = createCanvas(w, Math.round((image.height * w) / image.width))
  const ctx = c.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, c.width, c.height)
  writeFileSync('public/garden/' + name + '.webp', c.toBuffer('image/webp', 92))
  console.log(name, image.width, image.height, c.width, c.height)
}
