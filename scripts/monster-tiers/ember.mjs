import { animate as drawEmber } from '../../src/game/tiers/ember.js'
import { palette, tau, pen, noise, ramp } from './bloom-ink.mjs'
const { ink, red, ember, wine, ivory } = palette
const { cos, sin } = Math

// Only the completed fuse can trigger this burst. Defeat uses the separate collapse below.
function blast(c, b, tier, u) {
  if (u >= 1) return
  const { at, shape, glint, oval } = b
  const expansion = ramp(u, 0, 0.46)
  const fade = 1 - ramp(u, 0.21, 0.84)
  const progress = 1 - (1 - u) ** 3
  c.save()
  c.globalAlpha *= fade
  const radius = 52 + 110 * expansion
  oval(0, -13, radius, radius * 0.14, null, red, 6 * (1 - 0.9 * expansion))
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14
    const h = (84 + noise(i) * 37) * (0.8 + 0.33 * expansion)
    at(
      0,
      -102,
      a,
      () => {
        shape(`M-27 -14L-26 -60L-11 -49L2 -${h}L11 -51L23 -73L29 -15Z`, i % 2 ? wine : red)
        shape(`M-14 -16L-10 -42L-5 -35L2 -${h * 0.82}L8 -31L13 -43L17 -13Z`, i % 2 ? ember : red)
      },
      fade,
      0.84 * fade,
    )
  }
  oval(0, -102, 48 * fade, 38 * fade, ember)
  glint(0, -102, 70 * fade, ivory, 0.15)
  glint(0, -102, 41 * fade, ivory, 0.92)
  c.restore()
  for (let i = 0; i < 39; i++) {
    const a = ((i + noise(i)) * tau) / 39
    const r = 79 + noise(i + 2) * 85
    const x = cos(a) * r * progress,
      y = -98 + sin(a) * r * 0.61 * progress + 12 * u * u
    const size = (1 - ramp(u, 0.2, 1)) * (0.45 + noise(i + 7))
    if (i % 3 === 0) glint(x, y, 8 * size, ivory, a + u)
    else
      at(x, y, a + u * 6, () => shape('M-11 -3L4 -6L10 1L-2 3Z', i % 2 ? ink : tier === 2 ? ember : red), size)
  }
}

function ring(b, p) {
  const rx = 65 + 70 * p.fuse
  b.oval(0, -8, rx, rx * 0.15, '#f51c3026', red, 1.6 + p.pulse * 2)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    b.at(rx * cos(a), -8 + rx * 0.15 * sin(a), 0, () =>
      b.shape('M-5 0L0 -11L5 0L0 -3Z', p.fuse > i / 16 ? ivory : red),
    )
  }
}
export function animate(c, tier, action, t) {
  if (action === 'detonate' && t >= 0.55) {
    c.save()
    c.lineCap = c.lineJoin = 'round'
    blast(c, pen(c), tier, (t - 0.55) / 0.45)
    c.restore()
  } else drawEmber(c, tier, action, t, ring)
}
