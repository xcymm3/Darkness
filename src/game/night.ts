import { center, worldW, worldH } from './arena.ts'
import { bellRadius } from './elites.ts'
import type { Fx, Mob } from './battle.ts'
import { arc, fill, glint, tau, type Brush } from './ink.ts'
const bone = '#ffefcd',
  red = '#ff3047',
  gold = '#ffbf62'
export function aura(g: Brush, e: Mob, now: number, reduced: boolean) {
  const clock = reduced ? 0 : now
  const radius = bellRadius(e)
  g.save()
  g.translate(e.x, e.y)
  g.rotate(clock * 0.66)
  g.fillStyle = e.elite ? '#ffb96210' : '#75beb610'
  g.beginPath()
  g.arc(0, 0, radius, 0, tau)
  g.fill()
  for (let j = 0; j < 6; j++) {
    g.rotate(tau / 6)
    arc(g, radius, 0, 0.89, e.elite ? '#f7b555a8' : '#82d2bbac', 1)
    glint(g, radius, 0, 4, e.elite ? gold : '#97f9d0')
  }
  g.restore()
}
function ashes(g: Brush, r: number, t: number, seed: number, c: string, n: number) {
  g.save()
  g.rotate(seed)
  for (let i = 0; i < n; i++) {
    g.rotate(2.4)
    g.save()
    g.translate(r * (0.18 + 0.82 * t) * (0.56 + 0.11 * (i % 5)), 0)
    g.rotate(seed + t * (i % 2 ? 3 : -3))
    const s = (1 - t) * (0.5 + (i % 3) * 0.18) * Math.min(1.3, r / 34)
    g.scale(s, s)
    fill(g, 'M-3 -4L6 0L-2 3L0 0Z', i % 4 ? c : bone)
    g.restore()
  }
  g.restore()
}
// Only the chest still uses the old gold fragments. Enemy dissolves are part of each rig.
export function enemyEffect(g: Brush, v: Fx, now: number, reduced: boolean) {
  const t = Math.min(1, Math.max(0, (now - v.start) / (v.end - v.start)))
  const phase = reduced ? 0.5 : t
  g.save()
  g.translate(v.x, v.y)
  g.globalAlpha *= Math.min(1, (1 - t) * 2)
  if (v.style === 'death' && !reduced) {
    ashes(g, v.r, phase, v.theta ?? 0, gold, 9)
    glint(g, 0, 0, 12 * (1 - t))
  } else if (v.style === 'claw') {
    g.rotate(v.theta ?? 0)
    const cuts = v.pulse === 8 ? 5 : v.pulse === 1 ? 2 : 3
    for (let j = 0; j < cuts; j++) {
      g.save()
      g.translate((j - (cuts - 1) * 0.5) * 5 + phase * 6, 0)
      fill(g, 'M-10 13Q-2 -7 12 -16Q-4 3 -10 13Z', red)
      fill(g, 'M-7 8L10 -14L-4 6Z', bone)
      g.restore()
    }
  }
  g.restore()
}
export function eclipseSky(g: Brush, phase: boolean, clock: number) {
  // The four corners of the greenhouse change colour during the boss fight.
  g.save()
  g.translate(center.x, center.y)
  const c = phase ? '#ff234383' : '#ffdda04d'
  for (const dx of [-1, 1])
    for (const dy of [-1, 1]) {
      g.save()
      g.scale(dx, dy)
      g.translate(worldW / 2 - 3, worldH / 2 - 3)
      fill(g, 'M0 0H-103L-30 -2L-17 -6L-12 -3L-4 -11L-8 -22L-2 -31L0 -91Z', c)
      glint(g, -14, -15, 5 + Math.sin(clock * 3), phase ? red : gold)
      g.restore()
    }
  g.restore()
}
