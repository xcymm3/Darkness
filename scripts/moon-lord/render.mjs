import { Path2D } from '@napi-rs/canvas'
globalThis.Path2D = Path2D
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { mkdirSync, openSync, closeSync, writeSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { draw, actions } from '../../src/game/moonLord.js'
const [tmp, mode] = process.argv.slice(2),
  publish = mode === '--export'
const out = 'design/ux/moon-lord/animations',
  W = 680,
  H = 540
const layer = createCanvas(W, H),
  l = layer.getContext('2d'),
  frame = createCanvas(W, H),
  g = frame.getContext('2d')
const sheet = createCanvas(8 * 181, 8 * 144),
  s = sheet.getContext('2d')
const png = (a, name) => writeFileSync(join(tmp, name + '.png'), a.toBuffer('image/png'))
function render(row, i) {
  l.clearRect(0, 0, W, H)
  draw(l, row, i)
  g.fillStyle = '#0b2226'
  g.fillRect(0, 0, W, H)
  g.drawImage(layer, 0, 0)
}

const meta = {
  art_source: 'code',
  disclosure: 'code-drawn, no image model',
  tool: 'Agent Sprite Forge / codeart2d',
  concept: '../phases.png',
  scope: 'review only',
  width: W,
  height: H,
  fps: 25,
  sourceHash: createHash('sha256')
    .update(readFileSync(new URL('../../src/game/moonLord.js', import.meta.url)))
    .digest('hex'),
  clips: {},
}
const beats = {
  charge: { dash: 25, stop: 45 },
  moon: { impact: 30 },
  return: { dash: 25, brake: 45, reverse: 68, stop: 88 },
  cut: { impact: 35 },
  bloom: { split: 20, unfurl: 24, eyes: [38, 43, 48] },
  summon: { appear: [19, 22, 25] },
  death: { crown: 43 },
}
const raw = join(tmp, 'lord.rgba')
if (publish) mkdirSync(out, { recursive: true })
function encode(source, file, w, h, loop, reverse = false, retime = false) {
  const adjust = (reverse ? 'hflip,' : '') + (retime ? "settb=1/100,setpts='PTS-if(gte(N,68),2,0)'," : '')
  const filter =
    '[0:v]' +
    adjust +
    'split[a][b];[a]palettegen=max_colors=144:reserve_transparent=0[p];[b][p]paletteuse=dither=none'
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
    source,
    '-filter_complex',
    filter,
    '-fps_mode',
    'passthrough',
    '-enc_time_base',
    '1:100',
    '-loop',
    '0',
    '-final_delay',
    loop ? '4' : '64',
    join(out, file + '.gif'),
  ])
}
const index = [
  '# 月蚀庭主 · 动作预览',
  '',
  '[双阶段对照](overview.gif) · [变身](0-bloom.gif) · [造型原画](../phases.png)',
  '',
  '静态造型由玩家确认，动作按原画用代码分层绘制。待机和浮行连续循环，其余 GIF 在结尾多停 0.6 秒后重播，表中时长不计停顿。浮行、冲锋和缺月另附镜像。',
  '',
  '| 阶段 | 动作 | 镜像 | 时长 |',
  '| --- | --- | --- | --- |',
]

let errors = []
for (const [ix, row] of actions.entries()) {
  const [stage, name, label, n] = row,
    id = stage + '-' + name,
    loop = ['move', 'idle'].includes(name)
  let min = 999,
    at = -1
  const snap = Array.from({ length: 8 }, (_, j) => Math.round(((n - 1) * j) / 7))
  let first
  const fd = publish ? openSync(raw, 'w') : null
  const flip = ['move', 'charge', 'return', 'cut'].includes(name)
  for (let i = 0; i < n; i++) {
    render(row, i)
    if (publish) writeSync(fd, g.getImageData(0, 0, W, H).data)
    const pixels = l.getImageData(0, 0, W, H).data
    if (i === 0) first = Buffer.from(pixels)
    let x0 = W,
      x1 = 0,
      y0 = H,
      y1 = 0
    for (let a = 3; a < pixels.length; a += 4) {
      if (pixels[a] < 100) continue
      const point = a >> 2,
        x = point % W,
        y = Math.floor(point / W)
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    const pad = Math.min(x0, W - 1 - x1, y0, H - 1 - y1)
    if (pad < min) {
      min = pad
      at = [i, x0, x1, y0, y1]
    }
    if (snap.includes(i)) s.drawImage(frame, 181 * snap.indexOf(i), 144 * (ix % 8), 181, 144)
    if ((i === 0 && name === 'idle') || i === Math.floor(0.52 * n)) png(frame, id + (i === 0 ? '0' : ''))
  }
  if (loop) {
    render(row, n)
    if (!first.equals(Buffer.from(l.getImageData(0, 0, W, H).data))) errors.push(id + ' loop')
  }
  if (publish) {
    closeSync(fd)
    encode(raw, id, W, H, loop, false, name === 'return')
    if (flip) encode(raw, id + '-left', W, H, loop, true, name === 'return')
  }
  const duration = n * 40 - (name === 'return' ? 20 : 0)
  meta.clips[id] = {
    label,
    stage,
    frames: n,
    loop,
    mirror: flip,
    durationMs: duration,
    minPadding: min,
    events: beats[name] || {},
  }
  index.push(
    `| ${['一 → 二', '一', '二'][stage]} | [${label}](${id}.gif) | ${flip ? '[向左](' + id + '-left.gif)' : '—'} | ${(duration / 1000).toFixed(2)} 秒 |`,
  )
  console.log(id, min)
  if (min < 5) errors.push([id, min, at])
  if (ix % 8 === 7) png(sheet, 'sheet' + Math.floor(ix / 8))
}

if (errors.length) {
  console.error(errors)
  process.exit(1)
}
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc', 'DuskCN')
const chapters = [
  [0, 8],
  [1, 9],
  [2, 10],
  [3, 11],
  [4, 12],
  [7, 13],
  [5, 14],
  [6, 15],
]
const board = createCanvas(884, 396),
  brush = board.getContext('2d')
const reel = join(tmp, 'gallery.rgba')
const fd = publish ? openSync(reel, 'w') : null
let count = 0
for (const [part, indices] of chapters.entries()) {
  const frames = indices.map((k) => actions[k][3])
  const length = Math.max(...frames)
  for (let i = 0; i < length; i++) {
    if (!publish && i !== Math.floor(length * 0.47)) continue
    brush.fillStyle = '#061517'
    brush.fillRect(0, 0, 884, 396)
    for (const [col, k] of indices.entries()) {
      const row = actions[k],
        [stage, name, label, n] = row
      const x = col * 442
      // Phase one hovers at the destination while phase two returns.
      const rest = k === 3 && i >= 59
      if (rest) {
        l.clearRect(0, 0, W, H)
        l.save()
        l.translate(451 - 340 * 0.72, 166 - 166 * 0.72)
        l.scale(0.72, 0.72)
        draw(l, actions[1], i - 59)
        l.restore()
        g.fillStyle = '#0b2226'
        g.fillRect(0, 0, W, H)
        g.drawImage(layer, 0, 0)
      } else render(row, Math.min(n - 1, i))
      brush.save()
      brush.translate(x + 1, 0)
      brush.drawImage(frame, 0, 0, 440, 350)
      brush.restore()
      brush.fillStyle = '#102c2e'
      brush.fillRect(x + 1, 350, 440, 44)
      brush.fillStyle = ['#ffa47b', '#f9e3c3', '#ff7566'][stage]
      brush.font = 'bold 18px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
      brush.textAlign = 'left'
      brush.fillText(['变 身', '一阶段', '二阶段'][stage], x + 24, 378)
      brush.fillStyle = '#ffebce'
      brush.textAlign = 'right'
      brush.fillText(rest ? '穿庭结束' : label, x + 416, 378)
      brush.fillStyle = stage === 1 ? '#f5dcb2' : '#ed3641'
      brush.fillRect(x + 1, 350, (440 * (i + 1)) / length, 2)
    }
    if (publish) writeSync(fd, brush.getImageData(0, 0, 884, 396).data)
    if (i === Math.floor(length * 0.47)) png(board, 'chapter' + part)
    count++
  }
}
if (publish) {
  closeSync(fd)
  encode(reel, 'overview', 884, 396, true)
  meta.galleryFrames = count
  writeFileSync(join(out, 'codeart-meta.json'), JSON.stringify(meta, null, 2) + '\n')
  index.push(
    '',
    '## 动作与实机的关系',
    '',
    '- 穿庭蓄力 1 秒，直线冲刺 0.8 秒。穿庭·返在终点预警 0.9 秒再折返。',
    '- 落月在 1.2 秒砸下，缺月在 1.4 秒完成挥击，保留右侧缺口。预览的特效范围和召唤位置仅用于看动作。',
    '- 一阶段死亡用于跨过半血直接击杀的情况，二阶段登场供单独检查造型。正常转阶段使用月蚀变身。',
    '- 变身与死亡是展开演出的预览版，时长分别为 2.76 和 2.56 秒。当前游戏的转阶段特效为 0.78 秒，结算演出为 0.95 秒。本次没有改变游戏时钟、锁定角色或接入资源。',
    '',
    '从项目根目录执行 `node scripts/moon-lord/render.mjs <临时目录> --export` 重新生成。需有项目依赖、中文字体和 FFmpeg。',
  )
  writeFileSync(join(out, 'README.md'), index.join('\n') + '\n')
}
