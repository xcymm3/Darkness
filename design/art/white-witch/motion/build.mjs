// Usage: node build.mjs [--gif]   (the optional review reel requires FFmpeg)
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { frame, size, directions } from './rig.mjs'

const dir = fileURLToPath(new URL('.', import.meta.url))
const { width: w, height: h } = size
const cols = 8,
  ms = 40
const clips = { idle: { start: 0, count: 48 }, walk: { start: 48, count: 16 } }
const save = (canvas, p) => writeFileSync(p, canvas.toBuffer('image/png'))
const pixels = (c) => c.getContext('2d').getImageData(0, 0, w, h).data
const diff = (a, b) => {
  let change = 0
  for (let i = 0; i < a.length; i += 4) {
    for (let j = 0; j < 3; j++) change += Math.abs(a[i + j] * a[i + 3] - b[i + j] * b[i + 3])
    change += 255 * Math.abs(a[i + 3] - b[i + 3])
  }
  return change / (255 * 255 * 4)
}
const sheets = directions.map((name, d) => {
  const sheet = createCanvas(cols * w, 8 * h)
  for (const [clip, { start, count }] of Object.entries(clips)) {
    const walk = clip === 'walk'
    let margin = Infinity
    const frames = []
    for (let n = 0; n < count; n++) {
      const art = frame(d, walk, n / count)
      const p = pixels(art)
      frames.push(p)
      for (let k = 3; k < p.length; k += 4)
        if (p[k] > 10) {
          const x = (k >> 2) % w,
            y = Math.floor(k / 4 / w)
          margin = Math.min(margin, x, y, w - 1 - x, h - 1 - y)
        }
      sheet.getContext('2d').drawImage(art, (n % cols) * w, Math.floor((start + n) / cols) * h)
    }
    const delta = frames.map((a, i) => diff(a, frames[(i + 1) % count]))
    const end = diff(frames[0], pixels(frame(d, walk, 1)))
    console.log(
      name,
      clip,
      'margin',
      margin,
      'wrap vs max',
      Math.round(delta.at(-1)),
      Math.round(Math.max(...delta)),
      'period error',
      end,
    )
    assert(margin >= 1 && Math.min(...delta) > 0 && end < 1)
    if (!walk) {
      for (const p of frames)
        assert.equal(diff(p.subarray(211 * w * 4), frames[0].subarray(211 * w * 4)), 0)
    }
  }
  save(sheet, join(dir, name + '.png'))
  return sheet
})
const spec = { ...size, columns: cols, frameMs: ms, loop: true, directions, clips }
writeFileSync(join(dir, 'clips.json'), JSON.stringify(spec, null, 2) + '\n')
if (process.argv.includes('--gif')) {
  const temp = mkdtempSync(join(tmpdir(), 'witch-reel-'))
  const count = clips.idle.count
  for (let n = 0; n < count; n++) {
    const c = createCanvas(1000, 636)
    const g = c.getContext('2d')
    g.fillStyle = '#040d10'
    g.fillRect(0, 0, 1000, 636)
    const text = (str, x, y, font, color) => {
      g.font = font
      g.fillStyle = color
      g.textAlign = 'center'
      g.fillText(str, x, y)
    }
    function rule(y) {
      g.fillStyle = '#285055'
      g.fillRect(25, y, 950, 1)
      for (const x of [25, 975]) text('✦', x, y + 5, '16px serif', '#c4b697')
    }
    text('DARKNESS', 82, 43, 'bold 15px Georgia', '#f9e6c6')
    text('白发魔女', 938, 43, 'bold 16px "Microsoft YaHei"', '#efdbc0')
    rule(67)
    rule(346)
    rule(614)
    for (let i = 0; i < 4; i++) {
      const x = 194 + i * 218
      text(['上', '下', '左', '右'][i], x, 44, 'bold 20px "Microsoft YaHei"', '#fbebcf')
      for (const [row, { start, count }] of Object.values(clips).entries()) {
        const y = 318 + row * 267
        const f = start + (n % count)
        g.beginPath()
        g.ellipse(x, y, 47, 6, 0, 0, Math.PI * 2)
        g.fillStyle = '#13292e'
        g.fill()
        g.drawImage(sheets[i], (f % 8) * w, Math.floor(f / 8) * h, w, h, x - 112, y - 232, w, h)
      }
    }
    for (let r = 0; r < 2; r++) {
      const y = 204 + 267 * r
      text('✦', 56, y - 33, '18px serif', '#df2734')
      text(r ? '走路' : '待机', 56, y, 'bold 20px "Microsoft YaHei"', '#f9e6c6')
      text(r ? 'WALK' : 'IDLE', 56, y + 20, '13px Georgia', '#85aaa9')
    }
    save(c, join(temp, n + '.png'))
  }
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-framerate',
    String(1000 / ms),
    '-i',
    join(temp, '%d.png'),
    '-filter_complex',
    'split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-loop',
    '0',
    '-y',
    join(dir, 'preview.gif'),
  ])
  for (let n = 0; n < count; n++) unlinkSync(join(temp, n + '.png'))
  rmdirSync(temp)
}
