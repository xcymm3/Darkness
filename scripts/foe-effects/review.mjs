// Standalone choreography board using the approved actor rigs and the real field.
// Run from the repository root with Node 22.18+ and ffmpeg.
import { createCanvas, GlobalFonts, loadImage, Path2D } from '@napi-rs/canvas'
import { writeFileSync, openSync, writeSync, closeSync, mkdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { drawAttackBody } from '../../src/game/moonMobs.js'
import * as empress from '../../src/game/starEmpress.js'
import * as lord from '../../src/game/moonLord.js'
import * as fx from '../../src/game/wards.js'
globalThis.Path2D = Path2D
const { ground } = await import('../../src/game/ground.ts')

const { threats, starHit } = await import('../../src/game/battle.ts')
const [scratch, mode] = process.argv.slice(2)
const out = 'design/ux/foe-effects/wards',
  publish = mode === '--export'
mkdirSync(scratch, { recursive: true })
if (publish) mkdirSync(out, { recursive: true })
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc', 'DuskCN')
const art = {}
for (const key of ['map', 'up', 'left', 'right']) art[key] = await loadImage('public/moon/' + key + '.webp')
const scale = 2,
  fps = 20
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
  mint = '#8fddc9'
function witch(g, x, y, t, walk, dist, hit = -1, to = 'up') {
  const k = walk ? 48 + (Math.floor((16 * dist) / (137 * 0.64)) % 16) : Math.floor(t / 0.04) % 48
  shadow(g, x, y, 13)
  const face = walk ? to : 'left'
  const dx = walk ? (to === 'right' ? -23.5 : -22.5) : -13
  at(g, x, y, 0, () => {
    if (hit >= 0 && hit < 0.17) g.translate(3 * sin((PI * hit) / 0.17), 0)
    g.drawImage(art[face], (k % 8) * 148, Math.floor(k / 8) * 240, 148, 240, dx, -57.5, 37, 60)
  })
}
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
    '[0:v]split[a][b];[a]palettegen=max_colors=224:reserve_transparent=0[p];[b][p]paletteuse=dither=none',
    '-loop',
    '0',
    '-final_delay',
    '5',
    file,
  ])
}
function caption(g, w, who, name, info) {
  g.fillStyle = '#081315'
  g.fillRect(0, 0, w, 28)
  g.font = 'bold 12px DuskCN,"Microsoft YaHei","Noto Sans CJK SC",sans-serif'
  g.fillStyle = '#ff5360'
  g.fillText(who, 12, 18)
  const x = g.measureText(who).width + 23
  g.fillStyle = cream
  g.fillText(name, x, 18)
  g.textAlign = 'right'
  g.fillStyle = mint
  g.fillText(info, w - 12, 18)
}
function scene(g, w, h) {
  g.drawImage(field, 172 * scale, 0, w * scale, h * scale, 0, 28, w, h)
  g.fillStyle = '#00101366'
  g.fillRect(0, 28, w, h)
  g.translate(0, 28 + h / 2)
}
function step(g, x, y, t, u, d, theta = 0) {
  const moved = min(d, max(0, u - 0.18) * 137)
  witch(g, x + moved * cos(theta), y + moved * sin(theta), t, moved > 0 && moved < d, moved, -1, 'right')
}
function boss(g, t, i, w, h, isQueen) {
  const phase = i + 1,
    part = Math.floor(t / 2.65),
    u = Number((t - part * 2.65 - 0.25).toFixed(3))
  const key = isQueen ? ['star', 'ring', 'diagonal'][part] : i ? 'cut' : 'moon'
  const rig = isQueen ? empress : lord
  const row = rig.actions.find((r) => r[0] === phase && r[1] === key)
  const delay = isQueen ? (i ? 1 : 1.35) : i ? 1.4 : 1.2
  const hit = Math.round(delay * 25),
    frame = max(0, min(row[3] - 1, u < delay ? (u * hit) / delay : hit + (u - delay) * 25))
  caption(g, w, isQueen ? '星葬女皇' : '月蚀庭主', (i ? 'Ⅱ   ' : 'Ⅰ   ') + row[2], delay.toFixed(2) + ' s')
  scene(g, w, h)
  const x = isQueen ? 270 : 232
  const diag = key === 'diagonal'
  at(g, x, 0, diag ? PI / 4 : 0, () => fx.ward(g, diag ? 'star' : key, threats, u, delay, phase))
  shadow(g, 66, 50, 38)
  at(g, 66, 0, 0, () => {
    g.scale(0.23, 0.23)
    g.translate(-340, -263)
    rig.draw(g, row, frame, true)
  })
  step(
    g,
    x,
    0,
    t,
    u,
    { moon: 99, cut: 80, star: 78, diagonal: 78, ring: 18 }[key],
    key === 'star' ? PI / 4 : 0,
  )
}
function mushroom(g, t, i, w, h) {
  caption(g, w, '烬灯菇', '自爆', '1.10 s')
  scene(g, w, h)
  const u = Number((t - 0.3).toFixed(3))
  at(g, 144, 0, 0, () => {
    fx.ward(g, 'mushroom', threats, u, 1.1)
    if (u < 1.1) {
      shadow(g, 0, 5, 18)
      g.translate(0, 8)
      g.scale(0.245, 0.245)
      drawAttackBody(g, 'ember', max(0, u * 25))
    } else fx.spark(g, (u - 1.1) / 0.42, true)
  })
  step(g, 194, 0, t, u, 66)
}
function archer(g, t, i, w, h) {
  const u = t - 0.3,
    age = u - 0.8,
    d = 155,
    speed = 125,
    contact = (d - threats.bolt) / speed
  const angle = 0.13,
    px = 79,
    py = 2
  caption(g, w, '灯弓偶', i ? '烬羽箭  ·  命中' : '烬羽箭  ·  侧移', '0.80 s')
  scene(g, w, h)
  at(g, px, py, angle, () => {
    shadow(g, -22, 22, 18)
    g.translate(-18, 25)
    g.scale(0.205, 0.205)
    drawAttackBody(g, 'archer', min(39, max(0, u * 25)))
  })
  const dodge = i ? 0 : sat(((age - 0.12) * 137) / 39)
  witch(
    g,
    px + d * cos(angle),
    py + d * sin(angle) - 39 * dodge,
    t,
    dodge > 0 && dodge < 1,
    39 * dodge,
    i ? age - contact : -1,
  )
  at(g, px, py, angle, () => {
    if (age < 0) {
      fx.spark(g, u / 0.8, false)
      return
    }
    if (i && age >= contact) at(g, d - threats.bolt, 0, 0, () => fx.spark(g, (age - contact) / 0.32, true))
    else at(g, age * speed, 0, 0, () => fx.arrow(g, age))
  })
}
function render(name, draw, n, w, h, z, frames, checks) {
  const W = Math.round(n * w * z),
    H = Math.round((h + 28) * z)
  const canvas = createCanvas(W, H),
    g = canvas.getContext('2d')
  const raw = join(scratch, name + '.rgba'),
    fd = publish ? openSync(raw, 'w') : null
  try {
    for (let f = 0; f < frames; f++) {
      if (!publish && !checks.includes(f)) continue
      g.fillStyle = '#02070d'
      g.fillRect(0, 0, W, H)
      for (let i = 0; i < n; i++) {
        g.save()
        g.scale(z, z)
        g.translate(i * w, 0)
        g.beginPath()
        g.rect(1, 0, w - 2, h + 28)
        g.clip()
        draw(g, f / fps, i, w, h)
        g.restore()
      }
      if (checks.includes(f)) writeFileSync(join(scratch, name + f + '.png'), canvas.toBuffer('image/png'))
      if (publish) writeSync(fd, g.getImageData(0, 0, W, H).data)
    }
  } finally {
    if (publish) closeSync(fd)
  }
  if (publish) {
    try {
      encode(raw, join(out, name + '.gif'), W, H)
    } finally {
      unlinkSync(raw)
    }
  }
  console.log(name, W, H, frames)
}
// Stay clear of subpixel antialiasing at the edge of Skia's flattened arcs.
function checkContours() {
  const g = createCanvas(2, 2).getContext('2d')
  const r = threats
  for (const kind of ['moon', 'mushroom', 'cut', 'star', 'ring']) {
    const mask = fx.contour(kind, r)
    let checked = 0
    for (let x = -160.5; x < 161; x += 2)
      for (let y = -160.5; y < 161; y += 2) {
        const rad = Math.hypot(x, y)
        let inside
        if (kind === 'cut') {
          const a = r.arc - Math.abs(Math.atan2(y, x))
          const z = rad * cos(a)
          const side = Math.hypot(rad * sin(a), z - max(r.inner + r.pad, min(z, r.outer - r.pad)))
          if (
            min(Math.abs(rad - r.inner), Math.abs(rad - r.outer)) < 0.35 ||
            (a > 0 && Math.abs(side - r.pad) < 0.35)
          )
            continue
          inside = rad >= r.inner && rad <= r.outer && (a <= 0 || side <= r.pad)
        } else if (kind === 'star' || kind === 'ring') {
          if (kind === 'ring' && min(Math.abs(rad - r.crownInner), Math.abs(rad - r.crownOuter)) < 0.35)
            continue
          inside = starHit({ x: 0, y: 0, theta: 0, kind: kind === 'star' ? '星裁' : '空冕' }, { x, y })
        } else {
          if (Math.abs(rad - r[kind]) < 0.35) continue
          inside = rad <= r[kind]
        }
        if (g.isPointInPath(mask, x, y) !== inside) throw Error([kind, x, y, inside].join(' '))
        checked++
      }
    console.log(kind, checked, 'samples OK')
  }
}
checkContours()
render('spores', mushroom, 1, 312, 184, 2, 48, [21, 27, 30])
render('arrow', archer, 2, 320, 152, 1.6, 68, [17, 37, 46])
render('moon', (g, ...args) => boss(g, ...args, false), 2, 368, 268, 1.5, 53, [19, 26, 31])
render('stars', (g, ...args) => boss(g, ...args, true), 2, 440, 332, 1.25, 159, [22, 73, 81, 128])
