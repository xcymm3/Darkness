// node scripts/monster-tiers/render.mjs <scratch-directory> [--export]
// Render a design-only comparison. No output path points into src or public.
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { clips } from '../../src/game/duskSprout.js'
import { skeleton, drawSprout, trails, effects } from './sprout.mjs'
import { sheet, species } from './board.mjs'

const [scratch, option] = process.argv.slice(2)
if (!scratch) throw Error('Pass a scratch directory for frames and verification.')
const tmp = resolve(scratch, 'sprout-comparison')
const out = option === '--export' ? resolve('design/ux/monster-tiers') : join(tmp, 'preview')
mkdirSync(out, { recursive: true })
function png(name, canvas) {
  writeFileSync(name, canvas.toBuffer('image/png'))
}
const indexed = (dir, i) => join(dir, String(i).padStart(3, '0') + '.png')
function bounds(canvas) {
  const w = canvas.width,
    h = canvas.height
  const a = canvas.getContext('2d').getImageData(0, 0, w, h).data
  let x = w,
    y = h,
    r = -1,
    b = -1
  for (let i = 3; i < a.length; i += 4) {
    if (a[i] < 48) continue
    const j = i >> 2
    x = Math.min(x, j % w)
    r = Math.max(r, j % w)
    y = Math.min(y, Math.floor(j / w))
    b = Math.max(b, Math.floor(j / w))
  }
  if (r < 0) return null
  return [x, y, r + 1, b + 1]
}
for (const [id, family] of Object.entries(species)) {
  const metrics = []
  for (let k = 0; k < 3; k++) {
    const canvas = createCanvas(1024, 720),
      c = canvas.getContext('2d')
    c.translate(512, 600)
    c.scale(2, 2)
    family.draw(c, k, id === 'sprout' ? skeleton('idle', 0) : null)
    const [x, y, r, b] = bounds(canvas)
    metrics.push([(r - x) / 2, (b - y) / 2])
  }
  for (const m of metrics)
    for (const dim of [0, 1])
      assert(Math.abs(m[dim] / metrics[0][dim] - 1) <= 0.1, id + ' exceeds reference size')
  console.log(id, metrics)
  png(join(out, id + '.png'), sheet(id, 'idle', 0, true))
}

// Test the full unclipped ink layer including petals and fragments, before
// the scene is painted. The measured edges must fit the true drawing cell.
const test = createCanvas(740, 454),
  ctx = test.getContext('2d')
function registration(p, k) {
  ctx.clearRect(0, 0, test.width, test.height)
  ctx.save()
  ctx.translate(370, 350)
  trails(ctx, p)
  drawSprout(ctx, k, p)
  effects(ctx, p, k)
  ctx.restore()
  const bb = bounds(test)
  if (!bb) return
  const [x, y, r, b] = bb
  assert(x > 60 && y > 15 && r < 680 && b < 415, 'Ink cropped at ' + [p.frame, k, bb])
  const anchor = 269 - (p.dead ? 0.32 * p.x : p.bite ? 0.55 * Math.max(0, p.x) + 0.14 * Math.min(0, p.x) : 0)
  const edges = [
    anchor + (x - 370) * 1.025,
    312 + (y - 350) * 1.025,
    512 - anchor - (r - 370) * 1.025,
    341 - 312 - (b - 350) * 1.025,
  ]
  assert(Math.min(...edges) >= 0, 'Edge overlap at ' + [p.frame, k, edges])
  return Math.floor(Math.min(...edges))
}

function encode(dir, id, n, finalDelay = 4) {
  const file = join(out, id + '.gif')
  execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    '25',
    '-i',
    join(dir, '%03d.png'),
    '-frames:v',
    String(n),
    '-filter_complex',
    '[0:v]split[s][a];[s]palettegen=stats_mode=full:max_colors=256:reserve_transparent=1[p];[a][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop',
    '0',
    '-final_delay',
    String(finalDelay),
    file,
  ])
  const details = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=width,height,duration:frame=pts_time',
      '-of',
      'json',
      file,
    ]),
  )
  const pixels = details.streams[0]
  assert.equal(pixels.width, 1536)
  assert.equal(pixels.height, 424)
  assert.equal(details.frames.length, n)
  for (const [i, f] of details.frames.entries()) assert(Math.abs(Number(f.pts_time) - i / 25) < 0.001)
  assert(Math.abs(Number(pixels.duration) - (n - 1) / 25 - finalDelay / 100) < 0.001)
  assert(readFileSync(file).includes(Buffer.from('NETSCAPE2.0\x03\x01\x00\x00', 'ascii')))
  console.log(id, n, 'frames at 25 fps,', Number(pixels.duration), 'seconds')
}

const reel = join(tmp, 'reel')
let serial = 0
mkdirSync(reel, { recursive: true })
function add(action, start, end, repeat = 1) {
  for (let i = 0; i < repeat; i++)
    for (let f = start; f <= end; f++) {
      const data = readFileSync(indexed(join(tmp, action), f))
      writeFileSync(indexed(reel, serial++), data)
    }
}
function joinMotion(from, to) {
  for (const t of [0.12, 0.45, 0.82])
    png(indexed(reel, serial++), sheet('sprout', 'idle', 0, false, { from, to, t }))
}

for (const [action, count] of Object.entries(clips)) {
  const dir = join(tmp, action)
  const loop = action === 'run' || action === 'idle'
  let clearance = Infinity
  mkdirSync(dir, { recursive: true })
  for (let i = 0; i < count; i++) {
    const p = skeleton(action, i)
    for (let k = 0; k < 3; k++) clearance = Math.min(clearance, registration(p, k) ?? Infinity)
    png(indexed(dir, i), sheet('sprout', action, i))
  }
  console.log(action, 'edge clearance', clearance)
  if (loop) {
    assert.deepEqual(skeleton(action, count), { ...skeleton(action, 0), frame: count })
    assert(
      sheet('sprout', action, count)
        .toBuffer('image/png')
        .equals(readFileSync(indexed(dir, 0))),
    )
  }
  if (option !== '--check') encode(dir, action, count, loop ? 4 : action === 'death' ? 56 : 32)
}
if (option !== '--check') {
  add('idle', 0, clips.idle - 1)
  joinMotion(['idle', clips.idle - 1], ['run', 1])
  add('run', 1, clips.run - 1)
  add('run', 0, clips.run - 1, 2)
  joinMotion(['run', clips.run - 1], ['bite', 0])
  add('bite', 0, clips.bite - 1)
  add('idle', 0, 10)
  add('death', 0, clips.death - 1)
  encode(reel, 'sprout-comparison', serial, 54)
}
