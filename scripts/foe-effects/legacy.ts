// Old attack cues retained only for the original side-by-side comparison.
import { threats, type Mob, type Warning, type Point } from '../../src/game/battle.ts'
import { fill, outline, glint, type Brush } from '../../src/game/ink.ts'
const bone = '#ffefcd',
  red = '#ff3047',
  wine = '#960e2b'
function paintDanger(g: Brush, t: number) {
  g.fillStyle = 'rgba(217,14,39,' + (0.14 + 0.26 * t) + ')'
  g.fill()
  g.lineWidth = 4
  g.strokeStyle = '#1b0814'
  g.stroke()
  g.lineWidth = 2.35
  g.strokeStyle = red
  g.stroke()
  g.lineWidth = 0.9
  g.strokeStyle = bone
  g.stroke()
}
export function telegraph(g: Brush, a: Warning, boss: boolean, now: number, reduced: boolean) {
  const t = Math.max(0, Math.min(1, (now - a.start) / (a.end - a.start)))
  const phase = reduced ? 0 : t
  g.save()
  g.translate(a.x, a.y)
  g.rotate(a.theta)
  const r = a.length ? (boss ? threats.bossCharge : threats.charge) : threats.bolt
  const d = a.length || 375
  g.beginPath()
  g.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
  g.arc(d, 0, r, -Math.PI / 2, Math.PI / 2)
  g.closePath()
  paintDanger(g, t)
  g.fillStyle = red
  g.fillRect(0, -0.6, d, 1.2)
  for (let x = 28 + phase * 23; x < d; x += 42) {
    g.save()
    g.translate(x, 0)
    g.scale(0.8, r / 22)
    outline(g, 'M-5 -10L8 0L-5 10L0 0Z', bone, wine)
    g.restore()
  }
  for (const y of [-r + 4, r - 5]) {
    g.fillStyle = bone
    g.fillRect(0, y, d * t, 1.3)
  }
  g.restore()
}
export function enemyPose(g: Brush, e: Mob, hero: Point, now: number, reduced: boolean) {
  const moving = !reduced && now >= e.wait && now >= e.freeze && e.k !== 10
  const cycle = moving ? Math.sin(now * (e.k === 1 ? 19 : 8) + e.id) : 0
  const dir = Math.atan2(hero.y - e.y, hero.x - e.x)
  const load = e.warn ? Math.min(1, (now - e.warn.start) / (e.warn.end - e.warn.start)) : 0
  const windup = moving ? load : 0
  g.translate(e.x, e.y)
  if (e.dash) {
    g.save()
    g.rotate(e.dash.theta)
    const boss = e.k === 8
    if (!reduced) {
      if (boss) g.scale(1.6, 1.5)
      fill(g, 'M-81 -13L-20 -11L-41 -21L19 -9L11 8L-74 16L-36 5L-99 4L-29 -2Z', '#cb163695')
      fill(g, 'M-84 1L17 -4L13 -1Z', bone)
      fill(g, 'M-59 -11L0 -10L-11 -6ZM-66 14L11 6L0 11Z', red)
    }
    g.restore()
  }
  if (!moving) return
  const lunge = e.dash ? 5 : Math.hypot(hero.x - e.x, hero.y - e.y) < 32 ? 3 * Math.max(0, cycle) : 0
  g.translate(
    Math.cos(dir) * (lunge - windup * 4),
    Math.sin(dir) * (lunge - windup * 4) + cycle * (e.k === 1 ? 3 : 1.35),
  )
  if (e.k === 8) {
    g.translate(0, -windup * 6)
  } else if (e.k === 5 && windup) {
    const size = 1 + windup * (0.2 + 0.08 * cycle)
    g.scale(size, size)
  } else {
    g.rotate(e.dash ? 0.17 * Math.cos(e.dash.theta) : 0.04 * cycle)
    if (e.k === 1) g.scale(1 + cycle * 0.08, 1 - cycle * 0.08)
    if (e.k === 3 || e.k === 4) g.rotate(-windup * 0.24 * Math.cos(dir))
  }
}
export function bolt(g: Brush, reduced: boolean) {
  if (!reduced) {
    fill(g, 'M-29 0L-6 -4L-10 -8L5 -3V3L-12 7L-7 3Z', wine)
    fill(g, 'M-25 0L0 -1V1Z', red)
  }
  outline(g, 'M-8 0L-1 -6L9 0L-1 6Z', red, bone, 1)
  glint(g, 0, 0, 4)
}
