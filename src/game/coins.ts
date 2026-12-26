import { fill, glint, type Brush } from './ink.ts'
import type { Point } from './battle.ts'

// One engraved die, used both for the purse glyph and for world-space drops.
const moon = 'M34 11A21 21 0 1 0 53 36Q43 46 31 37Q19 27 34 11Z'
const star = 'M42 13L45 23 53 26 45 29 42 39 39 29 31 26 39 23Z'
export const coinIcon = `<circle cx="32" cy="32" r="30" fill="#cf7c25" stroke="#250f15" stroke-width="3"/>
<circle cx="32" cy="30" r="26" fill="#4b1e1c" stroke="#ffe9a1" stroke-width="4"/>
<path d="${moon}" fill="#ffbd43"/><path d="${star}" fill="#fff6bf"/>`
export function drawCoin(
  c: Brush,
  coin: Point & { pulled: boolean },
  target: Point,
  now: number,
  reduced: boolean,
) {
  const phase = reduced ? 0 : now * 3.9 + coin.x * 0.11 + coin.y * 0.07
  const w = reduced ? 1 : 0.5 + 0.5 * Math.abs(Math.cos(phase * 0.5))
  c.save()
  c.translate(coin.x, coin.y)
  if (coin.pulled && !reduced) {
    const angle = Math.atan2(coin.y - target.y, coin.x - target.x)
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, -3)
    c.lineTo(18, 0)
    c.lineTo(0, 3)
    c.fillStyle = '#f7ab4288'
    c.fill()
    c.rotate(-angle)
  } else if (!coin.pulled) {
    c.beginPath()
    c.ellipse(0, 3.5, 5, 1.8, 0, 0, 2 * Math.PI)
    c.fillStyle = '#0708129c'
    c.fill()
  }
  c.translate(0, -2 + Math.sin(phase) * 0.85)
  c.save()
  c.scale(w, 1)
  c.beginPath()
  c.arc(0, 0.45, 5.7, 0, 2 * Math.PI)
  c.fillStyle = '#a9511a'
  c.fill()
  c.strokeStyle = '#150c12'
  c.lineWidth = 1.25
  c.stroke()
  c.beginPath()
  c.arc(0, -0.44, 4.62, 0, 2 * Math.PI)
  c.fillStyle = '#51221a'
  c.fill()
  c.strokeStyle = '#ffc455'
  c.lineWidth = 1.1
  c.stroke()
  c.beginPath()
  c.arc(0, -0.44, 4.62, 3.44, 5.26)
  c.strokeStyle = '#fff5ba'
  c.stroke()
  c.translate(-4.98, -5.42)
  c.scale(0.156, 0.156)
  fill(c, moon, '#ffcb51')
  fill(c, star, '#fffad9')
  c.restore()
  if (!reduced && Math.cos(phase) > 0.91) glint(c, -3.4, -4, 3.3)
  c.restore()
}
export function collectLight(c: Brush, p: Point, t: number) {
  if (t < 0 || t >= 1) return
  const radius = 6 + 17 * Math.sqrt(t)
  c.save()
  c.translate(p.x, p.y - 4)
  c.globalAlpha *= 1 - t
  c.beginPath()
  c.ellipse(0, 0, radius, radius * 0.56, 0, 0, Math.PI * 2)
  c.lineWidth = 1.3
  c.strokeStyle = '#ffc555'
  c.stroke()
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4 + t
    glint(c, Math.sin(a) * radius, Math.cos(a) * radius * 0.58 - 15 * t, 4 * (1 - t))
  }
  c.restore()
}
