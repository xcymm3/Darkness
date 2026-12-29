import { draw } from '../../src/game/moonMobs.js'
import { animate as drawCharge, crest } from '../../src/game/tiers/horn.js'
import { ease, pulse } from './charge-motion.mjs'
const ink = '#090a0e',
  ivory = '#ffedcb',
  ruby = '#f51c30'
const { sin, PI } = Math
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

function trail(c, t, x, y, rush, at, flat) {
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
function impact(c, tier, t, at, flat, burst) {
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
const effects = { trail, impact }
export function animate(c, tier, action, t, strideWeight = 1) {
  drawCharge(c, tier, action, t, strideWeight, effects)
}
