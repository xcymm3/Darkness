// The rod pivots around its base. The grip, flower stems and clappers each have
// their own hinge, so the trailing bells can carry momentum after the arm stops.
import { pen, palette, noise, ramp, wave, tau } from './bloom-ink.mjs'
const { ink, ivory, shade, sea, pine, teal, red, wine, mint, ember } = palette
const { PI, sin, cos, abs } = Math

function pose(action, t) {
  const move = action === 'move',
    dead = action === 'death',
    haste = action === 'haste'
  const phase = tau * (t % 1)
  const lift = haste ? wave(t, 0.02, 0.24, 0.72, 1) : 0
  const stroke = (t - 0.24) * tau * 3
  const pulse = lift * (0.35 + 0.65 * abs(sin(stroke)))
  const drift = move ? (1 - cos(phase)) * 0.5 : 0
  const fall = dead ? ramp(t, 0.12, 0.47) : 0
  const hit = dead ? wave(t, 0, 0.14, 0.15, 0.29) : 0
  const tip = dead ? ramp(t, 0.15, 0.5) : 0
  const bob = sin(phase) * (move ? 9 : 4)
  const x = -30 - 18 * hit + 4 * drift - 6 * lift
  const y = -102 + bob - 14 * lift + 40 * fall - 9 * hit
  const rodX = 16 + 4 * drift + 24 * tip
  const rodY = -25 + bob - 19 * lift + 19 * tip
  const tilt = 0.1 + 0.026 * sin(phase) - 0.12 * drift + lift * (0.003 + 0.068 * sin(stroke)) - 1.62 * tip
  const gripX = rodX + 10 * cos(tilt) + 68 * sin(tilt)
  const gripY = rodY + 10 * sin(tilt) - 68 * cos(tilt)
  return {
    phase,
    lift,
    pulse,
    drift,
    fall,
    dead,
    stroke,
    x,
    y,
    rodX,
    rodY,
    tilt,
    gripX,
    gripY,
    swing: 0.125 * sin(phase) + 0.33 * lift * sin(stroke - 0.7) + 0.24 * drift + 0.85 * tip,
    lean: -0.06 + 0.047 * sin(phase) + 0.2 * drift - 0.19 * hit - 0.11 * lift - 0.46 * fall,
    blink: dead ? ramp(t, 0.09, 0.22) : action === 'idle' ? wave(t, 0.62, 0.66, 0.69, 0.74) : 0,
  }
}

function mantle(b, tier, p) {
  const { at, shape, glint } = b
  for (let i = 0; i < 4; i++) {
    const wave = 0.133 * sin(p.phase + i) + 0.11 * p.pulse * sin(p.stroke + i)
    const angle = 0.15 + wave + 0.33 * p.drift + 0.08 * p.lift - 0.17 * p.fall
    at(
      -27 + i * 18,
      17,
      angle,
      () => {
        shape('M-15 -9Q-35 36 -31 63L-20 46L-9 74Q-3 55 16 48L7 32L18 1Z', i % 2 ? sea : pine, ivory, 2.6)
        shape('M-13 16Q-17 40 -24 51L0 33Z', teal)
        if (tier === 1) shape('M-22 35L-11 42L7 23L-9 55Z', i % 2 ? red : ivory)
        if (tier === 2) {
          shape('M-28 57L-14 20L-14 36L9 18L-5 49L-9 67L-15 44Z', ivory)
          glint(-10, 45, 4, red)
        }
      },
      1,
      1 - 0.69 * p.fall,
    )
  }
  shape(
    'M-53 -10L-32 -29Q-25 -50 1 -52L18 -48L34 -20L26 -8L42 21L19 18L-3 43L-11 27L-46 45L-37 20L-61 24Z',
    sea,
    ivory,
  )
  shape('M-38 18L-20 9L-16 13L-5 27L-16 20L-17 25Z', teal)
}

// The hood carries a bud, two open leaves, or a halo of swept petals.
function hood(b, tier, p) {
  const { at, shape, eyes, glint, oval } = b
  const accent = p.lift > 0.3 ? mint : red
  at(0, -9, 0.04 * sin(p.phase) - 0.08 * p.lift + 0.5 * p.fall, () => {
    if (!tier) {
      shape('M-37 -6Q-31 -33 2 -35L-11 -29L-9 -33L-25 -16L-22 -25Z', teal)
    } else if (tier === 1) {
      shape('M-33 -1Q-57 -24 -72 -18Q-49 -42 -24 -28L-47 -48Q-20 -49 -5 -30L-5 -12Z', pine, ivory)
      shape('M-59 -26Q-37 -34 -19 -8L-31 -16L-31 -12Z M-40 -45Q-21 -40 -11 -28L-25 -34Z', teal)
      shape('M-38 -17L-31 -22L-20 -9L-23 -1Z', accent)
    } else {
      shape('M-49 -1Q-38 -35 -11 -43L2 -43Q17 -51 21 -63L27 -39L39 -43L35 -19L25 -7L-5 -1L-22 15Z', pine, ivory)
      shape(
        'M-63 -12Q-22 -31 -27 -57Q-5 -38 -22 -23L-7 -27Q-19 -10 -63 -12M8 -26L20 -53L23 -33L34 -38L29 -22Z',
        ivory,
      )
      shape('M-51 2L-28 -11L-32 2L-23 2L-44 9Z', red)
    }
    shape('M-15 7Q-5 -30 15 -29Q42 -8 19 20L2 32Z', ink, ivory)
    eyes(0, 0, 0.68, p.blink, accent)
    if (tier === 1) {
      glint(-15, -11, 13, ivory, 0.14)
      glint(-15, -11, 6, accent, 0.14)
    } else if (tier === 2) {
      glint(8, -25, 18, ivory)
      glint(8, -25, 9, accent)
    }
  })
  if (tier) shape('M-54 5L-15 15L-12 24L-30 15L-24 23L-49 19Z', tier === 2 ? ivory : wine)
  oval(-7, 19, 6, 6, ivory, ink)
  oval(-7, 19, 3.4, 3.4, accent)
  if (p.lift > 0.02) glint(-7, 19, 12 * p.pulse, mint)
}

function flower(b, tier, p, delay) {
  const { at, shape, glint, oval } = b
  const color = p.lift > 0.13 ? mint : ember
  const pull = p.swing * 0.72 + 0.13 * p.lift * sin(p.stroke - 1.52 + delay)
  at(1, 20, pull, () => {
    for (let i = -1; i <= 1; i++) {
      const y = 39 - i * i * 6
      shape(`M${i * 8} 2L${i * 14} ${y}`, null, shade, 2)
      oval(i * 14, y, 3.3, 6, color, ink, 1.2)
    }
    glint(0, 39, p.pulse * 17, mint)
  })
  shape(
    'M-40 39Q-19 31 -20 11Q-11 -8 3 -4Q23 -4 26 22L45 37Q37 47 19 41Q-1 55 -17 42Q-27 47 -40 39Z',
    ivory,
    ink,
    4,
  )
  shape(
    'M-36 38Q-10 37 -7 3Q-6 29 -12 38Q3 23 4 5L2 40L12 12Q18 35 34 37L21 30L14 41L6 35L-2 45L-9 36L-21 42Z',
    tier === 1 ? wine : sea,
  )
  if (tier === 2) {
    shape('M-30 32L0 11L30 30L4 20Z', teal)
    glint(0, 23, 13, ink)
    glint(0, 23, 8, p.lift > 0.3 ? mint : red)
  }
  if (p.lift > 0.08) {
    for (const dir of [-1, 1]) {
      at(
        0,
        0,
        0,
        () => {
          shape('M43 7Q57 18 53 35M50 -1Q68 13 63 35', null, mint, 1 + p.pulse * 2)
        },
        dir,
        1,
      )
    }
  }
}

function staff(b, tier, p) {
  const { shape, at, oval } = b
  const arm = `M${p.x - 5} ${p.y + 18} Q${p.x + 16} ${p.y + 40 - 13 * p.lift} ${p.gripX} ${p.gripY}`
  for (const [color, w] of [
    [ivory, 16],
    [ink, 10],
  ])
    shape(arm, null, color, w)
  at(p.rodX, p.rodY, p.tilt, () => {
    const stalk = 'M0 0Q28 -80 5 -132Q1 -177 56 -170Q70 -168 76 -151'
    for (const [color, w] of [
      [ivory, 8],
      [ink, 4],
    ])
      shape(stalk, null, color, w)
    if (tier) {
      shape('M6 -136Q-21 -165 5 -180Q29 -193 37 -171', null, ivory, 4)
      if (tier === 2) shape('M22 -146Q21 -111 50 -100', null, ivory, 4)
    }
    for (const dir of [-1, 1]) {
      at(
        6,
        dir < 0 ? -121 : -102,
        -0.1 + 0.1 * sin(p.phase),
        () => {
          shape('M0 0Q-10 -42 47 -36Q34 -29 32 -15Q23 5 0 0Z', sea, ivory, 3)
          shape('M1 -1Q18 -28 43 -34Q22 -24 1 -1', ivory)
        },
        0.64 * dir,
        0.64,
      )
    }
    oval(10, -68, 8, 10, ivory, ink)
    const bells = [
      [[76, -151, 1]],
      [
        [37, -172, 0.76],
        [76, -151, 0.86],
      ],
      [
        [50, -100, 0.58],
        [37, -172, 0.7],
        [76, -151, 0.86],
      ],
    ][tier]
    for (const [i, [x, y, size]] of bells.entries()) {
      const lag = i * 0.7
      const angle = p.swing + p.lift * 0.12 * sin(p.stroke - lag) + 0.076 * sin(p.phase - lag)
      at(x, y, angle, () => flower(b, tier, p, lag), size)
    }
  })
}

function hasteMark(c, b, t, p) {
  const { oval, at, shape, glint } = b
  for (const start of [0.24, 0.48]) {
    const u = (t - start) / 0.51
    if (u <= 0 || u >= 1) continue
    c.save()
    c.globalAlpha *= sin(PI * u)
    const radius = 34 + 117 * ramp(u, 0, 1)
    oval(0, -23, radius, radius * 0.22, '#43f6bc1b', mint, 3)
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + u
      at(radius * cos(a), radius * 0.22 * sin(a) - 23 - 8 * u, 0, () => {
        shape('M-8 1L0 -8L8 1L0 -3Z M-7 -7L0 -16L7 -7L0 -11Z', mint)
      })
    }
    c.restore()
  }
  for (let i = 0; i < 11; i++) {
    const h = (noise(i) + 1.45 * t) % 1
    glint(-112 + 224 * noise(i + 19), -15 - 150 * h, p.lift * 7 * sin(PI * h), mint)
  }
}

export function animate(c, tier, action, t) {
  const p = pose(action, t),
    b = pen(c)
  c.save()
  c.lineCap = c.lineJoin = 'round'
  const draw = () => {
    b.at(p.x, p.y, p.lean, () => {
      mantle(b, tier, p)
      hood(b, tier, p)
    })
    staff(b, tier, p)
  }
  if (p.dead) b.fade(t, draw, mint, 170, -8)
  else {
    if (action === 'haste') hasteMark(c, b, t, p)
    draw()
  }
  c.restore()
}
