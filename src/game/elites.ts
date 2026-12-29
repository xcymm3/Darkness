import type { Tier } from './monster-tiers.ts'
import type { Mob } from './battle.ts'

// The aiming glyph and the arrows use the same angular offsets.
const fan = (14 * Math.PI) / 180
export const arrowAngles = (theta: number, elite: boolean, tier: Tier = 0) =>
  elite || tier === 2 ? [theta - fan, theta, theta + fan] : [theta]
export const bellRadius = (bell: Pick<Mob, 'elite' | 'tier'>) => (bell.elite ? 140 : 92) + 20 * bell.tier
export function splitOffsets(elite: boolean, tier: Tier = 0) {
  const count = (elite ? 4 : 2) + tier
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * (count === 2 ? 32 : 16))
}

export function prepareElite(e: Mob) {
  if (!e.elite) return
  if (e.k === 0) e.speed *= 1.25
  if (e.k === 2) e.ward = e.max * 0.25
}

// Bats get one brief burst per approach. Do not chain it with the bell aura
// multiplicatively, or a near-range bat could close before the player can turn.
export function pursuit(e: Mob, distance: number, now: number, haste: boolean) {
  if ((e.elite || e.tier > 0) && e.k === 1) {
    if (distance <= 105 && distance > 25 && now >= e.ready) {
      e.surgeUntil = now + 0.5
      e.ready = now + 3
    }
    if ((e.surgeUntil ?? 0) > now) return e.elite ? 1.5 : e.tier === 2 ? 1.35 : 1.2
  }
  return haste ? 1.2 : 1
}
