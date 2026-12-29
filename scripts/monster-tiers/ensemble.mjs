// Offline three-skin reels. From Darkness: node scripts/monster-tiers/ensemble.mjs <scratch> [--export] [id ...]
// No art here is referenced by the game's renderer.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { backdrop } from './board.mjs'
import { encode } from './gif.mjs'
import { pod, bud } from './seedlings.mjs'

const [scratch, ...args] = process.argv.slice(2)
if (!scratch) throw Error('Pass a scratch directory for offline review.')
const tmp = resolve(scratch, 'eight-families')
const out = args.includes('--export') ? resolve('design/ux/monster-tiers') : join(tmp, 'preview')
mkdirSync(out, { recursive: true })

// Each row is [action, caption, frames, repetitions]. Two or three steps
// make it easier to check the gait at normal speed in a short comparison.
const death = ['death', '死亡', 36]
const lineups = {
  bat: [
    ['夜翼蝠', '镰翼蝠', '蚀月蝠'],
    [['idle', '悬停', 40], ['move', '振翅', 14, 3], ['dive', '收翼俯冲', 44], death],
  ],
  guard: [
    ['苔甲卫', '铁苔卫', '荆冠甲卫'],
    [['idle', '待机', 44], ['move', '重步', 30, 2], ['ram', '顶甲撞击', 44], death],
  ],
  horn: [
    ['棘角兽', '镰角兽', '灾角兽'],
    [['idle', '待机', 44], ['move', '疾奔', 14, 3], ['charge', '蓄力冲锋', 63], death],
  ],
  archer: [
    ['灯弓偶', '双弦弩偶', '星弦弩偶'],
    [['idle', '待机', 46], ['move', '滑步', 27, 2], ['shoot', '拉弓放箭', 63], death],
  ],
  ember: [
    ['烬灯菇', '裂烬菇', '日蚀菇'],
    [
      ['idle', '待机', 42],
      ['move', '蹦跳', 18, 2],
      ['detonate', '膨胀自爆', 51],
      ['idle', '待机', 29],
      ['death', '普通击杀', 36],
    ],
  ],
  pod: [
    ['双生荚', '三生荚', '四相荚'],
    [
      ['idle', '待机', 42],
      ['move', '蠕行', 26, 2],
      ['contact', '接触', 25],
      ['split', '破荚分裂', 61],
    ],
  ],
  bell: [
    ['铃兰使', '双铃使', '星铃祭司'],
    [['idle', '待机', 46], ['move', '飘行', 34, 2], ['haste', '鸣铃加速', 55], death],
  ],
  bud: [
    ['小芽', '棘芽', '绯花芽'],
    [['emerge', '破壳', 26], ['idle', '待机', 36], ['move', '连跳', 15, 3], ['contact', '接触', 23], death],
  ],
}
// A single small file for sharing. Compile from the original frames, before
// GIF colour reduction. Repeating only the final pose gives each ending time.
if (args.includes('--movie')) {
  const files = ['ffconcat version 1.0']
  for (const id of ['archer', 'horn', 'bat', 'guard', 'ember', 'bell', 'pod', 'bud']) {
    const n = lineups[id][1].reduce((acc, [, , frames, times = 1]) => acc + frames * times, 0)
    for (let i = 0; i < n + (id === 'pod' ? 14 : 8); i++)
      files.push(`file '${id}/${String(Math.min(i, n - 1)).padStart(3, '0')}.png'\nduration 0.04`)
  }
  const list = join(tmp, 'overview.ffconcat')
  const movie = join(out, 'eight-families.mp4')
  writeFileSync(list, files.join('\n') + '\n')
  execFileSync('ffmpeg', [
    '-nostdin',
    '-v',
    'error',
    '-y',
    '-f',
    'concat',
    '-i',
    list,
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '3',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '18',
    '-movflags',
    '+faststart',
    movie,
  ])
  const frames = execFileSync('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=nb_frames',
    '-of',
    'csv=p=0',
    movie,
  ])
  assert.equal(Number(frames), files.length - 1)
  console.log('Combined preview:', Number(frames) / 25, 'seconds')
  process.exit(0)
}
const chosen = args.filter((a) => !a.startsWith('--'))
const ids = chosen.length ? chosen : Object.keys(lineups)
// Release Skia's native caches between families on small-memory machines.
if (ids.length > 1) {
  const flags = args.filter((a) => a.startsWith('--'))
  for (const id of ids)
    execFileSync(process.execPath, [process.argv[1], scratch, ...flags, id], { stdio: 'inherit' })
  process.exit(0)
}
const isLoop = (a) => a === 'idle' || a === 'move'
const phase = (a, i, n) => i / (isLoop(a) ? n : n - 1)
const name = (dir, f) => join(dir, String(f).padStart(3, '0') + '.png')
const sample = createCanvas(640, 460)
const sc = sample.getContext('2d')
function readPose(draw, tier, act, t) {
  sc.reset()
  sc.save()
  sc.translate(320, 358)
  draw(sc, tier, act, t)
  sc.restore()
  return sample.data()
}
function extent(a) {
  let l = 640,
    h = 0,
    r = 0,
    y = 460
  for (let i = 3; i < a.length; i += 4)
    if (a[i] > 6) {
      const ix = (i >> 2) % 640,
        iy = Math.floor(i / 2560)
      if (ix < l) l = ix
      if (ix > r) r = ix
      if (iy < y) y = iy
      if (iy > h) h = iy
    }
  if (l > r) return null
  assert(l > 1 && r < 638 && y > 1 && h < 458, 'outside sampling surface')
  return [l - 320, y - 358, r - 319, h - 357]
}
// Compute a single camera for every pose and costume of this species.
// This deliberately measures the ink before the shadow and label layers.
function measure(id, draw, sequence) {
  const sizes = [],
    box = [0, 0, 0, 0]
  const shots = []
  let top = 0
  for (let k = 0; k < 3; k++) {
    const a = readPose(draw, k, 'idle', 0)
    const [l, y, r, b] = extent(a)
    top = Math.min(top, y)
    const w = r - l,
      h = b - y
    if (k)
      for (const [i, dim] of [w, h].entries())
        assert(Math.abs(dim / sizes[0][i] - 1) < 0.101, id + ' size mismatch ' + [k, sizes[0], w, h])
    sizes.push([w, h])
    shots.push((l + r) / 2)
    for (const [act, , n] of sequence) {
      if (isLoop(act)) {
        const start = Buffer.from(readPose(draw, k, act, 0)),
          end = readPose(draw, k, act, 1)
        let delta = 0
        for (let j = 3; j < end.length; j += 4) delta += Math.abs(start[j] - end[j])
        assert(delta < 255 * 3, id + ' ' + act + ' loop seam ' + delta / 255)
      }
      let alive = 0
      for (let i = 0; i < n; i++) {
        const edges = extent(readPose(draw, k, act, phase(act, i, n)))
        if (!edges) continue
        alive++
        for (let d = 0; d < 4; d++) box[d] = (d < 2 ? Math.min : Math.max)(box[d], edges[d])
      }
      assert(alive > n * 0.62, id + ' ' + act + ' missing poses')
      if (act === 'death' || act === 'detonate')
        assert(!extent(readPose(draw, k, act, 1)), id + ' ' + act + ' final frame')
    }
  }
  const [l, y, r, b] = box
  assert(l > -238 && y > -268 && r < 238 && b < 58, 'art exceeds the supersampling layer')
  const zoom = Math.min(2.1, 478 / (r - l), 273 / (b - y), 251 / -y, 381 / sizes[0][0])
  const anchor = Math.min(495 - r * zoom, Math.max(17 - l * zoom, 256 - zoom * shots[0]))
  const ground = Math.min(312, 331 - b * zoom)
  assert(ground + y * zoom >= 56 - 1e-3)
  console.log(
    id,
    JSON.stringify({
      sizes,
      box,
      zoom: +zoom.toFixed(3),
      anchor: Math.round(anchor),
      ground: Math.round(ground),
    }),
  )
  // Flyers have air between the feet and the shadow. Keep it in the framing.
  const plateZoom = Math.min(1.85, 387 / sizes[0][0], 241 / sizes[0][1], 262 / -top)
  assert(312 + top * plateZoom >= 49)
  return { zoom, anchor, ground, plateZoom, center: shots[0], base: sizes[0] }
}
function caption(g, s) {
  g.save()
  g.translate(768, 32)
  g.font = 'bold 22px InkTitle, Lantern, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#0e262b'
  g.fillRect(-15, -12, 30, 24)
  const start = -(s.length - 1) * 13
  g.fillStyle = '#f0ddb9'
  for (let i = 0; i < s.length; i++) g.fillText(s[i], start + 26 * i, 0)
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.translate(24 - start, 0)
    g.fillStyle = '#ec3445'
    g.fill(new Path2D('M0 -5L3 0L0 5L-3 0Z'))
    g.fillStyle = '#48706a'
    g.fill(new Path2D('M8 -1L65 0L8 1Z'))
    g.restore()
  }
  g.restore()
}
function shadow(g, id, k, w, act, t) {
  const fade =
    act === 'death'
      ? 1 - Math.min(1, Math.max(0, (t - 0.4) * 2.1))
      : act === 'detonate'
        ? 1 - Math.min(1, Math.max(0, (t - 0.52) * 6))
        : 1
  function pool(x, r, opacity) {
    if (opacity <= 0) return
    g.save()
    g.globalAlpha = opacity
    for (let j = 0; j < 2; j++) {
      g.beginPath()
      g.ellipse(x, 0, r * (1 - 0.15 * j), Math.min(9, 0.105 * r) * (1 - j * 0.41), 0, 0, Math.PI * 2)
      g.fillStyle = j ? '#030c10' : '#051317ad'
      g.fill()
    }
    g.restore()
  }
  if (act === 'split') {
    const open = Math.max(0, Math.min(1, (t - 0.26) / 0.36))
    pool(0, w * 0.5, 1 - open)
    for (let u = 0; u < k + 2; u++) pool(79 * (u - (k + 1) * 0.5), 31, open)
  } else pool(0, w * (id === 'bat' ? 0.31 : 0.47), fade * (id === 'bat' ? 0.74 : 1))
}
function studio(id, draw, names, view) {
  const layer = createCanvas(960, 660),
    c = layer.getContext('2d')
  const frame = createCanvas(1536, 424),
    g = frame.getContext('2d')
  return function paint(act, t, captionText, still = false, strideWeight = 1) {
    const res = still ? 1.5 : 1
    const board = still ? createCanvas(2304, 636) : frame
    const ctx = still ? board.getContext('2d') : g
    ctx.reset()
    ctx.drawImage(backdrop('family-' + id, res, names), 0, 0)
    ctx.save()
    ctx.scale(res, res)
    if (!still) caption(ctx, captionText)
    const zoom = still ? view.plateZoom : view.zoom
    const x = still ? 256 - view.center * zoom : view.anchor
    for (let k = 0; k < 3; k++) {
      c.reset()
      c.save()
      c.translate(480, 540)
      c.scale(2, 2)
      draw(c, k, act, t, strideWeight)
      c.restore()
      ctx.save()
      ctx.translate(x + k * 512, still ? 312 : view.ground)
      ctx.scale(zoom, zoom)
      shadow(ctx, id, k, view.base[0], act, t)
      ctx.scale(0.5, 0.5)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(layer, -480, -540)
      ctx.restore()
    }
    ctx.restore()
    return board.toBuffer('image/png')
  }
}

for (const id of ids) {
  assert(Object.hasOwn(lineups, id), 'Unknown family: ' + id)
  const [names, sequence] = lineups[id]
  const draw = id === 'pod' ? pod : id === 'bud' ? bud : (await import('./' + id + '.mjs')).animate
  const view = measure(id, draw, sequence)
  const paint = studio(id, draw, names, view)
  if (id !== 'archer' && id !== 'horn') writeFileSync(join(out, id + '.png'), paint('idle', 0, '', true))
  if (args.includes('--plates')) continue
  const dir = join(tmp, id)
  mkdirSync(dir, { recursive: true })
  const exportedClips = new Set()
  let f = 0
  for (const [act, label, n, times = 1] of sequence) {
    const start = f
    for (let i = 0; i < n; i++) {
      if (!args.includes('--check') || i % 4 === 0 || i === n - 1)
        writeFileSync(name(dir, f), paint(act, phase(act, i, n), label))
      f++
    }
    if (args.includes('--check')) continue
    if (args.includes('--clips') && !exportedClips.has(act)) {
      exportedClips.add(act)
      const subdir = join(dir, act)
      mkdirSync(subdir, { recursive: true })
      for (let i = 0; i < n; i++) copyFileSync(name(dir, start + i), name(subdir, i))
      encode(dir, subdir, act, n, isLoop(act) ? 4 : 32)
    }
    for (let j = 1; j < times; j++)
      for (let i = 0; i < n; i++) copyFileSync(name(dir, start + i), name(dir, f++))
  }
  if (args.includes('--check')) continue
  // A gallop starts with the paws spread, and a crawl with staggered roots.
  // Ease only the two cuts in the reel, leaving standalone cycles untouched.
  if (id === 'horn' || id === 'pod') {
    const offset = sequence[0][2]
    const [act, label, period, cycles] = sequence[1]
    for (const [j, weight] of [0.18, 0.49, 0.84].entries()) {
      for (const i of [j, period * cycles - 1 - j]) {
        writeFileSync(name(dir, offset + i), paint(act, (i % period) / period, label, false, weight))
      }
    }
  }
  encode(out, dir, id + '-comparison', f, id === 'pod' ? 62 : 38)
}
