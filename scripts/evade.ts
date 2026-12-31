// Choose a direction at fixed intervals, using the boss position, visible
// enemies and announced hazards. The battle decides damage and collisions.
import { center, onMap } from '../src/game/arena.ts'
import { starHit, type Battle, type Point } from '../src/game/battle.ts'
import { overlapsWitch } from '../src/game/witch-body.ts'
import { fieldHitsWitch, moonHit } from '../src/game/encounters.ts'
const directions = Array.from({ length: 16 }, (_, i) => ({
  x: Math.cos((i * Math.PI) / 8),
  y: Math.sin((i * Math.PI) / 8),
}))
const previous = new WeakMap<Battle, Point>()

export function steer(b: Battle, reactionFrames = 8, seekCores = false) {
  const last = previous.get(b)
  if (last && b.tick % reactionFrames) return last
  const boss = b.boss!
  const p = b.player,
    w = boss.warn,
    dash = boss.dash
  const speed = 137 * (1 + 0.1 * b.item('G2'))
  // Optional second strategy for the final boss. Use only living cores
  // indicated on the field and the same reaction rate as ordinary kiting.
  const core = seekCores ? b.queen?.cores.filter(e => e.hp > 0)
    .sort((a,c) => Math.hypot(a.x-p.x,a.y-p.y) - Math.hypot(c.x-p.x,c.y-p.y))[0] : undefined
  const shots = b.shots.filter((a) => a.t === 6 && b.visible(a))
  let best = Infinity,
    choice = directions[0]!
  for (const dir of directions) {
    const dx = dir.x * speed,
      dy = dir.y * speed
    const path = (t: number) => ({ x: p.x + t * dx, y: p.y + t * dy })
    const dest = path(0.34)
    const d = Math.hypot(dest.x - boss.x, dest.y - boss.y)
    let score = Math.abs(d - 86) + 0.05 * Math.hypot(dest.x - center.x, dest.y - center.y)
    if (core) score = Math.abs(Math.hypot(dest.x-core.x, dest.y-core.y)-60)
    if (last) score -= 17 * (dir.x * last.x + dir.y * last.y)
    if (!onMap(dest, 18)) score += 180
    for (const e of b.mobs) {
      if (!b.visible(e) || (seekCores && e.core !== undefined)) continue
      const danger = e === boss ? 49 : 27
      for (const t of [0.16, 0.33])
        if (Math.hypot(p.x + t * dx - e.x, p.y + t * dy - e.y) < danger) score += 120
    }
    if (w && !w.cast && !w.length) {
      const q = path(Math.max(0, w.end - b.time))
      if (overlapsWitch(q, (part, r) => b.wave === 20 ? starHit(w, part, r) : moonHit(w, part, r))) score += 430
    }
    const line = dash ?? (w?.length ? w : null)
    if (line) {
      const x = Math.cos(line.theta),
        y = Math.sin(line.theta)
      const wait = dash ? 0 : Math.max(0, w!.end - b.time)
      const rx = p.x + dx * wait - boss.x,
        ry = p.y + dy * wait - boss.y
      const vx = dx - 300 * x,
        vy = dy - 300 * y
      const t = Math.max(
        0,
        Math.min((dash?.remaining ?? line.length) / 300, -(rx * vx + ry * vy) / (vx * vx + vy * vy)),
      )
      score += Math.max(0, 42 - Math.hypot(rx + t * vx, ry + t * vy)) * 16
    }
    for (const f of b.fields) if (fieldHitsWitch(f, path(Math.max(0, f.end - b.time)), 3)) score += 430
    for (const a of shots) {
      const vx = dx - a.speed * Math.cos(a.theta),
        vy = dy - a.speed * Math.sin(a.theta)
      const rx = p.x - a.x,
        ry = p.y - a.y
      const t = Math.max(0, Math.min(0.48, -(rx * vx + ry * vy) / (vx * vx + vy * vy || 1)))
      score += Math.max(0, 20 - Math.hypot(rx + vx * t, ry + vy * t)) * 15
    }
    if (score < best) {
      best = score
      choice = dir
    }
  }
  previous.set(b, choice)
  return choice
}
