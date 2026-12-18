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
function border(g: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  bough ??= new Path2D(
    'M-4 78L4 61L3 49L11 34L10 30L21 20L34 15L44 18L51 16L57 18L50 14L43 16L36 12L43 8L48 9L51 6L46 8L42 6L33 11L24 13L27 8L26 3L24 9L20 14L11 22L12 11L8 6L10 14L6 23L4 30L-4 36Z M5 45L19 33L27 31L33 26L41 26L33 24L27 29L22 29L23 24L19 31L5 37Z M5 58L11 52L15 45L23 42L14 43L11 48L6 50Z M6 29L1 14L-5 10L0 18L1 33Z',
  )
  g.save()
  g.translate(x, y)
  g.scale(scale, Math.abs(scale))
  g.fillStyle = '#103335'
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

export function paint(g: CanvasRenderingContext2D, b: Battle, art: Atlas, reduced = false) {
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
  const map = art.map!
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
  g.fillStyle = '#02111255'
  g.fillRect(cam.x, cam.y, 640, 344)
  ground(g, cam.x, cam.y)
  g.save()
  g.globalAlpha = Math.min(1, cam.x / 64)
  border(g, cam.x, cam.y + 27, 1)
  border(g, cam.x, cam.y + 260, 0.83)
  g.globalAlpha = Math.min(1, (640 - cam.x) / 64)
  border(g, cam.x + 640, cam.y + 31, -0.86)
  border(g, cam.x + 640, cam.y + 214, -1)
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
    const bob = reduced || e.warn || e.k === 10 ? 0 : Math.sin(now * 7 + e.id) * 1.6
    const w = [34, 39, 42, 42, 38, 35, 36, 41, 101, 22, 34][e.k]!
    shadow(e.x, e.y + w * 0.34, w * 0.34)
    if (e.k === 8) {
      const a = art.boss!,
        half = a.width / 2
      g.drawImage(a, b.second ? half : 0, 0, half, a.height, e.x - w / 2, e.y - w * 0.53 + bob, w, w)
    } else {
      const facingRight = e.k === 0
      const turn = [0, 2, 3, 4, 7].includes(e.k) && p.x > e.x !== facingRight
      g.save()
      g.translate(e.x, e.y + bob)
      if (turn) g.scale(-1, 1)
      foe(e.k === 10 ? (e.chest === 3 ? 10 : 9) : e.k === 9 ? 8 : e.k, 0, 0, w)
      g.restore()
    }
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
      else dot({ x, y }, 2.5, colors[+k]!, '#000')
    })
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
      g.fillStyle = '#e11124'
      g.fillRect(e.x - 11, e.y - w * 0.44 + 0.5, (22 * e.hp) / e.max, 2)
    }
  }
  function warning(e: Mob) {
    const a = e.warn
    if (!a) return
    const left = (a.end - now) / (a.end - a.start)
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    g.beginPath()
    if (a.length || a.kind === '瞄准') {
      const w = a.length ? (e.k === 8 ? 16 : 12) : 3
      g.rect(0, -w, a.length || 290, w * 2)
    } else if (a.kind === '缺月') {
      g.arc(0, 0, 108, Math.PI / 4, tau - Math.PI / 4)
      g.arc(0, 0, 30, tau - Math.PI / 4, Math.PI / 4, true)
      g.closePath()
    } else g.arc(0, 0, a.kind === '落月' ? 54 : 64, 0, tau)
    g.fillStyle = 'rgba(222,8,26,' + (0.17 + 0.24 * (1 - left)) + ')'
    g.fill()
    g.lineWidth = 3.8
    g.strokeStyle = '#fff5df'
    g.stroke()
    g.lineWidth = 2
    g.strokeStyle = '#dc0019'
    g.stroke()
    if (a.kind === '缺月' || a.length) {
      for (const x of [43, 53]) {
        g.beginPath()
        g.moveTo(x, -6)
        g.lineTo(x + 6, 0)
        g.lineTo(x, 6)
        g.lineWidth = 5
        g.strokeStyle = '#051215'
        g.stroke()
        g.lineWidth = 2.5
        g.strokeStyle = '#fff4c1'
        g.stroke()
      }
    }
    g.restore()
    text(
      Math.max(cam.x + 48, Math.min(cam.x + 592, a.x)),
      Math.max(cam.y + 51, a.y - (a.kind === '缺月' ? 76 : 32)),
      a.kind + ' ' + (a.end - now).toFixed(1),
      '#fff2ca',
      11,
    )
  }
  // A sparse engraved range marker. A broken line and a different rune for each element.
  function sigil(a: Point, r: number, k: number, alpha = 1) {
    const color = colors[k]!
    g.save()
    g.translate(a.x, a.y)
    g.globalAlpha = alpha
    dot({ x: 0, y: 0 }, r, color + '14', color + 'cc', 0.85)
    g.setLineDash([1, 2])
    dot({ x: 0, y: 0 }, r * 0.93, '', color + '80', 0.7)
    g.setLineDash([])
    g.strokeStyle = color
    g.lineWidth = 1
    for (let n = 0; n < 8; n++) {
      g.rotate(tau / 8)
      g.beginPath()
      g.moveTo(r - 5, 0)
      g.lineTo(r + 4, 0)
      g.moveTo(r, -2.5)
      g.lineTo(r, 2.5)
      g.stroke()
    }
    if (r > 25) {
      g.fillStyle = bone
      for (let j = 0; j < 4; j++) {
        g.rotate(tau / 4)
        g.beginPath()
        g.moveTo(r - 8, 0)
        g.lineTo(r, -1.65)
        g.lineTo(r + 8, 0)
        g.lineTo(r, 1.65)
        g.fill()
      }
      g.strokeStyle = bone
      g.scale(r / 64, r / 64)
      const rune = [
        'M0 18Q-22 14 -12 -6L-8 0Q1 -10 -3 -20Q25 9 0 18Z M0 17L1 2',
        'M0 -16V16 M-14 -8L14 8 M14 -8L-14 8 M-4 -12L0 -9L4 -12 M-4 12L0 9L4 12 M-12 2L-8 5L-8 10 M12 2L8 5L8 10 M-12 -2L-8 -5L-8 -10 M12 -2L8 -5L8 -10',
        'M1 -16H11L2 -3H10L-9 17L-4 3H-12Z',
        'M-12 15L8 -7 M-8 10Q-23 -8 12 -15Q18 11 -8 10Z',
        'M-17 -5H5C19 -5 12 -21 3 -13 M-15 3H10C22 3 17 -9 13 -8 M-10 10H1C9 10 6 20 -2 16',
        'M2 -18Q-9 -2 14 9Q-3 24 -14 7Q-24 -10 2 -18Z M7 -13V-2 M2 -8H12',
        'M-9 -15L9 15M9 -15L-9 15',
      ][k]
      if (rune) g.stroke(new Path2D(rune))
    }
    g.restore()
  }
  for (const coin of b.coins) {
    if (!b.visible(coin)) continue
    const w = 3.4 + Math.sin(now * 5 + coin.x) * 0.6
    dot(coin, w + 1, '#67390e', '#110c05')
    dot(coin, w, '#e8aa38', '#fff2a6', 0.9)
    dot({ x: coin.x - 1, y: coin.y - 1 }, 1.1, '#fffae0')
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
  for (const e of b.mobs) if (e.k === 7) dot(e, 92, '#75beb617', '#88c8b5aa')
  for (const v of b.visuals) {
    if (v.style === 'number') continue
    if (v.type === 2 && (v.volt || v.style === 'burst')) {
      voltEffect(g, v, now, reduced)
      continue
    }
    if (v.type === 1) {
      iceEffect(g, v, now, reduced)
      continue
    }
    if (v.type === 0) {
      fireEffect(g, v, now, reduced)
      continue
    }
    const color = colors[v.type]!,
      t = (now - v.start) / (v.end - v.start)
    if (v.style === 'burst') {
      if (!reduced)
        for (let i = 0; i < 7; i++) {
          const a = (i * tau) / 7
          dot({ x: v.x + Math.cos(a) * v.r * t, y: v.y + Math.sin(a) * v.r * t }, 2.6 * (1 - t), color)
        }
    } else if (v.style === 'thorn' && v.to) {
      g.save()
      g.translate(v.x, v.y)
      g.rotate(Math.atan2(v.to.y - v.y, v.to.x - v.x))
      g.globalAlpha = 1 - t
      const length = Math.hypot(v.to.y - v.y, v.to.x - v.x)
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(length * 0.4, -v.r)
      g.lineTo(length, 0)
      g.lineTo(length * 0.25, v.r)
      g.closePath()
      g.fillStyle = '#4a245d'
      g.fill()
      g.strokeStyle = color
      g.lineWidth = 1
      g.stroke()
      g.restore()
    } else if (v.style === 'ray' && v.to) {
      g.beginPath()
      g.moveTo(v.x, v.y)
      for (let j = 1; j <= 5; j++)
        g.lineTo(
          v.x + ((v.to.x - v.x) * j) / 5 + (j === 5 ? 0 : j % 2 ? 6 : -6),
          v.y + ((v.to.y - v.y) * j) / 5,
        )
      g.strokeStyle = color
      g.lineWidth = Math.max(3.5, v.r)
      g.stroke()
      g.strokeStyle = '#fff'
      g.lineWidth = 1.5
      g.stroke()
    } else {
      const blast = v.style === 'blast'
      const r = blast ? v.r * (0.4 + 0.6 * t) : v.r
      sigil(v, r, v.type, blast ? Math.max(0, 1 - t) : 1)
      if (!reduced && r > 25)
        for (let j = 0; j < 6; j++) {
          const angle = now * 0.48 + (j * tau) / 6
          const x = v.x + r * 0.72 * Math.cos(angle),
            y = v.y + r * 0.72 * Math.sin(angle)
          g.fillStyle = bone
          g.fillRect(x - 2, y - 0.4, 4, 0.8)
          g.fillRect(x - 0.4, y - 2.5, 0.8, 5)
        }
    }
  }
  for (const e of b.mobs)
    if (e.x > cam.x - 60 && e.x < cam.x + 700 && e.y > cam.y - 60 && e.y < cam.y + 404) mob(e)
  for (const a of b.shots) {
    const color = colors[a.t]!,
      enemy = a.t === 6
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    if (a.t === 1) {
      iceShard(g, reduced)
      g.restore()
      continue
    }
    if (a.t === 0) {
      fireShot(g, a.form ?? 'ember', now, reduced)
      g.restore()
      continue
    }
    if (!reduced) {
      g.fillStyle = color + 'c9'
      g.beginPath()
      g.moveTo(-24, 0)
      g.lineTo(0, -5)
      g.lineTo(0, 5)
      g.fill()
    }
    if (enemy) {
      dot({ x: 0, y: 0 }, 7, '#340411', '#f21423', 1)
      dot({ x: 0, y: 0 }, 5, '#f21423')
      dot({ x: 0, y: 0 }, 3.5, bone)
    } else {
      const shape =
        a.t === 4
          ? 'M-7 -8Q17 0 -7 8Q6 0 -7 -8Z'
          : a.t === 3
            ? 'M9 0Q6 10 -10 0Q6 -10 9 0Z'
            : 'M-14 2Q-8 1 -9 -6L-4 -4Q4 -11 8 -1Q7 9 -6 6L-3 4Z'
      const form = new Path2D(shape)
      g.fillStyle = color
      g.fill(form)
      g.strokeStyle = bone
      g.lineWidth = 1
      g.stroke(form)
      dot({ x: 2, y: 0 }, 2.8, bone)
    }
    g.restore()
  }
  for (const pet of b.companions) {
    const strike = Math.max(0, (pet.strike - now) / 0.18),
      beat = Math.sin(now * 10 + pet.index)
    g.save()
    g.translate(pet.x, pet.y)
    g.scale(pet.side, 1)
    g.fillStyle = '#0008'
    g.beginPath()
    g.ellipse(0, 2, 10, 3, 0, 0, tau)
    g.fill()
    g.translate(strike * 5, (pet.kind === 2 ? -26 : -9) + beat * (pet.kind === 2 ? 3 : 1))
    const ink = '#091020',
      rim = '#c4b2ea'
    const shape = (path: string, color = ink, edge = rim) => {
      const mark = new Path2D(path)
      g.fillStyle = color
      g.strokeStyle = edge
      g.lineWidth = 1.15
      g.lineJoin = 'round'
      g.fill(mark)
      g.stroke(mark)
    }
    if (pet.kind === 3) {
      shape('M-12 8L-6 -7H5L10 8L0 6L-4 10Z')
      shape('M-6 -8L-8 -20L-3 -16L2 -19L8 -16L7 -7L1 -3Z')
      shape('M-2 -12L7 -14L6 -11L1 -10Z', '#ff3245', '#ff3245')
      g.rotate(0.6 - strike * 2)
      shape('M8 5L10 -16L13 -23L16 -16L12 5Z', bone)
      shape('M5 2L18 4L16 6L5 5Z', '#b8904e')
    } else if (pet.kind === 2) {
      shape('M-16 9L-6 -3L4 -8L9 -7L15 -2L8 -2L4 3L-8 7Z')
      g.save()
      g.rotate(beat * 0.7)
      shape('M2 1Q-3 -16 -21 -17L-15 -11L-20 -12L-9 -2Z', '#29223c')
      g.restore()
      dot({ x: 6, y: -5 }, 1.6, '#ff3245')
    } else if (pet.kind === 1) {
      shape(
        'M-10 2Q-20 5 -24 -7L-12 -4L1 -7L7 -15L8 -9L14 -13L13 -7L22 -4L16 0L9 1L5 5L9 10L3 10L0 3L-6 3L-10 9L-15 9Z',
      )
      shape('M-1 -6L6 -9L9 -2L1 2L4 -3Z', '#685481')
      dot({ x: 12, y: -5 }, 1.6, '#ff3245')
    } else {
      shape('M-5 5Q-15 9 -15 -2Q-14 -8 -11 -5Q-14 0 -9 2Q-8 -6 1 -5L5 7H-7Z')
      shape('M-5 -3L-6 -13L0 -10L5 -10L11 -14L10 -4Q8 2 1 1Z')
      for (const x of [0, 7]) dot({ x, y: -5 }, 1.25, '#ff3742')
      shape('M-4 0L7 1L3 3L-4 2L-10 5Z', '#c90820', '#c90820')
    }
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
  for (const e of b.mobs) warning(e)
  dot(p, 3, b.hurt > now ? '#fe1722' : 'white', '#041216', 1)
  if (!reduced)
    for (const v of b.visuals)
      if (v.text && (v.type === 7 || Math.hypot(v.x - p.x, v.y - p.y) > 16))
        text(
          // Separate successive thunder hits (85 ms apart) from the column and each other.
          v.x + (v.volt ? (v.x > cam.x + 590 ? -24 : 24) : 0),
          v.y - 15 - (now - v.start) * (v.volt ? 170 : 48),
          v.text,
          v.type === 7 ? '#ffdc82' : '#fff',
          v.type === 7 ? 14 : 12,
        )
}
