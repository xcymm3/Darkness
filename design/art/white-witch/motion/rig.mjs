// Static art is sampled from the approved turnaround. Coordinates below are in its original pixels.
// The skeleton, blinks, cylindrical gait projection and secondary motion are evaluated per sample.
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas'
import { fileURLToPath } from 'node:url'
const source = await loadImage(fileURLToPath(new URL('../four-directions.png', import.meta.url)))
const { sin, cos, PI, sqrt, atan2, max, min } = Math
const black = '#02090e',
  teal = '#123139',
  shade = '#0b1e25',
  bone = '#ffedcf',
  red = '#c80819'
const TAU = PI * 2
export const directions = ['up', 'down', 'left', 'right']
const centers = [286, 773, 1220, 1745]
const width = 224,
  height = 256
export const size = { width, height, anchor: [112, 232], logicalHeight: 56 }
let g
function group(x, y, rad, fn, sx = 1, sy = 1) {
  g.save()
  g.translate(x, y)
  g.rotate(rad)
  g.scale(sx, sy)
  fn()
  g.restore()
}
function path(d, fill, stroke, w = 4) {
  const p = new Path2D(d)
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = w
    g.stroke(p)
  }
}
function star(x, y, r) {
  group(
    x,
    y,
    0,
    () => path('M0 -1 Q.12 -.16 .8 0 Q.14 .13 0 1 Q-.12 .16 -.8 0 Q-.12 -.15 0 -1', bone),
    r,
    r,
  )
}
// Build a texture atlas in memory. Flood from exterior pixels so that ink-black interior areas
// (hat, stockings, boot leather) stay opaque. Original art is never modified.
function texture() {
  const w = source.width,
    h = source.height,
    c = createCanvas(w, h),
    ctx = c.getContext('2d')
  ctx.drawImage(source, 0, 0)
  const data = ctx.getImageData(0, 0, w, h),
    rgba = data.data
  // Seal the small gaps in the hand-inked contours before flood fill.
  const barrier = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (rgba[4 * i] > 60 || rgba[4 * i + 1] > 60 || rgba[4 * i + 2] > 60)
      for (let y = -6; y <= 6; y++) barrier.fill(1, i + y * w - 6, i + y * w + 7)
  }
  // The curled tip on the rear view has a deliberate break in its outline.
  for (let y = 62; y < 161; y++) barrier.fill(1, y * w + 205, y * w + 267)
  for (let y = 82; y < 116; y++) barrier.fill(1, y * w + 166, y * w + 245)
  const queue = new Int32Array(w * h)
  let a = 0,
    b = 0
  function test(i) {
    const j = i * 4
    if (rgba[j + 3] && !barrier[i]) {
      rgba[j + 3] = 0
      queue[b++] = i
    }
  }
  test(0)
  while (a < b) {
    const i = queue[a++]
    test(i - 1)
    test(i + 1)
    test(i - w)
    test(i + w)
  }
  // Return to the painted edge, keeping a fine dark keyline.
  for (let i = 0; i < b; i++) {
    const k = queue[i]
    if (barrier[k - 1] || barrier[k + 1] || barrier[k - w] || barrier[k + w]) {
      for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) rgba[(k + y * w + x) * 4 + 3] = 0
    }
  }
  ctx.putImageData(data, 0, 0)
  return c
}
const atlas = texture()
function sample(dir, clip) {
  g.save()
  if (dir === 3) g.scale(-1, 1)
  g.translate(-centers[dir], 0)
  g.clip(new Path2D(clip))
  g.drawImage(atlas, 0, 0)
  g.restore()
}
const heads = [
  'M80 10 H490 V240 L396 235 Q290 280 160 246 L80 230Z',
  'M555 15 H970 V275 L855 262 L822 301 L803 290 L771 290 L733 290 L710 311 L698 275 L677 266 L555 282Z',
  'M1030 10 H1416 V270 L1280 235 L1258 254 L1247 283 L1229 290 L1201 310 L1171 298 L1150 270 L1030 220Z',
  'M1510 10 H1950 V262 L1800 290 L1785 310 L1750 290 L1718 280 L1704 251 L1688 240 L1510 285Z',
]
function eye(x, y, r, blink, side) {
  if (blink <= 0) return
  group(
    x,
    y,
    0,
    () => {
      path('M-23 -19 Q-10 -24 23 -16 L19 11 Q4 24 -19 14 Z', '#fcebd0')
      const line = `M-20 ${-13 + blink * 18} Q0 ${-22 + blink * 40} 21 ${-14 + blink * 17}`
      if (blink < 0.95) {
        group(
          0,
          blink * 7,
          0,
          () => {
            path('M-13 -14 Q-14 15 0 14 Q12 13 11 -14Z', '#b0000e', black, 3)
            path('M-6 -12 Q-4 11 3 4 L5 -13Z', black)
          },
          1,
          1 - blink,
        )
      }
      path(line, null, black, 5)
    },
    r,
    side ? 0.68 : 1,
    1,
  )
}
function head(d, blink) {
  sample(d, heads[d])
  if (d === 1) {
    eye(-34, 242, 1, blink, false)
    eye(23, 239, 1, blink, false)
  }
  if (d === 2) eye(-30, 237, 1, blink, true)
  if (d === 3) eye(-38, 237, 1, blink, true)
}
// Hair tufts hang from beneath the brim. A second delayed oscillation moves the tips.
function hair(side, back, wave, drift) {
  if (side) {
    group(
      25,
      215,
      -0.12 + wave * 0.08,
      () => {
        path(
          `M-45 17 Q4 100 -9 138 Q-17 158 -29 166 Q24 161 38 129 Q43 172 1 191 Q66 185 77 139 Q90 171 48 210 Q104 195 104 138 Q133 170 97 197 Q160 174 122 114 Q161 126 137 162 Q188 103 110 77 Q84 65 79 42 Q115 83 150 60 Q106 66 74 -4 Z`,
          bone,
          black,
          5,
        )
        path(
          'M14 52 Q25 105 5 139 Q31 119 14 52 M68 84 Q104 119 91 155 Q111 129 68 84 M58 43 Q80 84 121 92 Q79 75 58 43',
          black,
        )
        path('M50 115 Q65 142 42 171 Q74 146 50 115', shade)
      },
      1 + drift * 0.06,
      1,
    )
  } else {
    for (const s of [-1, 1])
      group(
        0,
        235,
        wave * 0.07 + s * drift * 0.05,
        () => {
          path(
            'M4 -3 L96 -24 Q78 32 115 34 Q99 46 76 37 Q114 96 151 58 Q153 95 101 89 Q176 119 141 164 Q147 116 103 114 Q147 155 91 182 Q118 160 86 136 Q89 173 50 195 Q74 162 45 112 L12 125 Z',
            bone,
            black,
            4,
          )
          path('M64 31 Q72 71 116 94 Q85 73 64 31 M72 82 Q106 119 82 159 Q93 118 72 82', black)
        },
        s,
        1,
      )
    if (back)
      group(0, 217, wave * 0.1, () => {
        path(
          'M-87 21 Q-57 55 -128 141 Q-85 145 -70 112 Q-93 174 -46 200 Q-57 165 -24 148 Q-4 187 -42 220 Q17 209 15 182 Q28 227 -31 256 Q30 269 37 204 Q102 173 60 103 Q99 155 98 174 Q126 143 97 93 Q65 38 83 13Z',
          bone,
        )
        path(
          'M-38 45 Q-23 99 -54 147 Q-34 127 -38 45 M13 49 Q13 93 36 152 Q14 126 13 49 M-13 118 Q29 164 -5 202 Q40 176 -13 118 M57 83 Q106 158 37 205 Q88 152 57 83',
          black,
        )
      })
  }
}

// Hermite ribbon centerline. Wind and inertia propagate from the knot to the frayed ends.
function scarf(side, t, walk) {
  // Keep the span under the hair and shorten only the exposed tails.
  const covered = side ? 94 : 112
  const spread = walk ? 1.26 : 1
  for (let i = 0; i < 2; i++) {
    const length = ((side ? 214 : 210) - i * 30) * spread
    const reach = covered + (length - covered) * 0.25
    function point(u, v) {
      const f = t * 2 - u * 3 + i * 0.35
      const x = (side ? 20 : 0) + u * reach + 6 * sin(PI * u)
      const y =
        313 +
        ((side ? 148 : 143) * u) / spread +
        19 * sin(PI * u) +
        12 * sin(TAU * u + 0.6 * i) * u -
        i * u * 37 +
        u * ((walk ? 14 : 10) * sin(f) + 12 * sin(t - u * 3)) +
        v * (15 + u * 4) * (0.9 + 0.13 * cos(f))
      return [side ? x : -x, y].join(' ')
    }
    let edge = 'M' + point(0, -1)
    for (let n = 1; n <= 22; n++) edge += 'L' + point(n / 24, -1)
    for (const [a, b] of [
      [1, -1],
      [0.95, -0.42],
      [0.89, -0.12],
      [0.97, 0.05],
      [0.93, 0.28],
      [1.04, 1],
    ])
      edge += 'L' + point(a, b)
    for (let n = 22; n >= 0; n--) edge += 'L' + point(n / 24, 1)
    path(edge + 'Z', i ? '#ab0b19' : red, black, 3)
    path(`M${point(0.1, 0)} Q${point(0.3, 0.6)} ${point(0.63, 0)} L${point(0.3, 0.1)}`, '#640619')
  }
}
function collar(side) {
  path('M-47 264 H41 L48 345 H-40Z', black)
  path(
    'M-45 294 Q-26 285 5 294 Q31 280 44 296 L50 328 Q16 321 7 338 Q-27 319 -51 326 Q-61 315 -45 310 Q-57 301 -45 294Z',
    red,
    black,
    4,
  )
  path('M-50 310 Q-24 291 22 303 Q-17 298 -50 310 M-35 309 Q5 328 45 304 Q18 337 -35 309', '#5d0411')
  if (side) path('M-52 327 Q-13 302 30 314 Q0 296 -52 327', black)
}
function arm(side, sign, swing, walk, near, breath) {
  const reach = side ? 0 : sign * 60
  const angle = side
    ? 0.04 + 0.025 * breath + (walk ? 0.56 : 0) * swing
    : -sign * (0.225 + breath * 0.024 + (walk ? 0.06 * swing : 0))
  const lift = side ? 0 : walk ? swing * 17 - 9 * swing * swing : 0
  const edge = near ? bone : '#aeac9f'
  group(reach, 337, angle, () => {
    path('M-15 -3 Q-13 -24 0 -20 Q16 -19 17 -3 L19 76 L-20 76Z', near ? shade : black, edge, 4)
    group(0, 60, side ? 0.085 + max(0, swing) * 0.19 : sign * 0.07, () => {
      const end = 80 + lift
      path(
        `M-19 -5 Q-25 43 -38 ${end + 1} Q-5 ${end - 12} 37 ${end + 1} L18 -7`,
        near ? black : shade,
        edge,
        4,
      )
      path(`M-18 0 L-29 ${end - 7} L-11 25 L-2 31 L-7 8 L8 13Z`, teal)
      path(
        `M-37 ${end} Q-34 ${end + 26} 26 ${end + 14} L37 ${end} Q0 ${end - 12} -37 ${end}`,
        black,
        edge,
        2,
      )
      group(0, end, 0, () => {
        path(
          'M-10 -4 L-15 25 Q-18 45 -11 47 L-10 26 Q-11 54 -4 53 L-3 29 Q-2 55 5 51 L6 27 Q7 48 12 43 L12 21 Q22 36 19 22 L12 -3Z',
          edge,
          black,
          2.6,
        )
        path('M-37 0 Q-9 -13 36 0', null, edge, 7)
        star(0, -28, 18)
      })
    })
  })
}
function coat(side, back, phase, walk) {
  const e = walk ? sin(phase * 2 - 0.6) : sin(phase - 0.9)
  const a = walk ? sin(phase - 0.5) : sin(phase) * 0.25
  const tilt = side ? (walk ? 21 + e * 6 : 3 + e * 4) : a * 10
  const flare = side ? (walk ? 25 + 10 * cos(2 * phase) : 0) : walk ? 7 : 0
  const l = tilt - (side ? 88 : 107) - flare
  const r = tilt + (side ? 104 : 107) + flare
  const y = 574 + e * (walk ? 6 : 3)
  const p = back ? 0 : side ? -46 : -a * 6
  g.save()
  path(
    `M-45 304 Q-67 343 -41 392 Q-59 471 ${l} ${y} Q${tilt} ${y + 45} ${r} ${y} Q61 450 38 391 Q67 313 38 307Z`,
    black,
    bone,
    5,
  )
  g.clip(
    new Path2D(
      `M-45 304 Q-67 343 -41 392 Q-59 471 ${l} ${y} Q${tilt} ${y + 45} ${r} ${y} Q61 450 38 391 Q67 313 38 307Z`,
    ),
  )
  path(
    `M-40 392 Q-57 469 ${l + 12} ${y - 8} L${l + 49} ${y - 58} L${l + 34} ${y - 35} L-12 408 Z M22 375 L${r - 31} ${y - 9} L${r - 24} ${y - 41} L${r - 7} ${y - 4} Q57 441 22 375`,
    shade,
  )
  for (let i = 0; i < 12; i++) {
    // Small ink hatching on the folded, shadowed side of the skirt.
    const q = i * 4
    const start = l + 19 + q * 0.63
    path(`M${start} ${y - 17 - q} l${17 - q * 0.26} ${-19 + q * 0.25}`, null, teal, 1.6)
  }
  path(`M${r - 20} ${y - 30} L${r - 48} ${y - 99} L${r - 40} ${y - 60}Z`, teal)
  g.restore()
  path(`M${l} ${y} Q${tilt} ${y + 45} ${r} ${y}`, null, bone, 8)
  if (!side && !back) {
    path(`M${p} 394 L${tilt - 44} ${y + 23} Q${tilt} ${y + 32} ${tilt + 44} ${y + 23}Z`, black)
    for (const [dy, w] of [
      [0, 7],
      [27, 14],
    ])
      path(`M${tilt - 26} ${y - 79 + dy} l26 28 26 -28`, null, bone, w)
    path(`M${tilt - 44} ${y + 23} L${p} 392 L${tilt + 44} ${y + 23}`, null, bone, 5)
  }
  if (!back) {
    path(`M${p} 324 V394`, null, bone, 3)
    star(p, 353, 24)
  }
  star(l + 42, y - 13, 20)
  if (!side) star(r - 42, y - 13, 20)
}

// Heel strike, support, toe-off and swing. The stance portion moves at constant speed.
function stride(u) {
  u = (u + 1) % 1
  const f = max(0, (u - 0.5) * 2)
  const advance = u < 0.5 ? 1 - 4 * u : -cos(PI * f) - 0.22 * sin(TAU * f)
  return { advance, lift: sin(PI * f) ** 2 * (1 + 0.27 * sin(TAU * f)), f }
}
function boot(side, back, rim, far) {
  const shoe = far ? black : shade
  if (side) {
    path(
      'M-18 -54 L17 -54 L16 -24 Q24 -2 21 25 H4 V10 L-19 25 H-67 Q-73 6 -58 3 Q-28 0 -23 -32Z',
      shoe,
      rim,
      5,
    )
    path(
      'M-67 19 L-21 20 Q3 -4 21 1 M-29 -54 L-12 -50 L-23 -37 L-34 -16 M-31 -22 L-17 -20 M-35 -13 L-22 -10 M-16 -52 Q-54 -33 -38 -48 Q-32 -54 -16 -52',
      null,
      rim,
      3,
    )
  } else {
    path('M-16 -54 H16 L12 -24 Q26 -3 23 23 Q0 28 -23 23 Q-25 -6 -13 -23Z', shoe, rim, 4)
    if (!back) {
      path(
        'M-22 19 H22 M-22 9 Q-6 -14 22 9 M-13 -48 L10 -35 L-10 -21 L11 -11 M13 -48 L-10 -35 L10 -21 L-11 -11 M-19 -38 Q-39 -67 0 -49 Q39 -67 19 -38 L0 -49Z',
        null,
        rim,
        3,
      )
    } else path('M-20 20 V9 Q0 -1 20 9 V20 M0 -51 V-7', null, rim, 3)
  }
}
function leg(side, back, s, step, sway, bob, walk, far) {
  const { advance, lift, f } = step
  let rim = far ? '#95978a' : bone
  if (!side) {
    const dim = walk ? max(0, (back ? 1 : -1) * advance) : 0
    rim = `rgb(${255 - 88 * dim},${237 - 76 * dim},${207 - 56 * dim})`
  }
  const x = side ? (walk ? -89 * advance + 13 : 11) : s * (walk ? 35 - lift * 9 : 38)
  const y =
    732 -
    (side && walk ? 3 * max(0, advance) ** 4 : 0) +
    (!side && walk ? (back ? -1 : 1) * advance * 25 : 0) -
    lift * (side ? 43 : 46)
  const hx = side ? sway : s * 33 + sway,
    hy = 477 + (walk ? bob : 0)
  // Solve a two-link chain in profile. The front and rear views project knee depth.
  const dx = x - hx,
    dy = y - hy
  const h = sqrt(max(0, 127 ** 2 - (dx * dx + dy * dy) / 4))
  const kx = side
    ? max(-67, (x + hx) / 2 - (h * dy) / Math.hypot(dx, dy))
    : (x + hx) / 2 + s * (lift * 8)
  const ky = side
    ? (y + hy) / 2 + (h * dx) / Math.hypot(dx, dy)
    : (y + hy) / 2 + (back ? 1 : -1) * lift * 13
  const d = `M${hx} ${hy} L${kx} ${ky} L${x} ${y}`
  path(d, null, rim, 39)
  path(d, null, side && far ? black : shade, 32)
  path(d, null, black, 19)
  const angle =
    side && walk
      ? 0.16 * max(0, advance) ** 4 - 0.48 * sin(PI * f) ** 2 * (1 + 0.5 * cos(PI * f))
      : -s * 0.03 * lift
  group(x, y - max(0, -angle) * 54, angle, () => boot(side, back, rim, far))
}
export function frame(dir, walk, cycle) {
  const c = createCanvas(width * 3, height * 3)
  g = c.getContext('2d')
  g.lineJoin = 'round'
  g.lineCap = 'round'
  const side = dir >= 2,
    back = dir === 0
  const t = TAU * cycle,
    breath = sin(t),
    swing = cos(t - 0.14)
  const sway = walk ? (side ? 0 : -12 * sin(t)) : 0
  const bob = walk ? 14 * cos(2 * t - 1.06) - 2 : 5 * breath
  const wave = walk ? sin(2 * t - 1.4) : sin(t - 1.3)
  const blink = walk ? 0 : max(0, 1 - Math.abs(cycle - 0.729) * 24)
  const left = stride(walk ? cycle : 0),
    right = stride(walk ? cycle + 0.5 : 0)
  g.translate(336, 696)
  g.scale((dir === 3 ? -1 : 1) * 0.92, 0.92)
  g.translate(0, -758)
  if (side) {
    leg(true, false, 1, right, 0, bob, walk, true)
    leg(true, false, -1, left, 0, bob, walk, false)
  } else {
    for (const s of [1, -1]) {
      const st = s === 1 ? right : left
      leg(false, back, s, st, sway, bob, walk, false)
    }
  }
  group(
    sway,
    420 + bob,
    walk ? (side ? 0.062 + 0.012 * sin(2 * t) : -0.034 * sin(t)) : breath * 0.009,
    () => {
      g.translate(0, -420)
      scarf(side, t, walk)
      if (!back) hair(side, false, wave, sin(t - 0.4))
      if (side) arm(true, 1, swing, walk, false, breath)
      coat(side, back, t, walk)
      if (!side) {
        for (const s of [-1, 1]) arm(false, s, s * swing * (back ? -1 : 1), walk, true, breath)
      }
      collar(side)
      if (side) arm(true, 1, -swing, walk, true, breath)
      group(
        0,
        300 + (walk ? -4 * wave : 2 * sin(t - 0.45)),
        walk ? (side ? -0.03 + 0.027 * wave : 0.023 * sin(t - 0.8)) : 0.019 * sin(t - 0.55),
        () => {
          g.translate(0, -300)
          if (back) hair(false, true, wave, sin(t - 0.4))
          head(dir, blink)
        },
      )
    },
  )
  const out = createCanvas(width, height)
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(c, 0, 0, width, height)
  return out
}
