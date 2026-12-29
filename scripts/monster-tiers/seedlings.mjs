// The seed coat and its children share the same leaf, berry and seedling drawings.
// All measurements are local to the root of the plant, with ground at y = 0.
const ink = '#090a0e',
  bone = '#ffedcb',
  grey = '#b5b99e',
  shade = '#0c272b',
  teal = '#103f40',
  sage = '#31706a'
const red = '#fa1d31',
  wine = '#880e28',
  peach = '#ff9477'
const { PI, sin, cos, max, min, abs } = Math
const tau = PI * 2
const clamp = (t) => max(0, min(t, 1))
function ramp(t, l, h) {
  const s = clamp((t - l) / (h - l))
  return s * s * (3 - 2 * s)
}
const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))
const hash = (i) => {
  const f = sin(47 * i + 1.6) * 9371
  return f - Math.floor(f)
}

function brush(g) {
  function path(d, fill = ink, line = null, w = 2.6) {
    const p = new Path2D(d)
    if (fill) {
      g.fillStyle = fill
      g.fill(p)
    }
    if (line) {
      g.strokeStyle = line
      g.lineWidth = w
      g.stroke(p)
    }
  }
  function at(x, y, r, draw, sx = 1, sy = sx) {
    if (sx * sy === 0) return
    g.save()
    g.translate(x, y)
    g.rotate(r)
    g.scale(sx, sy)
    draw()
    g.restore()
  }
  function dot(x, y, rx, ry, fill, stroke, w = 2) {
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, tau)
    g.fillStyle = fill
    g.fill()
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = w
      g.stroke()
    }
  }
  return { g, path, at, dot }
}
function eyes({ path, at }, blink) {
  at(
    0,
    0,
    0,
    () => {
      path('M-20 -10Q-8 -9 5 2Q-13 13 -20 -10M26 -9Q16 -6 10 2Q25 8 26 -9Z', red)
      path('M-17 -7L2 2L-10 -1M24 -7L13 1L21 -2Z', peach)
    },
    1,
    1 - 0.945 * blink,
  )
}
function gem({ path }, tier) {
  path('M0 -11Q16 4 0 10Q-16 4 0 -11Z', tier === 2 ? red : wine, bone, 1.8)
  path('M0 -8Q-2 0 1 6Q-8 1 0 -8Z', tier === 2 ? bone : red)
}
function foliage({ path }, tier) {
  if (!tier) {
    path('M0 0C-5 -29 19 -40 49 -38C30 -30 48 1 0 0Z', teal, bone)
    path('M3 -3Q5 -28 36 -34L18 -23L29 -25Z', sage)
  } else if (tier === 1) {
    path('M0 0Q-9 -30 15 -41L13 -30Q33 -44 50 -36L37 -23L45 -22Q30 -1 0 0Z', teal, bone)
    path('M8 -10L25 -32L21 -22L39 -32L20 -9Z', sage)
    path('M18 -6Q32 -19 44 -22Q33 -11 18 -6Z', red)
  } else {
    path('M0 1Q-12 -35 16 -41Q27 -43 28 -34Q30 -43 51 -38Q39 -32 38 -20Q32 0 0 1Z', bone, ink, 2.2)
    path('M4 -3Q-3 -32 17 -37L24 -28Q37 -40 44 -36Q35 -31 28 -16Z', wine)
    path('M8 -9Q0 -28 17 -37L13 -23L21 -25L18 -18L35 -29Q22 -6 8 -9', red)
  }
  path('M-2 0Q17 -25 43 -34Q23 -20 0 3Z', tier === 2 ? ink : bone)
}
function grit(b, x, y, t, radius, broken = false) {
  if (t < 0 || t >= 1) return
  for (let j = 0; j < (broken ? 32 : 10); j++) {
    const a = hash(j + 6),
      speed = radius * (0.38 + 0.62 * hash(j + 15))
    const dx = (j % 2 === 0 ? 1 : -1) * speed * (0.13 + 0.87 * t)
    const dy = -speed * (0.2 + a * 0.6) * sin(t * PI)
    b.at(
      x + dx,
      y + dy,
      broken ? 5 * t + 7 * a : dx * 0.006,
      () => {
        b.path('M-8 0L1 -3L7 0L0 2Z', j % 5 === 0 ? bone : broken && j % 4 === 1 ? red : j % 3 ? sage : grey)
      },
      (1 - t) * (0.55 + a),
    )
  }
}
function budFoot(b, far) {
  b.path('M-16 0Q-18 -16 -7 -17Q11 -22 16 -5L19 1Q-9 4 -16 0Z', ink, far ? grey : bone, 2.5)
  for (let i = 0; i < 3; i++)
    b.at(7 * i - 4, -i * 0.7, 0, () =>
      b.path('M-4 1Q-2 -16 5 -6L7 2Q3 -1 -4 1Z', far ? '#839a87' : bone, ink, 1.4),
    )
}
function down({ g }, t) {
  if (t <= 0) return
  const y = -205 + 235 * t
  g.beginPath()
  g.moveTo(-180, 36)
  for (let i = -180; i <= 180; i += 5) g.lineTo(i, y + 18 * hash(i + 15))
  g.lineTo(180, 36)
  g.clip()
}
function ashes(b, t) {
  for (let j = 0; j < 73; j++) {
    const start = 0.34 + 0.36 * hash(j)
    const u = (t - start) / (0.19 + 0.099 * hash(2 * j + 70))
    if (u < 0 || u >= 1) continue
    b.at(
      -19 + (hash(j + 117) - 0.5) * 128 - u * (9 + hash(j + 122) * 46),
      -8 - (0.7 - start) * 205 - u * (51 + hash(j + 53) * 64),
      tau * hash(j + 5) + u * 5,
      () => {
        b.path('M-5 -1L1 -6L7 -5L1 3Z', j % 8 === 0 ? red : j % 5 === 0 ? bone : j % 3 ? ink : sage)
      },
      (0.6 + hash(j + 15)) * (1 - u),
    )
  }
}

// Flexible stem: separate root, tip, and petal pivots. The weight on the tip
// lags behind the hips on landing; the feet stay down during the compression.
function seedling(b, tier, pose) {
  const { path, at } = b
  const { phase, lift, press, blink, tip, lean, fold, run, fall } = pose
  const sw = sin(phase),
    dir = run ? sin(phase) : 0
  for (const far of [true, false]) {
    const s = far ? -1 : 1
    at(
      s * (23 + press * 7 + 8 * dir) - 9 * lift,
      -lift * 9 - 2,
      s * (lift * 0.54 + fall * 0.39),
      () => budFoot(b, far),
      0.99,
    )
  }
  at(
    lean,
    -54 - 3 * sw + 13 * press - 5 * lift + 26 * fall,
    0.045 * sw - 0.095 * press + 0.16 * lift + 0.64 * fall,
    () => {
      const x = -14 + tip * 12 - 13 * lift,
        y = -80 + 8 * press + 19 * fold + 23 * fall
      const stem = `M-1 -26Q${x - 12 - 12 * sw} ${y + 21} ${x} ${y}`
      path(stem, null, bone, 8)
      path(stem, null, sage, 4.5)
      at(x, y, -0.29 + tip * 0.3 + 0.77 * fold, () => foliage(b, tier), 1.14)
      at(x, y, -0.54 - tip * 0.25 - 0.54 * fold, () => foliage(b, tier), -0.91, 0.91)
      if (tier) at(x, y - 0.5, tip * 0.26, () => gem(b, tier), tier === 2 ? 1.23 : 1)
      path(
        'M-43 -26L-56 -39L-31 -34L-40 -49L-16 -40L-11 -51L-1 -42L28 -49L21 -40L43 -40L36 -30L56 -16L49 -13L60 12L52 12L56 29L43 25Q18 56 -17 41L-40 49L-38 38L-55 32L-49 23L-65 18L-56 7L-69 -6L-53 -9L-64 -23Z',
        ink,
        bone,
        3.2,
      )
      path('M-53 -15L-24 -28L-31 -21L-10 -32L-23 -35L-37 -34L-30 -30Z', teal)
      path('M-55 -9L-34 -18L-42 -23L-10 -32L-18 -19L-36 -12L-28 -13L-43 0Z', teal)
      path('M-30 39L-36 18L-23 23L-12 18L-6 29L14 22L27 27L42 19L29 34L13 31L12 38L-14 35Z', shade)
      if (tier) {
        path(
          'M-52 1L-33 -16L-32 -11L-3 -29L-12 -18L22 -36L43 -23L18 -27L-7 -13L-2 -20L-34 4L-31 -5Z',
          tier === 1 ? sage : bone,
        )
        path(
          'M-54 10L-31 4L-37 11L-13 4L-6 16L10 15L-5 28L-23 18L-46 23L-40 18Z',
          tier === 1 ? teal : wine,
          bone,
          2.3,
        )
        path('M-35 15L-14 7L-18 13L-6 20L-24 15Z', red)
      }
      if (tier === 2) {
        path('M-6 -12L6 -30L14 -26L20 -32L25 -23L37 -20L28 -15L15 -18L8 -12L7 -20Z', red)
        path('M-43 25Q-15 24 -7 37L6 27L22 36L35 26L52 27L47 15L27 21L10 18L-8 24L-24 18Z', bone)
      }
      at(17, -4, -0.03, () => eyes(b, blink), 1.18)
    },
    1 + 0.09 * press - 0.026 * lift,
    1 - 0.17 * press + 0.05 * lift - 0.43 * fall,
  )
}
function sprig(b, tier, action, t) {
  const run = action === 'move',
    dead = action === 'death',
    hatch = action === 'emerge',
    bump = action === 'contact'
  const phase = t * tau,
    jump = run ? max(0, sin(phase)) ** 1.5 : 0
  const launch = hatch ? ramp(t, 0.13, 0.4) : 1
  const impact = bump ? pulse(t, 0.1, 0.38, 0.42, 0.93) : 0
  const hop = hatch ? sin(PI * clamp((t - 0.16) / 0.55)) : 0
  const fall = dead ? ramp(t, 0.16, 0.43) : 0
  const squash = run ? max(0, -sin(phase)) * 0.65 : hatch ? pulse(t, 0.58, 0.74, 0.79, 1) : impact
  const x = dead ? -24 * ramp(t, 0, 0.25) : 0
  const y = dead ? -24 * pulse(t, 0.02, 0.14, 0.15, 0.32) : -38 * jump - 36 * hop
  const shake = dead ? 5 * sin(t * 55) * pulse(t, 0, 0.08, 0.13, 0.25) : 0
  if (dead && t >= 0.77) {
    ashes(b, t)
    return
  }
  if (hatch && t < 0.74) {
    const open = ramp(t, 0.12, 0.55)
    for (const s of [-1, 1])
      b.at(
        46 * s * open,
        -7 - 26 * sin(open * PI),
        open * 1.6 * s,
        () => {
          b.path('M0 0Q-62 -5 -56 -57L-39 -41L-31 -64L-11 -40L0 -54Z', teal, bone, 3)
          b.path('M-47 -40Q-35 -12 0 -5L-26 -19Z', sage)
        },
        s * (1 - ramp(t, 0.39, 0.74)),
        1 - ramp(t, 0.39, 0.74),
      )
    grit(b, 0, -28, (t - 0.12) / 0.46, 83, true)
  }
  b.at(
    x + shake,
    y,
    0,
    () => {
      if (dead) down(b, ramp(t, 0.32, 0.75))
      seedling(b, tier, {
        phase,
        lift: jump,
        press: squash,
        blink: dead ? ramp(t, 0.14, 0.24) : hatch ? 1 - ramp(t, 0.26, 0.53) : pulse(t, 0.64, 0.68, 0.69, 0.75),
        tip: 0.5 * sin(phase - 0.28) + (run || hatch ? 0.95 * sin(phase * 2) : 0),
        lean: impact * 10,
        fold: hop * 0.76,
        run,
        fall,
      })
    },
    launch,
  )
  if (run) grit(b, -14 - 44 * (t - 0.5), 0, (t - 0.48) / 0.47, 40)
  if (hatch) grit(b, 0, 0, (t - 0.69) / 0.3, 55)
  if (bump) grit(b, 25, 0, (t - 0.38) / 0.43, 33)
  if (dead) {
    grit(b, 2, -64, (t - 0.03) / 0.29, 85, true)
    ashes(b, t)
  }
}
export function bud(g, tier, action, t) {
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  sprig(brush(g), tier, action, t)
  g.restore()
}

// Two faces remain visible on the outside of the husk. The number of bright
// seeds set in the seam predicts the brood, before they are released.
function kernel(b, tier, blink, split) {
  const { path, at, dot } = b
  if (tier) {
    path(
      'M-44 -9Q-46 -32 -39 -50L-20 -41L-17 -54L5 -44L21 -53L25 -38L45 -40L40 -14',
      tier === 1 ? teal : bone,
      bone,
    )
    if (tier === 2) path('M-39 -43L-17 -24L-12 -44L-3 -35L17 -45L19 -33L39 -35L22 -19L-28 -6Z', wine)
  }
  dot(0, 0, 44, 45, teal, bone, 3.5)
  dot(5, 1, 37, 38, ink, grey, 2.2)
  path('M-30 -5Q-22 -30 1 -32L-14 -24L-7 -24L-26 -11Z', teal)
  if (tier) {
    path(
      'M-36 -15L-26 -26L-7 -25L-12 -30L4 -28L19 -33L28 -21L34 -20L25 -18L23 -23L7 -16L-2 -19L-27 -16L-20 -21Z',
      tier === 1 ? sage : bone,
    )
    if (tier === 2) path('M9 -26L14 -34L16 -26L23 -24L15 -21L12 -13L8 -20L1 -21Z', red)
  }
  at(6, -3, 0.03, () => eyes(b, blink), 1.03)
  path('M-48 -2Q-29 29 36 18Q4 55 -29 36Z', tier === 2 ? wine : teal, bone, 3)
  path('M-38 13L21 26L-21 28Z', tier === 2 ? red : sage)
  if (split) path('M-8 -45L0 -34L-4 -28L10 -16L5 -29L9 -32Z', bone)
}
function husk(b, tier, t, action, strideWeight) {
  const { path, at } = b,
    crawl = action === 'move',
    split = action === 'split'
  const phase = tau * t,
    w = sin(phase),
    wag = cos(phase)
  const bump = action === 'contact' ? pulse(t, 0, 0.36, 0.39, 0.86) : 0
  const strain = split ? pulse(t, 0.01, 0.16, 0.17, 0.32) : 0
  const open = split ? ramp(t, 0.17, 0.37) : 0
  const step = crawl ? sin(phase * 2) : 0
  const y = -64 + 3 * w + 9 * bump + 13 * strain + step * 2.8
  const dx = (split ? sin(phase * 11) * strain * 3 : 0) + (crawl ? 6 * w : 0)
  if (open < 1) {
    at(
      dx,
      y,
      0,
      () => {
        at(-4, 0, -0.03 * wag - open * 0.68, () => {
          path('M-3 4Q-59 -99 15 -89Q43 -81 30 -108Q55 -73 18 -74Q-34 -72 4 1Z', teal, bone)
          at(-15, -76, 0.22 * wag + open * 0.86, () => foliage(b, tier), -1.24, 1.24)
          if (tier) at(-16, -76, -1.86 - 0.19 * w, () => foliage(b, tier), 0.73)
          if (tier === 2) at(-15, -76, 0.2 * w, () => gem(b, tier), 1.3)
        })
        const curl = `M-35 31Q-117 ${25 - 16 * w} -98 ${-20 - 7 * wag}Q-88 ${-42 - 7 * wag} -82 ${-26 - 7 * wag}Q-80 ${-13 - 7 * wag} -92 ${-21 - 7 * wag}`
        path(curl, null, grey, 4)
        path('M-81 -15Q-89 29 -58 47Q0 89 74 17L77 -22Q-8 16 -81 -15Z', shade, bone, 3)
      },
      1 + 0.035 * w + 0.05 * strain,
      1 - open * 0.86,
    )
    // Each half has its own weight and follows the root a half-beat apart.
    for (const s of [-1, 1]) {
      const lag = phase - 0.5 * s
      const x = dx * 0.33 + s * (36 + open * 41 + (crawl ? 6.3 * w + 1.7 * wag : 1.7 * wag)) + 6 * bump
      const cy = y - 21 + s * (-10 + 3.2 * sin(lag) + (crawl ? 4.8 * w : 0)) + open * 27
      at(
        x,
        cy,
        -0.09 * s + 0.11 * bump + open * s * 0.98 + 0.045 * sin(lag),
        () =>
          kernel(
            b,
            tier,
            max(strain, pulse(t, 0.59 + 0.06 * s, 0.62 + 0.06 * s, 0.63 + 0.06 * s, 0.69 + 0.06 * s)),
            open,
          ),
        1 - open * 0.86,
      )
    }
    for (let i = 0; i < 5; i++) {
      const toe = (i - 2) * 25,
        ang = phase - i * 1.2,
        rise = crawl ? max(0, sin(ang)) * strideWeight : 0
      at(toe + (crawl ? 8 * cos(ang) * strideWeight : 0), -4 - 7 * rise, 0.22 * rise, () => {
        path('M-7 -16Q-18 -7 -11 -2L10 0L4 -19Z', ink, grey, 2.2)
      })
    }
    at(
      dx * 0.45,
      -4,
      0,
      () => {
        path('M-83 -61Q-48 -28 -8 -42L3 -34L30 -47L54 -45L81 -65Q74 -10 24 -4Q-38 11 -71 -22Z', teal, bone, 3.3)
        path(
          'M-77 -51Q-42 -28 -10 -38L1 -30L55 -42L73 -54Q56 -12 10 -16L21 -20L-16 -10L-7 -15Q-56 -6 -77 -51Z',
          shade,
        )
        path('M-65 -28Q-43 -9 13 -11Q-46 3 -65 -28Z', sage)
        if (tier)
          for (const s of [-1, 1])
            at(
              s * 59,
              -27,
              0.24 * wag,
              () => {
                path('M-16 11L10 0L26 -38L29 -7L18 -10L15 2Z', tier === 1 ? teal : wine, bone)
                path('M7 4L22 -21L16 1Z', tier === 1 ? sage : red)
              },
              s,
              1,
            )
        for (let j = 0; j < tier + 2; j++) {
          const i = j - (tier + 1) / 2
          at(i * 21, -26 - 2.7 * i * i + 0.6 * sin(phase + i), i * 0.14, () => gem(b, tier), 1 + 0.13 * strain)
        }
      },
      1 + 0.05 * w,
      1 - 0.14 * bump - 0.12 * strain - 0.95 * open,
    )
  }
}
export function pod(g, tier, action, t, strideWeight = 1) {
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  const b = brush(g)
  husk(b, tier, t, action, strideWeight)
  if (action === 'split') {
    const pulseT = (t - 0.17) / 0.41
    grit(b, 0, -58, pulseT, 148, true)
    // Flying shell halves have a different, shorter arc than the children.
    for (const s of [-1, 1])
      if (pulseT >= 0 && pulseT < 1) {
        const q = pulseT
        b.at(
          s * (36 + 106 * q),
          -26 - 35 * sin(PI * q),
          s * 3.1 * q,
          () => {
            b.path('M-37 17Q23 41 46 -37L24 -24L16 -29L9 -14L-30 -16L-21 -5Z', teal, bone)
            b.path('M-20 12L33 -16Q22 8 -20 12Z', sage)
          },
          s * (1 - q),
          1 - q,
        )
      }
    const n = tier + 2
    for (let i = 0; i < n; i++) {
      const z = i - (n - 1) * 0.5
      const q = clamp((t - 0.226 - 0.038 * (i % 2) - 0.018 * (n - 1 - abs(z))) / 0.45)
      if (!q) continue
      const x = z * (24 + 55 * (1 - (1 - q) ** 2))
      const hop = (86 + 31 * (1.7 - abs(z))) * sin(PI * q)
      const lift = -hop - 44 * (1 - q)
      const scale = 0.459 * ramp(q, 0, 0.29)
      const land = clamp((t - 0.677 - 0.038 * (i % 2) - 0.018 * (n - 1 - abs(z))) / 0.26)
      b.at(
        x,
        lift,
        -z * 0.56 * (1 - q),
        () => {
          seedling(b, tier, {
            phase: t * tau + i,
            lift: hop / 148,
            press: sin(land * PI),
            blink: 1 - ramp(q, 0.25, 0.69),
            tip: sin(5 * t + i),
            lean: 0,
            fold: (1 - q) * 0.76,
            run: false,
            fall: 0,
          })
        },
        scale * (z < 0 ? -1 : 1),
        scale,
      )
      if (land > 0) grit(b, x, 0, land, 26)
    }
  }
  g.restore()
}
