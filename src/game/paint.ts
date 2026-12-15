import { Battle } from './battle.ts'
import type { Mob, Point } from './battle.ts'
export const artNames = ['map', 'garden', 'hero', 'idle', 'walk', 'boss', 'foes']
export type Atlas = Record<string, HTMLImageElement>
export async function loadArt() {
  const art: Atlas = {}
  await Promise.all(
    artNames.map(async (key) => {
      const img = new Image()
      img.src = new URL('./garden/' + key + '.webp', document.baseURI).href
      await img.decode()
      art[key] = img
    }),
  )
  return art
}
const colors = ['#ff782b', '#72e8ff', '#a971ff', '#4ed179', '#e63653', '#ffe074']
const tau = Math.PI * 2
// 原图的脚中点随朝向变化。走路以支撑脚和髋部轴心校准。
const anchors = [
  [
    [206, 491, 772, 1056],
    [180, 466, 751, 1038],
    [204, 490, 779, 1061],
    [178, 466, 749, 1033],
  ],
  [
    [183, 489, 789, 1091],
    [140, 460, 766, 1076],
    [188, 485, 790, 1090],
    [169, 483, 785, 1090],
  ],
]
export function paint(g: CanvasRenderingContext2D, b: Battle, art: Atlas, reduced = false) {
  const now = b.time,
    cam = b.cam,
    p = b.player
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
    g.strokeStyle = '#283051'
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
    g.fillStyle = '#23224455'
    g.fill()
  }
  function mob(e: Mob) {
    const bob = reduced || e.warn || e.k === 10 ? 0 : Math.sin(now * 7 + e.id) * 1.6
    const w = [35, 39, 45, 44, 41, 37, 39, 42, 93, 22, 39][e.k]!
    shadow(e.x, e.y + w * 0.34, w * 0.34)
    if (e.k === 8) {
      const a = art.boss!,
        half = a.width / 2
      g.drawImage(
        a,
        b.second ? half - 21 : 0,
        0,
        b.second ? half + 21 : half - 21,
        a.height,
        e.x - w / 2,
        e.y - w * 0.53 + bob,
        w,
        w,
      )
    } else foe(e.k === 10 ? (e.chest === 3 ? 10 : 9) : e.k === 9 ? 8 : e.k, e.x, e.y + bob, w)
    if (e.k === 10)
      text(
        e.x,
        e.y - 15,
        ['木', '银', '金', '秘'][e.chest]! + ' ' + Math.ceil(e.expire - now),
        ['#fff3d3', '#d9ffff', '#ffdf55', '#f9beff'][e.chest],
        9,
      )
    if (e.flash > now && !reduced) dot(e, 6, '#fff9d3af')
    if (e.until > now || e.freeze > now) dot(e, w * 0.36, '#40ccff33', '#deffff', 1)
    if (e.k !== 8 && e.hp < e.max) {
      g.fillStyle = '#423155'
      g.fillRect(e.x - 12, e.y - w * 0.44, 24, 3)
      g.fillStyle = '#ff7785'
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
    g.fillStyle = 'rgba(206,25,71,' + (0.17 + 0.24 * (1 - left)) + ')'
    g.fill()
    g.lineWidth = 3.8
    g.strokeStyle = '#fff5df'
    g.stroke()
    g.lineWidth = 2
    g.strokeStyle = '#b20d41'
    g.stroke()
    if (a.kind === '缺月' || a.length) {
      for (const x of [43, 53]) {
        g.beginPath()
        g.moveTo(x, -6)
        g.lineTo(x + 6, 0)
        g.lineTo(x, 6)
        g.lineWidth = 5
        g.strokeStyle = '#1a354d'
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
  for (const bag of b.bags) foe(11, bag.x, bag.y, 22)
  for (const e of b.mobs) if (e.k === 7) dot(e, 92, '#ffe79416', '#ffc449cc')
  for (const v of b.visuals) {
    if (v.style === 'number') continue
    const color = colors[v.type]!,
      t = (now - v.start) / (v.end - v.start)
    if (v.style === 'ray' && v.to) {
      g.beginPath()
      g.moveTo(v.x, v.y)
      for (let j = 1; j <= 5; j++)
        g.lineTo(
          v.x + ((v.to.x - v.x) * j) / 5 + (j === 5 ? 0 : j % 2 ? 6 : -6),
          v.y + ((v.to.y - v.y) * j) / 5,
        )
      g.strokeStyle = color
      g.lineWidth = 4
      g.stroke()
      g.strokeStyle = '#fff'
      g.lineWidth = 1.5
      g.stroke()
    } else if (v.style === 'orb') {
      dot(v, v.r, color + '44')
      dot(v, v.r * 0.52, color, '#fff1c6')
      dot(v, v.r * 0.31, '#fff7ae')
    } else {
      const r = v.style === 'blast' ? v.r * (0.4 + 0.6 * t) : v.r
      dot(v, r, color + '40', color + 'ae', 2)
      if (!reduced)
        for (let j = 0; j < 7; j++)
          dot(
            {
              x: v.x + r * 0.77 * Math.cos(now * 3 + (j * 6.28) / 7),
              y: v.y + r * 0.77 * Math.sin(now * 3 + (j * 6.28) / 7),
            },
            1.8,
            '#ffffffe6',
          )
    }
  }
  for (const e of b.mobs)
    if (e.x > cam.x - 60 && e.x < cam.x + 700 && e.y > cam.y - 60 && e.y < cam.y + 404) mob(e)
  for (const a of b.shots) {
    const color = colors[a.t]!,
      enemy = a.t === 4
    g.save()
    g.translate(a.x, a.y)
    g.rotate(a.theta)
    if (!reduced) {
      g.fillStyle = color + 'c9'
      g.beginPath()
      g.moveTo(-24, 0)
      g.lineTo(0, -5)
      g.lineTo(0, 5)
      g.fill()
    }
    if (a.t === 1) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(10, 0)
      g.lineTo(-6, -5)
      g.lineTo(-10, 0)
      g.lineTo(-6, 5)
      g.closePath()
      g.fill()
      g.strokeStyle = 'white'
      g.lineWidth = 1
      g.stroke()
    } else {
      dot({ x: 0, y: 0 }, enemy ? 6 : 7, color, enemy ? '#771130' : '#fff', 1.5)
      dot({ x: 1, y: -1 }, 3, enemy ? '#fff' : '#fff9bf')
    }
    g.restore()
  }
  const walk = Number(b.moving),
    a = art[walk ? 'walk' : 'idle']!,
    d = b.face
  const i = walk ? Math.floor(b.stride / 10) % 4 : [0, 1, 0, 3, 0, 1, 2, 3][Math.floor(now * 5) % 8]!
  const y0 = (walk ? [0, 315, 620, 924] : [0, 312, 619, 935])[d]!,
    y1 = (walk ? [313, 613, 916, 1241] : [310, 615, 927, 1240])[d]!
  const x = anchors[walk]![d]![i]!,
    h = 55,
    ratio = h / (y1 - y0),
    sx = a.width / 1246,
    sy = a.height / (walk ? 1263 : 1262)
  shadow(p.x, p.y, 14)
  if (b.guard > now) dot({ x: p.x, y: p.y - 21 }, 29, '#a2f5ff44', '#fff', 1.6)
  const center = walk ? [160, 475, 779, 1086][i]! : 186 + i * 285
  const width = walk ? 294 : 254
  g.drawImage(
    a,
    (center - width / 2) * sx,
    y0 * sy,
    width * sx,
    (y1 - y0) * sy,
    p.x + (center - width / 2 - x) * ratio,
    p.y - h,
    width * ratio,
    h,
  )
  for (const e of b.mobs) warning(e)
  dot(p, 3, b.hurt > now ? '#ff3066' : 'white', '#1e3457', 1)
  if (!reduced)
    for (const v of b.visuals)
      if (v.text && Math.hypot(v.x - p.x, v.y - p.y) > 16)
        text(
          v.x,
          v.y - 15 - (now - v.start) * 48,
          v.text,
          v.type === 5 ? '#fff196' : '#fff',
          v.type === 5 ? 13 : 10,
        )
}
