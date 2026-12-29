// Draw only the review stage; the labels and scenery never enter the sprite layer.
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas'
import { drawArcher } from './archer.mjs'
import { drawHorn } from './horn.mjs'
import { skeleton, drawSprout, trails, effects } from './sprout.mjs'

globalThis.Path2D = Path2D
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyhbd.ttc', 'Lantern')
GlobalFonts.registerFromPath('C:/Windows/Fonts/simkai.ttf', 'InkTitle')

export const species = {
  sprout: { names: ['暮芽灵', '棘芽灵', '噬月花兽'], zoom: 1.2, x: 272, draw: drawSprout },
  archer: { names: ['灯弓偶', '双弦弩偶', '星弦弩偶'], zoom: 1.52, x: 269, draw: drawArcher },
  horn: { names: ['棘角兽', '镰角兽', '灾角兽'], zoom: 1.45, x: 246, draw: drawHorn },
}
const column = 512,
  W = column * 3,
  H = 424,
  ground = 312
const { cos, sin, PI, min, max } = Math
const cache = new Map()

function ornament(g, x, y, k) {
  g.save()
  g.translate(x, y)
  // The three tapered crimson seeds refer to the thorn crown in the game.
  for (const sign of [-1, 1]) {
    g.save()
    g.scale(sign, 1)
    const start = 42
    g.fillStyle = '#46726b'
    g.fill(new Path2D(`M${start} 0L113 0L${start} 1.5Z`))
    g.fillStyle = '#739083'
    g.fill(new Path2D('M34 0L41 -2L46 0L41 2Z'))
    g.restore()
  }
  for (let i = 0; i <= k; i++) {
    const dx = (i - k / 2) * 13
    g.save()
    g.translate(dx, 0)
    g.fillStyle = '#f43744'
    g.fill(new Path2D('M0 -7L4 0L0 7L-4 0Z'))
    g.fillStyle = '#ffb794'
    g.fill(new Path2D('M0 -6L0 1L-3 0Z'))
    g.restore()
  }
  g.restore()
}
function inscription(g, x, tier, label) {
  ornament(g, x, ground + 37, tier)
  g.save()
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  const title = ['基础', '进阶', '高等'][tier]
  const start = x - ((label.length - 1) * 30 + 72) / 2
  g.font = '19px Lantern, sans-serif'
  g.fillStyle = '#a7c2b2'
  g.fillText(title, start, ground + 72)
  g.fillStyle = '#608779'
  g.fillRect(start + 32, ground + 61, 1.5, 22)
  g.font = 'bold 27px InkTitle, Lantern, serif'
  g.fillStyle = '#ffeac9'
  for (let i = 0; i < label.length; i++) g.fillText(label[i], start + 59 + 30 * i, ground + 72)
  g.restore()
}

function frond(g, x, y, rot, scale, shade) {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  g.scale(scale, scale)
  g.fillStyle = shade
  g.fill(new Path2D('M-2 0Q-12 -105 26 -217Q-6 -107 2 0Z'))
  for (let j = 1; j <= 8; j++) {
    const h = j * 23
    for (const sign of [-1, 1]) {
      g.save()
      g.translate(0.001 * h * h - 0.12 * h, -h + sign * 5)
      g.scale(sign * (1 - j * 0.065), 1 - 0.044 * j)
      g.rotate((j % 3) * 0.13 - 0.16)
      g.fill(new Path2D('M0 2C7 -29 34 -22 54 -49Q54 -13 23 -9L30 -15Q11 -12 0 2Z'))
      g.restore()
    }
  }
  g.restore()
}

function paintGround(g) {
  g.fillStyle = '#08181e'
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 3; i++) {
    const x = column * (i + 0.5)
    const glow = g.createRadialGradient(x, 198, 10, x, 201, 286)
    glow.addColorStop(0, '#1a4143')
    glow.addColorStop(0.55, '#102d32')
    glow.addColorStop(1, '#08181e')
    g.fillStyle = glow
    g.fillRect(x - column / 2, 0, column, H)
    g.strokeStyle = '#38636145'
    g.lineWidth = 1.1
    for (const r of [216, 222]) {
      g.beginPath()
      g.arc(x, 252, r, PI * 1.025, PI * 1.975)
      g.stroke()
    }
    g.save()
    g.translate(x, 33)
    g.fillStyle = '#436663'
    g.fill(new Path2D('M0 -12L3 -2L9 0L3 2L0 11L-3 2L-9 0L-3 -2Z'))
    g.restore()
    for (let j = 0; j < 42; j++) {
      const dx = 24 + ((j * 313 + 6) % 460),
        y = 50 + ((j * 97 + 17) % 208)
      g.fillStyle = j % 3 ? '#486f6740' : '#6185794d'
      g.fillRect(i * column + dx, y, (j % 3) + 1, 1 + (j % 2))
    }
  }
  for (const side of [1, -1]) {
    g.save()
    if (side < 0) {
      g.translate(W, 0)
      g.scale(-1, 1)
    }
    frond(g, 74, -57, 3.64, 1.3, '#133137')
    frond(g, 3, 59, 1.04, 0.74, '#050f16')
    frond(g, 0, 358, 0.08, 1.04, '#10282b')
    frond(g, -34, 372, 0.58, 1, '#061219')
    for (let i = 1; i < 3; i++) frond(g, i * column + 13, 344, -0.16, 0.61, '#0b2329')
    g.restore()
  }
  const fade = g.createLinearGradient(0, 255, 0, H)
  fade.addColorStop(0, '#06131700')
  fade.addColorStop(0.65, '#061317e8')
  fade.addColorStop(1, '#061216')
  g.fillStyle = fade
  g.fillRect(0, 255, W, H - 255)
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 49; j++) {
      const x = i * column + 22 + ((j * 109) % 441),
        y = ground + ((j * 17) % 24) - 6
      g.fillStyle = j % 4 ? '#22413e77' : '#34595455'
      g.fill(new Path2D(`M${x} ${y}l${4 + (j % 23)} -1l-4 2z`))
    }
  }
}

export function backdrop(id, res, names = species[id].names) {
  const key = id + res
  if (cache.has(key)) return cache.get(key)
  const paper = createCanvas(W * res, H * res),
    g = paper.getContext('2d')
  g.scale(res, res)
  paintGround(g)
  for (let k = 0; k < 3; k++) inscription(g, column * (k + 0.5), k, names[k])
  cache.set(key, paper)
  return paper
}

function shadow(g, x, zoom, p) {
  const scale = p?.dead ? min(1, max(0, (26 - p.frame) / 11)) : 1
  const lift = (p?.lift ?? 0) / -100
  g.save()
  g.translate(x + (p?.x ?? 0) * zoom, ground)
  g.scale(zoom * (1 - lift * 0.49), 1)
  g.globalAlpha = scale * (1 - lift * 0.84)
  for (let i = 0; i < 2; i++) {
    g.fillStyle = i ? '#030c10' : '#051317ae'
    g.beginPath()
    g.ellipse(2, 0, i ? 101 : 124, i ? 5.4 : 9, 0, 0, 2 * PI)
    g.fill()
  }
  g.restore()
}

// Blend joint positions only at cuts in the reel. The four standalone clips
// use the original key timing, including the open jaw on bite frame 15.
function transition(from, to, t) {
  const p = { ...to }
  const mix = (a, b) => a + (b - a) * t
  for (const k of Object.keys(p)) if (typeof p[k] === 'number' && k !== 'frame') p[k] = mix(from[k], to[k])
  p.feet = to.feet.map(([x, y, ...rest], i) => [mix(from.feet[i][0], x), mix(from.feet[i][1], y), ...rest])
  p.dead = p.bite = false
  p.run = true
  return p
}

// The same camera tracks all three jumps. The paws and jaw are evaluated only once per frame.
export function sheet(id, action = 'idle', frame = 0, still = false, cut = null) {
  const info = species[id],
    res = still ? 1.5 : 1
  const p = cut
    ? transition(skeleton(...cut.from), skeleton(...cut.to), cut.t)
    : id === 'sprout'
      ? skeleton(action, frame)
      : null
  const board = createCanvas(W * res, H * res),
    g = board.getContext('2d')
  g.drawImage(backdrop(id, res), 0, 0)
  g.scale(res, res)
  const zoom = still ? info.zoom : 1.025
  let anchor = info.x
  if (!still) {
    anchor = 269
    if (p.bite) anchor -= 0.55 * max(p.x, 0) + 0.14 * min(p.x, 0)
    if (p.dead) anchor -= 0.32 * p.x
  }
  for (let k = 0; k < 3; k++) {
    const x = k * column + anchor
    shadow(g, x, zoom, p)
    const layer = createCanvas(1240, 800),
      c = layer.getContext('2d')
    c.translate(620, 670)
    c.scale(2, 2)
    if (!still) trails(c, p)
    info.draw(c, k, p)
    if (!still && !cut) effects(c, p, k)
    g.save()
    g.translate(x, ground)
    g.scale(zoom / 2, zoom / 2)
    g.imageSmoothingQuality = 'high'
    g.drawImage(layer, -620, -670)
    g.restore()
  }
  return board
}
