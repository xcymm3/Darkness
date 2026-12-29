// Six-legged sentry. The two tripods support the same thorax, shield pivots,
// and hinged tusk at every rank. Detached plates follow separate arcs.
import { Path2D } from '@napi-rs/canvas'
const ink = '#090a0e',
  ivory = '#ffedcb',
  silver = '#c2bb9d',
  teal = '#103b3c',
  mint = '#28605a',
  deep = '#071e24',
  red = '#f51c30',
  wine = '#860d25'
const { PI, sin, cos, max, min } = Math
const tau = 2 * PI
const noise = (i) => 0.5 + 0.5 * sin(i * 51.613 + sin(i * 1.68) * 11)
function ramp(t, a, b) {
  const v = max(0, min(1, (t - a) / (b - a)))
  return v * v * (3 - 2 * v)
}
function joints(action, t) {
  const move = action === 'move',
    idle = action === 'idle',
    hit = action === 'ram',
    dead = action === 'death'
  const band = (a, b, d, e) => ramp(t, a, b) * (1 - ramp(t, d, e))
  const rear = hit ? band(0, 0.285, 0.31, 0.445) : 0
  const drive = hit ? band(0.309, 0.46, 0.537, 0.944) : 0
  const recoil = hit ? band(0.457, 0.53, 0.53, 0.714) : 0
  const kick = dead ? band(0, 0.11, 0.13, 0.36) : 0,
    fall = dead ? ramp(t, 0.15, 0.387) : 0
  const fracture = dead ? ramp(t, 0.247, 0.52) : 0
  const scatter = dead ? max(0, min(1, (t - 0.29) / 0.375)) : 0
  const cycle = t * tau
  const x = -11 - 15 * rear + 27 * drive - 7 * recoil - 8 * kick - 11 * fall
  const y =
    -74 +
    (move ? -5 * sin(cycle) ** 2 : idle ? 2.5 * sin(cycle) : 0) +
    12 * rear -
    7 * drive +
    4 * recoil -
    10 * kick +
    31 * fall
  const rock =
    (move ? 0.042 * sin(cycle * 2) : idle ? 0.019 * sin(cycle) : 0) +
    0.098 * rear -
    0.134 * drive +
    0.066 * recoil +
    0.097 * kick
  return {
    x,
    y,
    rock,
    rear,
    drive,
    fall,
    fracture,
    kick,
    recoil,
    scatter,
    cycle,
    blink: dead ? ramp(t, 0.03, 0.18) : idle ? band(0.548, 0.629, 0.648, 0.691) : 0,
    pitch: 0.23 * rear - 0.384 * drive + 0.143 * recoil + 0.216 * fall,
    feet: [0, 1, 2, 3, 4, 5].map((i) => {
      const far = i < 3,
        index = i % 3,
        sign = i % 2 ? 1 : -1
      const phase = move ? cycle : 0
      const swing = max(0, -sign * sin(phase))
      const plant = hit ? band(0.3 + index * 0.019, 0.55 + index * 0.02, 0.57, 0.97) : 0
      const footX =
        -111 + index * 64 + (far ? 26 : 0) + sign * (10 * cos(phase) - 7) + 25 * plant + (index - 1) * 4 * fall
      const footY = -(18 * swing + 8 * kick)
      const hip = x - 51 + index * 41 + (far ? 13 : 0)
      return {
        far,
        footX,
        footY,
        hip,
        kneeX: (hip + footX) / 2 + (index - 1) * 14 - 5,
        kneeY: y + 14 + 8 * fall - 12 * swing,
      }
    }),
  }
}

export function animate(c, tier, action, t) {
  const p = joints(action, t)
  const { x, y, rock, fall, fracture, rear, drive, kick, recoil, scatter, cycle } = p
  const dead = action === 'death',
    iron = tier === 1,
    thorn = tier === 2
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  function at(x, y, angle, paint, sx = 1, sy = sx) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(sx, sy)
    paint()
    c.restore()
  }
  function path(d, fill, stroke, w = 3) {
    const q = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(q)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = w
      c.stroke(q)
    }
  }
  function rivet(x, y, r, fill, edge) {
    c.beginPath()
    c.ellipse(x, y, r, r, 0, 0, tau)
    c.fillStyle = fill
    c.fill()
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = 1.4
      c.stroke()
    }
  }
  function leg({ far, footX, footY, hip, kneeX, kneeY }) {
    const rim = far ? '#78938a' : ivory
    const d = `M${hip} ${y + 2}L${kneeX} ${kneeY}L${footX} ${footY - 9}`
    path(d, null, rim, 21)
    path(d, null, far ? deep : ink, 16)
    // The knee cap aims along the moving shin.
    at(kneeX, kneeY, Math.atan2(footY - 9 - kneeY, footX - kneeX) - PI / 2, () => {
      path('M-8 -7L9 -8L8 8L0 18L-11 7Z', far ? deep : teal, rim, 2)
      path('M-5 -5L6 -5L4 -1L-1 8Z', far ? teal : tier ? ivory : mint)
    })
    at(footX, footY, -0.02 * footY, () => {
      path('M-11 -11Q-4 -20 9 -12L14 -2L-13 -2Z', ink, rim, 2)
      for (let j = 2; j >= 0; j--)
        at(6 * j - 6, 0, 0, () =>
          path('M-5 -2Q-6 -12 2 -10Q8 -9 8 0Q4 -3 -5 -2Z', far ? '#82968c' : ivory, ink, 1.75),
        )
    })
  }
  function shell(side) {
    if (!tier) {
      for (let i = -1; i <= 1; i++)
        at(0, 9, i * 0.63, () => {
          path('M-11 -46L1 -81L12 -45Z', teal, ivory)
          path('M1 -78L1 -53L6 -59Z', mint)
        })
      path('M-42 31Q-57 -34 -9 -60Q26 -75 42 -27L50 25Q-9 12 -42 31Z', deep, ivory, 4)
      path('M-34 16Q-44 -28 -9 -51Q20 -61 31 -26L39 13Q-3 4 -34 16Z', teal, silver, 1.8)
      path('M4 -58Q28 -54 31 -26L21 -38L22 -32Z M-24 -5Q-24 -33 5 -45L-11 -21L-5 -25Z', mint)
      path('M7 -10L17 -24L12 -11L18 -15L11 -3Z', ink)
      path('M-38 22Q-3 8 44 18M-14 -57Q3 -27 -3 12', null, ivory, 6)
      for (const [x, y] of [
        [-30, 19],
        [-9, -42],
        [-2, -14],
        [-3, 12],
        [30, 15],
      ])
        rivet(x, y, 2, ink)
    }
    if (iron) {
      // The caps are riveted together along a stepped central spine.
      path(
        'M-46 27L-39 -35L-25 -58L-27 -73L-9 -65L8 -76L17 -61L34 -55L44 -6L50 24L7 14L-11 16Z',
        deep,
        ivory,
        4,
      )
      path('M-38 14L-32 -28L-20 -51L5 -61L26 -49L34 6L6 -3Z', teal, silver, 2)
      path('M-23 -41L-5 -52L-19 -19L-15 -23L-24 1Z M10 -53L24 -42L25 -29Z', mint)
      path('M-40 -14L-31 -32L-7 -42L26 -33L43 -14L42 -3L11 -19L-8 -21L-42 2Z', ivory, ink, 2)
      path('M-38 -11L-27 -27L-9 -33L25 -25L38 -12L-4 -28Z', silver)
      path('M-41 14L-7 4L40 9L46 21L-5 13L-41 25Z', ivory)
      path('M-20 -57L-5 -65L3 -54L-1 -25L3 9L-12 23L-19 10L-14 -27Z', silver, ink, 2)
      path('M-12 -42L-7 -54L-6 -22L-11 2Z', deep)
      for (const [x, y] of [
        [-11, -56],
        [-9, -25],
        [-11, 11],
        [29, 13],
        [-32, 17],
      ])
        rivet(x, y, 3, ink, ivory)
    }
    if (thorn) {
      // Slits follow the same shell hinge, even as the plates fly apart.
      path(
        'M-45 24L-42 -8L-55 -28L-48 -26L-61 -52L-32 -42L-40 -71L-11 -57L-12 -82L14 -60L31 -73L29 -38L45 -24L49 20L6 9L-11 23Z',
        deep,
        ivory,
        3.8,
      )
      path(
        'M-50 -43L-25 -33L-32 -62L0 -38L-7 -70L20 -41L23 -52L28 -31L38 -21L43 11L6 1L-9 15L-34 13L-30 -17Z',
        teal,
      )
      path('M-48 -42L-27 -36L-15 -16L-29 -24Z M-25 -55L-12 -47L-5 -20Z M-4 -61L15 -43L12 -30Z', mint)
      path('M-43 -24L-12 -8L-1 -39L12 -16L31 -27L20 -1L-11 13L-32 1Z', ink, silver, 2)
      path('M-33 -14L-13 -3L-3 -25L-4 2L-13 9L-24 -1Z M5 -22L11 -10L25 -21L16 -3L2 3Z', red)
      path('M-41 8L-11 19L10 6L45 13L42 23L11 15L-12 32L-42 18Z', ivory, ink, 2)
      path('M-43 12L-13 23L10 10L-12 28Z', silver)
      if (side < 0) path('M-32 -8L-50 0L-39 4L-52 18L-31 14Z', ivory, ink, 2)
    }
  }
  function helmet() {
    path('M-46 24Q-52 -17 -9 -43Q36 -57 45 1L28 29L11 33L4 27L-17 37Z', deep, ivory, 4)
    path('M-35 14Q-20 -25 9 -31Q30 -31 41 0Q20 24 -2 30Z', ink, silver, 2)
    if (!tier) path('M-27 -4Q1 -31 35 -16L28 -27L21 -42L12 -34L-6 -57L-7 -34L-30 -43L-21 -24Z', ivory)
    else if (iron) {
      path('M-43 2L-32 -29L0 -52L28 -37L38 -14L19 -22L-7 -15L-20 -6L-18 12Z', silver, ink, 2)
      path('M-38 -1L-31 -23L-2 -42L24 -30L30 -22L15 -25L-23 -12Z', ivory)
      path('M-29 4L-19 -24L-6 -32L-1 -20L-12 -15L-16 15L-14 26L-29 18Z', teal, ivory, 2)
      rivet(-20, 0, 4, ink, silver)
    } else {
      path(
        'M-46 -11L-28 -19L-39 -45L-14 -36L-13 -63L6 -40L26 -51L22 -31L41 -16L21 -19L-5 -10L-29 3Z',
        ivory,
        ink,
        2,
      )
      path('M-28 -36L-10 -24L-10 -49L4 -34L16 -40L9 -26L-9 -19Z', wine)
      path('M-11 -38L-3 -29L-11 -22L-16 -29Z', red)
      path('M-34 -13L-24 -6L-23 16L-10 29L-33 20L-42 2Z', teal, ivory, 2)
    }
    at(9, 0, -0.48, () => path('M-17 -10Q5 -5 17 4Q-7 17 -17 -10Z', red), 1, 1 - p.blink * 0.97)
    at(3, 21, 0.11 * rear - 0.124 * drive + 0.13 * fall, () => {
      path('M4 -3Q48 -6 57 -66Q79 -4 19 11L-1 8Z', ivory, ink)
      path('M17 5Q49 -3 60 -38Q61 -3 17 5Z', silver)
      if (tier) path('M4 1Q24 1 38 -34Q43 -3 19 5L10 7Z', ivory, ink, 2)
      if (thorn) path('M10 7L23 0L45 0L35 9L15 14Z', red, ink, 2)
    })
    path('M-18 19Q1 31 6 29L1 37L-21 32Z', teal, silver)
  }
  if (!dead || t < 0.846) {
    c.save()
    if (dead && t > 0.46) {
      c.beginPath()
      c.moveTo(-192, 18)
      for (let i = -192; i <= 192; i += 4) c.lineTo(i, -165 + 188 * ramp(t, 0.46, 0.846) + 19 * noise(i))
      c.lineTo(192, 18)
      c.clip()
    }
    for (const f of p.feet) if (f.far) leg(f)
    at(x, y, rock, () => path('M-80 3Q-66 -49 -18 -45Q22 -45 70 -11L37 27Q-16 37 -67 24Z', ink, ivory))
    for (const f of p.feet) if (!f.far) leg(f)
    at(x, y, rock, () => {
      for (const side of [-1, 1]) {
        const offset = side * (34 + 30 * fracture)
        const lift = -scatter * scatter * 6 - 51 * sin(PI * scatter)
        const wobble = action === 'move' ? side * 0.052 * sin(2 * cycle) : 0
        at(
          offset,
          -8 + lift + 3 * side * rear,
          side * (0.045 * rear + 0.045 * drive + 1.16 * fracture) + wobble,
          () => shell(side),
        )
      }
    })
    at(x + 68 + 6 * drive, y + 15 - 12 * fall - 3 * recoil, p.pitch, helmet)
    c.restore()
  }
  function burst(cx, cy, u) {
    if (u < 0 || u >= 1) return
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        d = (1 - (1 - u) ** 3) * (13 + noise(i) * 26)
      at(cx + cos(a) * d, cy + sin(a) * d, a, () => path('M-12 0L-2 -2L6 0L0 2Z', i % 3 ? ivory : red), 1 - u)
    }
  }
  if (action === 'ram') burst(138, -100, (t - 0.427) / 0.21)
  if (dead) {
    burst(0, -57, (t - 0.022) / 0.26)
    for (let i = 0; i < 97; i++) {
      const u = (t - 0.492 - noise(i) * 0.28) / (0.124 + 0.1 * noise(i + 33))
      if (u <= 0 || u >= 1) continue
      at(
        245 * (noise(i + 11) - 0.5) - 24 * u,
        -12 - (1 - noise(i)) * 63 - u * 72,
        i + u * 5,
        () => {
          path('M-7 3L-3 -5L8 -6L3 4Z', i % 4 ? (i % 3 ? ink : thorn ? wine : mint) : ivory)
        },
        (1 - u) * (0.5 + noise(i + 81)),
      )
    }
  }
  c.restore()
}
