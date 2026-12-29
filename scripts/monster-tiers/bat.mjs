// Forearms lead the stroke. Wrists and digits open a little later, then
// tuck against the shoulders for the dive. Each wing is drawn in joint space.
import { Path2D } from '@napi-rs/canvas'
const ink = '#090a0e',
  ivory = '#ffedcb',
  silver = '#c2bb9d',
  teal = '#103b3c',
  mint = '#28605a',
  deep = '#071e24',
  red = '#f51c30',
  ruby = '#8d0c23',
  wine = '#490e21'
const { sin, cos, PI } = Math,
  tau = PI * 2
const noise = (i) => 0.5 + 0.5 * sin(i * 199.433 + sin(i * 313.73) * 18)
function ramp(t, a, b) {
  const s = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return s * s * (3 - 2 * s)
}

function flight(action, t) {
  const dive = action === 'dive',
    dead = action === 'death',
    move = action === 'move'
  const band = (a, b, d, e) => ramp(t, a, b) * (1 - ramp(t, d, e))
  const coil = dive ? band(0, 0.24, 0.28, 0.45) : 0,
    drop = dive ? band(0.28, 0.483, 0.545, 0.94) : 0
  const fold = dive ? band(0.175, 0.345, 0.535, 0.69) : dead ? ramp(t, 0.13, 0.45) : 0
  const impact = dead ? ramp(t, 0.38, 0.51) : 0,
    fall = dead ? ramp(t, 0.14, 0.535) : 0
  const lift = dead ? band(0, 0.115, 0.13, 0.29) : 0
  const flap = tau * (move ? 1 : 2) * t
  const upstroke = dead ? 1 - fall : cos(flap)
  const tilt = move ? 0.14 * sin(flap) : 0.04 * sin(flap)
  return {
    flap,
    fold,
    drop,
    coil,
    impact,
    fall,
    upstroke,
    open: dive ? band(0.325, 0.442, 0.483, 0.555) : 0,
    blink: dead ? ramp(t, 0.1, 0.245) : action === 'idle' ? band(0.675, 0.727, 0.737, 0.787) : 0,
    x: -2 - 16 * coil + 52 * drop - 20 * lift - 15 * fall,
    y:
      -112 -
      (move ? 12 : 6) * sin(flap) * (1 - fall) -
      20 * coil +
      65 * (dive ? band(0.28, 0.483, 0.524, 0.815) : 0) -
      11 * lift +
      78 * fall +
      4 * impact,
    roll: tilt - 0.21 * coil + 0.36 * drop - 0.24 * lift + 0.72 * fall - 0.4 * impact,
  }
}

export function animate(c, tier, action, t) {
  const p = flight(action, t),
    { flap, fold, coil, drop, fall, impact, upstroke } = p
  const dead = action === 'death'
  const crescent = tier === 1,
    eclipse = tier === 2
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  function at(x, y, rot, draw, sx = 1, sy = sx) {
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(sx, sy)
    draw()
    c.restore()
  }
  function path(d, fill, stroke, w = 3) {
    const shape = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(shape)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = w
      c.stroke(shape)
    }
  }
  function wing(far) {
    // The back wing is shorter through perspective, the nearer thumb remains
    // above the other fingers. The narrow wing tip trails an accelerating flap.
    const base = far ? '#82968c' : ivory,
      rib = far ? mint : silver
    const joint = 0.155 + 0.595 * upstroke + (far ? 0.115 : 0)
    const sweep = joint * (1 - fold) + fold * (far ? 1.395 : 0.12) - 0.2 * impact
    const trailing = sin(flap - 0.45)
    const h = 37 + 10 * trailing + 9 * (1 - upstroke)
    const wrist = -48 + 7 * trailing,
      tip = -122 + 8 * trailing
    const elbow = -42 - 6 * trailing,
      finger = h - 11
    at(
      far ? 8 : -10,
      -10,
      far ? -sweep : sweep,
      () => {
        const edge = `M2 8Q-14 -33 ${elbow} -50L${elbow + 5} -36Q-92 -38 ${tip} ${finger}`
        const hem = `Q${tip + 26} ${h - 35} -82 ${h}Q-58 ${h - 38} -45 ${h - 6}Q-27 8 1 21Z`
        path(edge + hem, far ? deep : ink, base, 3.4)
        path(
          `M-10 6Q-27 -16 -39 ${h - 27}L${wrist + 4} -27Q-61 -24 -74 ${h - 18}Q-84 -1 ${tip + 20} ${h - 27}Q-87 -28 ${wrist} -34Z`,
          eclipse ? wine : far ? teal : mint,
        )
        path(`M-4 7Q-25 -37 ${wrist} -33Q-73 -11 -82 ${h}M${wrist} -33Q-46 -9 -45 ${h - 6}`, null, rib, 1.95)
        if (!tier) {
          path(`M${wrist + 8} -34L${wrist - 12} -59L${wrist - 9} -27Z`, base)
          path(`M${wrist} -27Q-71 -15 -76 ${h - 21}L-64 -13Z`, teal)
        } else if (crescent) {
          path(
            `M-6 2 Q-28 -30 ${wrist - 10} -27Q-87 -21 ${tip} ${finger + 8}Q-92 -29 ${wrist + 3} -43Q-25 -41 -6 2Z`,
            base,
          )
          path(`M${wrist + 11} -36 Q-49 -56 -73 -52Q-59 -42 ${wrist - 12} -26Z`, base)
          path(`M-83 -18Q-77 -14 -69 -12L-89 7L-82 -8L-91 -6Z`, red)
          path(`M-28 -19 Q-22 -2 -10 11 L-29 2Z`, red)
        } else {
          path(
            `M-14 -14Q-29 -45 ${wrist} -43L-57 -55L-57 -40L-80 -45L-70 -31Q-96 -25 ${tip} ${finger + 1}Q-93 -5 -64 -22Z`,
            base,
          )
          path(`M-69 -19Q-85 -5 ${tip + 8} ${finger - 11}Q-101 -11 -69 -19M-39 -16L-21 3L-13 -1L-24 -8Z`, red)
          // A dark disc eclipses a blood-red crescent in each membrane.
          at(
            -59,
            -1,
            0.24,
            () => {
              path('M1 -19C-21 -18 -24 9 -4 17Q14 20 17 4Q-5 16 1 -19Z', red)
              path('M7 -17L9 -8L16 -6L9 -4L6 6L4 -3L-2 -6L5 -8Z', base)
            },
            0.94,
            0.94 + 0.08 * trailing,
          )
          path(
            `M-91 ${h - 13}L-82 ${h + 2}L-72 ${h - 16}L-80 ${h - 10}L-81 ${h - 32}L-85 ${h - 11}ZM-51 ${h - 18}L-45 ${h - 3}L-36 ${h - 21}L-46 ${h - 15}Z`,
            base,
          )
        }
      },
      (far ? -0.85 : 1) * (1 - (far ? 0.59 : 0.24) * fold),
      (far ? 0.85 : 1) * (1 - 0.71 * fold),
    )
  }
  function head() {
    const ears =
      tier === 0
        ? 'M-26 -6Q-32 -18 -28 -43L-8 -23L2 -23L23 -40L21 -7'
        : crescent
          ? 'M-26 -6Q-39 -28 -44 -44L-14 -26L-17 -35L1 -22L24 -43L19 -25L27 -29L21 -7'
          : 'M-26 -6Q-26 -22 -39 -36L-16 -31L-17 -43L0 -24L24 -42L22 -31L30 -35L21 -7'
    path(ears + 'Q33 10 14 19L5 26L-4 22L-12 25Q-13 12 -26 -6Z', ink, ivory, 3.2)
    path('M-24 -32L-11 -20L-19 -9ZM17 -29L9 -18L15 -15Z', tier ? ruby : teal)
    if (crescent) {
      path('M-36 -37Q-15 -13 0 -20Q8 -20 18 -29L11 -13L1 -8L-11 -13Q-28 -13 -36 -37Z', ivory)
      path('M3 -21L10 -17L4 -9L0 -14Z', red)
    }
    if (eclipse) {
      path('M-34 -33Q-19 -16 -9 -19L-11 -33L0 -26L5 -45L12 -26L24 -32L17 -16L6 -8L-9 -14Z', ivory, ink, 1.65)
      path('M5 -36L12 -21L5 -12L-2 -22Z', ruby)
      path('M5 -27L8 -21L5 -16L2 -21Z', red)
    }
    at(
      3,
      0,
      0,
      () => {
        path('M-14 -6Q-4 -4 7 3Q-5 12 -14 -6M23 -5Q17 -2 11 4Q21 7 23 -5Z', red)
        path('M-11 -4L3 2L-6 -1M22 -3L14 2L18 1Z', '#ff745a')
      },
      1,
      1 - p.blink * 0.97,
    )
    if (p.open > 0) at(4, 9, 0, () => path('M-11 0Q-7 20 5 21Q15 19 15 0Z', ruby, ink, 1.5), 1, p.open)
    path('M-4 10L1 22L5 13L12 21L15 9Z', ivory)
    if (tier) path('M-7 9L-2 26L0 12M16 10L18 24L21 8', ivory)
  }
  if (action === 'dive' && drop > 0.07) {
    at(p.x, p.y, p.roll, () => {
      for (let j = 0; j < 5; j++) {
        const u = (t * 4 + noise(j)) % 1
        at(
          -40 - u * 34,
          (j - 2) * 10,
          0,
          () => path('M-72 0L0 -2L18 0L-10 1Z', j % 2 ? red : ivory),
          drop * (1 - u * 0.65),
        )
      }
    })
  }
  if (!dead || t < 0.84) {
    c.save()
    if (dead && t > 0.52) {
      c.beginPath()
      c.moveTo(-180, 11)
      for (let x = -180; x <= 180; x += 5) c.lineTo(x, -105 + 120 * ramp(t, 0.52, 0.84) + noise(x) * 15)
      c.lineTo(180, 11)
      c.clip()
    }
    at(p.x, p.y, p.roll, () => {
      wing(true)
      at(-15, 6, 0.16 * sin(flap) - 0.1 * fold, () => {
        path('M12 -28Q-15 -24 -24 -3L-45 3L-29 7L-47 24Q-7 11 0 25L6 14Q26 27 33 -6Z', ink, ivory)
        path('M-9 -10L-32 15L-12 9L1 18L3 -10Z', tier ? wine : teal)
      })
      wing(false)
      at(16, 0, -0.23 * drop + 0.11 * coil - 0.18 * impact, head)
    })
    c.restore()
  }
  if (action === 'dive' || dead) {
    const v = dead ? (t - 0.03) / 0.25 : (t - 0.47) / 0.2
    if (v > 0 && v < 1)
      for (let j = 0; j < 13; j++) {
        const a = j * 2.4,
          d = (1 - (1 - v) ** 3) * (14 + noise(j) * 27)
        at(
          (dead ? 0 : 95) + cos(a) * d,
          (dead ? -113 : -37) + 0.73 * sin(a) * d,
          a,
          () => path('M-16 0L-1 -2L7 0L-1 2Z', j % 3 ? red : ivory),
          1 - v,
        )
      }
  }
  if (dead)
    for (let i = 0; i < 62; i++) {
      const u = (t - 0.545 - noise(i) * 0.213) / (0.16 + 0.075 * noise(i + 73))
      if (u <= 0 || u >= 1) continue
      at(
        -18 + 161 * (noise(i + 2) - 0.55) - 24 * u,
        -6 - (1 - noise(i)) * 59 - u * 78,
        i + u * 4,
        () => {
          path('M-6 2L-4 -3L9 -6L2 1Z', i % 5 === 0 ? ivory : i % 3 ? ink : tier ? ruby : mint)
        },
        (1 - u) * (0.6 + noise(i + 7)),
      )
    }
  c.restore()
}
