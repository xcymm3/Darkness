// Starfall Empress • local origin at the centre of her visor. All shapes and
// trajectories are authored in local space. The reference plate isn't sampled.
import { Path2D } from '@napi-rs/canvas'
const { sin, cos, min, max, abs, PI } = Math,
  tau = 2 * PI,
  sides = [-1, 1]
const K = '#0c0c12',
  I = '#ffe9c6',
  S = '#debb99',
  B = '#501527',
  V = '#852032',
  R = '#ff2439',
  G = '#ffbd63',
  M = '#baf2d9',
  J = '#367874',
  F = '#fffce6'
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

function star(x, y, h, w, color, spin = 0) {
  at(x, y, spin, () => path('M0 -1L.14 -.12L1 0L.14 .12L0 1L-.14 .12L-1 0L-.14 -.12Z', color), w, h)
}
// The orbit splits into two arcs. The same eight markers become judgement rays.
function halo(q) {
  const { split, t, orbit, cast, drop } = q
  const r = 64 + split * 20 + 10 * cast
  at(0, -1 + sin(t) * 2, orbit, () => {
    for (const j of sides)
      at(
        j * (9 * split + 35 * drop),
        0,
        j * 0.16 * drop,
        () => {
          oval(0, 0, r, r, null, G, 2.5, -PI / 2 + split * 0.82, PI / 2 - split * 0.82)
          for (let k = -1; k <= 1; k++)
            at(0, 0, (k * PI) / 4, () => {
              star(r, 0, 20 + sin(t * 2 + k) * 3 + (k ? 19 : 2) * split, 4 + cast, G, PI / 2)
              if (split > 0.05 && k !== 0) star(r - 32, 0, 11 * split, 1.4, I, PI / 2)
            })
        },
        j,
        1,
      )
    for (const j of sides) fade(1 - split, () => star(0, j * r, 26, 4, G))
  })
}
function wings(q, j) {
  const { t, fan, cast, turn, flare, drop } = q
  const angle = 0.064 * sin(t + 0.4 * j) + 0.11 * turn * j + 0.24 * drop - 0.092 * flare
  at(
    13,
    101,
    angle,
    () => {
      // Top pair swings upward, the shorter pair slides free from underneath.
      const hi = -70 - 107 * fan + sin(t + 0.4) * 6,
        tip = 121 + 52 * fan
      const lower = 125 + 98 * fan
      const accent = `rgb(${Math.round(186 + 69 * fan)},${Math.round(242 - 9 * fan)},${Math.round(217 - 19 * fan)})`
      at(
        0,
        0,
        0.15 * (1 - fan) + 0.06 * sin(t - 0.7),
        () => {
          path(
            `M0 7 Q98 0 ${tip} ${hi} Q${tip + 25} ${hi * 0.46} ${tip - 33} -12 L${tip - 5} -31 Q${tip - 24} 20 37 26Z`,
            K,
            accent,
            2.5,
          )
          path(`M22 4 Q${tip * 0.72} -20 ${tip - 10} ${hi * 0.76} Q${tip - 16} ${hi * 0.19} 22 4`, J)
          fade(fan, () => {
            path(`M22 4 Q${tip * 0.72} -20 ${tip - 10} ${hi * 0.76} Q${tip - 16} ${hi * 0.19} 22 4`, R)
            path(`M39 13 Q109 15 ${tip - 23} -12 Q${tip - 49} 23 39 13`, V)
          })
        },
        1,
        1 - 0.28 * drop,
      )
      at(
        2,
        4,
        0.12 * sin(t - 0.6 + j * 0.4) - 0.05 * cast,
        () => {
          path(
            `M0 -9 Q${lower * 0.64} 20 ${lower} -49 Q${lower * 0.92} 9 ${lower - 49} 15 L${lower - 25} 17 Q${lower - 56} 50 29 24Z`,
            K,
            accent,
            2.4,
          )
          const panel = `M28 6 Q${lower * 0.77} 13 ${lower - 24} -25 Q${lower - 48} 30 28 6`
          path(panel, J)
          fade(fan, () => {
            path(panel, R)
            path(`M67 20L${lower - 51} 21Q${lower - 87} 39 67 20`, V)
          })
        },
        0.82 + 0.18 * fan,
        1,
      )
    },
    1 - 0.1 * turn * j,
    1 - 0.32 * drop,
  )
}
function hair(q, j) {
  const { fan, t, turn, cast, drop } = q
  const x = 55 + 47 * fan + 10 * sin(t + 0.4 * j) - j * turn * 57 + 12 * cast
  const y = 97 + fan * 49 + 11 * sin(t + 0.65 * j) + 28 * drop
  path(
    `M4 -13 Q15 -14 21 3 C42 57 ${x + 19} ${y - 53} ${x} ${y + 25} Q${x - 5} ${y - 13} ${x - 48} ${y} Q${x + 35} ${y + 27} ${x - 16} ${y + 71} Q${x} ${y + 37} ${x - 33} ${y + 32} C34 ${y + 35} 18 57 4 -13`,
    I,
    K,
    1.3,
  )
  path(`M16 13 C37 57 ${x + 7} ${y - 38} ${x - 6} ${y + 11} Q${x} ${y - 13} 42 55Z`, K)
  path(
    `M25 36 Q44 65 ${x - 36} ${y - 20} Q${x + 13} ${y + 23} ${x - 13} ${y + 39} Q${x - 4} ${y + 8} ${x - 36} ${y + 1} Q29 92 25 36Z`,
    K,
  )
  const h = x + 15 + 19 * fan
  path(
    `M14 8 C41 57 ${h + 11} 40 ${h} ${y + 2} C${h - 16} ${y + 38} ${h + 38} ${y + 38} ${h - 1} ${y + 75} Q${h + 17} ${y + 43} ${h - 18} ${y + 18} C${h - 29} ${y - 24} 58 67 14 8Z`,
    I,
    K,
    1.3,
  )
}
function dress(q) {
  const { t, turn, fan, cast, drop } = q
  const trail = -turn * 72 + sin(t - 0.6) * 11
  path(`M-19 77 L-47 263 L${trail} 322 L47 263 L19 77Z`, K)
  for (const j of sides)
    at(
      0,
      0,
      0,
      () => {
        const dx = trail * j
        const w = 86 + 52 * fan + sin(t + 0.8 * j) * 5 + 19 * cast
        const end = w + 18 + 33 * fan + dx * 0.9
        path(
          `M13 57 Q27 148 ${w + dx * 0.5} 185 Q${end + 26} 199 ${end - 21} 233 Q${end + 1} 246 ${end} 276 Q${end - 9} 248 ${w - 27 + dx} 262 L${dx} 322Z`,
          K,
          I,
          1.7,
        )
        path(
          `M22 112 C44 186 ${end - 28} 185 ${end - 20} 231 Q${end + 9} 251 ${end} 276 Q${end - 11} 244 ${end - 50} 253 L${dx} 322Z`,
          B,
          I,
          1.2,
        )
        path(
          `M13 84 C19 159 ${w + dx * 0.7 - 9} 198 ${w + dx} 275 Q${w + dx - 12} 260 ${w + dx - 28} 278 Q${w + dx - 43} 297 ${46 + dx} 296 Q${38 + dx} 276 ${dx} 322 Q${dx * 0.25} 177 0 113Z`,
          K,
          I,
          2.9,
        )
        path(
          `M18 94 C45 144 ${w + dx * 0.58} 138 ${end} 202 Q${end - 7} 182 ${w * 0.56 + dx * 0.48} 177 Q28 168 18 94Z`,
          I,
          K,
          1.3,
        )
        path(
          `M20 102 Q42 149 ${w + dx * 0.46} 153 Q${w + dx * 0.65 + 10} 157 ${end} 202 Q${w + dx * 0.7} 169 ${w * 0.59 + dx * 0.45} 166 Q30 157 20 102Z`,
          K,
        )
        star(w * 0.52 + dx * 0.62, 212 + 4 * sin(t + j * 0.7), 27, 10, I, -j * 0.14)
      },
      j,
      1,
    )
  // The stole bends continuously between the sternum, waist and moving hem.
  const x = trail
  path(
    `M0 6L22 48 Q8 90 16 135 Q${23 + x * 0.48} 184 ${34 + x * 0.77} 246 L${20 + x * 0.77} 234 L${x} 322 L${-20 + x * 0.77} 234 L${-34 + x * 0.77} 246 Q${-23 + x * 0.48} 184 -16 135 Q-8 90 -22 48Z`,
    B,
    I,
    2,
  )
  path('M0 9L21 51L0 86L-21 51Z', V)
  star(x * 0.68, 211, 41, 15, I, -0.24 * turn)
  star(0, 54, 30 + 10 * fan + 13 * cast, 18 + 9 * fan + 10 * cast, M, q.starAngle)
  fade(fan, () => star(0, 54, 40 + 13 * cast, 27 + 10 * cast, R, q.starAngle))
  if (cast > 0) star(0, 54, 25 * cast, 11 * cast, F, q.starAngle)
}

function diadem(q) {
  const { split, t, cast, drop } = q
  const spread = split * 8 + drop * 21
  const lift = split * (14 + 2 * sin(t)) + cast * 9
  at(0, -16 - lift, 0.022 * sin(t), () => {
    for (const j of sides)
      at(
        spread * j,
        0,
        j * (0.07 * split + drop * 0.9),
        () => {
          path('M7 -1L11 -16L33 -30L17 0Z', B, G, 2)
          path('M13 -9L25 -21L16 -6Z', V)
        },
        j,
        1,
      )
    at(
      0,
      -split * 2,
      0,
      () => {
        path('M0 -42L11 -11L7 -1L0 2L-8 -1L-11 -11Z', B, G, 2)
        path('M0 -32L7 -10L0 -4L-7 -10Z', V)
      },
      1 + 0.34 * split,
      1 + 0.47 * split,
    )
    if (cast > 0.01) star(0, -40 - 21 * split, 13 * cast, 6 * cast, F)
  })
}
function head(q) {
  const { turn, t, drop, cast, nod } = q
  at(10 * turn, 1.8 * sin(t - 0.5) + nod, turn * 0.085 + 0.12 * drop, () => {
    path('M0 -20Q21 -19 24 11L35 33L16 26L9 38L0 21L-9 38L-16 26L-35 33L-24 11Q-21 -19 0 -20', I, K, 1)
    path('M0 -18Q16 -16 17 1L12 12L0 21L-12 12L-17 1Q-16 -16 0 -18Z', I, K, 1.25)
    path('M-17 -1Q-5 -23 0 -13Q6 -22 17 -1Q7 -19 0 -9Q-6 -20 -17 -1', K)
    at(3.6 * turn, 0, 0, () => {
      path('M-19 -8L0 -4L19 -8L14 6L4 5L0 8L-4 5L-14 6Z', K)
      path('M-3 12L0 10.6L3 12L0 13Z', V)
      star(0, -0.5, 7 + 4 * cast, 5 + 3 * cast, R)
      if (cast) star(0, -0.5, 4 * cast, 2 * cast, F)
    })
    fade(1 - drop * 2, () => diadem(q))
  })
}
function hand(angle, curl) {
  at(
    0,
    0,
    angle,
    () => {
      path('M-4 -4L6 -4L11 -1L9 4L0 4L-4 3Z', K, I, 0.75)
      for (let k = 0; k < 4; k++)
        at(8, k * 1.6 - 2, (k - 1) * 0.17 + 0.22 * curl, () => {
          const len = [12, 11, 10, 7][k]
          line(`M0 0L${len * 0.56} ${k * 0.1 + curl * 1.6}L${len} ${2 + 4 * curl}`, I, 2.2)
          line(`M0 0L${len * 0.56} ${k * 0.1 + curl * 1.6}L${len} ${2 + 4 * curl}`, K, 1.45)
        })
      path('M0 2Q6 11 11 8L7 5L6 3Z', K, I, 0.7)
    },
    1,
    1,
  )
}
function arm(q, j, gloveOnly = false) {
  const { t, turn, open, raise, point, swipe, drop } = q
  const leading = j === q.lead
  const high = raise * (leading ? 1 : q.pair)
  const aim = point * (leading ? 1 : q.pair)
  const drift = j * turn
  const x = lerp(-7, 93, open) + high * 35 - aim * 15 + drift * 12
  const y = lerp(102, 83, open) + sin(t + j) * 3 - 121 * high + 54 * aim + 80 * drop + j * swipe * 21
  const ex = lerp(27, 57, open) + 31 * high + aim * 5,
    ey = lerp(90, 69, open) - 46 * high + 36 * drop
  const handRot = PI - 0.75 - open * 2.06 - 1.36 * high + 0.94 * aim + 0.71 * drop
  const tip = 56 + open * 69 + high * 21 - turn * j * 35 + 10 * cos(t + j * 0.6)
  const h = 194 - 36 * high + 13 * aim + 8 * sin(t + j * 0.6) + 13 * drop
  const cx = lerp(x, ex, 0.41),
    cy = lerp(y, ey, 0.41)
  if (gloveOnly) {
    line(`M${cx} ${cy} L${x} ${y}`, I, 10)
    line(`M${cx} ${cy} L${x} ${y}`, K, 8)
    at(x, y, 0, () => hand(handRot, 0.36 + high * 0.36 - aim * 0.32))
    return
  }
  // Articulated upper arm, hanging bell sleeve and cuff.
  path(`M14 38L26 37 Q${ex + 7} ${ey - 24} ${ex + 8} ${ey + 4} L${ex - 9} ${ey + 5} Q26 68 14 38`, K, I, 1.4)

  path(
    `M${ex - 9} ${ey} Q${cx - 11} ${cy + 7} ${cx - 13} ${cy} C${cx - 4} ${cy + 42} ${tip - 40} ${h - 23} ${tip} ${h} Q${tip - 5} ${h - 40} ${cx + 13} ${cy - 7} L${ex + 8} ${ey - 3}Z`,
    K,
    I,
    1.4,
  )
  path(`M${cx - 6} ${cy} Q${cx + 4} ${cy + 46} ${tip - 5} ${h - 4} Q${cx + 11} ${cy + 35} ${cx - 6} ${cy}`, S)
  line(`M${ex} ${ey} L${x} ${y}`, I, 10)
  line(`M${ex} ${ey} L${x} ${y}`, K, 8)
  line(`M${cx - 5} ${cy + 4}L${cx + 5} ${cy - 4}`, I, 1.5)
}
function body(q) {
  const { turn, tilt, drop } = q
  at(
    0,
    80,
    tilt,
    () =>
      at(0, -80, 0, () => {
        halo(q)
        for (const j of sides) at(0, 0, 0, () => wings(q, j), j, 1)
        for (const j of sides) at(0, 0, 0, () => hair(q, j), j, 1)
        dress(q)
        head(q)
        for (const j of sides)
          at(
            0,
            0,
            0,
            () => {
              arm(q, j)
              path('M2 43L2 24L24 13L14 36L46 29Q27 56 11 43L7 30Z', K, I, 1.65)
              path('M14 36L30 33L20 40Z', S)
            },
            j,
            1,
          )
        for (const j of sides) at(0, 0, 0, () => arm(q, j, true), j, 1)
      }),
    1 - 0.07 * abs(turn),
    1 - 0.18 * drop,
  )
}

// Durations and keys use 25 Hz. At 1.35 s one GIF frame is 30 ms instead of 40.
export const actions = [
  [1, 'enter', '星冕降临', 50],
  [1, 'idle', '待机', 80],
  [1, 'move', '浮行', 48],
  [1, 'star', '星裁', 59],
  [1, 'diagonal', '斜向星裁', 59],
  [1, 'ring', '空冕', 60],
  [1, 'hurt', '受击', 19],
  [1, 'death', '陨落', 68],
  [0, 'ascend', '碎冕变身', 76],
  [2, 'enter', '赤翼现身', 50],
  [2, 'idle', '待机', 80],
  [2, 'move', '浮行', 48],
  [2, 'star', '星裁', 50],
  [2, 'diagonal', '斜向星裁', 50],
  [2, 'ring', '空冕', 51],
  [2, 'summon', '群星召唤', 76],
  [2, 'hurt', '受击', 19],
  [2, 'death', '星葬', 68],
]
function pose([stage, a, , n], f) {
  const b = Number(stage === 2),
    loop = a === 'idle' || a === 'move'
  const p = f / (loop ? n : n - 1),
    t = p * tau
  const hit = (...keys) => pulse(f, ...keys),
    up = (i, j) => ramp(f, i, j)
  const q = {
    b,
    a,
    t,
    p,
    f,
    turn: 0,
    tilt: 0,
    x: 0,
    y: 6 * sin(t),
    starAngle: 0,
    nod: 0,
    orbit: 0.12 * sin(t),
    fade: 1,
    fan: b,
    open: b,
    split: b,
    drop: 0,
    flare: 0,
    lead: 1,
    pair: 0,
    raise: 0,
    point: 0,
    swipe: 0,
    cast: 0,
    impact: b ? 25 : 34,
  }
  if (a === 'idle') {
    q.open = b ? 1 - 0.046 * (1 - cos(t)) : 0.015 * (1 - cos(t))
    q.tilt = 0.012 * sin(t)
    q.nod = 1 - cos(t)
  } else if (a === 'move') {
    q.turn = 0.75 + 0.06 * cos(t)
    q.tilt = 0.105 + 0.024 * sin(t)
    q.open = b ? 0.86 + 0.05 * sin(t) : 0.056 + 0.029 * cos(t)
    q.y = 10 * sin(t)
    q.x = 5 * cos(t)
    q.orbit = 0.08 * sin(t)
    q.swipe = (b ? 0.28 : 0.09) * sin(t)
  } else if (a === 'enter') {
    const u = 1 - up(5, 29)
    q.y = -24 * u + 9 * hit(17, 27, 27, 38)
    q.fade = up(3, 17)
    q.nod = 9 * u
    q.orbit = -0.8 * u
    q.fan = b * up(9, 31)
    q.open = b * up(14, 29) + 0.4 * hit(10, 26, 27, 42)
    q.flare = hit(11, 27, 27, 38)
    q.cast = hit(11, 26, 28, 41)
  } else if (a === 'ascend') {
    const gather = hit(3, 22, 24, 32),
      breakout = hit(25, 33, 33, 48)
    q.y = 23 * gather - 15 * breakout
    q.nod = 10 * gather - 6 * breakout
    q.cast = hit(7, 25, 31, 52)
    q.orbit = 0.86 * gather - 0.15 * breakout
    q.split = up(21, 35)
    q.fan = up(31, 48)
    q.open = up(27, 39)
    q.raise = 0.35 * breakout
    q.pair = 1
    q.flare = hit(29, 43, 43, 59)
  } else if (a === 'hurt') {
    const kick = hit(0, 3, 3, 17)
    q.x = -16 * kick
    q.y = 11 * kick
    q.tilt = -0.16 * kick
    q.nod = 7 * kick
    q.flare = -kick
    q.open = b * (1 - 0.4 * kick)
  } else if (a === 'death') {
    q.drop = up(9, 30)
    q.nod = 14 * up(5, 20)
    q.tilt = 0.13 * hit(0, 4, 4, 15) - 0.17 * up(15, 38)
    q.open = b * (1 - up(4, 21)) + 0.28 * up(10, 22)
    q.fan = b * (1 - up(9, 30))
    q.split = b || up(9, 30)
    q.cast = hit(3, 9, 9, 24)
    q.y = -21 * hit(1, 9, 10, 24) + 47 * up(11, 34)
    q.fade = 1 - up(20, 36)
    q.orbit = p * 2.6
  } else if (a === 'summon') {
    q.open = 1 - 0.84 * hit(1, 14, 15, 22)
    q.raise = hit(7, 22, 22, 37) * 0.48
    q.pair = 1
    q.point = 0.6 * hit(24, 34, 39, 63)
    q.cast = hit(3, 18, 25, 51)
    q.orbit = 0.68 * q.cast
    q.y = -9 * hit(3, 19, 33, 56)
  } else {
    const k = q.impact,
      load = hit(0, k - 6, k - 5, k),
      strike = hit(k - 5, k, k + 2, k + 17)
    const sweep = hit(0, k - 12, k + 1, k + 22)
    q.cast = hit(0, k - 4, k + 1, k + 18)
    q.flare = strike
    q.nod = -4 * load + 8 * strike
    q.y = -13 * load + 16 * strike
    if (a === 'ring') {
      q.pair = 1
      q.open = b * (1 - sweep) + sweep * up(k - 7, k)
      q.raise = 0.31 * hit(1, k - 8, k - 6, k) + 0.21 * strike
      q.orbit = 0.45 * load - 0.45 * strike
      q.point = 0.17 * strike
    } else {
      const diag = a === 'diagonal'
      q.lead = diag ? -1 : 1
      q.open = b * (1 - sweep) + sweep
      q.raise = load * (b ? 1.08 : 0.92)
      q.point = strike
      q.pair = diag ? 0.14 : 0
      q.swipe = diag ? 0.26 * load - 0.4 * strike : 0
      q.tilt = diag ? 0.09 * load - 0.12 * strike : 0.06 * load - 0.06 * strike
      q.turn = diag ? -0.72 * load + 0.5 * strike : 0.24 * load
      q.orbit = diag ? (-PI / 4) * sweep : 0.16 * load
      q.starAngle = q.orbit
    }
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
          path('M-38 -13L-16 -9L-24 -18L-3 -11L-9 -4Z', J)
          path('M9 -8Q19 -10 27 -3Q19 2 9 -8', R)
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
function bat(v) {
  if (v <= 0 || v >= 1) return
  const k = pulse(v, 0, 0.19, 0.74, 1)
  fade(k, () => seal(0, 285, 60, 0.9 * v, V, 0.29, 8))
  at(
    0,
    285 - 137 * sin(v * PI),
    0.1 * sin(5 * v),
    () => {
      for (const j of sides)
        at(
          0,
          0,
          0,
          () => {
            at(8, 0, 0.62 * sin(11 * PI * v), () => {
              path('M0 0Q31 -54 56 -7Q42 -16 38 4Q20 -6 19 10L0 5Z', K, I, 2)
              path('M9 -6Q32 -38 45 -19Q27 -30 9 2Z', J)
            })
          },
          j,
          1,
        )
      path('M-16 -21L-3 -12L5 -12L17 -21L13 4L6 14L0 10L-7 14L-14 4Z', K, I, 2)
      for (const j of sides) at(0, -4, 0, () => path('M2 5 L11 0Q10 7 2 5Z', R), j, 1)
    },
    k,
  )
}
function particles(v, b, down) {
  for (let i = 0; i < 61; i++) {
    const f = (v - noise(i + 87) * 0.33) / 0.67
    if (f <= 0 || f >= 1) continue
    const x = (noise(i + 33) - 0.5) * 2,
      y = noise(i)
    const d = 1 - (1 - f) ** 2
    const dx = x * (down ? 98 + 146 * d : 45 + 185 * d)
    const dy = down ? y * 199 + 132 * f * f - 34 * sin(PI * f) : 88 + (y - 0.5) * 389 * d
    const color = i % 5 === 0 ? G : i % 2 ? I : b ? R : M
    at(
      dx,
      dy,
      f * 4 + i,
      () => {
        if (i % 3) spark(0, 0, 10, color)
        else path('M0 -18L5 2L0 12L-3 -6Z', color)
      },
      (0.35 + noise(i + 5)) * sin(PI * f),
    )
  }
}
function rear(q) {
  const { a, b, p, t, f } = q
  if (a === 'move') {
    for (let i = 0; i < 21; i++) {
      const v = (p + noise(i)) % 1
      spark(
        -50 - 220 * v,
        63 + noise(i + 12) * 226 + sin(v * 7) * 14,
        5 * sin(PI * v),
        i % 2 ? (b ? R : M) : I,
        0.1,
        2,
      )
    }
  }
  if (a === 'enter' || a === 'ascend') {
    const changing = a === 'ascend'
    const u = changing ? pulse(f, 8, 25, 33, 54) : pulse(f, 0, 16, 22, 42)
    fade(u, () => {
      seal(0, 300, 130 + u * 71, t * 0.35, G, 0.23, 12)
      const r = changing ? 88 + 105 * ramp(f, 26, 42) : 77 + 109 * ramp(f, 0, 28)
      seal(0, 68, r, t * 0.25, b || changing ? R : M, 1, 8)
      for (let i = 0; i < 10; i++) {
        const x = (i % 2 ? 1 : -1) * (62 + noise(i) * 171)
        const v = (p * 1.4 + noise(7 + i)) % 1
        const y = 288 - 354 * v
        spark(x, y, sin(v * PI) * 27, G, 0, 0.24)
      }
    })
  }
  if (a === 'death') fade(pulse(f, 5, 15, 24, 39), () => seal(0, 300, 159, t, G, 0.19, 8))
}
function judgement(q) {
  const { f, a, impact: k, b } = q
  const v = f - k,
    ring = a === 'ring',
    diagonal = a === 'diagonal'
  const accent = b ? R : M,
    r = ring ? 231 : 208,
    angle = diagonal ? PI / 4 : 0
  const charge = ramp(f, 0, k),
    release = pulse(v, -2, 0, 1, 12)
  const show = pulse(v, -k, -k + 6, 1, 15)
  const height = 235
  // Local ground projection with the same inner/outer and width/reach ratios as combat.
  fade(show, () =>
    at(
      0,
      height,
      0,
      () => {
        if (ring) {
          const inner = (r * 46) / 130
          const band = new Path2D()
          band.arc(0, 0, r, 0, tau)
          band.moveTo(inner, 0)
          band.arc(0, 0, inner, 0, tau, true)
          fade(0.13 + 0.13 * charge + 0.52 * release, () => path(band, release > 0.7 ? I : V))
          for (const radius of [r, inner]) {
            oval(0, 0, radius, radius, null, R, 6)
            oval(0, 0, radius, radius, null, I, 2)
            oval(0, 0, radius - 7, radius - 7, null, accent, 5, -PI / 2, -PI / 2 + tau * charge)
          }
          for (let j = 0; j < 12; j++)
            at(0, 0, (j * PI) / 6 + 0.64 * charge, () => {
              star(153, 0, 30 + release * 35, 12, accent)
            })
        } else {
          const w = (r * 19) / 156
          const cross = new Path2D()
          cross.moveTo(-w, -r)
          for (let i = 0; i < 4; i++) {
            for (const [x, y] of [
              [w, -r],
              [w, -w],
              [r, -w],
            ])
              cross.lineTo(
                x * cos((i * PI) / 2) - y * sin((i * PI) / 2),
                x * sin((i * PI) / 2) + y * cos((i * PI) / 2),
              )
          }
          cross.closePath()
          at(0, 0, angle, () => {
            fade(0.19 + 0.18 * charge + 0.55 * release, () => path(cross, release > 0.5 ? I : V))
            path(cross, null, R, 7)
            path(cross, null, I, 2)
            for (let i = 0; i < 4; i++)
              at(0, 0, (i * PI) / 2, () => {
                path(`M0 0 L${r * charge} -6 L${r * charge} 6Z`, accent)
                star(r * charge, 0, 16 + release * 29, 13, G)
              })
          })
        }
      },
      1,
      0.39,
    ),
  )
  if (v < 0) {
    // A light gathers at the casting hand or between the palms.
    const load = pulse(v, -k, -13, -8, 0)
    if (ring) {
      const size = 23 + 53 * load
      fade(load, () => seal(0, 83 - 19 * load, size, -2 * load, accent, 0.74, 8))
    } else {
      const hand = diagonal ? -1 : 1
      const x = hand * (30 + load * 27)
      const y = -36 - 24 * load
      fade(load, () => {
        star(x, y, 43 * load, 28 * load, accent, angle)
        star(x, y, 24 * load, 15 * load, F, angle)
        oval(x, y, 26 + 17 * (1 - load), 26 + 17 * (1 - load), null, G, 1.5)
      })
    }
  }
  if (ring && v >= 0 && v < 17) {
    const u = v / 17
    fade((1 - u) ** 1.4, () => {
      for (let j = 0; j < 12; j++) {
        const phi = (tau * j) / 12
        if (!b && j % 2 === 1) continue
        at(204 * cos(phi), height + 80 * sin(phi), 0, () => {
          const h = (54 + 40 * noise(j) + b * 25) * (1 - u)
          path(`M-29 0 L-10 -15 L0 ${-h}L10 -15L29 0Q0 15 -29 0Z`, accent)
          path(`M-4 -2L0 ${-h * 0.71}L4 -2Z`, b ? V : J)
          star(0, -h, h * 0.34, 10, F)
        })
      }
      oval(0, height, r + 51 * u, 89 + 19 * u, null, G, 7 * (1 - u))
    })
  } else if (!ring && v >= -6 && v < 14) {
    const u = ramp(v, -6, 0)
    const y = lerp(-67, height, u)
    fade(pulse(v, -6, -3, 1, 13), () => {
      for (const j of sides)
        at(
          0,
          y,
          0,
          () => {
            const w = release * 8 + 4
            path(`M0 0L${w * 2} -65L${w * 0.65} ${-y - 87}L0 ${-y - 107}Z`, b ? R : J)
            path(`M0 0L${w} -66L0 ${-y - 111}Z`, I)
          },
          j,
          1,
        )
      star(0, y, 40 + 63 * release, 24 + 110 * release, accent, angle)
      star(0, y, 28 + 41 * release, 24 + 53 * release, F, angle)
    })
    if (b && v >= 0)
      for (let j = 0; j < 4; j++) {
        const phi = (j * PI) / 2 + angle
        const x = 168 * cos(phi),
          z = height + 168 * sin(phi) * 0.39
        star(x, z, release * 68, 10, G)
      }
  }
  if (!ring) burst(0, height, v / 17, 234, accent, 37, 0.39)
}

function front(q) {
  const { f, a, b } = q
  if (a === 'ring') judgement(q)
  if (a === 'star' || a === 'diagonal') at(a === 'star' ? 87 : -87, 0, 0, () => judgement(q))
  if (a === 'summon') {
    bat((f - 20) / 50)
    sprout((f - 25) / 44, -155, 280, 1)
    sprout((f - 29) / 44, 155, 280, -1)
    for (const d of [-1, 1]) spark(d * 155, 268, 63 * pulse(f, 12, 22, 24, 32), G)
  }
  if (a === 'enter') burst(0, 54, (f - 21) / 21, 190, b ? R : M, 25)
  if (a === 'ascend') {
    const h = pulse(f, 18, 29, 29, 37)
    star(0, 63, 186 * h, 26 * h, F)
    star(0, 63, 23 * h, 264 * h, G)
    star(0, 63, 144 * h, 13 * h, R, 0.79)
    star(0, 63, 144 * h, 13 * h, R, -0.79)
    burst(0, 63, (f - 29) / 17, 240, R, 44, 0.76)
    particles((f - 27) / 43, 1, false)
  }
  if (a === 'hurt') {
    const v = pulse(f, 0, 2, 2, 7)
    spark(0, 67, 124 * v, I, 0.88, 0.1)
    burst(0, 63, (f - 1) / 16, 148, b ? R : M)
  }
  if (a === 'death') {
    particles((f - 11) / 51, b, true)
    const fall = ramp(f, 11, 44)
    const life = pulse(f, 10, 16, 44, 60)
    for (const j of sides)
      at(j * (30 + fall * 92), -30 + fall * 327, 4.6 * fall * j, () => {
        fade(life, () => path('M-11 8L-7 -29L12 5L5 17Z', B, G, 2))
      })
    at(-32 * fall, -55 + fall * 349 - 29 * pulse(f, 44, 47, 47, 52), fall * 3.33, () => {
      fade(life, () => path('M0 -42L15 -2L8 12L-8 12L-15 -2Z', B, G, 2))
    })
    burst(-32, 292, (f - 44) / 16, 195, b ? R : G, 37, 0.27)
    star(-32, 288, 42 * pulse(f, 44, 47, 47, 63), 11, b ? R : M)
  }
}
export function draw(ctx, row, i, actorOnly = false) {
  c = ctx
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const q = pose(row, i)
  at(340, 159, 0, () => {
    if (!actorOnly) rear(q)
    fade(q.fade, () => {
      if (q.a === 'death' && q.f > 13) {
        const edge = 342 - 515 * ramp(q.f, 13, 37)
        c.beginPath()
        c.moveTo(-330, -159)
        for (let x = -330; x <= 330; x += 8) c.lineTo(x, edge - 48 * noise(x))
        c.lineTo(330, -159)
        c.clip()
      }
      at(q.x, q.y, 0, () => body(q))
    })
    if (!actorOnly) front(q)
  })
  c.restore()
}
