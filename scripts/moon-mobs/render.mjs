import { Path2D } from '@napi-rs/canvas'
globalThis.Path2D = Path2D
// Preview only. Run node scripts/moon-mobs/render.mjs <scratch> [--export].
// The game never loads these files. Requires @napi-rs/canvas and ffmpeg on PATH.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, mkdirSync, openSync, readFileSync, writeFileSync, writeSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { draw, roster, clips, chargeView } from '../../src/game/moonMobs.js'
const [tmp, mode] = process.argv.slice(2)
const exporting = mode === '--export'
const W = 400,
  H = 272,
  rate = 25
const output = resolve('design/ux/moon-mobs')
const controls = { idle: '待机', death: '死亡', split: '裂成两只小芽', emerge: '破壳' }
const loop = (name) => name === 'idle' || name === 'move'
const pause = (name) => ['split', 'death', 'detonate'].includes(name)
const meta = {
  art_source: 'code',
  placeholder: false,
  disclosure: 'code-drawn, no image model',
  sha256: createHash('sha256')
    .update(readFileSync(new URL('../../src/game/moonMobs.js', import.meta.url)))
    .digest('hex'),
  fps: rate,
  directions: ['right', 'left'],
  clips: {},
}
mkdirSync(tmp, { recursive: true })
if (exporting) mkdirSync(output, { recursive: true })
const background = createCanvas(W, H)
const sky = background.getContext('2d')
const grad = sky.createRadialGradient(200, 142, 48, 200, 142, 234)
grad.addColorStop(0, '#153538')
grad.addColorStop(0.72, '#0a2125')
grad.addColorStop(1, '#041317')
sky.fillStyle = grad
sky.fillRect(0, 0, W, H)
const sprite = createCanvas(W, H),
  ctx = sprite.getContext('2d')
const frame = createCanvas(W, H),
  board = frame.getContext('2d')
function pose(id, action, i, n) {
  ctx.clearRect(0, 0, W, H)
  draw(ctx, id, action, i, n)
}
function preview(id, action, i, n) {
  board.drawImage(background, 0, 0)
  const charge = action === 'charge'
  const x = charge ? chargeView(i).shadow : 200
  const shrink =
    action === 'death' ? Math.max(0, Math.min(1, (24 - i) / 9)) : action === 'detonate' && i > 27 ? 0 : 1
  board.fillStyle = '#041015'
  board.beginPath()
  board.ellipse(x, 237, (id === 'bud' ? 56 : charge ? 75 : 94) * shrink, 7 * shrink, 0, 0, 2 * Math.PI)
  board.fill()
  board.drawImage(sprite, 0, 0)
}
function encode(src, w, h, file, view, repeat, delay = 4) {
  const adjust = view === 'left' ? 'hflip,' : view === 'both' ? 'split[l][r];[r]hflip[m];[l][m]hstack,' : ''
  const filter =
    '[0:v]' +
    adjust +
    'split[a][b];[a]palettegen=max_colors=160:reserve_transparent=0[p];[b][p]paletteuse=dither=none'
  execFileSync('ffmpeg', [
    '-nostdin',
    '-loglevel',
    'error',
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
    String(rate),
    '-i',
    src,
    '-filter_complex',
    filter,
    '-loop',
    repeat ? '0' : '-1',
    '-final_delay',
    String(delay),
    file,
  ])
}
function sample(id, a, n) {
  const times = {
    charge: [0, 12, 22, 27, 33, 39, 43, 52],
    shoot: [0, 9, 18, 19, 20, 22, 27, 36],
    detonate: [0, 11, 22, 27, 28, 31, 35, 40],
    split: [0, 6, 10, 12, 15, 18, 23, 33],
    death: [0, 2, 5, 10, 14, 18, 21, 25],
  }
  return times[a] ?? Array.from({ length: 8 }, (_, i) => Math.floor((i * n) / 8))
}
const iconSheet = createCanvas(8 * 64, 8 * 5 * 44)
const icon = iconSheet.getContext('2d')
icon.fillStyle = '#11292a'
icon.fillRect(0, 0, iconSheet.width, iconSheet.height)
const src = join(tmp, 'action.rgba')
const errors = []
const index = [
  '# 月影庭园 · 八种小怪动作预览',
  '',
  '[查看八怪总览](overview.gif) · 25 帧/秒 · 代码绘制，未接入游戏。每组左侧朝右、右侧朝左。单向待机与移动循环，其他单向片段播放一次。对照版为方便查看会重复播放。',
  '',
  '仅展示美术动作。近身扑击、顶撞和夹击沿用接触怪的设定，不新增技能判伤。冲锋、瞄准、自爆的预警分别为 0.9、0.8、1.1 秒。双生荚死亡时分裂，普通击杀烬灯菇不会触发自爆。',
  '',
]
for (const [ix, row] of roster.entries()) {
  const [id, label, move, skill, caption] = row
  const dest = join(output, id)
  if (exporting) mkdirSync(dest, { recursive: true })
  const sheet = createCanvas(8 * 164, Object.keys(clips(row)).length * 112),
    review = sheet.getContext('2d')
  const stages = Object.entries(clips(row))
  index.push('## ' + label, '', '| 动作 | 左右对照 | 向左 | 向右 | 时长 |', '|---|---|---|---|---|')
  for (const [line, [a, n]] of stages.entries()) {
    const snaps = sample(id, a, n)
    const fd = exporting ? openSync(src, 'w') : null
    let padding = Infinity,
      extent = [],
      first,
      empty = 0
    for (let i = 0; i < n; i++) {
      pose(id, a, i, n)
      const pixels = ctx.getImageData(0, 0, W, H).data
      if (i === 0) first = Buffer.from(pixels)
      let x1 = W,
        x2 = -1,
        y1 = H,
        y2 = -1
      for (let j = 3; j < pixels.length; j += 4)
        if (pixels[j] > 140) {
          const x = (j >> 2) % W,
            y = Math.floor(j / (4 * W))
          x1 = Math.min(x, x1)
          x2 = Math.max(x, x2)
          y1 = Math.min(y, y1)
          y2 = Math.max(y, y2)
        }
      if (x2 === -1) empty++
      const gutter = Math.min(x1, y1, W - 1 - x2, H - 1 - y2)
      if (gutter < padding) {
        padding = gutter
        extent = [i, x1, y1, x2, y2]
      }
      preview(id, a, i, n)
      if (i === 0 && a === 'idle') writeFileSync(join(tmp, id + '-full.png'), frame.toBuffer('image/png'))
      const k = snaps.indexOf(i)
      if (k >= 0) {
        review.drawImage(frame, k * 164, line * 112, 164, 112)
        icon.drawImage(sprite, k * 64, (ix * 5 + line) * 44, 64, 44)
      }
      if (exporting) writeSync(fd, board.getImageData(0, 0, W, H).data)
    }
    if (exporting) closeSync(fd)
    if (loop(a)) {
      pose(id, a, n, n)
      const last = Buffer.from(ctx.getImageData(0, 0, W, H).data)
      if (!last.equals(first))
        errors.push([id, a, 'loop', last.reduce((v, x, i) => v + Number(x !== first[i]), 0)])
    }
    if (padding < 5 || empty > (pause(a) ? 4 : a === 'emerge' ? 1 : 0))
      errors.push([id, a, padding, extent, empty])
    const name = controls[a] ?? (a === 'move' ? move : caption)
    meta.clips[id + '/' + a] = { frames: n, name, loop: loop(a), minPadding: padding }
    index.push(
      `| ${name} | [对照](${id}/${a}.gif) | [左](${id}/${a}-left.gif) | [右](${id}/${a}-right.gif) | ${(n / rate).toFixed(2)} 秒 |`,
    )
    if (exporting)
      for (const dir of ['left', 'right', 'both']) {
        const both = dir === 'both'
        encode(
          src,
          W,
          H,
          join(dest, a + (both ? '' : '-' + dir) + '.gif'),
          dir,
          loop(a) || both,
          both && !loop(a) ? 58 : 4,
        )
      }
  }
  index.push('')
  writeFileSync(join(tmp, id + '.png'), sheet.toBuffer('image/png'))
  console.log(id)
}
writeFileSync(join(tmp, 'small.png'), iconSheet.toBuffer('image/png'))
if (errors.length) {
  console.error(JSON.stringify(errors))
  process.exitCode = 1
}
if (exporting && !errors.length) {
  writeFileSync(join(output, 'codeart-meta.json'), JSON.stringify(meta, null, 2) + '\n')
  writeFileSync(
    join(output, 'README.md'),
    index.join('\n') +
      '\n从仓库根目录执行 `node scripts/moon-mobs/render.mjs <临时目录> --export` 可重新导出。需安装项目依赖、FFmpeg 和中文字体。左向由右向水平镜像得到。\n',
  )
}

// A synchronized review reel, one orientation so silhouettes stay readable.
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc', 'DuskCN')
const cw = 260,
  ch = 212,
  bw = cw * 4,
  bh = ch * 2
const gallery = createCanvas(bw, bh),
  g = gallery.getContext('2d')
const reel = join(tmp, 'overview.rgba'),
  fd = exporting ? openSync(reel, 'w') : null
const length = 167
function phase(row, time) {
  const [id, , , skill, , , stride, cast] = row
  const end = id === 'pod' ? 'split' : 'death'
  if (id === 'bud' && time < 13) return ['emerge', time]
  if (time < 32) return ['idle', time]
  if (time < 74) return ['move', (time - 32) % stride]
  const start = 74 + Math.floor((54 - cast) / 3)
  if (time < start) return ['idle', time - 74]
  if (time < start + cast) return [skill, time - start]
  const fall = 128 + { bat: 3, guard: 1, horn: 5, archer: 7, ember: 6, pod: 0, bell: 2, bud: 4 }[id]
  if (time >= fall) return [end, Math.min(time - fall, clips(row)[end] - 1)]
  return ['idle', time - start - cast]
}
for (let time = 0; time < length; time++) {
  if (!exporting && ![22, 95, 105, 143].includes(time)) continue
  g.fillStyle = '#041114'
  g.fillRect(0, 0, bw, bh)
  for (const [j, row] of roster.entries()) {
    const [id, label] = row
    const [a, i] = phase(row, time),
      info = meta.clips[id + '/' + a]
    pose(id, a, i, info.frames)
    preview(id, a, i, info.frames)
    const x = (j % 4) * cw,
      y = Math.floor(j / 4) * ch
    g.drawImage(frame, x + 1, y + 1, cw - 2, 176)
    g.fillStyle = '#0c2021'
    g.fillRect(x + 1, y + 177, cw - 2, 34)
    g.fillStyle = info.loop ? '#65c4ae' : '#fb4754'
    g.beginPath()
    g.moveTo(x + 13, y + 194)
    g.lineTo(x + 17, y + 189)
    g.lineTo(x + 21, y + 194)
    g.lineTo(x + 17, y + 199)
    g.fill()
    g.textAlign = 'left'
    g.font = 'bold 17px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
    g.fillStyle = '#ffedcb'
    g.fillText(label, x + 31, y + 200)
    g.textAlign = 'right'
    g.font = '15px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
    g.fillStyle = info.loop ? '#8dc2b9' : '#ffab90'
    g.fillText(info.name, x + cw - 16, y + 199)
  }
  if (exporting) writeSync(fd, g.getImageData(0, 0, bw, bh).data)
  else writeFileSync(join(tmp, 'overview' + time + '.png'), gallery.toBuffer('image/png'))
}
if (exporting) {
  closeSync(fd)
  encode(reel, bw, bh, join(output, 'overview.gif'), 'raw', true)
}
