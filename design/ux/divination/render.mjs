// Standalone animation studies. Run from the project root with Node 22 and FFmpeg.
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { symbols } from '../../../src/game/icons.ts'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const W = 640,
  H = 512,
  S = 2,
  fps = 25,
  frames = 140
const names = ['命运星盘', '魔女塔罗', '炼金坩埚', '魔导书', '命运织机']
const files = ['astrolabe', 'tarot', 'cauldron', 'grimoire', 'loom']
const ink = '#071315',
  deep = '#03090e',
  paper = '#ffefc9',
  gold = '#e2b56f',
  brass = '#9b673b',
  rust = '#643321',
  red = '#fa3441',
  mint = '#6de6cb'
const hues = ['#ff4932', '#bcfafc', '#ffde73', '#94e194', '#64e5dd', '#cca3ff']
const glyph = await Promise.all(
  [...symbols.matchAll(/<symbol [^>]*>(.*?)<\/symbol>/g)]
    .slice(0, 6)
    .map(([, d]) =>
      loadImage(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 64 64">' +
            d +
            '</svg>',
        ),
      ),
    ),
)
const { PI, sin, cos, abs, min, max, floor, pow } = Math,
  tau = PI * 2
const cycle = (n) => n - floor(n),
  rnd = (i) => cycle(sin(i * 436.721 + 51.93) * 39852.13)
let c, t, k, y0, dx, dy
const range = (a, b, v = t) => max(0, min(1, (v - a) / (b - a)))
const ease = (x) => x * x * (3 - 2 * x)
const smooth = (a, b, v = t) => ease(range(a, b, v))
const stop = [1.92, 2.52, 3.36]
const cols = [
  [4, 0, 3],
  [5, 0, 2],
  [1, 0, 5],
]
const spin = () => smooth(0.2, 0.52) * (1 - smooth(2.92, 3.44))
const win = () => smooth(3.39, 3.65) * (1 - smooth(4.45, 5.1))
const canvas = () => createCanvas(W * S, H * S)
function use(cv) {
  c = cv.getContext('2d')
  c.scale(S, S)
  c.lineCap = 'round'
  c.lineJoin = 'round'
}
function at(x, y, f, a = 0, sx = 1, sy = sx) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(sx, sy)
  f()
  c.restore()
}
function alpha(v, f) {
  if (v <= 0) return
  c.save()
  c.globalAlpha *= min(v, 1)
  f()
  c.restore()
}
function paint(fill, stroke, w = 1, p) {
  if (fill) {
    c.fillStyle = fill
    p ? c.fill(p) : c.fill()
  }
  if (stroke) {
    c.lineWidth = w
    c.strokeStyle = stroke
    p ? c.stroke(p) : c.stroke()
  }
}
function path(d, fill, stroke, w) {
  paint(fill, stroke, w, new Path2D(d))
}
function line(x, y, x1, y1, col, w = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x1, y1)
  paint(null, col, w)
}
function box(x, y, w, h, r, ...args) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  paint(...args)
}
function oval(x, y, w, h, ...args) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  paint(...args)
}
function dot(x, y, r, ...args) {
  oval(x, y, r, r, ...args)
}
function ring(x, y, r, stroke, w = 1) {
  dot(x, y, r, null, stroke, w)
}
function arc(x, y, r, a, b, col, w = 1) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  paint(null, col, w)
}
function clip(x, y, w, h, f) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  f()
  c.restore()
}
function ramp(g, colors) {
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
const grad = (x, y, u, v, ...colors) => ramp(c.createLinearGradient(x, y, u, v), colors)
const metal = (x, w) =>
  grad(x, 0, x + w, 0, '#462431', brass, paper, gold, '#613321', '#b97f45', '#392320')
function glow(x, y, r, col, a = 1) {
  alpha(a, () =>
    dot(x, y, r, ramp(c.createRadialGradient(x, y, 0, x, y, r), [col, col + '55', col + '00'])),
  )
}
function star(x, y, r, col = paper, rot = 0) {
  at(
    x,
    y,
    () => path('M0 -1 Q.035 -.08 .74 0 Q.035 .08 0 1 Q-.035 .08 -.74 0 Q-.035 -.08 0 -1Z', col),
    rot,
    r,
  )
}
function diamond(x, y, w, h, col = red, b = gold) {
  at(x, y, () => path('M0 -' + h + 'L' + w + ' 0 0 ' + h + ' -' + w + ' 0Z', col, b, 1.25))
}
function ruby(x, y, r) {
  diamond(x, y, r * 0.7, r, '#920f28', gold)
  at(x, y, () => path('M0 -.84L0 .45 -.55 0Z', '#ff3742'), 0, r)
  star(x - r * 0.17, y - r * 0.23, r * 0.26)
}
function polar(n, r, a, fn) {
  for (let i = 0; i < n; i++) {
    let u = (tau * i) / n + a
    at(r * sin(u), -r * cos(u), () => fn(i), u)
  }
}
function ticks(r, n, a = 0) {
  polar(n, r, a, (i) =>
    line(
      0,
      0,
      0,
      i % 6 === 0 ? 9 : i % 3 === 0 ? 6 : 3,
      i % 6 === 0 ? paper : gold,
      i % 6 === 0 ? 1.5 : 0.75,
    ),
  )
}
function crescent(x, y, r, col, a = 0) {
  at(x, y, () => path('M.44 -.91 A1 1 0 1 0 .9 .45 A.88 .88 0 0 1 .44 -.91Z', col), a, r)
}
function symbol(i, x, y, size) {
  c.drawImage(glyph[i], x - size / 2, y - size / 2, size, size)
}
function flame(x, y, r, a = 0) {
  at(
    x,
    y,
    () => {
      path('M0 0Q-7 -2 -3 -11Q0 -15 0 -21Q9 -7 4 -2Z', '#ff6837')
      path('M0 0Q-4 -3 1 -13Q6 -2 0 0', paper)
    },
    a,
    r,
  )
}
function chain(x, y, h, r) {
  line(x, y, x, y + h, '#ac8858', 0.85)
  for (let j = 5; j < h - 2; j += 9) dot(x, y + j, 1.45, gold)
  ring(x, y + h + 6, 5, gold)
  ruby(x, y + h + 10 + r, r)
}
function sky() {
  const tint = ['#163739', '#301f42', '#0c403a', '#41271f', '#421328'][k]
  box(0, 0, W, H, 0, ramp(c.createRadialGradient(320, 255, 26, 320, 255, 367), [tint, ink, deep]))
  for (let j = 0; j < 340; j++) {
    const x = rnd(j + 1) * W,
      y = rnd(j + 0.4) * H
    if (j % 12 === 0) star(x, y, 1.5 + 4 * rnd(j + 5), '#e8c0928f')
    else dot(x, y, 0.3 + rnd(j) * 0.85, '#ffe1b869')
  }
  for (let sign of [-1, 1])
    at(
      sign === 1 ? 0 : W,
      0,
      () => {
        path('M-4 54Q116 66 181 -8M-2 26Q65 49 140 -2M-8 105Q33 7 97 -4', null, '#99713e', 1)
        for (const [x, y, l] of [
          [29, 55, 67],
          [64, 53, 109],
          [98, 43, 41],
        ]) {
          line(x, y, x, y + l, '#907652', 0.9)
          dot(x, y, 2, gold)
          if (x === 64) {
            ring(x, y + l, 11, gold)
            crescent(x, y + l, 8, paper)
            star(x, y + l + 21, 7, gold)
          } else star(x, y + l, 8, paper)
        }
        for (let i = 0; i < 2; i++)
          at(
            0,
            H,
            () => {
              path('M-10 -12 Q84 -43 33 -224 Q67 -53 157 -52 Q231 -33 257 3L-10 3Z', '#050e12')
              path(
                'M-5 2Q78 -65 33 -221 M-3 -43Q86 -66 186 -11 M69 -41 Q102 -112 145 -123M41 -92 Q88 -130 73 -172',
                null,
                '#25494a',
                2.2,
              )
              for (let n = 0; n < 23; n++) {
                const x = n < 12 ? 14 + 12 * n : 40 + 17 * sin(n * 0.7),
                  y = n < 12 ? -44 + pow(n / 2, 2) : -39 - (n - 12) * 14
                at(
                  x,
                  y,
                  () => {
                    path('M0 0Q-14 -22 0 -41Q0 -29 6 -22Q12 -10 0 0', '#153536', '#315553', 0.8)
                    line(0, -2, 0, -24, '#487069', 0.7)
                  },
                  n < 12 ? rnd(n) * 2.5 : -1 + rnd(n) * 2,
                  0.45 + rnd(n + 0.5) * 0.65,
                )
              }
            },
            0,
            i ? 0.64 : 1,
            i ? 0.69 : 1,
          )
        for (let i = 0; i < 4; i++) {
          const x = 103 + i * 23
          line(x, 28, x + 18, 28, '#bb8e59', 0.8)
        }
        star(186, 28, 6, gold)
        diamond(209, 28, 4, 6, '#c2192f')
      },
      0,
      sign,
      1,
    )
  c.fillStyle = paper
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 21px "SimSun","Noto Serif CJK SC",serif'
  Array.from(names[k]).forEach((ch, i) => c.fillText(ch, 320 + (i - (names[k].length - 1) / 2) * 35, 29))
}
function candle(x, y, h, col = '#eee2bc') {
  box(x - 8, y, 16, h, 3, grad(x - 8, 0, x + 8, 0, '#684534', col, '#866247'), gold)
  for (let i = 0; i < 3; i++) box(x - 7 + i * 5, y, 4, h * (0.18 + rnd(i) * 0.4), 2, col)
  box(x - 15, y + h - 3, 30, 6, 2, metal(x - 15, 30), gold)
  line(x, y - 6, x, y + 2, ink, 2)
  glow(x, y - 13, 47, '#ff9332', 0.44 + 0.06 * cos(15 * t + x))
  flame(x, y - 4, 1 + 0.12 * cos(x + 11 * t), 0.13 * sin(x + t * 8))
}
function astrolabe() {
  at(320, y0, () => {
    glow(0, 0, 238, '#569e97', 0.3)
    for (let i = 0; i < 2; i++)
      polar(8, 204, (i * PI) / 8, () => {
        path('M-13 2L0 -19L13 2L0 -3Z', ink, gold)
        line(-6, 0, 0, -12, gold)
        line(0, -12, 6, 0, gold)
        star(0, -6, 4)
      })
    dot(0, 0, 206, '#110e15', brass, 6)
    ring(0, 0, 208, paper, 1.4)
    ring(0, 0, 201, gold, 1.1)
    const a = -2 * PI * smooth(0.18, 3.45)
    ticks(199, 180, a)
    ring(0, 0, 189, gold)
    at(
      0,
      0,
      () => {
        polar(12, 175, 0, (i) => {
          ring(0, 0, 11, '#ae854e')
          if (i % 3 === 0) {
            dot(0, 0, 7, '#b31129')
            star(0, 0, 6)
          } else crescent(0, 0, 8, paper, i % 3 === 1 ? 0 : PI)
        })
        polar(12, 175, PI / 12, () => {
          star(0, 0, 10, gold)
          for (let q of [-1, 1]) {
            line(q * 12, 0, q * 28, 0, brass)
            dot(q * 18, 0, 1.8, paper)
          }
        })
      },
      a,
    )
    dot(0, 0, 161, '#061a1b', gold, 2)
    ring(0, 0, 157, brass)
    polar(12, 154, -a * 0.5, () => {
      line(0, 0, 133, 231, '#977449', 0.8)
      line(0, 0, 77, 21, '#977449', 0.8)
    })
    polar(4, 197, 0, () => {
      path('M-16 0L0 -25L16 0L0 28Z', ink, paper, 1.25)
      ruby(0, 0, 14)
    })
    for (const s of [-1, 1]) {
      at(
        s * 174,
        0,
        () => {
          path('M-9 0L10 -12L54 0L10 12Z', ink, gold, 2)
          ruby(15, 0, 9)
        },
        s < 0 ? PI : 0,
      )
      at(
        0,
        s * 130,
        () => {
          crescent(0, 0, 15, gold, PI * 1.25)
          star(0, -3, 9, paper)
        },
        s < 0 ? 0 : PI,
      )
    }
    box(-119, -109, 238, 218, 26, ink, brass, 4)
    box(-116, -106, 232, 212, 24, '#0a2325', paper, 1)
    for (let n = -1; n <= 1; n++) {
      box(n * dx - 34, -100, 68, 200, 16, grad(0, -100, 0, 100, deep, '#123238', deep), gold)
      for (let j of [-1, 1]) line(n * dx - 28, j * dy * 0.5, n * dx + 28, j * dy * 0.5, '#526455')
    }
    for (let s of [-1, 1]) diamond(s * 120, 0, 11, 7, red)
  })
}

function cardBack(w, h) {
  box(-w / 2, -h / 2, w, h, 5, '#23172f', gold, 1.5)
  box(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 3, '#20172d', '#915467')
  diamond(0, 0, w * 0.42, h * 0.43, '#391f3e')
  ring(0, 0, w * 0.29, paper)
  ring(0, 0, w * 0.24, brass)
  polar(8, w * 0.24, 0, () => star(0, 0, 4, paper))
  crescent(-1, 0, 11, paper)
  star(6, -3, 5, red)
  for (let s of [-1, 1]) star(0, s * h * 0.34, 6)
}
function tarot() {
  for (let s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const r = i / 3,
        u = sin(t * 3 + i * 0.4) * spin()
      at(
        320 + s * (157 + r * 46 + u * 5),
        y0 + 20 - r * 50,
        () => cardBack(81, 166),
        s * (0.21 + r * 0.38 + u * 0.07),
      )
    }
    at(320 + s * 185, 413, () => cardBack(86, 122), s * 1.23)
    candle(320 + s * 217, 347, 81)
    candle(320 + s * 239, 382, 59, '#b54443')
    chain(320 + s * 178, 71, 65, 8)
  }
  at(320, y0, () => {
    box(-156, -188, 312, 376, 16, '#0e101c', brass, 3)
    box(-151, -183, 302, 366, 12, '#120d1d', gold)
    for (let s of [-1, 1]) for (let d of [-1, 1]) star(148 * s, 179 * d, 11)
  })
}
function tarotFace(i) {
  const base = ['#49121c', '#123746', '#402b16', '#173421', '#123039', '#2a1a42'][i]
  box(-45, -55, 90, 110, 6, grad(0, -56, 0, 56, '#090f1d', base, '#090e16'), gold, 1.5)
  box(-41, -51, 82, 102, 4, null, '#a78357', 0.8)
  for (const s of [-1, 1]) for (const d of [-1, 1]) star(36 * s, 44 * d, 4.8, gold)
  const a = hues[i]
  for (let j = 0; j < 24; j++) {
    let u = (j * PI) / 12
    line(24 * sin(u), 24 * cos(u), 32 * sin(u), 32 * cos(u), '#eacf9659')
  }
  oval(0, 0, 31, 43, null, '#dcb980', 0.85)
  for (const s of [-1, 1]) star(s * 32, 0, 4, paper)
  c.fillStyle = paper
  c.font = 'bold 10px Georgia'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(['I', 'II', 'III', 'IV', 'V', 'VI'][i], 0, -43)
  star(0, 43, 5, gold)
  if (i === 0) {
    path('M-7 25V0H7V25M-16 27H16L8 32H-8Z', gold, paper, 1)
    path('M-6 16V1H1V6L-2 9V23H-6Z', paper)
    glow(0, -12, 31, '#ff451b', 0.6)
    symbol(i, 0, -12, 43)
  } else if (i === 2) {
    path('M-22 26L-16 -5H-9V0H-4V-5H3V0H10V-5H16L22 26Z', '#a6652d', gold)
    path('M-4 26V16Q0 10 4 16V26', deep)
    symbol(i, 0, -10, 42)
  } else if (i === 3) {
    path('M-20 3H20Q18 16 2 19V26L11 30H-11L-2 26V19Q-18 16 -20 3Z', brass, gold)
    symbol(3, 0, -11, 34)
  } else if (i === 5) {
    symbol(5, 0, -12, 38)
    path('M-17 19L-15 2L-6 10H6L16 2L17 19Q0 41 -17 19Z', deep, gold)
    for (let s of [-1, 1]) oval(s * 7, 17, 4, 1.7, paper)
  } else {
    for (let s of [-1, 1])
      at(
        0,
        0,
        () => {
          path('M0 31Q20 20 23 0M11 23Q21 23 22 14Q13 14 11 23M16 15Q15 4 19 2L19 12Z', gold, gold)
        },
        0,
        s,
        1,
      )
    symbol(i, 0, -5, 47)
  }
}
function cauldron() {
  at(320, 206, () => {
    ring(0, 0, 161, '#28685e')
    ticks(158, 120, 0.75 * spin() + (t * PI) / 112)
    polar(6, 148, (-t * PI) / 8.4, () => line(0, 0, 128, 222, '#225551', 1))
    for (const s of [-1, 1]) {
      at(s * 185, 0, () => {
        path('M0 -74V74 M-13 -53L0 -74L13 -53 M-13 53L0 74L13 53', null, gold)
        diamond(0, 0, 19, 33, '#102827')
        diamond(0, 0, 12, 24, '#21796b', mint)
        star(0, 0, 15, paper)
      })
      candle(s * 231, 201, 51)
      candle(s * 208, 169, 73, '#d34233')
    }
  })
  for (let i = 0; i < 10; i++) {
    const x = 320 + (i - 4.5) * 23,
      p = cycle(t * 0.65 + i / 10)
    at(
      x,
      370,
      () => path('M0 0Q-47 -45 0 -103T0 -207Q43 -176 8 -108T0 0', null, '#64ffd925', 5),
      0.07 * sin(i + 4 * t),
      0.4,
      0.3 + 0.45 * p,
    )
  }
}
function pot() {
  const pop = sin(PI * range(4.03, 4.75))
  at(320, 365, () => {
    glow(0, 69, 133, '#00ffbf', 0.6)
    for (let i = 0; i < 21; i++) {
      const x = (i - 10) * 11,
        h = 18 + 10 * sin(4 * t + i * 19) + 10 * sin(10 * t + i * 12)
      at(
        x,
        105,
        () => path('M0 0Q-16 -8 -4 -24L1 -46Q12 -13 8 -7Z', i % 2 ? '#28c4a6' : '#73ffca'),
        sin(i + 7 * t) * 0.27,
        0.96,
        h / 30,
      )
    }
    for (let s of [-1, 1])
      at(
        0,
        0,
        () => {
          path('M52 83Q102 125 101 88L88 60Z', ink, gold, 3)
          path('M123 9Q189 -14 177 25Q167 50 126 29M145 10Q153 43 176 20', null, brass, 9)
          path('M123 7Q189 -16 177 22Q167 47 126 27', null, gold, 1.8)
          ring(162, 33, 14, gold, 3)
          ruby(162, 53, 9)
        },
        0,
        s,
        1,
      )
    path(
      'M-143 0 Q-170 101 0 103 Q170 101 143 0Z',
      grad(-151, 0, 151, 0, '#4b6f62', '#162e2c', '#060d13', '#0c171d', '#1c3935', '#517564'),
      gold,
      3,
    )
    for (let s of [-1, 1])
      at(
        0,
        0,
        () => {
          path(
            'M17 77Q66 73 98 46Q83 70 62 79Q90 76 120 53Q88 92 17 89 M52 42Q71 55 92 41',
            null,
            brass,
            1.2,
          )
          for (let i = 0; i < 11; i++) line(107 + i * 3, 31, 92 + i * 3, 51, brass, 0.8)
          star(62, 55, 8, gold)
        },
        0,
        s,
        1,
      )
    crescent(0, 56, 27, gold, PI * 1.25)
    ruby(0, 54, 15)
    oval(0, 1, 156, 30, '#69422c', gold, 3)
    oval(0, -3, 151, 26, '#053636', paper, 1.4)
    oval(0, -4, 144, 21, grad(-140, 0, 140, 0, '#39e6b2', '#cbffe7', '#1bbfa8'), mint)
    for (let j = 0; j < 7; j++)
      oval(86 * sin(t * 2 + 23 * j), -3 + 12 * cos(t * 2 + j), 18, 2, null, '#008276', 1.4)
    glow(0, -12, 144, mint, 0.36 + pop * 0.6)
    for (let i = 0; i < 27; i++) {
      const p = cycle(i * 0.3421 + t * (0.35 + rnd(i) * 0.47))
      alpha(1 - p, () =>
        dot(
          (rnd(i) - 0.5) * 240 + sin(p * 9) * 7,
          -6 - p * (45 + rnd(i) * 64 + pop * 142),
          2 + 4 * rnd(i + 21),
          '#12786b',
          mint,
          1.5,
        ),
      )
    }
    for (let s of [-1, 1])
      at(
        0,
        0,
        () =>
          path('M0 0Q22 -95 71 -99 Q35 -71 32 -51 Q72 -86 114 -77Q66 -66 49 0Z', '#64ffcf', paper, 1.3),
        0,
        s * max(0.001, pop),
        max(0.001, pop),
      )
  })
}

function book() {
  at(320, y0, () => {
    for (let s of [-1, 1])
      at(
        0,
        0,
        () => {
          path('M5 -166Q72 -211 241 -174L251 184Q76 162 0 193Z', '#61121a', gold, 3)
          path('M-5 -164Q68 -202 237 -168L245 175Q101 152 0 186Z', rust, brass, 2)
          for (let j = 0; j < 6; j++)
            at(-j * 1.8, -j * 4, () =>
              path('M0 -145Q79 -183 231 -149L238 170Q78 140 0 180Z', '#c1905a', '#513622', 1.4),
            )
          path(
            'M0 -166Q70 -204 223 -175L228 143Q55 120 0 157Z',
            grad(0, 0, 228, 0, '#714127', '#d2a56a', '#ffdf9e', '#efcd90', '#c49a63'),
            '#ffedb2',
            2,
          )
          path('M16 -159Q96 -184 209 -164L213 130Q72 107 15 140Z', null, '#88412a', 1)
          for (let i = 0; i < 38; i++) {
            const x = rnd(i + 0.1) * 178 + 26,
              y = rnd(i) * 271 - 162
            dot(x, y, 1 + rnd(i + 3) * 1.6, '#56281f25')
          }
          for (let j = 0; j < 19; j++) {
            let y = -118 + j * 12
            for (let i = 0; i < 6; i++) {
              let x = i * 8 + 157
              line(x, y, x + 2 + rnd(i + j * 13) * 5, y + rnd(j) * 2, '#75462f', 1.1)
              if (i % 2) line(x + 3, y - 1, x + 5, y - 5, '#75462f', 1)
            }
          }
          for (let j of [-116, 74]) {
            dot(178, j, 29, '#eac787', '#85472d', 1.5)
            ring(178, j, 24, '#804323')
            at(178, j, () => {
              ticks(24, 24)
              crescent(0, 0, 16, '#783329')
              star(6, -4, 7, '#b2341c')
            })
          }
          for (let j of [-1, 1])
            at(
              230,
              j * 165,
              () => {
                path('M-51 6L7 -48L13 8Z', '#5b2d26', gold, 2)
                ruby(-7, -6, 8)
              },
              0,
              1,
              j,
            )
        },
        0,
        s,
        1,
      )
    path('M-12 -165Q0 -176 12 -165L12 218L0 202L-12 218Z', '#a11121', gold)
    for (let s of [-1, 1]) line(s * 7, -160, s * 7, 196, brass, 0.9)
    diamond(0, -161, 19, 22, '#5f1414')
    star(0, -161, 16)
    for (let n = 0; n < 2; n++) {
      const u = cycle(t * 2.3 + n * 0.5),
        s = n ? 1 : -1
      alpha(spin() * sin(PI * u) * smooth(0.15, 0.45, abs(cos(u * PI))), () =>
        at(
          0,
          0,
          () => {
            path('M0 -166Q84 -192 218 -160L212 123Q56 107 0 154Z', '#ffdfa5', '#84532d', 2)
            for (let j = 0; j < 32; j++)
              line(31, -165 + j * 9, 180 + rnd(j) * 24, -170 + j * 9, '#9f6d40', 1.4)
          },
          s * 0.04 * sin(u * PI),
          s * cos(u * PI) * 1.02,
          1 + sin(u * PI) * 0.035,
        ),
      )
    }
    box(-134, -140, 268, 266, 15, '#541c19', ink, 3)
    box(-130, -136, 260, 258, 12, '#23161c', gold, 1.6)
    for (let s of [-1, 1]) {
      line((dx * s) / 2, -128, (dx * s) / 2, 116, brass)
      for (let d of [-1, 1]) star(127 * s, -7 + 125 * d, 8, gold)
    }
    at(0, 151, () => {
      polar(24, 28, 0, () => dot(0, 0, 4, '#a31023'))
      dot(0, 0, 27, '#bd1626', '#ec5743', 1.6)
      ring(0, 0, 22, '#58061b', 2)
      crescent(0, 0, 15, gold)
      star(6, -4, 7, paper)
    })
  })
}
function loom() {
  at(320, y0, () => {
    for (let s of [-1, 1])
      at(
        0,
        0,
        () => {
          chain(214, -154, 109, 13)
          chain(234, -154, 76, 8)
          box(165, -183, 27, 369, 7, metal(165, 27), gold)
          box(170, -128, 17, 264, 5, '#4f1820', ink, 1.5)
          for (let j = -3; j < 4; j++) {
            diamond(178, j * 34, 7, 16, '#0c1618')
            star(178, j * 34, 5, paper)
          }
          for (let j of [-1, 1])
            at(
              178,
              162 * j,
              () => {
                box(-22, -24, 44, 47, 3, '#421920', gold)
                box(-25, -22, 50, 7, 3, gold, brass)
                box(-25, 16, 50, 7, 3, gold, brass)
                ruby(0, 0, 14)
                diamond(0, 39, 9, 17, brass, paper)
              },
              0,
              1,
              j,
            )
          for (let i = 0; i < 3; i++) {
            const u = sin(4 * t + i) * (0.04 + spin() * 0.15)
            at(
              192 + 15 * i,
              70,
              () => {
                line(0, 0, 0, 58 + i * 16, gold)
                dot(0, 58 + i * 16, 6, red, gold)
                for (let f = -4; f <= 4; f++) line(0, 66 + i * 16, 2 * f, 96 + i * 16, '#bc1933', 2.7)
                box(-5, 64 + i * 16, 10, 6, 2, gold)
              },
              u,
            )
          }
        },
        0,
        s,
        1,
      )
    for (let i = -30; i <= 30; i++) line(i * 5, -161, i * 5, 162, i % 2 ? '#976244' : '#622023', 1.1)
    for (let s of [-1, 1]) {
      box(-245, 154 * s - 6, 490, 12, 6, metal(-245, 490), gold)
      for (let n of [-1, 1]) dot(n * 246, 154 * s, 9, '#642434', gold, 2)
      box(
        -163,
        154 * s - 17,
        326,
        34,
        10,
        grad(0, 154 * s - 17, 0, 154 * s + 17, rust, gold, '#d89351', '#512326'),
        paper,
        1,
      )
      for (let i = -14; i <= 14; i++) line(10 * i, 154 * s - 15, 10 * i + 6, 154 * s + 15, brass, 1.5)
      at(
        0,
        178 * s,
        () => {
          path('M-157 -8Q-39 -2 0 29Q39 -2 157 -8L30 -13L0 -27L-30 -13Z', '#3b101f', gold, 1.7)
          for (let n of [-1, 1])
            at(
              0,
              0,
              () => {
                path('M16 8Q32 -8 120 -6L30 -7Z', gold)
                star(29, 0, 7)
              },
              0,
              n,
              1,
            )
          ruby(0, 0, 19)
        },
        0,
        1,
        s,
      )
    }
    for (let i = -1; i <= 1; i++) {
      const x = dx * i
      box(
        x - 43,
        -167,
        86,
        334,
        5,
        grad(x - 43, 0, x + 43, 0, '#450e1f', '#801530', '#4e1222'),
        gold,
        1.4,
      )
      box(x - 34, -165, 68, 330, 2, grad(0, -160, 0, 160, '#190e15', '#431223', '#190e15'), brass)
      clip(x - 42, -163, 84, 326, () => {
        for (let j = -10; j < 10; j++)
          for (let d of [-1, 1])
            diamond(x + d * 38.5, 18 * j + cycle((scroll(i) * dy) / 18) * 18, 2.3, 7, gold, brass)
      })
    }
  })
}
function shuttle() {
  let u = smooth(3.39, 3.98),
    x = 320 + (u * 2 - 1) * 216
  alpha(1 - smooth(4, 4.45), () => {
    if (u > 0)
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        for (let n = 104; n <= x; n += 3) c.lineTo(n, y0 + 7 * sin(n / 13 + j * 2.1))
        paint(null, j === 0 ? paper : red, 2)
      }
    at(x, y0, () => {
      path('M-44 0Q0 -29 44 0Q0 29 -44 0Z', '#c18744', paper, 1.6)
      oval(0, 0, 30, 9, ink, gold)
      for (let i = -8; i <= 8; i++) line(i * 2.1 - 1, -6, i * 2.1 + 1, 6, i % 3 ? red : '#f7905b', 2)
    })
  })
}

// One motion curve per reel. Integrate the trapezoidal velocity so symbols never teleport on braking.
function scroll(i, time = t) {
  const n = [19, 25, 34][i],
    a = 0.24,
    b = 0.27,
    end = stop[i] - a,
    brake = i === 2 ? 0.92 : 0.62
  const u = max(0, min(time - a, end)),
    v = n / (end - (b + brake) / 2)
  if (u < b) return (v * u * u) / (2 * b) - n
  if (u < end - brake) return v * (u - b / 2) - n
  if (time < stop[i]) return (-v * (end - u) ** 2) / (2 * brake)
  const lock = range(0, 0.2, time - stop[i])
  return -0.078 * sin(lock * tau) * (1 - lock)
}
function tile(i, j, id, x, y, amount) {
  const r = stop[i],
    phase = t - r
  const hot = j === 0 && phase >= 0
  const match = hot ? win() : 0
  const z = hot ? 1 + 0.09 * match : 1
  const a = k === 1 ? range(-0.16, 0.18, phase - 0.05 * j) : 1
  const flip = k === 3 ? 1 - 0.48 * abs(sin(PI * amount)) : 1
  const glowColor = hues[id]
  const dive = k === 2 && hot ? smooth(3.6, 4.12, t - 0.055 * i) : 0
  const opacity = k === 2 && hot ? 1 - smooth(0.75, 1, dive) : 1
  alpha(opacity, () =>
    at(
      x + (320 - x) * dive,
      y + dive * dive * 165,
      () => {
        if (k === 1) {
          if (a < 0.5) cardBack(90, 110)
          else tarotFace(id)
        } else {
          if (k === 2) {
            const g = ramp(c.createRadialGradient(-8, -13, 3, 0, 0, 32), [
              '#25534b',
              '#091b21',
              '#061518',
              '#2c736a',
            ])
            dot(0, 0, 30, g, '#76b8ac', 1.1)
            arc(0, 0, 26, 3.67, 4.65, paper, 1.35)
            arc(0, 0, 26, 0.62, 1.18, mint, 0.8)
            dot(-15, -17, 2.2, '#fffce8')
          } else if (k === 3) {
            box(-37, -37, 74, 74, 3, grad(0, -37, 0, 37, '#eac181', '#ffedb9', '#d3a567'), gold)
            box(-33, -33, 66, 66, 2, null, '#854329')
            dot(0, 0, 27, '#16151a', '#692f25', 2)
            for (let q of [-1, 1]) for (let v of [-1, 1]) star(q * 27, v * 27, 4.6, '#853023')
          } else if (k === 4) {
            diamond(0, 0, 33, 44, '#240e1d', gold)
            diamond(0, 0, 30, 38, '#180f19', brass)
            for (let v of [-1, 1]) star(0, v * 34, 3.7)
          } else {
            for (let v of [-1, 1]) star(v * 28, 0, 3.2, gold)
          }
          glow(0, 0, 30, glowColor, 0.2)
          const size = [44, 0, 38, 40, 42][k]
          const blur = min(1, abs(amount - scroll(i, t - 0.012)) * 7)
          alpha(0.17 * blur, () => {
            symbol(id, 0, -5, size)
            symbol(id, 0, 5, size)
          })
          symbol(id, 0, 0, size)
        }
        if (hot) {
          glow(0, 0, dy * 0.6, '#ff451c', 0.33 * match)
          const strength = max(match, 0.45 * smooth(0.03, 0.23, phase))
          alpha(strength, () => {
            if (k === 2) ring(0, 0, 31, paper, 2)
            else box(-dx * 0.46, -dy * 0.46, dx * 0.92, dy * 0.92, 6, null, '#ffb445', 2)
          })
        }
      },
      k === 1 ? sin(amount * PI) * 0.023 : 0,
      z * (1 - dive * 0.6) * max(0.015, abs(cos(a * PI))),
      z * flip * (1 - dive * 0.6),
    ),
  )
}
function reels() {
  const h = [99, 176, 112, 119, 146][k]
  for (let i = 0; i < 3; i++) {
    const x = 320 + (i - 1) * dx,
      q = scroll(i)
    clip(x - dx / 2, y0 - h, dx, 2 * h, () => {
      for (let j = floor(q) - 2; j <= floor(q) + 2; j++) {
        const y = y0 + (q - j) * dy
        if (k === 2 && j === 0 && t > 3.6) continue
        const id =
          abs(j) <= 1
            ? cols[i][1 - j]
            : [3, 2, 4, 1, 5, 0, 1, 4, 0, 3, 5, 2][(abs(j) + [0, 1, 5][i]) % 12]
        tile(i, j, id, x, y, q)
      }
      if (k !== 1 && k !== 2)
        for (let d of [-1, 1]) {
          const edge = y0 + d * h
          box(
            x - dx / 2,
            edge - (d > 0 ? 25 : 0),
            dx,
            25,
            0,
            grad(0, edge, 0, edge - d * 25, '#070912ad', '#07091200'),
          )
        }
      const flash = sin(range(0, 0.26, t - stop[i] - (k === 1 ? 0.08 : 0)) * PI)
      if (flash > 0) alpha(0.32 * flash, () => box(x - dx / 2, y0 - h, dx, 2 * h, 5, paper))
    })
    if (k === 2 && t > 3.6) tile(i, 0, 0, x, y0, q)
    const anticip = i === 2 ? smooth(2.53, 2.82) * (1 - smooth(3.32, 3.61)) : 0
    if (anticip) {
      alpha(anticip * (0.72 + 0.23 * cos(t * 18)), () => {
        box(x - dx * 0.49, y0 - h, dx * 0.98, 2 * h, 7, null, '#ffca76', 2)
        star(x + dx * 0.47, y0 - h + 2, 10)
      })
    }
    const hit = range(0, 0.41, t - stop[i])
    if (hit > 0 && hit < 1) {
      alpha(1 - hit, () => {
        for (let s of [-1, 1])
          star(x + s * (dx * 0.28 + hit * 12), y0 - h + 10 - 20 * hit, 13 * (1 - hit), paper)
      })
    }
  }
}
function resolve() {
  const start = k === 1 ? 3.59 : 3.4
  const u = smooth(start, start + 0.42)
  if (k === 4) shuttle()
  if (t < start) return
  alpha(win() * (k === 2 ? 1 - smooth(3.72, 4.1) : 1), () => {
    const x = 320 - dx,
      uX = x + 2 * dx * u
    if (k !== 4) {
      line(x, y0, uX, y0, '#f6262870', 10)
      line(x, y0, uX, y0, red, 5)
      line(x, y0, uX, y0, paper, 1.75)
      star(uX, y0, 22, paper)
    }
    for (let i = 0; i < 3; i++) {
      const a = range(0, 0.65, t - start - i * 0.17)
      const xx = x + i * dx
      alpha(1 - a, () => {
        ring(xx, y0, 6 + 56 * a, gold, 1.8)
        glow(xx, y0, 65, '#ff5b14', 0.86)
      })
      for (let j = 0; j < 14; j++) {
        const b = (tau * j) / 14,
          s = (18 + 48 * rnd(j + 30 * i)) * a
        star(xx + cos(b) * s, y0 + sin(b) * s, 6 * sin(a * PI), j % 2 ? gold : paper)
      }
    }
  })
  const born = k === 2 ? 4.11 : k === 4 ? 3.99 : start + 0.43
  const a = range(0, 0.56, t - born),
    fade = smooth(0, 0.17, t - born) * (1 - smooth(5, 5.5))
  if (!fade) return
  const y = k === 2 ? 356 - 151 * (1 - (1 - a) ** 3) : y0 + (1 - a) * 24
  at(
    320,
    y,
    () => {
      glow(0, 0, 132, '#ff5624', 0.77)
      polar(24, 65, 0.66 * t, (i) => {
        line(0, 0, 0, -(i % 3 === 0 ? 47 : 23), gold, 0.85)
        if (i % 3 === 0) star(0, -32, 6)
      })
      dot(0, 0, 63, '#2c1013', paper, 2)
      ring(0, 0, 58, gold, 1.2)
      ticks(56, 60, -t * 0.61)
      dot(0, 0, 47, '#130915', brass)
      glow(0, 0, 44, '#ff701f', 0.47)
      symbol(0, 0, 0, 72)
      polar(4, 63, 0, () => ruby(0, 0, 10))
      star(-30, -32, 9 + 3 * sin(t * 7))
      star(28, 18, 8)
    },
    0,
    fade * (1 + 0.16 * sin(a * PI) + 0.025 * sin(t * 10)),
  )
  for (let i = 0; i < 36; i++) {
    const p = range(0, 0.89, t - born - rnd(i) * 0.38),
      u = tau * rnd(i + 64),
      r = 56 + p * (50 + 83 * rnd(i + 9))
    star(320 + r * cos(u), y + r * sin(u) - p * p * 43, 5.5 * sin(p * PI), i % 2 ? gold : paper)
  }
}
function scene(bg, frame) {
  t = frame / fps
  c.drawImage(bg, 0, 0, W, H)
  for (let j = 0; j < 19; j++) {
    let x = 20 + 91 * rnd(j + 2)
    if (j % 2) x = W - x
    const p = cycle(rnd(j) + t / 5.6)
    star(x, 457 - 286 * p, (2 + 3 * rnd(j * 12)) * sin(p * PI), gold)
  }
  ;[astrolabe, tarot, cauldron, book, loom][k]()
  if (k === 2) pot()
  reels()
  resolve()
}
async function render(i) {
  k = i
  ;[y0, dx, dy] = [
    [272, 75, 65],
    [268, 96, 117],
    [202, 85, 73],
    [264, 82, 80],
    [268, 98, 96],
  ][i]
  const bg = canvas()
  use(bg)
  sky()
  const first = canvas()
  use(first)
  scene(bg, 0)
  const cv = canvas()
  use(cv)
  const out = fileURLToPath(new URL(files[i] + '.gif', import.meta.url))
  const demo = process.argv[3]
  if (demo) {
    for (const f of [22, 72, 92, 113]) {
      scene(bg, f)
      const preview = createCanvas(W, H)
      preview.getContext('2d').drawImage(cv, 0, 0, W, H)
      writeFileSync(demo + '/' + i + '-' + f + '.png', preview.toBuffer('image/png'))
    }
    return
  }
  const pipe = spawn(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      W * S + 'x' + H * S,
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-filter_complex_threads',
      '2',
      '-filter_complex',
      'scale=640:512:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      '-loop',
      '0',
      out,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
  )
  const closed = once(pipe, 'close')
  for (let f = 0; f < frames; f++) {
    scene(bg, f)
    if (t >= 5.17) alpha(smooth(5.17, 5.59), () => c.drawImage(first, 0, 0, W, H))
    if (!pipe.stdin.write(cv.data())) await once(pipe.stdin, 'drain')
  }
  pipe.stdin.end()
  const [code] = await closed
  if (code) throw Error('FFmpeg exited with ' + code)
  console.log(out)
}
for (const n of process.argv[2] || '01234') await render(Number(n))
