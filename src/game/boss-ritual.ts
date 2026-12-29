import { viewH, viewW } from './arena.ts'
import type { Battle, Point } from './battle.ts'
import { dominantTier, type Tier } from './monster-tiers.ts'

export type Gate = Point & { k: number; tier: Tier; sealedAt?: number }
export type Ritual = { name: string; start: number; end: number; phase: 1 | 2; gates: Gate[] }
export const sealRadius = 26

// Each gate represents one real creature. No brood pods or ambient reinforcements
// can add unannounced children to the encounter.
const court = [
  [[4, 3, 1], [2, 4, 0]],
  [[3, 4, 1, 7], [4, 3, 2, 3]],
]
const empress = [
  [[4, 2, 1, 4], [4, 3, 1, 7]],
  [[4, 1, 3, 7, 4], [3, 2, 1, 4, 3]],
]
const tau = 2 * Math.PI
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Lay out a formation around the player's position at cast time. Prefer the
// intended bearing, but search inward at map edges instead of clamping gates
// into a pile. A crowded corner may get fewer gates, never blind spawns.
function formation(b: Battle, kinds: number[], turn: number) {
  const gates: Gate[] = []
  const tier = dominantTier(b.wave)
  const p = b.player
  const axis = Math.atan2(b.boss!.y - p.y, b.boss!.x - p.x) + 0.92 + turn * 1.17
  const candidates: (Point & { angle: number; r: number })[] = []
  for (const r of [116, 155, 96, 192]) {
    for (let i = 0; i < 36; i++) {
      const angle = axis + (i * tau) / 36
      const x = p.x + r * Math.cos(angle)
      const y = p.y + r * Math.sin(angle)
      // The phase label and sealing hint sit below the centre of the top bar.
      // Leave room for the portal edge, including on narrow phone layouts.
      const top = Math.abs(x - b.cam.x - viewW / 2) < 134 ? 92 : 64
      if (x < b.cam.x + 37 || x > b.cam.x + viewW - 37 ||
          y < b.cam.y + top || y > b.cam.y + viewH - 37) continue
      if (b.mobs.some((m) => m.hp > 0 && distance(m, { x, y }) < (m.k === 8 ? 83 : 44))) continue
      candidates.push({ x, y, angle, r })
    }
  }
  for (const [i, k] of kinds.entries()) {
    const bearing = axis + (i * tau) / kinds.length
    let best: Point | undefined
    let score = -Infinity
    for (const c of candidates) {
      if (gates.some((g) => distance(g, c) < 72)) continue
      // Favour the open floor over the two possible positions of the skill bar.
      const lowerCorner = c.y - b.cam.y > viewH - 86 && Math.abs(c.x - b.cam.x - viewW / 2) > 149
      const weight = Math.cos(c.angle - bearing) - Math.abs(c.r - 116) / 230 - (lowerCorner ? 0.7 : 0)
      if (weight > score) {
        score = weight
        best = c
      }
    }
    if (best) gates.push({ x: best.x, y: best.y, k, tier })
  }
  return gates
}

export function beginRitual(b: Battle, turn: number) {
  const queen = b.wave === 20
  const phase = b.second ? 2 : 1
  const living = b.mobs.filter((m) => m.k !== 8 && m.hp > 0).length
  const room = (queen ? 8 : 6) - living
  if (room <= 0) return false
  const pattern = (queen ? empress : court)[phase - 1]![turn % 2]!
  const gates = formation(b, pattern.slice(0, room), turn)
  if (!gates.length) return false
  b.ritual = {
    name: queen ? '星门敕令' : '月庭召集',
    phase,
    start: b.time,
    end: b.time + (queen ? 1.65 : 1.8),
    gates,
  }
  b.cues?.add('royalWarn')
  return true
}

export function channelRitual(b: Battle, ritual: Ritual) {
  for (const gate of ritual.gates) {
    if (gate.sealedAt === undefined && distance(gate, b.player) <= sealRadius) {
      gate.sealedAt = b.time
      b.cues?.add('shatter')
    }
  }
  if (b.time + 1e-6 < ritual.end) return
  b.lastRitual = ritual
  b.ritual = undefined
  let summoned = false
  for (const gate of ritual.gates) {
    if (gate.sealedAt !== undefined) continue
    const m = b.spawn(gate.k, gate, false, gate.tier)
    // A late sidestep should not take contact damage on the opening frame.
    m.wait = m.arrivingUntil = b.time + 0.45
    summoned = true
  }
  if (summoned) b.cues?.add('quake')
  b.boss!.ready = b.time + 0.38
}
