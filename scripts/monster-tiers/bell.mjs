import { animate as drawBell } from '../../src/game/tiers/bell.js'
import { palette, ramp, tau } from './bloom-ink.mjs'
const { mint } = palette
const { sin, cos, PI } = Math
function hasteMark(c, b, t) {
  const { oval, at, shape } = b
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
}
export function animate(c, tier, action, t) {
  drawBell(c, tier, action, t, hasteMark)
}
