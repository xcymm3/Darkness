import { drawField, eliteSigns, eternalNight, fieldEdge, hostileShot } from './night-effects.ts'
import { drawCoin, collectLight } from './coins.ts'
import { aura, enemyEffect, eclipseSky } from './night.ts'
import { arrow, danger, drawFoe, impact } from './actors.ts'
import { fill } from './ink.ts'
import { poisonEffect, vial } from './poison.ts'
import { windEffect, windShot, windShield } from './wind.ts'
import { shadowEffect, shadowShot, familiar } from './shadow.ts'
import { canvasSize, ground } from './ground.ts'
import { burning, fireEffect, fireShot } from './fire.ts'
import { voltEffect, paralysis, voltMark } from './volt.ts'
import { frostCage, iceEffect, iceShard } from './ice.ts'
import { Battle } from './battle.ts'
import type { Mob, Point } from './battle.ts'
export const artNames = [
  'map',
  'garden',
  'hero',
  'down',
  'left',
  'right',
  'up',
  'boss',
  'foes',
  'gear',
  'boosts',
  'crest',
]
export type Atlas = Record<string, HTMLImageElement>
export async function loadArt() {
  const art: Atlas = {}
  await Promise.all(
    artNames.map(async (key) => {
      const img = new Image()
      img.src = new URL('./moon/' + key + '.webp', document.baseURI).href
      await img.decode()
      art[key] = img
    }),
  )
  return art
}
const bone = '#ffefd4'
const colors = ['#ff996f', '#a8e1df', '#f4e9d2', '#72bfa7', '#6ee9e3', '#cc92fe', '#ef142a', bone]
const tau = Math.PI * 2
const facing = ['down', 'left', 'right', 'up'] as const
// Window-edge boughs are below all attacks, actors and telegraphs.
let bough: Path2D | undefined
function border(g: CanvasRenderingContext2D, x: number, y: number, scale: number, night: boolean) {
  bough ??= new Path2D(
    'M-4 78L4 61L3 49L11 34L10 30L21 20L34 15L44 18L51 16L57 18L50 14L43 16L36 12L43 8L48 9L51 6L46 8L42 6L33 11L24 13L27 8L26 3L24 9L20 14L11 22L12 11L8 6L10 14L6 23L4 30L-4 36Z M5 45L19 33L27 31L33 26L41 26L33 24L27 29L22 29L23 24L19 31L5 37Z M5 58L11 52L15 45L23 42L14 43L11 48L6 50Z M6 29L1 14L-5 10L0 18L1 33Z',
  )
  g.save()
  g.translate(x, y)
  g.scale(scale, Math.abs(scale))
  g.fillStyle = night ? '#501229' : '#103335'
  g.fill(bough)
  g.strokeStyle = '#c5b997'
  g.lineWidth = 0.48
  g.beginPath()
  g.moveTo(32, 14)
  g.lineTo(32, 39)
  g.stroke()
  g.fillStyle = '#c5b997'
  g.beginPath()
  g.moveTo(32, 31)
  g.lineTo(33, 37)
  g.lineTo(36, 38)
  g.lineTo(33, 39)
  g.lineTo(32, 44)
  g.lineTo(31, 39)
  g.lineTo(28, 38)
  g.lineTo(31, 37)
  g.fill()
  g.restore()
}
// Eight columns. The first six rows hold the 48-frame idle, then two rows of walking.
export function witchFrame(face: number, moving: boolean, distance: number, time: number) {
  const n = moving ? 48 + (Math.floor((distance * 16) / (137 * 0.64)) % 16) : Math.floor(time / 0.04) % 48
  return { key: facing[face]!, x: (n % 8) * 148, y: Math.floor(n / 8) * 240 }
}

export function paint(g: CanvasRenderingContext2D, b: Battle, art: Atlas, reduced = false, ending = 0) {
  const now = b.time,
    cam = b.cam,
    p = b.player
  // Keep the CSS field and its backing store in sync, including on rotation or monitor changes.
  if (g.canvas.clientWidth && g.canvas.clientHeight) {
    const [w, h] = canvasSize(g.canvas.clientWidth, g.canvas.clientHeight, window.devicePixelRatio)
    if (g.canvas.width !== w || g.canvas.height !== h) {
      g.canvas.width = w
      g.canvas.height = h
    }
  }
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'low'
  g.setTransform(g.canvas.width / 640, 0, 0, g.canvas.height / 344, 0, 0)
  g.translate(-cam.x, -cam.y)
  const map = art.map!,
    night = b.wave >= 11
  g.drawImage(
    map,
    (cam.x / 1280) * map.width,
    (cam.y / 688) * map.height,
    map.width / 2,
    map.height / 2,
    cam.x,
    cam.y,
    640,
    344,
  )
  g.fillStyle = night ? '#18091d99' : '#02111255'
  g.fillRect(cam.x, cam.y, 640, 344)
  ground(g, cam.x, cam.y, night)
  if (night) eternalNight(g, cam, now, reduced)
  g.save()
  g.globalAlpha = Math.min(1, cam.x / 64)
  border(g, cam.x, cam.y + 27, 1, night)
  border(g, cam.x, cam.y + 260, 0.83, night)
  g.globalAlpha = Math.min(1, (640 - cam.x) / 64)
  border(g, cam.x + 640, cam.y + 31, -0.86, night)
  border(g, cam.x + 640, cam.y + 214, -1, night)
  g.restore()
  function dot(a: Point, r: number, fill: string, line = '', width = 1) {
    g.beginPath()
    g.arc(a.x, a.y, r, 0, tau)
    if (fill) {
      g.fillStyle = fill
      g.fill()
    }
    if (line) {
      g.lineWidth = width
      g.strokeStyle = line
      g.stroke()
    }
  }
  function text(x: number, y: number, s: string, color = '#fff', size = 11) {
    g.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif'
    g.textAlign = 'center'
    g.lineWidth = 2.5
    g.strokeStyle = '#03090c'
    g.lineJoin = 'round'
    g.strokeText(s, x, y)
    g.fillStyle = color
    g.fillText(s, x, y)
  }
  function foe(k: number, x: number, y: number, w: number) {
    const img = art.foes!,
      u = img.width / 4,
      v = img.height / 3
    g.drawImage(img, (k % 4) * u, Math.floor(k / 4) * v, u, v, x - w / 2, y - w / 2, w, w)
  }
  function shadow(x: number, y: number, r: number) {
    g.beginPath()
    g.ellipse(x, y, r, r * 0.32, 0, 0, tau)
    g.fillStyle = '#22434591'
    g.fill()
  }
  function mob(e: Mob) {
    const w = [34, 39, 42, 42, 38, 35, 36, 41, 101, 22, 34][e.k]!
    shadow(e.x, e.y + w * 0.34, w * 0.34)
    if (e.k === 10) foe(e.chest === 3 ? 10 : 9, e.x, e.y, w)
    else drawFoe(g, e, b, reduced)
    if (e.k === 10)
      text(
        e.x,
        e.y - 15,
        ['木', '银', '金', '秘'][e.chest]! + ' ' + Math.ceil(e.expire - now),
        [bone, '#c4e3df', bone, '#ff7479'][e.chest],
        9,
      )
    const marks = Object.keys(e.marks).filter((k) => e.marks[+k]! > now)
    marks.forEach((k, i) => {
      const x = e.x + 8 * (i - (marks.length - 1) / 2),
        y = e.y - (e.k === 8 ? 56 : 32)
      if (k === '0') burning(g, x, y, reduced ? 0 : now * 17 + e.id)
      else if (k === '2') voltMark(g, x, y)
      else if (+k >= 3) {
        g.save()
        g.translate(x, y)
        if (k === '3') fill(g, 'M0 -5Q8 4 0 5Q-8 4 0 -5Z', '#cbf950')
        else if (k === '4') fill(g, 'M-4 -4Q8 -4 1 4Q4 -2 -4 -4Z', '#74ffda')
        else fill(g, 'M2 -5Q-2 2 5 2Q-3 8 -4 -1Q-3 -5 2 -5Z', '#d2a2fc')
        g.restore()
      } else dot({ x, y }, 2.5, colors[+k]!, '#000')
    })
    if (e.marks[3]! > now && e.venomUntil) {
      const live = e.venomUntil.reduce((n, end) => n + Number(end > now), 0)
      for (let j = 0; j < live; j++) {
        const a = Math.PI * 0.5 + (j - (live - 1) * 0.5) * 0.38
        dot({ x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 20 }, 2.6, '#e4fa65', '#24441a')
      }
    }
    if (e.flash > now && !reduced) dot(e, 6, '#fff9d3af')
    if (e.freeze > now && e.marks[1]! > now) frostCage(g, e.x, e.y, w)
    else if (e.freeze > now && e.marks[2]! > now) paralysis(g, e.x, e.y, w, now, reduced)
    else if (e.until > now || e.freeze > now) {
      g.save()
      g.translate(e.x, e.y + w * 0.32)
      g.fillStyle = '#13373b'
      g.strokeStyle = bone
      g.lineWidth = 0.75
      for (const d of [-1, 1]) {
        g.save()
        g.scale(d, 1)
        g.beginPath()
        g.moveTo(1, 0)
        g.lineTo(4, -6)
        g.lineTo(7, -1)
        g.lineTo(9, -10)
        g.lineTo(11, -3)
        g.lineTo(17, -8)
        g.lineTo(13, 0)
        g.closePath()
        g.fill()
        g.stroke()
        g.restore()
      }
      g.restore()
    }
    if (e.k !== 8 && e.hp < e.max) {
      g.fillStyle = '#1c3031'
      g.fillRect(e.x - 12, e.y - w * 0.44, 24, 3)
      g.fillStyle = e.elite ? '#ffcc42' : '#e11124'
      g.fillRect(e.x - 11, e.y - w * 0.44 + 0.5, (22 * e.hp) / e.max, 2)
    }
  }
  function warning(e: Mob) {
    const a = e.warn
    if (!a || a.cast || a.length || a.kind === '瞄准') return
    text(
      Math.max(cam.x + 48, Math.min(cam.x + 592, a.x)),
      Math.max(cam.y + 51, a.y - (a.kind === '缺月' ? 76 : e.k === 8 ? 68 : 36)),
      a.kind + ' ' + Math.max(0, a.end - now).toFixed(1),
      '#fff2ca',
      11,
    )
  }
  if (b.boss) {
    eclipseSky(g, cam, b.second, reduced ? 0 : now)
  }
  for (const coin of b.coins) {
    if (!b.visible(coin)) continue
    drawCoin(g, coin, p, now, reduced)
  }
  if (b.item('B1'))
    for (const e of b.mobs) {
      if (e.k !== 10 || b.visible(e)) continue
      const x = e.x - cam.x - 320,
        y = e.y - cam.y - 172,
        k = Math.min(301 / Math.abs(x), 141 / Math.abs(y))
      g.save()
      g.translate(cam.x + 320 + x * k, cam.y + 172 + y * k)
      g.rotate(Math.atan2(y, x))
      g.fillStyle = '#ffdd84'
      g.strokeStyle = '#352005'
      const arrow = new Path2D('M10 0L-6 7L-2 0L-6 -7Z')
      g.fill(arrow)
      g.stroke(arrow)
      g.restore()
    }
  for (const e of b.mobs) if (e.k === 7) aura(g, e, now, reduced)
  // Render load changes cosmetics only. Keep all active attacks and telegraphs.
  const load = b.visuals.length + b.shots.length + 0.3 * b.mobs.length
  const crowded = load >= 54
  const enemyShots = b.shots.filter((a) => a.t === 6)
  const threatened = enemyShots.length > 0 || b.fields.length > 0 || b.mobs.some((e) => e.warn || e.dash)
  const quiet = reduced || crowded
  const opacity = Math.max(0.42, Math.min(threatened ? 0.78 : 1, 1.1 - load / 170))
  if (b.shield > now) windShield(g, p.x, p.y, now, quiet)
  for (const v of b.visuals) {
    if (v.style === 'number' || v.style === 'claw') continue
    if (v.type === 6) {
      if (v.field && v.style === 'sealBreak') drawField(g, v.field, now, reduced, true)
      else if (!impact(g, v, now, quiet)) enemyEffect(g, v, now, quiet)
      continue
    }
    if (crowded && (v.style === 'spark' || v.style === 'burst')) continue
    g.globalAlpha = opacity
    if (v.type === 2 && (v.volt || v.style === 'burst')) voltEffect(g, v, now, quiet)
    else if (v.type === 1) iceEffect(g, v, now, quiet)
    else if (v.type === 0) fireEffect(g, v, now, quiet)
    else if (v.type === 3) poisonEffect(g, v, now, quiet)
    else if (v.type === 4) windEffect(g, v, now, quiet)
    else if (v.type === 5) shadowEffect(g, v, now, quiet)
    g.globalAlpha = 1
  }
  for (const a of b.shots) {
    if (a.t === 6) continue
    g.save()
    g.globalAlpha *= Math.max(0.68, opacity)
    g.translate(a.x, a.y)
    if (a.t === 3 && a.landing) vial(g, a, quiet)
    else if (a.t === 4) windShot(g, a, quiet)
    else if (a.t === 5) shadowShot(g, a, quiet)
    else {
      g.rotate(a.theta)
      if (a.t === 1) iceShard(g, quiet)
      else if (a.t === 0) fireShot(g, a.form ?? 'ember', now, quiet)
    }
    g.restore()
  }
  // Threats must survive a screen full of friendly spells. Place the floor below
  // actors, then the thin contours and incoming missiles directly below the witch.
  for (const e of b.mobs) if (e.warn) danger(g, e, now)
  for (const field of b.fields) drawField(g, field, now, reduced)
  for (const e of b.mobs)
    if (e.x > cam.x - 60 && e.x < cam.x + 700 && e.y > cam.y - 60 && e.y < cam.y + 404) {
      mob(e)
      if (e.elite || e.k === 4) eliteSigns(g, e, now)
    }
  // Close-range familiars can cross the enemy's face. Keep its tell legible.
  if (b.companions.length) {
    g.save()
    g.globalAlpha *= Math.min(opacity, 0.9)
    for (const pet of b.companions) familiar(g, pet, now, quiet)
    g.restore()
  }
  for (const e of b.mobs)
    if (e.warn) {
      danger(g, e, now, true)
      warning(e)
    }
  for (const field of b.fields) fieldEdge(g, field, now)
  for (const a of enemyShots) {
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    if (a.hostile === 'moon' || a.hostile === 'star') hostileShot(g, a.hostile, now, reduced)
    else arrow(g, now + 3 - a.until)
    g.restore()
  }
  const sprite = witchFrame(b.face, b.moving, b.stride, now)
  shadow(p.x, p.y, 13)
  if (b.guard > now) dot({ x: p.x, y: p.y - 21 }, 29, '#8ac8c02f', bone, 1.6)
  const cropX = { down: 22, up: 22, left: 60, right: 18 }[sprite.key]
  const pixel = (pos: number, origin: number, scale: number) =>
    origin + Math.round((pos - origin) * scale) / scale
  g.imageSmoothingQuality = 'high'
  g.drawImage(
    art[sprite.key]!,
    sprite.x,
    sprite.y,
    148,
    240,
    pixel(p.x - 28 + cropX / 4, cam.x, g.canvas.width / 640),
    pixel(p.y - 57.5, cam.y, g.canvas.height / 344),
    37,
    60,
  )
  if (b.win && b.boss) {
    if (!reduced) drawFoe(g, b.boss, b, false, ending)
    return
  }
  for (const v of b.visuals) if (v.style === 'claw') enemyEffect(g, v, now, reduced)
  if (b.collection && now - b.collection.last < 0.54) {
    const { amount, last, pulse } = b.collection
    const t = (now - last) / 0.54
    const x = p.x + (p.x - cam.x > 557 ? -43 : 43)
    const y = Math.max(cam.y + 48, p.y - 26 - (reduced ? 0 : 10 * t))
    if (!reduced) collectLight(g, p, (now - pulse) / 0.32)
    g.save()
    g.globalAlpha = Math.min(1, 4 * (1 - t))
    drawCoin(g, { x: x - 14, y: y - 2, pulled: false }, p, 0, true)
    text(x + 5, y, '+' + amount, '#ffe699', 12)
    g.restore()
  }
  dot(p, 3, b.hurt > now ? '#fe1722' : 'white', '#041216', 1)
  if (!reduced) {
    const labels: Point[] = []
    for (const v of b.visuals) {
      if (!v.text || Math.hypot(v.x - p.x, v.y - p.y) <= 16) continue
      const y = v.y - 15 - (now - v.start) * (v.volt ? 170 : 48)
      // Separate successive thunder hits (85 ms apart) from the column and each other.
      const x = v.x + (v.volt ? (v.x > cam.x + 590 ? -24 : 24) : 0)
      if (Math.abs(x - p.x) < 30 && y > p.y - 60 && y < p.y + 18) continue
      if (enemyShots.some((a) => Math.abs(a.x - x) < 24 && Math.abs(a.y - y) < 20)) continue
      if (labels.some((a) => Math.abs(a.x - x) < 26 && Math.abs(a.y - y) < 14)) continue
      text(x, y, v.text, '#fff', 12)
      labels.push({ x, y })
      if (labels.length >= (crowded ? 6 : 18)) break
    }
  }
}
