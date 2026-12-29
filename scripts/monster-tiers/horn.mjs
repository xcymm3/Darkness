import { draw } from '../../src/game/moonMobs.js'
import { ease, pulse, strokes } from './charge-motion.mjs'

const ink = '#090a0e'
const ivory = '#ffedcb'
const pine = '#103b3c'
const teal = '#28605a'
const ruby = '#f51c30'

function crest(ctx, tier, nod = 0) {
  function brow() {
    ctx.save()
    ctx.translate(43, -85)
    ctx.rotate(nod)
    ctx.translate(-43, 85)
  }
  function shape(d, color, outline, width = 3) {
    const path = new Path2D(d)
    if (color) {
      ctx.fillStyle = color
      ctx.fill(path)
    }
    if (outline) {
      ctx.lineWidth = width
      ctx.strokeStyle = outline
      ctx.stroke(path)
    }
  }

  // Back blades join the original rump at (-86, -86). The face plate
  // ends at the snout so the red eye and both tusks stay in the idle pose.
  function plate(x, y, part = 1) {
    const alpha = nod * part
    return `L${43 + (x - 43) * Math.cos(alpha) - (y + 85) * Math.sin(alpha)} ${-85 + (x - 43) * Math.sin(alpha) + (y + 85) * Math.cos(alpha)}`
  }
  const contour =
    tier === 1
      ? 'M-86.5 -86Q-82 -110 -61 -123L-89 -139Q-64 -141 -42 -135L-64 -157Q-30 -153 -10 -143L-28 -172L13 -150L9 -168Q31 -156 51 -134L58 -151' +
        plate(79, -116, 0.6) +
        plate(95, -105) +
        plate(113, -89) +
        plate(111, -80)
      : 'M-86.5 -86Q-82 -109 -66 -120Q-69 -144 -99 -154Q-66 -159 -39 -147Q-52 -162 -69 -171Q-24 -171 -5 -155L-14 -181Q11 -172 31 -151L30 -164Q62 -149 70 -116' +
        plate(86, -105, 0.7) +
        plate(113, -89) +
        plate(111, -80)
  shape(contour + plate(77, -92) + 'L46 -95L29 -67L12 -53L-17 -60L-44 -69L-76 -79Z', ink)
  shape(contour, null, ivory, 3.5)
  if (tier === 1) {
    shape('M-79 -135Q-35 -140 14 -106Q-6 -129 -34 -144Q1 -134 32 -99Q-10 -109 -49 -108L-32 -117Z', pine)
    shape('M-70 -112Q-27 -137 26 -91Q-35 -120 -73 -107L-61 -113Z', teal)
    shape('M-71 -94Q-45 -108 -12 -86Q-41 -96 -71 -94', ivory)
    shape('M-13 -92L24 -73L-6 -85L19 -66L9 -45L15 -64L-8 -78Z', ivory)
    brow()
    shape('M27 -118Q51 -104 63 -102Q127 -126 125 -166Q146 -118 85 -84L71 -97Z', ivory, ink, 2)
    shape('M27 -118Q58 -102 71 -106Q92 -112 115 -133Q90 -104 74 -97Q52 -98 27 -118', ruby)
  } else {
    shape('M-88 -151Q-43 -152 -24 -118L-43 -103Q-49 -139 -88 -151Z', pine)
    shape('M-61 -146Q-41 -138 -25 -118L-43 -103L-33 -118Z', teal)
    shape('M-59 -168Q-8 -162 13 -119L-5 -95Q-15 -145 -59 -168Z', pine)
    shape('M-25 -148Q-4 -137 13 -119L-5 -95L3 -118Z', teal)
    shape('M-11 -178Q36 -147 48 -118L30 -103Q21 -138 -11 -178Z', pine)
    shape('M-50 -126L-27 -104L-41 -110L-70 -99L-49 -114Z', ruby)
    shape('M-19 -137L9 -110L-6 -116L-7 -98Z', ruby)
    shape('M14 -143L42 -115L29 -121L26 -104Z', ruby)
    shape('M-19 -88L15 -68L5 -66L22 -58L11 -43L15 -60L-3 -62Z', ivory)
    shape('M-1 -107Q17 -94 34 -95L36 -105L52 -71Q12 -86 -1 -107Z', ivory)
    brow()
    shape('M72 -91L101 -114L112 -110L84 -91Z', ink)
    shape(
      'M54 -104Q78 -111 66 -130Q83 -125 87 -111Q99 -127 90 -150Q115 -138 115 -118L145 -142L90 -82L74 -90L101 -110L70 -96Z',
      ivory,
      ink,
      2,
    )
  }
  ctx.restore()
}

// All tiers share the very same idle rig, scale, foot registration and face.
// Only the upper silhouette is replaced; no bitmap or resampling is involved.
export function drawHorn(ctx, tier) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.save()
  if (tier) {
    // Overlap the neck under both contour layers, keeping the seam opaque
    // on a transparent surface at any export resolution.
    ctx.fillStyle = ink
    ctx.fill(
      new Path2D(
        'M-78 -80L-45 -72L-6 -58L19 -52L42 -64L81 -69L107 -74L107 -89L91 -98L44 -102L-48 -104L-78 -94Z',
      ),
    )
    ctx.clip(
      new Path2D(
        'M-170 -200H-86V-94L-73 -86L-42 -79L-28 -68L-9 -63L17 -66L42 -84L47 -97H81L91 -84H170V40H-170Z',
      ),
    )
  }
  ctx.translate(-202, -235)
  draw(ctx, 'horn', 'idle', 0, 44, true)
  ctx.restore()
  if (tier) crest(ctx, tier)
  ctx.restore()
}

// Drive the legs, mane, tail, snout and brow at shared pivots. The feet keep
// their contact plane even while the shoulders settle behind the charge.
export function animate(c, tier, action, t, strideWeight = 1) {
  const { at, oval, gleam, path: paint, dust, death, burst } = strokes(c)
  const { sin, cos, PI, max } = Math
  const I = ivory,
    K = ink,
    S = '#c2bb9d',
    T = pine,
    L = teal,
    D = '#071e24'
  const path = (d, fill = ink, line = ivory, w = 3) => paint(d, fill, line, w)
  const flat = (d, fill) => paint(d, fill)
  const line = (d, col, w) => paint(d, null, col, w)
  const charging = action === 'charge',
    dead = action === 'death',
    moving = action === 'move'
  if (moving || action === 'idle') t %= 1
  const load = charging ? pulse(t, 0, 0.325, 0.35, 0.41) : 0
  const rush = charging ? pulse(t, 0.35, 0.395, 0.625, 0.685) : 0
  const brake = charging ? pulse(t, 0.61, 0.68, 0.71, 0.93) : 0
  const push = charging ? pulse(t, 0.35, 0.62, 0.68, 1) : 0
  const phase = 2 * PI * t
  const gait = charging ? ((t - 0.35) * 2 * PI) / 0.131 : phase
  const speed = moving ? strideWeight : rush
  const fall = dead ? ease(t, 0.1, 0.335) : 0
  const blink = dead ? ease(t, 0.035, 0.165) : action === 'idle' ? pulse(t, 0.64, 0.69, 0.7, 0.75) : 0
  const x = -24 * load + 31 * push - (dead ? 18 * ease(t, 0, 0.17) : 0)
  const kick = dead ? pulse(t, 0, 0.102, 0.102, 0.29) : 0
  const y = -81 + 3 * sin(phase) + 10 * load + 9 * brake + 8 * cos(2 * gait) * speed + 37 * fall - 15 * kick
  const lean = 0.072 * sin(gait) * speed + 0.14 * brake + 0.07 * fall - 0.12 * kick
  const nod = 0.055 * sin(phase) + 0.5 * load + 0.21 * rush - 0.35 * brake - 0.09 * fall - 0.15 * kick
  function eye(x, y, w, blink) {
    at(
      x,
      y,
      0,
      () => {
        flat('M-1 -.68Q.26 -.38 1 .22Q-.59 1.13 -1 -.68Z', ruby)
        flat('M-.79 -.52L.63 .21L-.23 -.08Z', '#ff5943')
      },
      w,
      w * (1 - 0.94 * blink),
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
  function limb(x, y, kx, ky, px, py, far, rot) {
    const d = `M${x} ${y}L${kx} ${ky}L${px} ${py - 8}`
    line(d, far ? '#6b877d' : I, 24)
    line(d, far ? D : K, 20)
    if (!far) {
      at(kx, ky, Math.atan2(py - ky, px - kx), () => {
        flat('M-7 -6L20 -4L14 -1L4 -2L2 2Z', T)
        flat('M-6 -9L6 -9L-14 -16Z', S)
      })
    }
    claw(px, py, rot, far ? 0.83 : 1, far)
  }

  function paws() {
    for (const far of [true, false])
      for (const front of [true, false]) {
        const a = gait + (far ? 0.76 : 0) + (front ? 0 : PI)
        const stride = 37 * speed * cos(a)
        // Contact runs toward the tail. The toe lifts only on its forward return.
        const swing = max(0, -sin(a))
        const lift = 32 * speed * swing
        // The near hind claw rakes the ground twice while loading.
        const rake = (!front && !far ? load : 0) * max(0, sin(phase * 6.5))
        const px =
          x +
          (front ? 46 : -58) +
          (far ? 14 : -9) +
          stride +
          21 * rake +
          (front ? 1 : -1) * (14 * fall + 11 * brake) +
          (front ? 24 : 16) * load
        const py = -lift - 13 * rake - 19 * kick
        const sx = x + (front ? 30 : -46)
        limb(
          sx,
          y + 9,
          px + (front ? -27 : 27) - stride * 0.24,
          y + 37 - 10 * rake - 18 * fall - 0.37 * lift,
          px,
          py,
          far,
          -0.72 * speed * cos(a) * swing + 0.8 * fall,
        )
      }
  }
  function actor() {
    paws()
    at(x, y, lean, () => {
      at(-65, -15, 0.2 * cos(phase) - 0.69 * load + 0.33 * speed * sin(gait) - 0.72 * fall, () => {
        path('M0 8Q-28 4 -38 -19L-49 -22L-41 -8L-58 -10Q-35 12 -4 22Z')
      })
      path('M-72 41Q-104 7 -68 -36Q-39 -70 24 -41L68 -25L48 28Q12 52 -21 31L-24 23L-47 15L-55 32Z', K, I, 4)
      flat('M-68 -13Q-32 -53 7 -31L-13 -30L-5 -19L-42 -21L-29 -25Z', T)
      if (!tier)
        at(-23, -19, -0.06 * sin(phase) + 0.19 * rush + 0.12 * load, () => {
          path(
            'M74 -17L32 -66L33 -48L-6 -68L6 -47L-43 -60L-17 -37L-58 -42L-35 -20L-59 -19L-32 -2L-58 13L-15 12L9 2L23 26Z',
          )
          flat('M52 -9L18 -49L33 -23L14 -31L20 -19L-14 -35L-1 -18L-28 -21L-8 -6Z', T)
          flat('M-11 -12L-42 -34L-30 -18L-44 -20L-17 -7Z', S)
        })
      at(43, -4, nod, () => {
        if (!tier) {
          path(
            'M-32 -3L-27 -39L-6 -25L-13 -57L9 -40L18 -69L33 -32L49 -44L46 -20L70 -4L66 24L22 44L-11 25L-33 42L-25 21L-55 13Z',
          )
          flat('M-21 -32L-4 -13L-17 -14ZM-19 5L-5 -2L-33 22Z', L)
          path('M27 -16Q72 -27 89 -55Q77 -5 56 -3L42 0Z', I, K, 2)
        } else {
          path('M-32 -3L0 -36L47 -20L70 -4L66 24L22 44L-11 25L-33 42L-25 21L-55 13Z')
          flat('M-19 5L-5 -2L-33 22Z', L)
        }
        path('M33 20Q47 4 69 7Q85 23 67 37L48 38Z', S, I, 2.6)
        oval(68, 22, 4, 7, K)
        oval(54, 24, 3, 6, K)
        path('M27 30Q51 47 65 26Q66 53 33 47L21 36Z', I, K, 2)
        path('M14 31Q27 33 27 12Q40 37 13 43Z', I, K, 2)
      })
      if (tier) at(0, 81, 0, () => crest(c, tier, nod))
      at(43, -4, nod, () => {
        eye(24, 3, 14, blink)
        if (load > 0.48 || rush > 0) {
          const intensity = max((load - 0.48) * 1.8, rush)
          gleam(29, 3, 20 * intensity, (7 + sin(phase * 8) * 3) * intensity)
        }
      })
    })
  }

  function skid() {
    if (moving) {
      dust(-61, ((t + 0.51) % 1) / 0.58, 0.84 * speed)
      dust(34, t / 0.35, 0.65 * speed)
    }
    if (!charging) return
    for (const mark of [0.12, 0.265, 0.405, 0.52, 0.612]) dust(-78, (t - mark) / 0.142, 0.88)
    if (rush > 0)
      at(x, y, 0, () => {
        c.globalAlpha *= rush
        flat('M-178 2L-33 -7L-6 3L-126 4L-91 1Z', ruby)
        flat('M-145 -27L-46 -24L-91 -21ZM-140 26L-3 18L-76 26Z', ivory)
        for (let i = 0; i < 8; i++) {
          const u = (t * 11 + i * 0.37) % 1
          at(
            -68 - u * 67,
            -45 + ((i * 53) % 98),
            -0.04,
            () => {
              flat('M-21 1L40 -3L63 0Z', i % 3 ? ivory : ruby)
            },
            sin(PI * u),
          )
        }
      })
  }
  function impact() {
    if (!charging) return
    dust(90, (t - 0.638) / 0.177, 1.16)
    dust(-25, (t - 0.663) / 0.14, 0.8)
    if (!tier) return
    // A hooked crescent follows the brow as it flicks upward. Forked horns
    // throw a second lower slash across the ground on the same impact beat.
    const swing = pulse(t, 0.603, 0.659, 0.687, 0.787)
    if (swing > 0) {
      at(24, -89, 0.305 - 0.565 * ease(t, 0.617, 0.746), () => {
        c.globalAlpha *= swing
        flat('M64 -117Q198 -62 117 48Q160 -40 64 -117Z', ruby)
        flat('M90 -98Q192 -39 124 23Q173 -28 90 -98Z', ivory)
      })
      burst(138, -89, (t - 0.647) / 0.147, 51, 11)
    }
    if (tier !== 2) return
    const wave = ease(t, 0.637, 0.86)
    if (wave > 0 && wave < 1)
      at(
        37,
        -9,
        0,
        () => {
          c.globalAlpha *= 1 - wave * wave
          flat('M-185 -21Q-72 13 155 -26Q44 15 -185 -21Z', ruby)
          flat('M-191 -8Q6 12 144 -23Q79 -1 -191 -8Z', ivory)
          for (const dir of [1, -1])
            at(
              0,
              0,
              0,
              () => {
                flat('M91 -4L98 -24L100 -11L135 -45L117 -17L144 -27L119 -7Z', ruby)
                flat('M112 -8L127 -28L125 -18L143 -33L130 -16Z', ivory)
              },
              dir,
              1,
            )
        },
        0.33 + 0.67 * wave,
        1 - wave * 0.63,
      )
  }
  c.save()
  c.lineCap = c.lineJoin = 'round'
  if (dead) death(t, actor)
  else {
    skid()
    actor()
    impact()
  }
  c.restore()
}
