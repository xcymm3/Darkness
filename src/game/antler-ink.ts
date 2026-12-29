import { antler, type Tier } from './monster-tiers.ts'
import { fill, glint, outline, type Brush } from './ink.ts'

const { reach, halfAngle, halfWidth, side } = antler
const bone = '#ffedcb',
  red = '#ff2035',
  ink = '#130a15'
// Local +X is the charge heading. Join the blade and the spike band into
// one outline so the overlap never looks like a second hit or a safe gap.
function sweep(tier: Tier) {
  const shape = new Path2D()
  const tip = halfWidth * Math.tan(halfAngle)
  if (tier === 2) shape.moveTo(halfWidth, -tip)
  else shape.moveTo(0, 0)
  shape.arc(0, 0, reach, -halfAngle, halfAngle)
  if (tier === 2) {
    shape.lineTo(halfWidth, tip)
    shape.lineTo(halfWidth, side)
    shape.lineTo(-halfWidth, side)
    shape.lineTo(-halfWidth, -side)
    shape.lineTo(halfWidth, -side)
  }
  shape.closePath()
  return shape
}

export function antlerWarning(g: Brush, tier: Tier, t: number, edge: boolean) {
  const shape = sweep(tier)
  if (edge) {
    g.strokeStyle = t > 0.84 ? bone : '#ffa19e'
    g.lineWidth = 0.95
    g.stroke(shape)
    return
  }
  g.lineJoin = 'round'
  g.lineWidth = 3.2
  g.strokeStyle = ink
  g.stroke(shape)
  g.fillStyle = '#9d0a30b0'
  g.fill(shape)
  g.lineWidth = 1.8
  g.strokeStyle = red
  g.stroke(shape)
  g.clip(shape)
  g.lineWidth = 2.5
  g.strokeStyle = t > 0.72 ? bone : '#ff605d'
  g.beginPath()
  g.arc(0, 0, reach * (0.37 + 0.6 * t), -halfAngle, halfAngle)
  g.stroke()
  for (const sign of [-1, 1]) {
    g.save()
    g.scale(1, sign)
    g.translate(reach * 0.69, 0)
    fill(g, 'M0 -1Q3 -15 -8 -24Q6 -17 9 -6L4 -11Q6 -3 4 -1Z', ink)
    fill(g, 'M2 -2Q3 -14 -5 -22Q4 -16 6 -9L4 -12Q6 -4 2 -2Z', t > 0.72 ? bone : red)
    g.restore()
  }
  if (tier !== 2) return
  for (const sign of [-1, 1]) {
    g.save()
    g.scale(sign, sign)
    for (let i = 1; i <= 4; i++) {
      g.translate(0, side / 5)
      outline(g, 'M-7 -3L-2 0L0 -5L2 0L7 -3L0 6Z', t * 5 > i ? bone : red, ink, 1)
    }
    g.restore()
  }
}

export function antlerStrike(g: Brush, tier: Tier, progress: number, reduced: boolean) {
  const t = reduced ? 0.48 : progress
  g.globalAlpha *= 1 - progress ** 2
  g.clip(sweep(tier))
  g.save()
  g.scale(reach / 44, reach / 44)
  g.rotate((t - 0.5) * 0.85)
  fill(g, 'M15 -36Q65 -10 21 39Q45 9 15 -36', red)
  fill(g, 'M10 -3L34 -9L38 -5Z', bone)
  fill(g, 'M18 -34Q58 -5 24 34Q48 4 18 -34', bone)
  fill(g, 'M21 -23Q40 -12 31 14Q31 -7 21 -23', '#ffa176')
  if (!reduced) glint(g, 38, 0, 7 * (1 - t))
  g.restore()
  if (tier !== 2) return
  for (const sign of [-1, 1]) {
    g.save()
    g.scale((sign * halfWidth) / 10, (sign * side) / 62)
    for (let i = 0; i < 4; i++) {
      g.translate(0, 12)
      g.save()
      g.scale(i % 2 ? -1 : 1, Math.min(1, Math.max(0, 1 + 4 * t - i * 0.42)))
      outline(g, 'M-7 -7L1 -5L7 -11L4 -1L8 14L0 7L-8 8L-3 2Z', red, ink, 1.1)
      fill(g, 'M-5 -4L0 -1L3 -3L7 12Z', bone)
      g.restore()
    }
    g.restore()
  }
}
