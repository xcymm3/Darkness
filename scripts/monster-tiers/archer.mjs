import { draw } from '../../src/game/moonMobs.js'
import { animate as drawBow } from '../../src/game/tiers/archer.js'
import { ease } from './charge-motion.mjs'
const bone = '#ffedcb'
// Keep the approved plate at the original game pose.
export function drawArcher(c, tier) {
  if (tier) return animate(c, tier, 'idle', 0)
  c.save()
  c.translate(-202, -235)
  draw(c, 'archer', 'idle', 0, 48, true)
  c.restore()
}

function volley(c, tier, t, angles, at, bolt, burst, gleam) {
  // Fired arrows travel independently of the settling bow and cloak.
  angles.forEach((angle, i) => {
    const fire = tier === 1 && i === 1 ? 0.51 : 0.36
    const u = (t - fire) / 0.145
    if (u < 0 || u >= 1) return
    const y0 = -123 + 4 * Math.sin(fire * 2 * Math.PI)
    at(-19 + 138 * u, y0 + 138 * u * Math.sin(angle), 0, () => {
      c.globalAlpha *= 1 - ease(u, 0.65, 1)
      bolt(angle, true)
    })
    if (i === 0 || tier === 1) {
      burst(76, y0, u, 53, 13)
      gleam(70, y0, 26 * (1 - u), 37 * (1 - u), bone)
    }
  })
}
export function animate(c, tier, action, t) {
  drawBow(c, tier, action, t, undefined, volley)
}
