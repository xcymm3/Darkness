import { pod as drawHusk, brush, seedling, grit, ramp, clamp } from '../../src/game/tiers/seedlings.js'
export { bud } from '../../src/game/tiers/seedlings.js'
const { sin, PI, abs } = Math
const tau = PI * 2
export function pod(g, tier, action, t, strideWeight = 1) {
  drawHusk(g, tier, action, t, strideWeight)
  if (action !== 'split') return
  g.save()
  g.lineJoin = g.lineCap = 'round'
  const b = brush(g)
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
  g.restore()
}
