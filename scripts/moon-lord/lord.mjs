// The eclipse lord. Local origin is the single eye. Right-side bones use +x.
// Ribbons are drawn between moving joints. No pixels from the concept sheet are sampled.
import { Path2D } from '@napi-rs/canvas'
const { sin, cos, min, max, abs, PI, pow } = Math,
  tau = 2 * PI,
  sides = [-1, 1]
const K = '#0b0b0e',
  I = '#ffeacb',
  S = '#d7c5ab',
  T = '#103c3a',
  L = '#25605a',
  D = '#092123',
  R = '#f41e2b',
  W = '#a60e21',
  G = '#ffb360',
  F = '#fff7d9'
let c
const sat = (t) => min(1, max(t, 0)),
  lerp = (a, b, t) => a + (b - a) * t,
  noise = (i) => 0.5 + 0.5 * sin(i * 78.369 + cos(i * 11.23) * 204)
function ease(x) {
  x = sat(x)
  return x * x * (3 - 2 * x)
}
const ramp = (f, a, b) => ease((f - a) / (b - a)),
  pulse = (f, a, b, d, e) => ramp(f, a, b) * (1 - ramp(f, d, e))
function at(x, y, r, paint, sx = 1, sy = sx) {
  c.save()
  c.translate(x, y)
  c.rotate(r)
  c.scale(sx, sy)
  paint()
  c.restore()
}
function fade(a, paint) {
  if (a <= 0) return
  c.save()
  c.globalAlpha *= sat(a)
  paint()
  c.restore()
}
function path(d, col = K, stroke, width = 1) {
  const p = typeof d === 'string' ? new Path2D(d) : d
  if (col) {
    c.fillStyle = col
    c.fill(p)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(p)
  }
}
function line(d, col = I, w = 1) {
  path(d, null, col, w)
}
function oval(x, y, rx, ry, col, stroke, width = 1, start = 0, end = tau) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, start, end)
  if (col) {
    c.fillStyle = col
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function spark(x, y, r, col = I, rot = 0, w = 0.68) {
  if (r <= 0) return
  at(x, y, rot, () => path('M0 -1 Q.06 -.1 1 0 Q.06 .1 0 1 Q-.06 .1 -1 0 Q-.06 -.1 0 -1', col), r * w, r)
}
function eye(x, y, w, h, open, offset, hot = 0) {
  at(
    x,
    y,
    0,
    () => {
      path('M-1 0Q-.12 -1.08 1 -.03Q-.06 1.02 -1 0', hot > 0.55 ? G : R)
      path(`M${offset} -.5q-.32 .5 0 1q.32 -.5 0 -1`, K)
      if (hot > 0) fade(hot, () => spark(0.26, -0.21, 0.27, F))
    },
    w,
    max(0.65, h * open),
  )
}
function crescent(x, y, size, r, col) {
  at(x, y, r, () => path('M-25 -14 C-30 27 30 27 25 -14 C20 14 -20 14 -25 -14', col), size / 25)
}
// Split the eclipse along the axis of the crown as the flower opens.
function halo(q) {
  const { split, t, crush, fall } = q
  const h = sin(t + 0.4) * 3
  at(0, -64 + h - 7 * q.fire + 16 * crush, -0.055 * sin(t), () => {
    fade(1 - split, () => oval(0, 0, 35, 35, K))
    for (const j of sides)
      at(
        j * split * (33 + fall * 54),
        3 * split,
        j * split * (-0.15 + fall * 1.4),
        () => {
          path('M0 -35C48 -35 48 35 0 35C35 28 35 -28 0 -35', I)
        },
        j * (1 + 0.3 * split),
        1 + 0.16 * split,
      )
    if (q.fire > 0.01)
      fade(q.fire, () => {
        oval(0, 0, 40, 40, null, R, 1)
        spark(0, -39, 10, I)
      })
  })
}
function bough(q, j) {
  const { t, spread, crush, fall } = q
  at(28, -15, 0.039 * sin(t + j * 0.5) - spread * 0.065 + 0.56 * crush + 0.9 * fall, () => {
    path('M-9 5 Q17 -11 36 -5 Q57 -1 63 -24 Q65 -1 41 -2 Q54 6 67 3 Q49 10 28 0 Q17 -3 -9 5', I)
    path('M29 -2 Q11 -32 39 -43 Q16 -29 34 -4 L39 -8Z M26 -20 Q30 -40 23 -48 Q35 -38 26 -20', I)
    path('M53 -9 Q30 -26 52 -39 Q36 -24 53 -13Z M56 -9 Q75 -23 66 -33 Q80 -22 57 -6', I)
    for (const [i, x, y, r] of [
      [0, 23, -46, -0.13],
      [1, 38, -42, 0.7],
      [2, 52, -38, 0.1],
      [3, 68, -31, 0.46],
      [4, 63, 3, 1.24],
    ]) {
      at(
        x,
        y,
        r + 0.15 * sin(t * 2 + i * 0.9 + j),
        () => {
          path('M0 2Q-8 -5 0 -17Q10 -6 0 2', I)
          path('M0 2L-1 -11L1 -1Z', K)
        },
        i === 4 ? 0.74 : 1,
      )
    }
  })
}
function lily(q) {
  for (const i of [-2, 2, -1, 1, 0]) {
    const n = abs(i),
      s = q.bloom
    if (s < 0.01) continue
    at(
      0,
      -6,
      i * (0.31 + 0.48 * s) + 0.045 * sin(q.t + i) - 0.12 * q.turn,
      () => {
        path('M0 0 C-10 -27 -39 -39 -14 -73 Q-2 -89 0 -97 C4 -78 39 -60 23 -33 Q12 -14 0 0', R, K, 2)
        path('M-4 -5Q-30 -38 -11 -68Q-15 -43 0 -22Q11 -37 8 -62Q22 -28 2 -5Z', W)
        path('M0 -8L-4 -25L0 -64L4 -26Z', K)
      },
      s * (1 + 0.13 * n),
      s * (1 - 0.062 * n + 0.027 * sin(q.t + n)),
    )
  }
}
function crown(q) {
  const { fall, t } = q
  at(0, -14 + fall * 68, fall * 1.7, () => {
    for (const j of sides)
      at(
        0,
        0,
        0,
        () => {
          path('M0 -22 Q6 -2 16 -37 Q11 -11 31 -28 Q20 -10 41 -17 Q26 -9 30 3 Q14 -9 0 -6Z', I)
          path('M0 -3Q18 -8 34 9 Q22 -2 0 1Z', I)
          oval(10, -11, 3.2, 3.2, K)
          oval(22, -8, 2, 2, K)
        },
        j,
        1,
      )
    path('M0 -47 Q2 -26 9 -18 L0 -10 L-9 -18 Q-1 -26 0 -47', I)
    path('M0 -17L4 -10L0 -5L-4 -10Z', K)
    if (q.fire > 0.05) spark(0, -11, (8 + 2 * sin(5 * t)) * q.fire, F)
  })
}
function head(q) {
  const { t, turn, gaze, blink, crush, fall, fire } = q
  at(19 * turn, 18 * crush + 5 * fall + 1.6 * sin(t - 0.4), 0.13 * turn + 0.06 * q.recoil, () => {
    halo(q)
    for (const j of sides) at(0, 0, 0, () => bough(q, j), j * (1.35 - 0.13 * j * turn), 1.21)
    lily(q)
    for (const j of sides)
      at(
        0,
        0,
        0,
        () => {
          const sway = sin(t + 0.65 * j) * 6 + q.bloom * 16 - turn * j * 43
          path(
            `M8 -13 C29 6 20 11 45 21 Q61 29 ${72 + sway * 0.3} 20 Q54 41 28 20 Q36 37 ${59 + sway * 0.53} 44 Q${97 + sway} 50 ${83 + sway} 80 C${85 + sway} 53 61 70 41 53 Q${66 + sway} 90 ${96 + sway} 67 C${79 + sway} 105 35 77 23 55 Q14 43 14 33 Q9 52 ${41 + sway} 76 Q8 66 2 22Z`,
            I,
            K,
            1.6,
          )
          path(`M18 17 Q34 44 ${56 + sway * 0.46} 49 Q28 45 43 61 Q22 50 18 17`, K)
          path(`M19 42 Q23 79 ${63 + sway} 87 Q${35 + sway} 88 20 67Z`, I)
        },
        j,
        1,
      )
    path('M0 -24Q14 -17 16 -1Q19 13 0 36Q-19 13 -16 -1Q-14 -17 0 -24', K)
    const h = max(0.04, 1 - blink)
    at(
      5 * turn,
      0,
      0,
      () => {
        path('M0 -12Q-11 -1 0 12Q11 0 0 -12', fire > 0.8 ? G : R)
        path(`M${gaze * 1.5} -7 q-2.8 7 0 14q2.8 -7 0 -14`, K)
        if (fire > 0) fade(fire, () => spark(0, 0, 8, I, 0, 3))
      },
      1 + 0.28 * fire,
      h,
    )
    crown(q)
  })
}

// Each eye-bearing leaf opens on its own beat, from the shoulders downward.
function mantle(q, j) {
  const { t, turn, crush, fall, fire } = q
  for (let k = 2; k >= 0; k--) {
    if (q.fan[k] <= 0) continue
    fade(q.fan[k] * 3, () => {
      const a = q.fan[k],
        wave = sin(t + 0.7 * k + j * 0.54)
      const x =
        lerp(39 - 12 * k, [246, 223, 126][k], a) -
        j * turn * (46 + k * 15) +
        wave * (6 + 4 * a) -
        a * crush * 48
      const y = lerp(218 + 24 * k, [131, 218, 283][k], a) + wave * (6 + 9 * a) + q.lift * (k - 2) * 14
      const bx = 20,
        by = 66 + 15 * k
      const len = Math.hypot(x - bx, y - by)
      at(
        bx,
        by,
        Math.atan2(y - by, x - bx),
        () => {
          path(
            'M-5 -7 C66 33 151 -95 219 0 Q190 -18 161 2 L173 5 Q144 1 131 14 Q105 38 78 26 Q48 23 -5 25Z',
            K,
            I,
            2,
          )
          path('M52 22 C112 28 124 -31 197 -17 Q147 -35 93 -7L104 -4Q76 -1 52 22', T)
          path('M145 -21 Q204 -16 219 0 Q179 -33 140 -26L146 -31 L107 -18Z', I)
          path('M52 24Q95 30 140 4L122 20L128 21Q85 39 52 24', T)
          if (k === 1) path('M25 19Q78 32 102 16Q70 43 25 19', R)
        },
        len / 219,
        (1.09 + 0.46 * a) * (1 + 0.13 * wave),
      )
      const open = q.lids[k]
      if (open > 0.002)
        at(
          lerp(bx, x, k === 2 ? 0.68 : 0.63),
          lerp(by, y, 0.635) - 5,
          (k - 1) * 0.22 + 0.08 * wave,
          () => {
            eye(0, 0, 18, 19, open, q.gaze * j * 0.19, fire)
          },
          0.85 + 0.15 * a,
        )
    })
  }
}
function robe(q) {
  const { t, turn, crush, bloom, fire } = q
  const tail = 9 * sin(t - 1) - turn * 87
  for (const j of sides) at(0, 0, 0, () => mantle(q, j), j, 1)
  path(
    `M0 10C-62 88 -105 112 -74 184 Q${-57 + tail * 0.54} 237 ${tail} 311 Q${67 + tail * 0.54} 220 76 179 Q103 104 0 10Z`,
    K,
    I,
    2,
  )
  for (const j of sides)
    at(
      0,
      0,
      0,
      () => {
        const y = sin(t + j) * 5,
          dx = tail * j
        path(
          `M0 24 Q20 54 64 80 C96 162 ${55 + dx * 0.56} 207 ${dx} 311 Q${32 + dx * 0.55} 201 22 158 Q10 112 0 86Z`,
          K,
        )
        path(
          `M52 88 C108 144 ${46 + dx * 0.58} 222 ${dx} 311 Q${8 + dx * 0.62} 214 20 171 Q71 ${130 + y} 52 88Z`,
          T,
          I,
          1.7,
        )
        path(`M50 116 Q68 162 30 210 Q55 153 50 116Z`, L)
        path(`M3 18 C42 53 39 89 21 154 Q30 116 17 96 Q7 78 3 18Z`, K)
        if (bloom > 0.01)
          fade(bloom, () =>
            path(
              'M7 105Q31 137 42 99L31 152L31 130Q20 131 7 105ZM43 131L31 174L40 152L65 142Q44 146 43 131',
              R,
            ),
          )
      },
      j,
      1,
    )
  spark(0, 131 + sin(t) * 3, 28 + 12 * fire, I, 0, 0.66)
}
function claw(q, j, x, y, r, curl) {
  at(x, y, r, () => {
    path('M-6 6Q-1 3 -9 -14L-1 -21L11 -17Q18 -8 6 6Z', I, K, 1)
    for (let i = 0; i < 4; i++) {
      const size = [0.82, 1.04, 0.95, 0.74][i]
      at(
        -7 + 6 * i,
        -11 - (i === 1 ? 3 : 0),
        -0.74 + 0.5 * i + curl * (0.58 - i * 0.31) + 0.046 * sin(q.t * 2 + i + j),
        () => {
          path('M-2 4L-3 -12L0 -20L2 -11L2 4Z', I, K, 0.6)
          at(-0.4, -14, -0.29 - 0.85 * curl, () => path('M-2 1Q-2 -12 -6 -17 Q2 -11 2 2Z', I))
        },
        size,
      )
    }
    path('M-5 -1L-17 -12L-18 -25L-14 -15L1 -10Z', I)
  })
}
function arms(q, j) {
  const { t, turn, fire, reach, lift, fold, slam, fall, swipe } = q
  const out = q.spread,
    wave = sin(t + j * 0.6)
  let x = lerp(38, 166, out) + wave * 3 - 14 * fold
  let y = lerp(116, 43, out) + 3 * cos(t) - lift * 121 - fold * 46 + slam * 72 + fall * 103
  x += lift * (54 - 40 * out) + slam * (32 - 41 * out)
  x += reach * (j * q.gaze > 0 ? 84 : 0) - turn * j * 32
  y -= reach * (j * q.gaze > 0 ? 23 : 0)
  x += j * swipe * 42
  y += j * swipe * 42
  const ex = x + lerp(24, -41, out) - turn * j * 18,
    ey = y + 37 + lift * 24
  path(
    `M16 57 Q${ex * 0.52} ${ey + 12} ${ex} ${ey} L${x} ${y} L${x + 7} ${y + 4} Q${ex + 17} ${ey + 27} ${45 - turn * j * 25} 155 Q21 135 22 96Z`,
    K,
    K,
    2,
  )
  path(
    `M${x + 5} ${y + 1} Q${ex + 24} ${ey + 20} ${46 - turn * j * 24} 170 Q${ex + 6} ${ey + 13} ${x - 9} ${y + 11}Z`,
    T,
  )
  line(`M20 46 Q${ex * 0.55} ${ey + 6} ${ex} ${ey} Q${(ex + x) / 2} ${y + 12} ${x} ${y}`, I, 2.5)
  path(
    `M${x - 6} ${y} Q${ex - 6} ${ey - 4} ${ex - 12} ${ey + 8} Q${ex + 5} ${ey + 5} ${x + 5} ${y + 2}Z`,
    I,
    K,
    1,
  )
  line(`M${x + 3} ${y + 3} Q${ex + 20} ${ey + 22} ${38 - turn * j * 20} 148`, I, 1.6)
  claw(
    q,
    j,
    x,
    y,
    -0.31 +
      1.16 * out -
      0.65 * fold -
      0.75 * lift +
      1.79 * slam +
      1.7 * fall +
      reach * 0.72 +
      j * swipe * 0.6,
    0.74 + 0.12 * wave + 0.43 * fold - 0.25 * fire,
  )
}
function figure(q) {
  const { t, tilt, turn, crush, split, fire } = q
  at(
    0,
    91,
    tilt,
    () =>
      at(0, -91, 0, () => {
        robe(q)
        for (const j of sides) at(0, 0, 0, () => arms(q, j), j, 1)
        head(q)
        for (const j of sides)
          at(
            j * (4 * split),
            72 + 2 * cos(t),
            j * 0.23 * split,
            () => {
              path('M0 1Q18 1 18 -14Q23 8 0 11L-.2 1Z', I)
            },
            j,
            1,
          )
        if (split > 0)
          fade(split, () => {
            for (const j of sides)
              at(
                0,
                0,
                0,
                () => path('M12 98Q29 117 39 90L28 142L29 117Q24 118 12 98ZM33 153L46 119L63 107L49 124Z', R),
                j,
                1,
              )
          })
      }),
    1 - 0.07 * abs(turn),
    1 - 0.16 * crush,
  )
}

// Frames at 25 Hz. A half-frame at the end of the return warning is timed separately.
export const actions = [
  [1, 'enter', '庭主降临', 45],
  [1, 'idle', '待机', 75],
  [1, 'move', '浮行', 40],
  [1, 'charge', '穿庭', 59],
  [1, 'moon', '落月', 53],
  [1, 'hurt', '受击', 17],
  [1, 'death', '死亡', 64],
  [0, 'bloom', '月蚀变身', 69],
  [2, 'enter', '血冠现身', 45],
  [2, 'idle', '待机', 75],
  [2, 'move', '浮行', 40],
  [2, 'return', '穿庭·返', 102],
  [2, 'cut', '缺月', 59],
  [2, 'summon', '召唤暮芽灵', 59],
  [2, 'hurt', '受击', 17],
  [2, 'death', '死亡', 64],
]
function act([stage, a, , n], f) {
  const b = stage === 2 ? 1 : 0,
    p = f / (n - 1),
    cyclic = ['move', 'idle'].includes(a)
  const t = cyclic ? (f / n) * tau : p * tau
  const up = (i, j) => ramp(f, i, j),
    hit = (...times) => pulse(f, ...times)
  const q = {
    a,
    b,
    t,
    f,
    p: cyclic ? f / n : p,
    x: 0,
    y: sin(t) * 6,
    tilt: 0,
    turn: 0,
    gaze: 0,
    crush: 0,
    scale: 1,
    blink: 0,
    fire: 0,
    fall: 0,
    fold: 0,
    lift: 0,
    slam: 0,
    reach: 0,
    recoil: 0,
    swipe: 0,
    split: b,
    bloom: b,
    spread: b,
    fan: [b, b, b],
    lids: [b, b, b],
    opacity: 1,
  }
  if (a === 'idle') {
    q.blink = hit(49, 52, 53, 57)
    q.gaze = 0.8 * (hit(7, 13, 22, 31) - hit(30, 37, 42, 48))
    q.tilt = 0.018 * sin(t)
    q.spread = b ? 0.96 + 0.04 * cos(t) : 0.04 - 0.04 * cos(t)
    q.lids = q.lids.map((_, k) => b * (1 - hit(18 + 5 * k, 21 + 5 * k, 22 + 5 * k, 26 + 5 * k)))
  } else if (a === 'move') {
    q.turn = 0.57 + 0.085 * cos(t)
    q.tilt = 0.128 + sin(t) * 0.029
    q.gaze = 1
    q.y = 10 * sin(t)
    q.spread = b ? 0.8 + 0.06 * cos(t) : 0.13 + 0.06 * cos(t)
    q.reach = 0.18 + 0.12 * sin(t)
    q.lift = 0.1 + 0.06 * cos(t)
  } else if (a === 'bloom') {
    const gather = hit(2, 23, 26, 36),
      release = hit(24, 32, 34, 52)
    q.crush = gather
    q.fold = gather
    q.y = 27 * gather - 25 * release
    q.blink = hit(14, 22, 25, 28)
    q.split = up(20, 34)
    q.fire = hit(13, 26, 31, 49)
    q.spread = up(24, 36) + 0.18 * release
    q.bloom = up(25, 41) + 0.14 * hit(31, 37, 37, 49)
    q.fan = q.fan.map(
      (_, k) => up(24 + 3 * k, 37 + 3 * k) + 0.09 * hit(30 + 3 * k, 37 + 3 * k, 38 + 3 * k, 49 + 3 * k),
    )
    q.lids = q.lids.map((_, k) => up(38 + 5 * k, 43 + 5 * k))
  } else if (a === 'enter') {
    q.opacity = up(2, 15)
    q.crush = 1 - up(7, 22)
    q.fold = q.crush
    q.y = 34 * (1 - up(5, 22)) - 11 * hit(13, 23, 23, 42)
    q.spread = b * up(10, 26) + 0.22 * hit(14, 24, 24, 39)
    q.blink = 1 - up(19, 22)
    q.fire = hit(18, 23, 24, 33)
    q.fan = q.fan.map((_, k) => b * up(8 + k * 2, 21 + k * 2))
    q.lids = q.lids.map((_, k) => b * up(24 + 2 * k, 28 + 2 * k))
  } else if (a === 'hurt') {
    q.recoil = hit(0, 3, 3, 15)
    q.blink = hit(0, 2, 4, 8)
    q.crush = q.recoil * 0.65
    q.x = -18 * q.recoil
    q.tilt = -0.13 * q.recoil
    q.fold = q.recoil * 0.51
  } else if (a === 'death') {
    q.recoil = hit(0, 4, 4, 13)
    q.blink = up(7, 14)
    q.crush = up(6, 24)
    q.fall = up(13, 33)
    q.y = -18 * q.recoil + 51 * up(10, 33)
    q.tilt = 0.08 * sin(t * 3) * (1 - up(18, 27))
    q.spread = b * (1 - up(7, 23))
    q.fold = up(7, 17)
    q.split = b || up(12, 21)
    q.fan = q.fan.map((_, k) => b * (1 - up(9 + k * 2, 21 + k * 2)))
    q.lids = q.lids.map((_, k) => b * (1 - up(4 + k * 2, 7 + k * 2)))
    q.bloom = b * (1 - up(9, 26))
    q.opacity = 1 - up(24, 36)
  } else if (a === 'charge' || a === 'return') {
    const twice = a === 'return',
      load = hit(0, 21, 22, 26),
      returnLoad = twice ? hit(45, 64, 65, 69) : 0
    const go = hit(22, 26, 43, 49),
      back = twice ? hit(65, 69, 86, 92) : 0
    q.rush = go - back
    q.fire = max(load, returnLoad, 0.68 * abs(q.rush))
    q.crush = 0.88 * (load + returnLoad) + 0.28 * abs(q.rush)
    q.turn = 0.79 * hit(0, 12, 44, 49) - (twice ? 0.79 * hit(44, 50, 88, 101) : 0)
    q.gaze = q.turn / 0.79
    q.tilt = 0.35 * q.rush - 0.12 * (load - returnLoad)
    q.reach = abs(q.rush) * 0.85
    q.spread = b * (1 - 0.74 * q.fire)
    q.fold = load + returnLoad
    q.x = -111 - 26 * load + 26 * returnLoad + 222 * sat((f - 25) / 20) - 222 * sat((f - 68) / 20)
    q.y = 20 * q.crush + sin(3 * t) * 4
    q.scale = 0.72
  } else if (a === 'moon') {
    const strike = hit(25, 31, 33, 48)
    q.lift = hit(2, 24, 24, 30) * 1.47
    q.spread = hit(0, 15, 28, 49) * 0.42
    q.y = 19 * strike - 16 * hit(2, 20, 25, 31)
    q.crush = 0.7 * strike
    q.slam = strike
    q.fire = hit(5, 22, 30, 39)
  } else if (a === 'cut') {
    q.swipe = -hit(1, 25, 29, 35) + hit(30, 36, 38, 55)
    q.turn = q.swipe * 0.91
    q.gaze = q.swipe
    q.spread = 1 - 0.6 * hit(0, 28, 29, 34)
    q.lift = 0.46 * hit(6, 27, 28, 35)
    q.tilt = 0.25 * q.swipe
    q.fire = hit(11, 30, 36, 45)
    q.y = -17 * hit(2, 25, 29, 34) + 19 * hit(29, 36, 37, 56)
    q.crush = 0.66 * hit(29, 36, 37, 53)
  } else if (a === 'summon') {
    q.lift = hit(0, 17, 18, 24)
    q.fold = hit(0, 14, 15, 24)
    q.slam = hit(18, 24, 26, 45) * 0.75
    q.crush = hit(17, 24, 24, 36) * 0.59
    q.y = -18 * hit(0, 17, 20, 42)
    q.fire = hit(3, 18, 26, 40)
    q.spread = 1 - 0.65 * hit(2, 15, 16, 23)
  }
  return q
}

function burst(x, y, u, r, color, n = 28, flat = 1) {
  if (u < 0 || u >= 1) return
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n + noise(i * 7 + 14) * 0.45,
      d = (1 - (1 - u) ** 3) * r * (0.35 + 0.65 * noise(i))
    const len = (5 + noise(i + 88) * 22) * (1 - u)
    at(
      x + cos(a) * d,
      y + sin(a) * d * flat,
      a,
      () => {
        path('M-1 0 L.14 -.15 L1 0 L.1 .14Z', i % 3 ? color : I)
      },
      len,
    )
  }
}
function seal(x, y, r, turn, colour, flat = 1, parts = 12) {
  at(
    x,
    y,
    0,
    () => {
      oval(0, 0, r, r, null, colour, 1.4)
      for (let j = 0; j < parts; j++)
        at(0, 0, turn + (tau * j) / parts, () => {
          oval(0, 0, 0.93 * r, 0.93 * r, null, colour, 2, 0.05, tau / parts - 0.05)
          spark(r, 0, j % 3 ? 6 : 13, colour, PI / 2)
        })
    },
    1,
    flat,
  )
}
function leaves(u, b, death = false) {
  for (let j = 0; j < 46; j++) {
    const v = (u - noise(j + 78) * 0.31) / 0.69
    if (v < 0 || v >= 1) continue
    const arm = j % 2 ? 1 : -1,
      d = 1 - (1 - v) ** 2
    const x = arm * (noise(j + 58) * 80 + (44 + 149 * noise(j)) * d + sin(6 * v + j) * 18)
    const y = death ? noise(j + 1) * 190 - 50 * sin(PI * v) + v * 126 : 122 + cos(j * 18) * 217 * d - 16 * d
    at(
      x,
      y,
      arm * (0.5 + j + v * 5),
      () => {
        path('M-1 0Q0 -.75 1 0Q.1 .64 -1 0', j % 4 === 0 ? I : j % 3 ? (b ? R : L) : K)
      },
      (5 + 11 * noise(j + 3)) * sin(PI * v),
      10 * sin(PI * v) * cos(v * 8 + j),
    )
  }
}
function behind(q) {
  const { f, t, a, b, p, x, y } = q
  if (a === 'enter' || a === 'bloom') {
    const entry = a === 'enter',
      v = entry ? pulse(f, 0, 10, 20, 42) : pulse(f, 12, 27, 29, 50)
    const r = entry ? 196 * ramp(f, 0, 18) : 90 + 105 * ramp(f, 23, 38)
    fade(v, () => {
      seal(0, 89, r, t * 0.26, b || !entry ? R : I, 0.94)
      seal(0, 89, r * 0.94, -t * 0.25, b || !entry ? I : L, 0.94, 8)
    })
  }
  if (a === 'move') {
    for (let j = 0; j < 19; j++) {
      const v = (p + noise(9 + j)) % 1
      spark(
        -64 - 202 * v,
        64 + noise(j) * 210 + sin(v * 7) * 13,
        6 * sin(PI * v),
        j % 2 ? (b ? R : L) : I,
        0.06,
        2,
      )
    }
  }
  if (a === 'charge' || a === 'return') {
    const rush = abs(q.rush),
      dir = q.rush < 0 ? -1 : 1
    const first = f < 45,
      sign = first ? 1 : -1
    const warn = first ? pulse(f, 0, 12, 24, 27) : a === 'return' ? pulse(f, 45, 51, 67, 70) : 0
    fade(warn, () =>
      at(
        0,
        122,
        0,
        () => {
          for (const j of sides) line(`M0 ${j * 37}L298 ${j * 37}L321 ${j * 18}`, R, 2)
          for (let k = 0; k < 5; k++)
            at((k * 54 + f * 5) % 270, 0, 0, () => line('M0 -17L13 0L0 17', k % 2 ? I : R, 4))
        },
        sign,
        1,
      ),
    )
    if (rush > 0.01)
      at(
        0,
        0,
        0,
        () => {
          for (let k = 0; k < 30; k++) {
            const d = 30 + noise(k) * 122 + ((f * 17 + k * 11) % 50)
            const len = min(110 + 80 * noise(k + 6), 385 + x * dir - d)
            const y = 43 + noise(k + 12) * 176
            if (len > 0)
              at(
                -d,
                y,
                0,
                () => path('M0 0L-1 -.1L-.37 .36L.08 0Z', k % 4 ? R : I),
                len * rush,
                3 + noise(k + 22) * 13,
              )
          }
        },
        dir,
        1,
      )
  }
  if (a === 'moon') {
    const u = pulse(f, 2, 15, 30, 40)
    fade(u, () => seal(0, 287 - y, 111 + 44 * ramp(f, 0, 30), t * 0.55, R, 0.23, 8))
  }
  if (a === 'cut') {
    const u = pulse(f, 4, 22, 35, 49)
    fade(u, () =>
      at(
        0,
        155 - y,
        0,
        () => {
          for (let k = 0; k < 3; k++)
            oval(0, 0, 280 - k * 12, 280 - k * 12, null, k ? W : R, k ? 3 : 6, PI / 4, PI * 1.75)
          for (const j of sides) line(`M48 ${j * 48}L198 ${j * 198}`, R, 3)
        },
        1,
        0.5,
      ),
    )
  }
  if (a === 'death') {
    fade(pulse(f, 5, 17, 22, 38), () => seal(0, 240, 187, t, R, 0.29, 10))
  }
}
// The three spawn silhouettes are timing cues, not additional playable actors.
function sprout(v, x, y, flip) {
  if (v <= 0 || v >= 1) return
  const k = pulse(v, 0, 0.24, 0.68, 1)
  at(
    x,
    y,
    0,
    () => {
      fade(k, () => seal(0, 4, 49, 0.9 * v, R, 0.28, 6))
      at(
        0,
        -sin(PI * v) * 39,
        0,
        () => {
          path(
            'M-33 11L-46 -4L-32 -2L-46 -19L-29 -14L-28 -32L-17 -23L-11 -42L-1 -26L13 -35L14 -24L27 -28L24 -17L38 -9L31 0L37 8L25 11L19 18L11 12L-8 16L-23 10Z',
            K,
            I,
            2,
          )
          path('M-38 -13L-16 -9L-24 -18L-3 -11L-9 -4Z', T)
          eye(18, -5, 9, 10, 1, 0.3)
          for (const j of sides)
            at(15 * j, 11, j * 0.6 * sin(v * 6), () => path('M-7 0L-9 16L-2 22L9 19L5 14L3 0Z', K, I, 1.6))
        },
        k,
      )
    },
    flip,
    1,
  )
}
function front(q) {
  const { f, t, b, a, fire, y } = q
  if (a === 'enter') burst(0, 0, (f - 21) / 19, 127, b ? R : I)
  if (a === 'bloom') {
    const z = pulse(f, 17, 26, 26, 34)
    fade(z, () => {
      spark(0, 63, 198 * z, I, 0, 0.13)
      spark(0, 63, 183 * z, F, PI / 2, 0.26)
    })
    burst(0, 66, (f - 26) / 16, 187, R, 49, 0.88)
    leaves((f - 27) / 40, true)
  }
  if (a === 'hurt') {
    const v = pulse(f, 0, 2, 2, 7)
    spark(0, 99, 114 * v, I, 0.65, 0.14)
    burst(0, 95, (f - 1) / 14, 139, R)
  }
  if (a === 'charge' || a === 'return') {
    const v = abs(q.rush)
    if (v > 0.02)
      at(
        0,
        0,
        0,
        () => {
          path('M96 -51Q266 56 140 220Q230 72 96 -51', I)
          path('M124 -26Q285 87 121 252Q264 64 124 -26', R)
        },
        q.rush,
        v,
      )
    for (const k of a === 'return' ? [25, 68] : [25]) burst(0, 90, (f - k) / 11, 176, R, 26)
  }
  if (a === 'moon') {
    const u = pulse(f, 2, 22, 30, 35)
    const h = lerp(68, -71, ramp(f, 1, 24)) + 353 * ramp(f, 24, 30)
    if (u > 0.01)
      at(
        0,
        h,
        0,
        () => {
          oval(0, 0, 55, 55, K, R, 2)
          crescent(0, 6, 49, -0.63, I)
          seal(0, 0, 61, t * 0.6, G, 1, 8)
          spark(0, 0, 17, R)
        },
        u,
      )
    const v = (f - 30) / 18
    if (v >= 0 && v < 1)
      fade(1 - v, () => {
        oval(0, 285 - y, 42 + 219 * ease(v * 1.6), 14 + 39 * v, null, R, 15 * (1 - v))
        for (let i = -4; i <= 4; i++)
          at(
            i * 35,
            290 - y,
            0.16 * i,
            () => {
              path('M-15 0L0 -128L12 1Z', i % 2 ? R : I)
            },
            1,
            (0.5 + noise(i + 4)) * sin(PI * min(1, v * 1.42)),
          )
        spark(0, 235 - y, 114 * (1 - v), F, 0, 1.9)
      })
    burst(0, 272 - y, v, 240, G, 43, 0.31)
  }
  if (a === 'cut') {
    const u = (f - 29) / 18
    if (u >= 0 && u < 1)
      at(
        0,
        155 - y,
        0,
        () => {
          const end = PI * (0.25 + 1.5 * ramp(f, 29, 35))
          const start = PI * (0.25 + 1.5 * ramp(f, 35, 47))
          for (const [r, color, w] of [
            [276, R, 9],
            [250, R, 32],
            [229, I, 16],
            [191, G, 3],
          ]) {
            oval(0, 0, r, r, null, color, w * (1 - u * u), start, end)
          }
          spark(242 * cos(end), 242 * sin(end), 58 * (1 - u), F, end)
        },
        1,
        0.5,
      )
    burst(0, 130, (f - 35) / 16, 285, R, 36, 0.69)
  }
  if (a === 'summon') {
    for (const j of [-1, 1, 0])
      sprout((f - 19 - (j + 1) * 3) / 33, j * 174, 295 - abs(j) * 35, j === 1 ? -1 : 1)
  }
  if (a === 'death') {
    leaves((f - 12) / 46, b, true)
    const v = ramp(f, 19, 43)
    fade(pulse(f, 20, 28, 44, 59), () =>
      at(
        0,
        46 + 209 * v - 26 * pulse(f, 43, 46, 46, 51),
        0.19 + v * 2.88,
        () => {
          path('M-42 16L-58 -23L-26 0L-16 -34L0 -6L13 -30L25 3L53 -13L40 22Q-10 12 -42 16', I)
        },
        0.86,
      ),
    )
    burst(0, 248, (f - 43) / 16, 158, G, 22, 0.29)
    spark(0, 238, 38 * pulse(f, 43, 46, 46, 59), R)
  }
}

// Render the body without the presentation camera, direction strip or speed lines.
export function drawDashBody(ctx, returning, frame) {
  c = ctx
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const pose = act(actions.find((row) => row[1] === (returning ? 'return' : 'charge')), frame)
  c.translate(0, pose.y - 100)
  figure(pose)
  c.restore()
}

export function draw(ctx, row, f, actorOnly = false) {
  c = ctx
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const q = act(row, f)
  at(
    340 + q.x,
    166 + q.y,
    0,
    () => {
      if (!actorOnly) behind(q)
      fade(q.opacity, () => figure(q))
      if (!actorOnly) front(q)
    },
    q.scale,
  )
  c.restore()
}
