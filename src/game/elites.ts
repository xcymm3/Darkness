import type { Mob } from './battle.ts'

// The aiming glyph and the arrows use the same angular offsets.
const fan = (14 * Math.PI) / 180
export const arrowAngles = (theta: number, elite: boolean) =>
  elite ? [theta - fan, theta, theta + fan] : [theta]
export const bellRadius = (bell: Pick<Mob, 'elite'>) => (bell.elite ? 140 : 92)
export const splitOffsets = (elite: boolean) => (elite ? [-24, -8, 8, 24] : [-16, 16])

export function prepareElite(e: Mob) {
  if (!e.elite) return
  if (e.k === 0) e.speed *= 1.25
  if (e.k === 2) e.ward = e.max * 0.25
}

// Bats get one brief burst per approach. Do not chain it with the bell aura
// multiplicatively, or a near-range bat could close before the player can turn.
export function pursuit(e: Mob, distance: number, now: number, haste: boolean) {
  if (e.elite && e.k === 1) {
    if (distance <= 105 && distance > 25 && now >= e.ready) {
      e.surgeUntil = now + 0.5
      e.ready = now + 3
    }
    if ((e.surgeUntil ?? 0) > now) return 1.5
  }
  return haste ? 1.2 : 1
}
