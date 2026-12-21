// Side-view ink creatures. Local origin is between the feet; positive X is forward.
// Every moving part is drawn at the final pose, without deforming an image.
let c
const { cos, sin, PI, abs, max, min } = Math,
  tau = 2 * PI
const K = '#090a0e',
  I = '#ffedcb',
  S = '#c2bb9d',
  T = '#103b3c',
  L = '#28605a',
  D = '#071e24',
  R = '#f51c30',
  B = '#8d0c23',
  G = '#f8bd6a',
  M = '#8df2ce'
export const roster = [
  ['bat', '夜翼蝠', '振翅', 'dive', '收翼俯冲', 32, 12, 34],
  ['guard', '苔甲卫', '重步', 'ram', '顶甲撞击', 46, 30, 35],
  ['horn', '棘角兽', '疾奔', 'charge', '蓄力冲锋', 44, 14, 54],
  ['archer', '灯弓偶', '滑步', 'shoot', '拉弓放箭', 48, 28, 40],
  ['ember', '烬灯菇', '蹦跳', 'detonate', '膨胀自爆', 40, 18, 44],
  ['pod', '双生荚', '蠕行', 'snap', '双生夹击', 42, 26, 33],
  ['bell', '铃兰使', '飘行', 'haste', '鸣铃加速', 48, 34, 52],
  ['bud', '小芽', '连跳', 'pounce', '飞扑', 32, 14, 29],
]
export function clips(row) {
  const [id, , , skill, , rest, move, cast] = row
  return {
    idle: rest,
    move,
    [skill]: cast,
    ...(id === 'bud' ? { emerge: 13 } : {}),
    [id === 'pod' ? 'split' : 'death']: id === 'pod' ? 39 : 32,
  }
}
const sat = (u) => min(1, max(0, u)),
  ease = (u) => sat(u) ** 2 * (3 - 2 * sat(u)),
  noise = (n) => (((sin(n * 273.7 + 42) * 9243) % 1) + 1) % 1
const ramp = (t, a, b) => ease((t - a) / (b - a))
const band = (t, a, b, d, e) => ramp(t, a, b) * (1 - ramp(t, d, e))
function at(x, y, r, draw, sx = 1, sy = sx) {
  c.save()
  c.translate(x, y)
  c.rotate(r)
  c.scale(sx, sy)
  draw()
  c.restore()
}
function alpha(a, draw) {
  if (a <= 0) return
  c.save()
  c.globalAlpha *= sat(a)
  draw()
  c.restore()
}
function path(d, fill = K, line = I, w = 3) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.lineWidth = w
    c.strokeStyle = line
    c.stroke(p)
  }
}
const flat = (d, color) => path(d, color, null)
const line = (d, color = I, w = 2) => path(d, null, color, w)
function oval(x, y, w, h, col, border, weight = 2) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  if (col) {
    c.fillStyle = col
    c.fill()
  }
  if (border) {
    c.lineWidth = weight
    c.strokeStyle = border
    c.stroke()
  }
}
function flare(x, y, r, col = I, angle = 0) {
  at(x, y, angle, () => flat('M0 -1.4L.17 -.18L1 0L.17 .18L0 1.4L-.17 .18L-1 0L-.17 -.18Z', col), r)
}
function eye(x, y, w, blink = 0, col = R) {
  at(
    x,
    y,
    0,
    () => {
      flat('M-1 -.68Q.26 -.38 1 .22 Q-.59 1.13 -1 -.68Z', col)
      flat('M-.79 -.52L.63 .21L-.23 -.08Z', col === R ? '#ff5943' : I)
    },
    w,
    w * (1 - 0.93 * blink),
  )
}
function face(blink = 0, col = R) {
  eye(2, 0, 13, blink, col)
  at(24, -2, -0.03, () => eye(0, 0, 8, blink, col), -1, 1)
}
function starburst(x, y, u, r = 70, col = R, count = 18) {
  if (u < 0 || u >= 1) return
  for (let j = 0; j < count; j++) {
    const a = (tau * (j + noise(j))) / count,
      s = noise(j + 13),
      d = r * (0.28 + 0.68 * s) * (1 - (1 - u) ** 3)
    at(
      x + d * cos(a),
      y + d * sin(a) * 0.82 + 22 * u * u,
      a + u * (s - 0.5) * 5,
      () => {
        flat('M-10 -1L3 -3L9 0L2 2Z', j % 4 ? col : I)
      },
      (0.52 + s) * (1 - u),
    )
  }
}
function dust(x, t, scale = 1) {
  if (t < 0 || t >= 1) return
  for (let i = 0; i < 12; i++) {
    const u = noise(i),
      sgn = i % 2 ? 1 : -1
    at(
      x + sgn * (14 + t * (25 + u * 44)) * scale,
      -5 - 28 * sin(PI * t) * u,
      sgn * 0.35,
      () => {
        flat('M-8 0L5 -2L10 2Z', i % 4 ? L : S)
      },
      scale * (1 - t),
    )
  }
}
function streak(x, y, n, phase) {
  for (let i = 0; i < n; i++) {
    const k = noise(i + 39),
      pos = (phase + k) % 1
    at(
      x - pos * 52,
      y + 68 * (noise(i + 1) - 0.5),
      0,
      () => flat('M-64 -1L6 -2L16 1Z', i % 3 ? S : R),
      0.38 + 0.6 * k,
    )
  }
}
function leaf(x, y, ang, scale, flip = 1, col = T) {
  at(
    x,
    y,
    ang,
    () => {
      path('M0 0Q-10 -42 47 -36Q34 -29 32 -15Q23 5 0 0Z', col, I, 2.6)
      flat('M1 -1Q18 -28 43 -34Q22 -24 1 -1', I)
      flat('M7 -16L15 -20L17 -30L11 -22Z', L)
    },
    scale * flip,
    scale,
  )
}
function claw(x, y, rot, size, far = false) {
  at(
    x,
    y,
    rot,
    () => {
      oval(-2, -7, 12, 7, K, far ? L : S)
      for (let i = 0; i < 3; i++)
        at(i * 6 - 6, -2 - i * 0.8, 0, () => {
          path('M-5 0Q-6 -12 2 -9Q8 -8 8 3Q3 -1 -5 0Z', far ? '#708d80' : I, K, 1.45)
        })
    },
    size,
  )
}
function limb(x, y, kx, ky, px, py, far, width = 13) {
  const d = `M${x} ${y}L${kx} ${ky}L${px} ${py - 8}`
  line(d, far ? '#6b877d' : I, width + 4)
  line(d, far ? D : K, width)
  if (!far) {
    at(kx, ky, Math.atan2(py - ky, px - kx), () => {
      flat('M-7 -6L20 -4L14 -1L4 -2L2 2Z', T)
      flat('M-6 -9L6 -9L-14 -16Z', S)
    })
  }
  claw(px, py, 0, far ? 0.83 : 1, far)
}
function ring(x, y, r, t, col = R) {
  if (t < 0 || t >= 1) return
  alpha(1 - t * t, () => {
    oval(x, y, r * t, r * t * 0.3, null, col, 3 * (1 - t) + 0.7)
    oval(x, y, r * t * 0.8, r * t * 0.24, null, I, 1)
  })
}
// The bat folds the outer fingers before its downstroke. The rear wing is foreshortened.
function wing(side, flap, fold, far) {
  const tip = sin(flap) * 0.5 + 0.5
  at(
    far ? 10 : -9,
    -9,
    side * ((far ? 0.24 : 0) + 0.76 * cos(flap) + fold * 1.44),
    () => {
      const h = 35 + tip * 23
      path(
        `M0 8 Q-19 -39 -53 -51 L-46 -37 Q-97 -33 -117 ${h - 6}
  Q-92 ${h - 32} -80 ${h} Q-56 ${h - 36} -46 ${h - 3} Q-24 4 -4 22Z`,
        far ? D : K,
        far ? '#78938a' : I,
        3,
      )
      flat(
        `M-12 8 Q-36 -5 -41 ${h - 18} L-46 -27 Q-60 -19 -72 ${h - 24}
  Q-88 1 -97 19 Q-76 -30 -47 -32Z`,
        far ? T : L,
      )
      line(`M0 5Q-29 -43 -48 -35Q-73 -12 -80 ${h}M-48 -35Q-43 -9 -46 ${h - 3}`, far ? L : S, 1.8)
      flat('M-44 -41L-62 -63L-56 -34Z', far ? L : I)
    },
    side * (far ? 0.71 : 1) * (1 - 0.61 * fold),
    0.9 - 0.25 * fold,
  )
}
function bat({ a, t, f, blink, u }) {
  const dive = a === 'dive',
    dead = a === 'death',
    fly = a === 'move'
  const flap = fly ? t : 2 * t,
    fold = dive ? band(f, 4, 11, 21, 27) : dead ? ramp(f, 1, 11) : 0
  const lunge = dive ? band(f, 10, 18, 19, 33) : 0
  const dx = -8 + 54 * lunge - 20 * (dive ? band(f, 0, 9, 10, 14) : 0)
  const y =
    -117 + sin(flap - 0.45) * (fly ? 12 : 6) + (dive ? -20 * band(f, 0, 8, 9, 17) + 48 * lunge : 0) + 70 * u
  at(dx, y, 0.46 * lunge + u * 1.18, () => {
    if (lunge > 0.3) streak(-24, 2, 6, f / 4)
    wing(1, flap + 0.16, fold, true)
    path('M-6 -20Q-28 -18 -36 4L-49 9L-39 12L-51 27Q-15 17 -8 28L-6 14Q7 30 21 5Z')
    wing(-1, flap, fold, false)
    flat('M-29 -3L-33 16L-23 9L-17 18L-16 -8Z', T)
    at(12, 0, -0.24 * lunge, () => {
      path('M-24 1 Q-32 -18 -26 -39L-7 -20 Q-3 -26 1 -26L3 -20L19 -39L21 -9Q34 8 12 16L7 27L0 20L-10 24Z')
      flat('M-23 -30L-13 -17L-21 -10ZM16 -28L9 -18L15 -15Z', T)
      at(1, -2, 0, () => face(blink), 0.73)
      flat('M0 12L4 23L7 13L13 21L15 10Z', I)
    })
  })
  if (dive) starburst(92, -55, (f - 18) / 8, 40)
  if (dead) starburst(0, -69, (f - 9) / 17, 80, L)
}
// Segmented shell and three independently phased pairs of legs.
function guard({ a, f, t, blink, u }) {
  const walk = a === 'move',
    strike = a === 'ram',
    dead = a === 'death'
  const push = strike ? band(f, 10, 15, 19, 34) : 0,
    brace = strike ? band(f, 0, 10, 10, 15) : 0
  const bob = walk ? 4 * cos(2 * t) : 2 * sin(t)
  const y = -72 + bob + brace * 15 + u * 28
  const x = 33 * push - 19 * brace - 11 + 20 * u
  function legs(far) {
    for (let i = 0; i < 3; i++) {
      const r = i * PI + (far ? PI : 0) + t,
        dx = walk ? 20 * cos(r) : 0
      const px = x - 79 + i * 62 + dx + (far ? 16 : -8),
        py = walk ? -21 * max(0, sin(r)) : 0
      limb(x - 42 + i * 37, y + 7, px + (i - 1) * 13 - 8, y + 15, px, py, far, 16)
    }
  }
  legs(true)

  legs(false)
  at(x, y, 0.045 * sin(t * 2) + brace * 0.1 - 0.18 * push, () => {
    for (let side of [-1, 1])
      at(side * (34 + u * 39), -8 - u * 33, side * u * 1.1, () => {
        for (let j = -1; j <= 1; j++)
          at(0, 8, j * 0.61, () => {
            path('M-9 -50L0 -79L10 -49Z', T, I, 3)
          })
        path('M-42 31 Q-57 -34 -9 -60 Q26 -75 42 -27 L50 25 Q-9 12 -42 31Z', D, I, 4)
        path('M-34 16 Q-44 -28 -9 -51 Q20 -61 31 -26L39 13Q-3 4 -34 16Z', T, S, 1.9)
        flat('M4 -58Q28 -54 31 -26L21 -38L22 -32Z', L)
        flat('M7 -10L17 -24L12 -11L18 -15L11 -3Z', K)
        flat('M-24 -5 Q-24 -33 5 -45L-11 -21L-5 -25Z', L)
        line('M-38 22Q-3 8 44 18M-14 -57Q3 -27 -3 12', I, 7)
        for (const [x, y] of [
          [-30, 19],
          [-9, -42],
          [-2, -14],
          [-3, 12],
          [30, 15],
        ])
          oval(x, y, 2.2, 2.2, K)
      })
  })
  at(x + 68, y + 16, 0.35 * brace - 0.42 * push + 0.41 * u, () => {
    path('M-46 30Q-52 -17 -9 -43Q36 -57 45 1L28 29L11 35L4 28L-17 43Z', D, I, 4)
    path('M-36 14Q-20 -25 9 -31Q30 -31 41 0Q20 24 -2 30Z', K, S, 2)
    flat('M-27 -4Q1 -31 35 -16L28 -27L21 -42L12 -34L-6 -57L-7 -34L-30 -43L-21 -24Z', I)
    at(8, 2, -0.61, () => eye(0, 0, 17, blink))
    path('M8 18Q54 14 60 -45Q82 18 22 32L2 29Z', I, K, 3)
    flat('M26 25Q56 17 63 -17Q64 18 26 25', S)
    path('M-18 19Q1 38 6 33L1 44L-21 34Z', T, S)
  })
  if (strike) {
    ring(82, -12, 95, (f - 15) / 10, G)
    starburst(118, -68, (f - 15) / 10, 58, G)
  }
  if (dead) starburst(0, -75, (f - 9) / 16, 85, G)
}

// Gallop alternates a gathered and an extended suspension. During charge the
// crest drops behind the skull and the hind hooves dig into the floor.
function horn({ a, f, t, blink, u, actorOnly = false }) {
  const charge = a === 'charge',
    rush = charge ? band(f, 22.5, 25, 38, 41) : 0
  const load = charge ? band(f, 1, 21, 22.5, 26) : 0
  const brake = charge ? band(f, 38, 42, 43, 53) : 0
  const cycle = charge ? ((f - 22.5) * tau) / 9 : t
  const run = a === 'move' ? 1 : rush
  const x = -24 * load + (charge && !actorOnly ? 113 * band(f, 22.5, 38, 39, 53) : 0)
  const y = -81 + load * 17 + brake * 13 + cos(2 * cycle) * run * 9 + 4 * sin(t) + u * 34
  if (!actorOnly && rush > 0.3) streak(x - 72, y, 10, f * 0.18)
  for (const far of [true, false]) {
    for (const front of [true, false]) {
      const p = cycle + (far ? 0.87 : 0) + (front ? 0 : PI)
      const dx = run * 45 * cos(p),
        lift = run * max(0, sin(p)) * 35
      const px = x + (front ? 46 : -58) + (far ? 14 : -9) + dx
      const scrape = load * max(0, sin(f * 1.1)) * Number(!front && !far)
      limb(
        x + (front ? 30 : -46),
        y + 9,
        px + (front ? -27 : 27),
        y + 37 - 12 * scrape,
        px + 22 * scrape,
        -lift - 16 * scrape,
        far,
        20,
      )
    }
  }
  at(x, y, 0.07 * sin(cycle) * run + 0.15 * brake, () => {
    at(-65, -15, 0.2 * cos(cycle) - load * 0.6, () =>
      path('M0 8Q-28 4 -38 -19L-49 -22L-41 -8L-58 -10Q-35 12 -4 22Z'),
    )
    path('M-72 41Q-104 7 -68 -36Q-39 -70 24 -41L68 -25L48 28Q12 52 -21 31L-24 23L-47 15L-55 32Z', K, I, 4)
    flat('M-68 -13Q-32 -53 7 -31L-13 -30L-5 -19L-42 -21L-29 -25Z', T)
    at(-23, -19, -0.06 * sin(cycle) + 0.19 * rush, () => {
      path(
        'M74 -17L32 -66L33 -48L-6 -68L6 -47L-43 -60L-17 -37L-58 -42L-35 -20L-59 -19L-32 -2L-58 13L-15 12L9 2L23 26Z',
      )
      flat('M52 -9L18 -49L33 -23L14 -31L20 -19L-14 -35L-1 -18L-28 -21L-8 -6Z', T)
      flat('M-11 -12L-42 -34L-30 -18L-44 -20L-17 -7Z', S)
    })
    at(43, -4, 0.38 * load + 0.13 * rush - 0.16 * brake + u * 0.3, () => {
      path(
        'M-32 -3L-27 -39L-6 -25L-13 -57L9 -40L18 -69L33 -32L49 -44L46 -20L70 -4L66 24L22 44L-11 25L-33 42L-25 21L-55 13Z',
      )
      flat('M-21 -32L-4 -13L-17 -14ZM-19 5L-5 -2L-33 22Z', L)
      path('M27 -16Q72 -27 89 -55Q77 -5 56 -3L42 0Z', I, K, 2)
      eye(24, 3, 14, blink)
      path('M33 20Q47 4 69 7Q85 23 67 37L48 38Z', S, I, 2.6)
      oval(68, 22, 4, 7, K)
      oval(54, 24, 3, 6, K)
      path('M27 30Q51 47 65 26Q66 53 33 47L21 36Z', I, K, 2)
      path('M14 31Q27 33 27 12Q40 37 13 43Z', I, K, 2)
      if (!actorOnly && (load > 0.5 || rush)) flare(31, 3, 7 + 3 * sin(f), I, 0.3)
    })
  })
  if (charge && !actorOnly) {
    if (f > 3 && f < 24) dust(x - 58, ((f + 2) % 8) / 8, 0.7)
    if (rush > 0.2) dust(x - 90, (f % 7) / 7)
    if (brake > 0) dust(x + 12, (f - 38) / 12)
    if (f >= 23 && f < 38) line(`M${x - 136} ${y + 6}L${x - 35} ${y}`, R, 2)
  }
  if (a === 'death') dust(18, (f - 10) / 11)
}
// Articulated bow arm, draw hand, red bolt and pendulum lantern.
function archer({ a, f, t, blink, u, actorOnly = false }) {
  const shoot = a === 'shoot',
    move = a === 'move',
    dead = a === 'death'
  const draw = shoot ? band(f, 0, 19, 19, 21) : 0,
    aim = shoot ? band(f, 0, 11, 24, 39) : 0
  const recoil = shoot ? band(f, 19, 21, 22, 29) : 0
  const y = -104 + sin(t) * (move ? 10 : 4) + u * 55
  at(-21, y, -0.08 * aim + u * 0.38, () => {
    at(-16, 18, sin(t) * 0.12 + (move ? 0.26 : 0), () => {
      path('M-11 -5Q-84 38 -96 71L-68 53L-76 81L-46 61L-55 79Q-6 45 16 40Z', T)
      flat('M-84 65L-30 21L-64 56L-49 49Z', L)
    })
    at(-43, -13, -0.44 + u * 1.3, () => {
      for (const x of [-12, -2, 9]) {
        line(`M${x} 20V-56`, S, 2)
        path(`M${x} -36l-5 -9v-15l10 12v15Z`, D, I, 1.5)
      }
      path('M-20 -26L17 -26L13 46L-18 39Z', D)
      line('M-23 -22L21 -22M-16 -13L16 -13', S, 3)
    })
    path('M-33 -10Q-19 -29 9 -21L21 17L11 44L34 77L12 70L2 88L-15 72L-53 80L-35 35Z', T)
    flat('M-25 8L-19 55L-40 70L-27 33M1 28L4 54L20 70L-2 63Z', K)
    line('M-34 30L17 24M-34 25L17 19', S, 3)
    at(0, -37, -0.09 * sin(t) + 0.18 * aim + u * 0.45, () => {
      path('M-43 10L-30 -18L-45 -30Q-11 -54 17 -27L36 -5L27 23L-2 32L-29 20Z', T, I, 4)
      path('M-15 13Q-2 -18 17 -23Q29 -15 34 0L27 22L8 26Z', K)
      flat('M-30 -25L-20 -23L-25 -6L-12 -19L-7 -20L-25 4Z', L)
      flat('M-33 -28Q-11 -40 15 -26L-11 -29L-21 -17Z', L)
      at(7, 4, 0, () => face(blink), 0.75)
    })
    path('M-36 -22L-54 1L-14 -6L10 -1L23 -13L6 -9Z', D)
    oval(-8, -9, 6, 6, G, I)
  })
  const bx = 45 + 23 * aim - 13 * recoil,
    by = y - 16 * aim + 16 * recoil
  const spin = 0.38 * (1 - aim) + 0.8 * u
  const grip = -29 - 60 * draw
  // A single transformed bow system keeps string, arrow and fingers coincident.
  at(bx, by, spin, () => {
    line('M-63 17L1 0', I, 18)
    line('M-63 17L1 0', D, 13)
    const bend = 12 * draw
    path(`M-${26 + bend} -74Q6 -52 6 0Q6 52 -${26 + bend} 74Q19 40 13 0Q19 -40 -${26 + bend} -74Z`, L, I, 3)
    line(`M-${26 + bend} -74L${grip} 0L-${26 + bend} 74`, S, 1.6)
    for (const sign of [-1, 1]) at(0, sign * 45, sign * 0.34, () => flat('M-12 -8L9 -2L-4 6Z', G))
    line(`M-91 15L${grip - 28} 29L${grip} 1`, I, 16)
    line(`M-91 15L${grip - 28} 29L${grip} 1`, K, 12)
    oval(2, 0, 7, 10, I)
    oval(grip, 0, 7, 7, S, I)
    if (shotVisible() && !(actorOnly && f >= 20)) {
      const tip = shoot && f >= 20 ? 18 + 26 * (f - 20) : grip + 100
      at(tip, -3, 0, () => {
        line('M-100 0L-1 0', G, 2)
        flat('M-99 -6L-81 0L-99 6Z', I)
        path('M-9 -6L12 0L-9 6L-5 0Z', R, I, 1.5)
        if (draw > 0.55) flare(6, 0, 9 * draw, R)
      })
    }
    function shotVisible() {
      return !dead && (!shoot || f < 24 || f >= 35)
    }
    at(
      -26 - 12 * draw,
      69,
      -spin + 0.28 * sin(t + 0.1) - 0.7 * recoil,
      () => {
        line('M0 0L0 9', I)
        oval(0, 20, 12, 15, K, I)
        oval(0, 20, 8, 11, dead ? B : R)
        line('M-13 20H13M0 5V35', K, 2)
        flare(0, 21, 4, I)
      },
      0.88,
    )
  })
  if (shoot) starburst(92, by, (f - 20) / 8, 45, R)
  if (dead) starburst(65, -43, (f - 6) / 14, 54, G)
}

// Red spots grow into embers as the fuse burns. A normal kill never triggers the blast.
function ember({ a, t, f, blink, u, actorOnly = false }) {
  const move = a === 'move',
    boom = a === 'detonate'
  const fuse = boom ? sat(f / 27.5) : 0,
    pulse = fuse * (0.55 + 0.45 * cos(13 * PI * fuse * fuse))
  const hop = move ? max(0, sin(t)) ** 1.65 : 0
  if (boom && f >= 28) {
    const v = (f - 28) / 16
    alpha(1 - v, () => {
      at(0, -92, 0, () => {
        oval(0, 0, 164 * ease(v * 2), 87 * ease(v * 2), null, R, 7 * (1 - v))
        for (let j = 0; j < 13; j++)
          at(
            0,
            0,
            (tau * j) / 13,
            () => {
              const h = (70 + noise(j) * 63) * ease(0.45 + v)
              flat(`M-23 -14L-8 -47L-10 -38L1 -${h}L15 -44L24 -61L26 -23Z`, j % 2 ? R : B)
            },
            1,
            0.8,
          )
        oval(0, 0, 76 * (1 - v), 54 * (1 - v), G)
        flare(0, 0, 68 * (1 - v), I)
      })
    })
    ring(0, -11, 187, v, G)
    starburst(0, -99, v, 133, G, 38)
    return
  }
  const h = -54 - 51 * hop + u * 21 + 5 * sin(t)
  const size = 1 + 0.24 * fuse + 0.08 * pulse
  for (const dir of [-1, 1]) claw(dir * 26 + 10 * hop, -37 * hop, dir * 0.1, 1.3, dir < 0)
  at(0, h, move ? 0.12 * cos(t) : 0.035 * sin(t), () => {
    path('M-38 -36Q-64 -10 -47 26L-61 46L-38 37L-31 48L-18 41L0 51L16 44L42 48L34 31Q49 -10 35 -34Z', K, I, 4)
    path(
      'M-44 7L-54 23L-37 20L-39 34L-21 27L-16 42L-1 31L12 41L20 31L33 35L29 19L12 23L3 15L-14 25Z',
      T,
      S,
      2,
    )
    for (const dir of [-1, 1])
      at(
        dir * 34,
        8,
        -dir * (hop * 0.75 + fuse * 0.85),
        () => {
          path('M0 -4Q-21 4 -19 29L-12 23L-8 35L-3 22L4 28L7 6Z', I, K, 2)
        },
        -dir,
        1,
      )
    at(4, -3, 0, () => face(blink), 1.12)
    at(
      -6,
      -41 + 5 * cos(t) - u * 19,
      0.07 * sin(t - 0.6) - 0.025 + u * 0.46,
      () => {
        path(
          'M-93 3C-77 -27 -45 -34 -24 -61Q-2 -80 25 -54Q58 -27 92 -6Q101 18 68 17Q-4 0 -69 24Q-98 27 -93 3Z',
          K,
          I,
          4,
        )
        path('M-91 11Q-22 -27 88 -4Q91 22 36 19Q0 9 -41 28Q-87 34 -91 11Z', I, K, 3)
        for (let i = -5; i <= 5; i++) {
          const x = i * 15
          flat(`M${x} ${-9 + (x * x) / 920}Q${x + 7} 6 ${16 + 0.28 * x} 12L${x + 4} 6Z`, K)
        }
        for (const [x, y, r] of [
          [-11, -54, 13],
          [-48, -26, 14],
          [24, -31, 17],
          [56, -16, 6],
          [-16, -19, 6],
        ]) {
          at(x, y, x * 0.009, () => {
            oval(0, 0, r, r * 0.49, B)
            oval(1, -2, r * 0.74, r * 0.3, R)
            if (fuse) flare(0, 0, (4 + pulse * 15) * fuse, G)
          })
        }
      },
      size * (1 - 0.14 * hop),
      size * (1 + 0.08 * hop),
    )
  })
  if (boom && !actorOnly) {
    ring(0, -3, 125, (f % 10) / 10, R)
    starburst(0, -120, (f % 8) / 8, 98, G, 8)
  }
  if (a === 'death') starburst(-3, -97, (f - 8) / 18, 95, B)
}
function seedling(t, blink) {
  at(-8, -54, 0, () => {
    const sway = 0.15 * sin(t)
    line(`M-4 -29Q${-27 + sway * 26} -62 -17 -82`, I, 8)
    line(`M-4 -29Q${-27 + sway * 26} -62 -17 -82`, L, 4)
    leaf(-17, -81, -0.32 + sway, 1.18)
    leaf(-18, -81, -0.59 - sway, 0.91, -1)
    path(
      'M-43 -26L-56 -39L-31 -34L-40 -49L-16 -40L-11 -51L-1 -42L28 -49L21 -40L43 -40L36 -30L56 -16L49 -13L60 12L52 12L56 29L43 25Q18 56 -17 41L-40 49L-38 38L-55 32L-49 23L-65 18L-56 7L-69 -6L-53 -9L-64 -23Z',
    )
    flat('M-53 -15L-24 -28L-31 -21L-10 -32L-23 -35L-37 -34L-30 -30Z', T)
    flat('M-55 -9L-34 -18L-42 -23L-10 -32L-18 -19L-36 -12L-28 -13L-43 0Z', T)
    flat('M-30 39L-36 18L-23 23L-12 18L-6 29L14 22L27 27L42 19L29 34L13 31L12 38L-14 35Z', D)
    at(7, -3, -0.03, () => face(blink), 1.16)
  })
}
function bud({ a, t, f, blink, u }) {
  const jump = a === 'move',
    strike = a === 'pounce',
    sprout = a === 'emerge'
  const lift = jump ? max(0, sin(t)) ** 1.6 : 0
  const coil = strike ? band(f, 0, 7, 7, 11) : 0
  const leap = strike ? band(f, 7, 13, 14, 19) : 0
  const dx = strike ? -22 * coil + 83 * band(f, 8, 15, 17, 28) : 0
  const bounce = sprout ? ramp(f, 0, 6) : 1
  const y = -45 * lift - 59 * leap - (sprout ? 31 * sin((PI * f) / 12) : 0)
  if (bounce > 0)
    at(
      dx,
      y,
      0.045 * sin(t) + 0.42 * leap + 0.24 * u,
      () => {
        for (const s of [-1, 1]) claw(26 * s, -lift * 9, 0, 0.95, s < 0)
        seedling(t, blink)
      },
      bounce * (1 + 0.16 * coil - 0.08 * lift),
      bounce * (1 + 0.04 * sin(t) + 0.08 * lift - 0.31 * coil - 0.3 * u),
    )
  if (sprout) {
    starburst(0, -46, f / 13, 89, L)
    for (const d of [-1, 1])
      at(
        d * (30 + f * 6),
        -17 - sin((PI * f) / 12) * 38,
        d * f * 0.16,
        () => {
          path('M-29 -19L-12 -6L5 -24L17 -8L33 -29Q26 23 -10 17Z', T, I, 3)
        },
        (1 - f / 13) * d,
        1 - f / 13,
      )
  }
  if (strike) {
    starburst(117, -24, (f - 18) / 9, 41, G)
    dust(65, (f - 18) / 10)
  }
  if (a === 'death') starburst(0, -92, (f - 8) / 17, 76, L)
}
// Two spirits with opposite cadence, held together by a seed coat.
function pod({ a, t, f, blink, u, actorOnly = false }) {
  const split = a === 'split',
    snap = a === 'snap',
    crawl = a === 'move'
  const open = split ? ramp(f, 6, 15) : 0
  const dx = snap ? 49 * band(f, 7, 13, 18, 32) : 0
  if (open < 1) {
    at(
      dx * 0.4,
      -72 + sin(t) * 5 + open * 54,
      0,
      () => {
        path('M-3 4Q-59 -99 15 -89Q43 -81 30 -108Q55 -73 18 -74Q-34 -72 4 1Z', T)
        leaf(-15, -76, 0.02 + 0.23 * cos(t), 1.25, -1)
        line('M-42 27Q-117 26 -97 -16Q-84 -35 -82 -18Q-86 -10 -92 -17', S, 4)
        path('M-81 -15Q-89 29 -58 47Q0 89 74 17L77 -22Q-8 16 -81 -15Z', T, I, 4)
        flat('M-74 4Q-44 44 34 22Q-52 80 -74 4Z', L)
      },
      1 + 0.1 * sin(t),
      1 - open * 0.9,
    )
  }
  for (const sign of [-1, 1]) {
    const j = sign === 1,
      lag = j ? 0 : 5
    const bite = snap ? band(f, 6 + lag, 11 + lag, 12 + lag, 19 + lag) : 0
    const x = sign * (36 + open * 58) + (crawl ? cos(t) * 10 * sign : 0) + (j ? dx : dx * 0.73) + 28 * bite
    const y = -85 + sign * (-12 + (crawl ? 11 : 4) * sin(t)) + 8 * u
    if (open < 1)
      at(
        x,
        y,
        -0.1 * sign + 0.24 * bite + open * sign * 1.5,
        () => {
          oval(0, 0, 44, 45, T, I, 4)
          oval(5, 1, 37, 38, K, S)
          flat('M-30 -5Q-22 -30 1 -32L-14 -24L-7 -24L-26 -11Z', T)
          at(-3, -4, 0.02, () => face(blink), 1.2)
          if (bite) path(`M-6 13Q12 ${19 + bite * 27} 30 10L21 16L17 12L11 17L5 13Z`, B, I, 1.7)
          path('M-49 -2Q-29 29 35 18Q4 55 -29 36Z', T, I, 3)
          flat('M-38 13L21 26L-21 28Z', L)
        },
        1 - open * 0.82,
      )
    if (split && !actorOnly && f >= 10) {
      const progress = sat((f - 10) / 13),
        rise = ramp(f, 10, 16)
      at(
        sign * (25 + 67 * ease(progress)),
        -102 * sin(PI * progress),
        sign * (1 - progress) * 1.2,
        () => {
          seedling(t, 0)
          claw(-20, 0, 0, 1)
          claw(20, 0, 0, 1)
        },
        0.63 * rise,
      )
    }
  }
  if (split) {
    starburst(0, -62, (f - 7) / 18, 113, G, 23)
    for (let s of [-1, 1]) dust(88 * s, (f - 23) / 11, 0.72)
  }
  if (snap) starburst(133, -91, (f - 12) / 9, 34)
}

// The flower is the clapper housing. The leaves orbit the speed aura, not the caster.
function bell({ a, f, t, u, blink }) {
  const haste = a === 'haste',
    dead = a === 'death',
    drift = a === 'move'
  const raise = haste ? band(f, 1, 11, 32, 51) : 0
  const swing = 0.13 * sin(t) + raise * 0.48 * sin((f - 8) * 0.54)
  const y = -96 + sin(t) * (drift ? 9 : 4) - 13 * raise + u * 32
  if (haste) {
    for (const start of [11, 23]) {
      const q = (f - start) / 28
      if (q >= 0 && q < 1)
        alpha(sin(q * PI), () => {
          const r = 35 + 118 * ease(q)
          oval(0, -24, r, r * 0.23, '#43f6bc1a', M, 3)
          for (let j = 0; j < 8; j++) {
            const a = (j * PI) / 4 + q * 1.1
            at(r * cos(a), -24 + r * sin(a) * 0.23, 0, () => {
              line('M-7 1L0 -6L7 1M-6 -6L0 -12L6 -6', M, 2.8)
            })
          }
        })
    }
  }
  at(-26, y, -0.09 + 0.08 * cos(t) + u * 0.42, () => {
    for (let i = 0; i < 4; i++)
      at(-27 + i * 18, 18, -0.03 + sin(t + i) * 0.13 + (drift ? 0.44 : 0.17), () => {
        path('M-16 -8Q-35 36 -31 63L-20 46L-9 74Q-3 55 16 48L7 32L18 1Z', i % 2 ? T : D, I, 2.6)
        flat('M-13 16Q-17 40 -24 51L0 33Z', L)
      })
    path(
      'M-53 -10L-32 -29Q-25 -50 1 -52L18 -48L34 -20L26 -8L42 21L19 18L-3 43L-11 27L-46 45L-37 20L-61 24Z',
      T,
    )
    path('M-15 -2Q-5 -39 15 -38Q42 -17 19 11L2 23Z', K)
    flat('M-37 -15Q-31 -42 2 -44L-11 -38L-9 -42L-25 -25L-22 -34Z', L)
    flat('M-38 18L-20 9L-16 13L-5 27L-16 20L-17 25Z', L)
    oval(-7, 19, 5, 5, I)
    oval(-7, 19, 3, 3, raise ? M : R)
    at(0, -9, 0, () => face(blink, raise > 0.68 ? M : R), 0.68)
  })
  const staffY = y + 9 - raise * 14
  const arm = `M-29 ${y + 21} Q-11 ${y + 45} 24 ${staffY + 6}`
  line(arm, I, 16)
  line(arm, K, 10)
  at(24, y + 9 - raise * 14, 0.12 + raise * 0.18 + u * 0.76, () => {
    const stalk = 'M-9 70Q19 -12 -4 -64Q-8 -109 47 -102Q61 -100 67 -83'
    line(stalk, I, 8)
    line(stalk, K, 4)
    leaf(-4, -57, -0.24, 0.72, -1)
    leaf(1, -35, 0.06, 0.51)
    oval(2, 7, 8, 10, I)
    at(67, -85, swing, () => {
      for (let j = -1; j <= 1; j++) {
        line(`M${j * 9} 25L${j * 14} ${60 - 6 * j * j}`, S, 2)
        oval(j * 14, 60 - 6 * j * j, 3, 6, raise ? M : G)
      }
      path(
        'M-40 39Q-19 31 -20 11Q-11 -8 3 -4Q23 -4 26 22L45 37Q37 47 19 41Q-1 55 -17 42Q-27 47 -40 39Z',
        I,
        K,
        4,
      )
      flat(
        'M-36 38Q-10 37 -7 3Q-6 29 -12 38Q3 23 4 5L2 40L12 12Q18 35 34 37L21 30L14 41L6 35L-2 45L-9 36L-21 42Z',
        T,
      )
      if (raise) flare(2, 51, 6 + 9 * abs(sin(0.55 * f)), M)
    })
  })
  if (raise)
    for (let i = 0; i < 11; i++) {
      const z = (f * 0.034 + noise(i)) % 1
      flare((noise(i * 3) - 0.5) * 200, -14 - 154 * z, 6 * sin(PI * z) * raise, M)
    }
  if (dead) starburst(40, -133, (f - 8) / 17, 84, M)
}
// Standalone choreography review. The caller controls travel and projectile position.
export function drawAttackBody(ctx, id, frame) {
  c = ctx
  c.save()
  c.lineCap = c.lineJoin = 'round'
  if (id === 'ember') {
    ember({ a: 'detonate', f: frame, t: (tau * frame) / 44, blink: 0, u: 0, actorOnly: true })
    c.restore()
    return
  }
  const bow = id === 'archer'
  const t = (tau * frame) / (bow ? 40 : 54)
  const render = bow ? archer : horn
  render({ a: bow ? 'shoot' : 'charge', f: frame, t, blink: 0, u: 0, actorOnly: true })
  c.restore()
}

const models = { bat, guard, horn, archer, ember, pod, bell, bud }
// The frame clock is 25 Hz. Skill gates use the same times as the game.
// Split and self-detonation have their own endings. Killed mushrooms never explode.
export function chargeView(f) {
  const zoom = band(f, 0, 12, 43, 53),
    scale = 1 - 0.3 * zoom
  const origin = 202 - 50 * zoom
  return {
    origin,
    scale,
    shadow: origin + scale * (-24 * band(f, 1, 21, 22.5, 26) + 113 * band(f, 22.5, 38, 39, 53)),
  }
}
export function draw(ctx, id, a, f, n, actorOnly = false) {
  c = ctx
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const t = (f / n) * tau,
    dead = a === 'death',
    u = dead ? ramp(f, 4, 14) : 0
  const blink = dead ? ramp(f, 3, 9) : a === 'idle' ? band(f / n, 0.64, 0.69, 0.7, 0.75) : 0
  const speed = a === 'charge',
    weapon = id === 'archer',
    explode = a === 'detonate'
  const scale = speed
    ? chargeView(f).scale
    : weapon
      ? 0.91
      : id === 'bell'
        ? 0.89
        : id === 'bat'
          ? 0.88
          : id === 'bud'
            ? 0.76
            : explode
              ? 1 - 0.13 * ramp(f, 0, 12)
              : 1
  c.translate(speed ? chargeView(f).origin : weapon ? 192 : 202, 235)
  c.scale(scale, scale)
  if (dead) c.translate(-22 * ramp(f, 0, 6), -23 * band(f, 0, 4, 4, 10))
  const fade = dead ? ramp(f, 12, 23) : 0
  if (fade < 1) {
    c.save()
    if (fade > 0) {
      c.beginPath()
      c.moveTo(-260, 30)
      for (let x = -260; x <= 260; x += 5) c.lineTo(x, -300 + 355 * fade + noise(x) * 32)
      c.lineTo(260, 30)
      c.clip()
    }
    if (dead) c.scale(1 + 0.13 * u, 1 - 0.47 * u)
    models[id]({ a, t, f, blink, u, actorOnly })
    c.restore()
  }
  if (dead) {
    if (f === 2) {
      c.globalCompositeOperation = 'source-atop'
      c.fillStyle = I
      c.fillRect(-340, -350, 680, 450)
      c.globalCompositeOperation = 'source-over'
    }
    const tone = { bat: B, guard: G, horn: S, archer: R, ember: R, bud: L, bell: M }[id]
    starburst(-18, -90, (f - 1) / 8, 74, tone)
    for (let j = 0; j < 86; j++) {
      const start = 13 + noise(j) * 9,
        v = (f - start) / (6 + 4 * noise(j + 77))
      if (v < 0 || v >= 1) continue
      at(
        (noise(j + 12) - 0.5) * (id === 'bud' ? 96 : 164) - 35 * v,
        -8 - (22 - start) * 9 - v * 89,
        j + v * 4,
        () => {
          flat('M-6 3L-4 -4L7 -7L3 2Z', j % 5 === 0 ? I : j % 2 ? tone : K)
        },
        (1 - v) * (0.5 + noise(j + 1)),
      )
    }
  }
  c.restore()
}
