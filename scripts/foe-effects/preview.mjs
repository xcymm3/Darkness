// Standalone choreography board using the approved actor rigs and the real field.
// Run from the repository root with Node 22.18+ and ffmpeg.
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas'
import { writeFileSync, openSync, writeSync, closeSync, mkdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { drawAttackBody, draw as mob } from '../../src/game/moonMobs.js'
import { drawDashBody } from '../../src/game/moonLord.js'
import * as fx from '../../src/game/charge.js'
globalThis.Path2D = Path2D
const { ground } = await import('../../src/game/ground.ts')
const { telegraph, bolt: oldBolt, enemyPose } = await import('./legacy.ts')
const { threats } = await import('../../src/game/battle.ts')
const [scratch, mode] = process.argv.slice(2)
const out = 'design/ux/foe-effects',
  publish = mode === '--export'
mkdirSync(scratch, { recursive: true })
if (publish) mkdirSync(out, { recursive: true })
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc', 'DuskCN')
const art = {}
for (const key of ['map', 'up', 'left']) art[key] = await loadImage('public/moon/' + key + '.webp')
const W = 384,
  H = 151,
  scale = 2,
  fps = 30
const { min, max, cos, sin, PI } = Math
const sat = (x) => max(0, min(1, x))
const field = createCanvas(640 * scale, 344 * scale)
const base = field.getContext('2d')
base.scale(scale, scale)
const ox = 457,
  oy = 251
base.drawImage(art.map, 0, 0, art.map.width, art.map.height, -ox, -oy, 1280, 688)
base.fillStyle = '#02111255'
base.fillRect(0, 0, 640, 344)
base.translate(-ox, -oy)
ground(base, ox, oy)
function at(g, x, y, theta, fn) {
  g.save()
  g.translate(x, y)
  g.rotate(theta)
  fn()
  g.restore()
}
function shadow(g, x, y, w) {
  g.fillStyle = '#00070bc4'
  g.beginPath()
  g.ellipse(x, y, w, w * 0.27, 0, 0, PI * 2)
  g.fill()
}
const cream = '#ffedcf',
  mint = '#8fddc9',
  red = '#ff4852'
function legend(g, text, badge, color) {
  g.save()
  g.font = 'bold 10px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
  g.textAlign = 'left'
  g.fillStyle = color
  g.fillText(badge, 11, 16)
  g.fillStyle = cream
  g.fillText(text, 39, 16)
  g.restore()
}
function witch(g, x, y, t, walk, dist, hit = -1) {
  const k = walk ? 48 + (Math.floor((16 * dist) / (137 * 0.64)) % 16) : Math.floor(t / 0.04) % 48
  shadow(g, x, y, 13)
  const face = walk ? 'up' : 'left'
  const dx = walk ? -22.5 : -13
  at(g, x, y, 0, () => {
    if (hit >= 0 && hit < 0.17) g.translate(3 * sin((PI * hit) / 0.17), 0)
    g.drawImage(art[face], (k % 8) * 148, Math.floor(k / 8) * 240, 148, 240, dx, -57.5, 37, 60)
  })
}
const start = 0.4
function charge(g, t, variant, boss = false, origin = null) {
  const second = boss && variant === 1
  const load = boss ? 1 : 0.9,
    speed = boss ? 300 : 320,
    range = boss ? 240 : 200,
    span = range / speed
  const u = t - start,
    age = u - load,
    ret = second && age >= span
  const phase = ret ? age - span - 0.9 : age
  const theta = origin?.angle ?? (boss ? 0.01 : 0.29)
  const heading = theta + (ret ? PI : 0)
  const px = origin?.x ?? (boss ? 72 : 91),
    py = origin?.y ?? (boss ? 84 : 69)
  const travel = min(max(phase * speed, 0), range)
  const distance = ret ? range - travel : travel
  const x = px + cos(theta) * distance,
    y = py + sin(theta) * distance
  const v = ret ? sat(1 + phase / 0.9) : sat(u / load)
  const old = !boss && variant === 0,
    minimal = !boss && variant === 1
  if (old && u >= 0 && age < 0) {
    telegraph(g, { x, y, start: 0, end: load, theta, length: range, kind: '冲锋' }, false, u, false)
  }
  if (old && age >= 0 && age < span) {
    g.save()
    enemyPose(g, { x, y, k: 3, dash: { theta }, wait: 0, freeze: 0, id: 1 }, { x: x + 55, y }, t, false)
    g.restore()
  }
  if (!old && !minimal)
    at(g, x, y, heading, () => {
      if (phase >= 0) fx.wake(g, phase, span, speed, boss)
      fx.brake(g, (phase - span) / 0.3, boss)
      if (ret && phase < 0) at(g, 0, 0, PI, () => fx.brake(g, (phase + 0.9) / 0.28, true))
    })
  if (boss) {
    const f = ret ? 45 + min(23, 23 * max(0, (phase + 0.9) / 0.9)) + 25 * max(0, phase) : max(0, u * 25)
    shadow(g, x, y + 40, 28)
    at(g, x, y, 0, () => {
      g.scale(0.21, 0.21)
      drawDashBody(g, second, min(second ? 101 : 58, f))
    })
  } else {
    shadow(g, x, y + 13, 18)
    at(g, x, y + 13, 0, () => {
      g.scale(0.193, 0.193)
      drawAttackBody(g, 'horn', max(0, min(53, u * 25)))
    })
  }
  if (!minimal && !old && u >= 0 && phase < 0) {
    if (!boss) fx.hornlight(g, x, y, v)
    at(g, x, y, heading, () => fx.brace(g, v, boss, ret))
  }
  if (origin) return
  const d = boss ? 151 : 143
  const wx = px + d * cos(theta),
    wy = py + d * sin(theta)
  const slide = boss ? 29 : 40
  const move = sat(((age + 0.04) * 137) / slide)
  witch(g, wx, wy - slide * move, t, move > 0 && move < 1, slide * move)
}
function shoot(g, t, variant, origin = null) {
  const old = variant === 0,
    hit = variant === 2
  const px = origin?.x ?? 88,
    py = origin?.y ?? 92,
    theta = origin?.angle ?? 0.093,
    d = 155
  const u = t - start,
    age = u - 0.8
  const x = px + cos(theta) * d,
    y = py + sin(theta) * d
  const frame = min(39, max(0, u * 25)),
    speed = 125
  const impact = (d - threats.bolt) / speed
  if (old && u >= 0 && age < 0)
    telegraph(g, { x: px, y: py, theta, start: 0, end: 0.8, length: 0, kind: '瞄准' }, false, u, false)
  at(g, px, py, theta, () => {
    shadow(g, -22, 22, 18)
    g.translate(-18, 25)
    g.scale(0.205, 0.205)
    drawAttackBody(g, 'archer', frame)
  })
  const dodge = hit ? 0 : sat(((age - 0.12) * 137) / 39)
  if (!origin) witch(g, x, y - 39 * dodge, t, dodge > 0 && dodge < 1, dodge * 39, hit ? age - impact : -1)
  at(g, px, py, theta, () => {
    if (!old && u >= 0 && age < 0) fx.nock(g, u / 0.8)
    if (age < 0) return
    if (!old) fx.flint(g, age, false)
    if (hit && age >= impact) {
      at(g, d - threats.bolt, 0, 0, () => fx.flint(g, age - impact, true))
    } else if (age < 3) at(g, age * speed, 0, 0, () => (old ? oldBolt(g, false) : fx.bolt(g, age)))
  })
}
const boards = [
  [
    'charge',
    2.8,
    charge,
    [
      ['原版', '长条预警', cream],
      [' A', '仅靠动作', cream],
      [' B', '角尖提示 · 蹄下碎屑', mint],
    ],
  ],
  [
    'bolt',
    3.6,
    shoot,
    [
      ['原版', '瞄准线 · 旧弹体', cream],
      ['改版', '灯弓蓄光 · 燃芯箭', mint],
      ['命中', '箭芯碎裂', red],
    ],
  ],
  [
    'eclipse',
    4.7,
    (g, t, i) => charge(g, t, i, true),
    [
      ['一阶', '穿庭 · 单月刃', cream],
      ['二阶', '穿庭·返 · 双月刃', red],
    ],
  ],
]
function encode(raw, file, w, h) {
  execFileSync('ffmpeg', [
    '-y',
    '-nostdin',
    '-loglevel',
    'error',
    '-filter_complex_threads',
    '2',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    w + 'x' + h,
    '-framerate',
    String(fps),
    '-i',
    raw,
    '-filter_complex',
    '[0:v]split[a][b];[a]palettegen=max_colors=160:reserve_transparent=0[p];[b][p]paletteuse=dither=none',
    '-loop',
    '0',
    '-final_delay',
    '3',
    file,
  ])
}
for (const [name, time, render, rows] of boards) {
  const board = createCanvas(W * scale, H * scale * rows.length)
  const g = board.getContext('2d')
  const raw = join(scratch, name + '.rgba')
  const fd = publish ? openSync(raw, 'w') : null
  const samples = { charge: [34, 44, 51], bolt: [31, 56, 71], eclipse: [38, 57, 74, 101] }[name]
  for (let i = 0; i < time * fps; i++) {
    if (!publish && !samples.includes(i)) continue
    for (const [r, [badge, label, color]] of rows.entries()) {
      g.save()
      g.translate(0, H * r * scale)
      g.drawImage(field, 0, 0, W * scale, H * scale, 0, 0, W * scale, H * scale)
      g.scale(scale, scale)
      g.beginPath()
      g.rect(0, 0, W, H)
      g.clip()
      render(g, i / fps, r)
      g.fillStyle = '#020e12b5'
      g.fillRect(0, 0, 156, 22)
      legend(g, label, badge, color)
      g.fillStyle = '#36504b'
      g.fillRect(0, 0, W, 0.75)
      g.restore()
    }
    if (samples.includes(i)) writeFileSync(join(scratch, name + i + '.png'), board.toBuffer('image/png'))
    if (publish) writeSync(fd, g.getImageData(0, 0, board.width, board.height).data)
  }
  if (publish) {
    closeSync(fd)
    encode(raw, join(out, name + '.gif'), board.width, board.height)
    unlinkSync(raw)
  }
  console.log(name)
}

// Same locked vectors, staggered starts and player path in both lanes.
function crowd(g, t, cues) {
  g.save()
  g.beginPath()
  g.rect(0, 0, 640, 344)
  g.clip()
  g.drawImage(field, 0, 0, 640, 344)
  const x0 = 320,
    y0 = 197
  for (const [i, [id, x, y, period]] of [
    ['bat', 116, 240, 32],
    ['guard', 117, 307, 46],
    ['bud', 99, 78, 32],
    ['ember', 350, 300, 40],
    ['bat', 508, 60, 32],
    ['pod', 569, 211, 42],
    ['guard', 397, 50, 46],
    ['bud', 538, 288, 32],
    ['bell', 73, 152, 48],
    ['bat', 215, 55, 32],
  ].entries()) {
    const angle = Math.atan2(y0 - y, x0 - x)
    at(g, x + cos(angle) * t * 18, y + sin(angle) * t * 18, 0, () => {
      g.scale(x < x0 ? 0.215 : -0.215, 0.215)
      g.translate(-202, -235)
      mob(g, id, 'idle', (t * 25 + 7 * i) % period, period)
    })
  }
  for (const [x, y, delay, mode] of [
    [190, 116, 0, 'horn'],
    [444, 273, 0.24, 'horn'],
    [452, 121, 0.11, 'bow'],
    [194, 275, 0.34, 'bow'],
  ]) {
    const side = x < x0 ? 1 : -1
    const origin = { x: x * side, y, angle: Math.atan2(y0 - y, Math.abs(x0 - x)) }
    g.save()
    g.scale(side, 1)
    if (mode === 'horn') charge(g, Math.max(t - delay, 0), cues ? 2 : 1, false, origin)
    else shoot(g, Math.max(t - delay, 0), 1, origin)
    g.restore()
  }
  const travel = min(85, max(0, (t - 1.21) * 137))
  witch(g, x0, y0 - travel, t, travel > 0 && travel < 85, travel)
  g.restore()
}
{
  const board = createCanvas(960, 1032),
    g = board.getContext('2d')
  const raw = join(scratch, 'crowd.rgba'),
    fd = publish ? openSync(raw, 'w') : null
  for (let i = 0; i < 111; i++) {
    if (!publish && ![38, 56, 75].includes(i)) continue
    for (let j = 0; j < 2; j++) {
      g.save()
      g.scale(1.5, 1.5)
      g.translate(0, 344 * j)
      crowd(g, i / fps, j)
      g.scale(1.25, 1.25)
      legend(g, j ? '角尖提示' : '仅靠动作', j ? ' B' : ' A', j ? mint : cream)
      g.fillStyle = '#36504b'
      g.fillRect(0, 0, 512, 1)
      g.restore()
    }
    if ([38, 56, 75].includes(i))
      writeFileSync(join(scratch, 'crowd' + i + '.png'), board.toBuffer('image/png'))
    if (publish) writeSync(fd, g.getImageData(0, 0, board.width, board.height).data)
  }
  if (publish) {
    closeSync(fd)
    encode(raw, join(out, 'crowd.gif'), board.width, board.height)
    unlinkSync(raw)
  }
}
