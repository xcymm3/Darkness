// Agent Sprite Forge · offline review renderer. Node 22+, @napi-rs/canvas, FFmpeg, CodeArt2D.
import { createCanvas, Path2D, GlobalFonts } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync, existsSync, openSync, writeSync, closeSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import assert from 'node:assert/strict'
import { bind, at, sun, red, bone } from '../../../src/game/finale/ink.js'
import { stage } from './stage.mjs'
import { cores, drawCore } from '../../../src/game/finale/cores.js'
globalThis.Path2D = Path2D
const dir = fileURLToPath(new URL('.', import.meta.url))
const [cache, mode] = process.argv.slice(2)
assert(cache, 'Pass a temporary directory as the first argument.')
const work = resolve(cache),
  publish = mode === '--export'
const output = 'design/ux/star-empress/finale/animations'
mkdirSync(work, { recursive: true })
const fxDir = join(work, 'fx')
const spec = join(dir, 'nova.fx.json')
if (!existsSync(join(fxDir, 'fx-runtime.mjs'))) {
  const root = process.env.FORGE_SKILLS || join(homedir(), '.codex/skills')
  execFileSync(
    'python',
    [
      join(root, 'codeart2d/scripts/fx_build.py'),
      '--spec',
      spec,
      '--output-dir',
      fxDir,
      '--route',
      'vector',
      '--zoom',
      '2',
      '--export-runtime',
      '--strict-qc',
    ],
    { stdio: 'inherit' },
  )
}
const fx = await import(pathToFileURL(join(fxDir, 'fx-runtime.mjs')))
const clips = [
  ['ascend', '碎翼加冕', 115, { eclipse: 36, openGates: 47 }],
  ['enter', '永夜降临', 55, { reveal: 12 }],
  ['idle', '待机', 80],
  ['move', '浮行 · 右', 48],
  ['move-left', '浮行 · 左', 48],
  ['dance', '永夜轮舞', 100, { volleys: [20, 27, 34, 41, 48, 55, 62] }],
  ['fall', '群星坠落', 94, { impacts: [30, 48, 66] }],
  ['nova', '终焉星爆', 95, { rings: [35, 45, 55] }],
  ['summon', '星门敕令 · 八卫', 90, { openGates: 22 }],
  ['hurt', '受击', 21, { impact: 2 }],
  ['death', '星尽', 93, { collapse: 26, burst: 52 }],
].map(([id, title, n, events = {}]) => ({
  id,
  title,
  n,
  events,
  loop: ['idle', 'move', 'move-left'].includes(id),
  w: 720,
  h: 576,
}))
for (const [index, [id, label, ability]] of cores.entries()) {
  for (const [action, name, n, events] of [
    ['idle', '待机', 64, {}],
    ['attack', ability, 64, { cast: 21 }],
    ['break', '破碎', 51, { split: 15 }],
  ]) {
    clips.push({
      id: id + '-' + action,
      title: label + ' · ' + name,
      action,
      n,
      index,
      loop: action === 'idle',
      events,
      w: 400,
      h: 400,
    })
  }
}
function transparent(row, i) {
  const { id, w, h, n, index, action } = row
  const c = createCanvas(w, h),
    ctx = c.getContext('2d')
  bind(ctx)
  at(w / 2, h / 2, 0, () => {
    if (action) drawCore(index, action, i, n)
    else if (id === 'move-left') at(0, 0, 0, () => stage('move', i, n, fx), -1, 1)
    else stage(id, i, n, fx)
  })
  return c
}
function photo(row, i) {
  const c = transparent(row, i),
    ctx = c.getContext('2d')
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#092126'
  ctx.fillRect(0, 0, row.w, row.h)
  ctx.globalCompositeOperation = 'source-over'
  return c
}
function png(c, name) {
  writeFileSync(join(work, name + '.png'), c.toBuffer('image/png'))
}
function inspect() {
  const selected = {
    ascend: [0, 19, 30, 36, 44, 61, 72, 92, 114],
    enter: [3, 12, 15, 19, 21, 26, 30, 40, 54],
    dance: [6, 24, 31, 38, 43, 55, 61, 69, 80],
    fall: [14, 23, 29, 30, 34, 48, 63, 69, 74],
    nova: [5, 22, 31, 35, 41, 49, 58, 67, 78],
    summon: [17, 24, 31, 43, 49, 54, 64, 72, 85],
    death: [3, 18, 27, 36, 44, 48, 52, 61, 73],
  }
  const sheet = createCanvas(9 * 174, 7 * 140),
    ctx = sheet.getContext('2d')
  for (const [j, [id, indices]] of Object.entries(selected).entries()) {
    const row = clips.find((r) => r.id === id)
    for (const [i, k] of indices.entries()) ctx.drawImage(photo(row, k), 174 * i, 140 * j, 173, 139)
  }
  png(sheet, 'test-keys')
  for (const [id, i] of [
    ['idle', 12],
    ['ascend', 71],
    ['dance', 47],
    ['nova', 63],
  ])
    png(
      photo(
        clips.find((r) => r.id === id),
        i,
      ),
      'test-' + id,
    )
}
if (!mode) {
  inspect()
  process.exit(0)
}

const files = new Map(clips.map((c) => [c.id, c]))
const meta = {
  art_source: 'code',
  tool: 'Agent Sprite Forge / codeart2d',
  disclosure: 'code-drawn, no image model',
  scope: 'review only',
  concepts: ['../../phases.png', '../eternal-night.png', '../star-cores.png'],
  fps: 25,
  units: 'Frames and events are zero-based at 40 ms per frame. One-shots hold another 600 ms on replay.',
  clips: {},
  galleries: {},
}
const background = '#092126'
const raw = join(work, 'empress-' + process.pid + '.rgba')
function gif(name, w, h, loop, frames, drawFrame) {
  const fd = publish ? openSync(raw, 'wx') : null
  try {
    for (let i = 0; i < frames; i++) {
      const canvas = drawFrame(i)
      if (publish) writeSync(fd, canvas.getContext('2d').getImageData(0, 0, w, h).data)
    }
  } finally {
    if (publish) closeSync(fd)
  }
  if (!publish) return
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-nostdin',
    '-y',
    '-filter_complex_threads',
    '2',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    w + 'x' + h,
    '-framerate',
    '25',
    '-i',
    raw,
    '-filter_complex',
    '[0:v]split[a][b];[a]palettegen=max_colors=212:reserve_transparent=0[p];[b][p]paletteuse=dither=none',
    '-fps_mode',
    'passthrough',
    '-enc_time_base',
    '1:100',
    '-loop',
    '0',
    '-final_delay',
    loop ? '4' : '64',
    join(output, name + '.gif'),
  ])
  unlinkSync(raw)
}
function padding(p, w, h) {
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1
  for (let a = 3; a < p.length; a += 4) {
    if (p[a] < 24) continue
    const i = a >> 2,
      x = i % w,
      y = Math.floor(i / w)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return maxY < 0 ? Infinity : Math.min(minX, minY, w - 1 - maxX, h - 1 - maxY)
}
const qa = []
if (publish) mkdirSync(output, { recursive: true })
for (const row of clips) {
  const { id, title, n, w, h, loop, events } = row
  let first,
    minPadding = Infinity,
    edgeAt = 0,
    empty = 0
  gif(id, w, h, loop, n, (i) => {
    const c = transparent(row, i)
    const ctx = c.getContext('2d'),
      px = ctx.getImageData(0, 0, w, h).data
    const margin = padding(px, w, h)
    if (margin === Infinity) empty++
    if (margin < minPadding) {
      minPadding = margin
      edgeAt = i
    }
    if (i === 0 && loop) first = Buffer.from(px)
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = background
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
    return c
  })
  if (loop) {
    const extra = transparent(row, n).getContext('2d').getImageData(0, 0, w, h).data
    assert(first.equals(Buffer.from(extra)), id + ' wrap differs')
  }
  if (minPadding < 4) qa.push([id, minPadding, edgeAt])
  if (empty && !['death', 'break'].includes(row.action || id)) throw Error(id + ' has an empty frame')
  meta.clips[id] = {
    title,
    n,
    w,
    h,
    loop,
    durationMs: n * 40,
    events,
    minPadding,
    empty,
    ...(loop && { wrap: 'pixel exact at t + period' }),
  }
  console.log(id, 'padding', minPadding, 'frame', edgeAt, 'empty', empty)
}
if (qa.length) throw Error('Check edge clearance ' + JSON.stringify(qa))

// Preview boards use source frames, with independent playback clocks for the two ambient loops.
if (!publish) process.exit(0)
const font = process.env.FINALE_FONT || 'C:/Windows/Fonts/msyhbd.ttc'
if (existsSync(font)) GlobalFonts.registerFromPath(font, 'DuskCN')
const still = (key, i) => [key, Math.min(i, files.get(key).n - 1)]
function gallery(id, title, w, h, n, select) {
  const width = w * 2,
    height = (h + 43) * 2
  const canvas = createCanvas(width, height),
    ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const cards = new Map()
  gif(id, width, height, true, n, (i) => {
    ctx.fillStyle = '#050f13'
    ctx.fillRect(0, 0, width, height)
    for (const [cell, [key, time, heading]] of select(i).entries()) {
      const row = files.get(key),
        x = (cell % 2) * w,
        y = Math.floor(cell / 2) * (h + 43)
      const token = key + '-' + time
      if (!cards.has(token)) {
        const tile = createCanvas(w, h),
          tiny = tile.getContext('2d')
        tiny.imageSmoothingEnabled = true
        tiny.imageSmoothingQuality = 'high'
        tiny.drawImage(photo(row, time), 0, 0, w, h)
        if (key === 'idle' || key === 'move' || key === 'hurt' || time === row.n - 1) cards.set(token, tile)
        else ctx.drawImage(tile, x + 1, y, w - 2, h)
      }
      if (cards.has(token)) ctx.drawImage(cards.get(token), x + 1, y, w - 2, h)
      ctx.fillStyle = '#0e292c'
      ctx.fillRect(x + 1, y + h, w - 2, 42)
      const hue = row.action ? cores[row.index][3] : [sun, '#f88879', red, '#fabb8e'][cell]
      ctx.fillStyle = hue
      ctx.beginPath()
      for (let m = 0; m < 8; m++) {
        const a = (m * Math.PI) / 4,
          r = m % 2 ? 2 : 8
        ctx.lineTo(x + 21 + r * Math.cos(a), y + h + 21 + r * Math.sin(a))
      }
      ctx.fill()
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      ctx.fillStyle = bone
      ctx.font = 'bold 17px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
      ctx.fillText(heading || row.title, x + 39, y + h + 22)
      const part = row.action ? { idle: '待机', attack: cores[row.index][2], break: '破碎' }[row.action] : null
      if (part) {
        ctx.fillStyle = hue
        ctx.font = 'bold 15px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(part, x + w - 17, y + h + 22)
      }
    }
    if (i === 30 || i === 91 || i === 149) png(canvas, id + '-' + i)
    return canvas
  })
  meta.galleries[id] = { title, width, height, n }
}
gallery('skills', '三项技能与八卫召唤', 432, 346, 100, (i) =>
  ['dance', 'fall', 'nova', 'summon'].map((id) => still(id, i)),
)
gallery('cores', '四枚星核', 284, 284, 190, (i) =>
  cores.map(([key, title]) => {
    const [action, time] = i < 64 ? ['idle', i] : i < 128 ? ['attack', i - 64] : ['break', Math.min(50, i - 128)]
    return [key + '-' + action, time, title + '星核']
  }),
)
gallery('motion', '待机、浮行、受击与星葬', 380, 304, 240, (i) => {
  const h = i % 60
  return [
    ['idle', i % 80],
    ['move', i % 48],
    h < 21 ? ['hurt', h] : ['idle', 2 * (h - 21), '受击 · 恢复'],
    i < 55 ? still('enter', i) : i < 135 ? ['idle', i - 55, '永夜降临'] : still('death', i - 135),
  ]
})
writeFileSync(join(output, 'codeart-meta.json'), JSON.stringify(meta, null, 2) + '\n')
const index = [
  '# 星葬女皇 · 永夜化身',
  '',
  '[二阶段变身](ascend.gif) · [基础动作](motion.gif) · [三项技能与召唤](skills.gif) · [四枚星核对照](cores.gif)',
  '',
  '根据[永夜化身](../eternal-night.png)和[星核原画](../star-cores.png)绘制。使用 Agent Sprite Forge 的 codeart2d 分层绘制动作，变身起手沿用二阶段的矢量造型。从 V0.47.0 起，游戏与本预览共用角色和星核的绘制代码，实战中的星门、预警和飞弹由战斗逻辑控制。',
  '',
  '## 女皇',
  '',
  '| 动作 | 时长 | 播放 |',
  '| --- | --- | --- |',
  ...clips
    .filter((row) => !row.action)
    .map(
      (row) =>
        '| [' +
        row.title +
        '](' +
        row.id +
        '.gif) | ' +
        (row.n / 25).toFixed(2) +
        ' 秒 | ' +
        (row.loop ? '连续循环' : '单次') +
        ' |',
    ),
  '',
  '转阶段展开八道星门，召来 16 只高等小怪。常规施法的四门八卫单列，三个技能预览专门展示起手、预警与释放，以便观察弹道。场上位置和时间供审稿，不改变正式战斗。',
  '',
  '## 星核',
  '',
  '| 星核 | 待机 | 能力发动 | 破碎 |',
  '| --- | --- | --- | --- |',
  ...cores.map(
    ([key, name, ability]) =>
      '| ' +
      name +
      ' | [循环](' +
      key +
      '-idle.gif) | [' +
      ability +
      '](' +
      key +
      '-attack.gif) | [破碎](' +
      key +
      '-break.gif) |',
  ),
  '',
  '四枚星核都按 2.56 秒循环待机。能力发动为 2.56 秒，破碎为 2.04 秒。只有紫曜发射星矢，其余三枚分别演示加速、生命强化与星门增援。',
  '',
  '## 复现',
  '',
  '在仓库根目录运行 `node scripts/star-empress/finale/render.mjs <空的临时目录> --export`。需要项目依赖、支持 TypeScript 的 Node、FFmpeg、Python 与 Agent Sprite Forge。可用 FORGE_SKILLS 指定技能父目录，用 FINALE_FONT 指定中文字体。',
  '',
  '单项预览每秒 25 帧，单次动作末尾额外停留 0.6 秒以便重复观看。对照板为并排预览，单项文件保留原始节奏。动作编号、关键帧与画布余量见 [codeart-meta.json](codeart-meta.json)。',
  '',
]
writeFileSync(join(output, 'README.md'), index.join('\n'))
