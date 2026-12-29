import { build, type Gem, type Run } from './state.ts'

// Use the same party bonuses as combat. A hypothetical gem gets the first
// open slot or replaces the last one, without changing the player's loadout.
export function combatPreview(s: Run, gem: Gem) {
  const current = s.slots.findIndex((slot) => slot?.id === gem.id)
  const open = s.slots.indexOf(null)
  const index = current >= 0 ? current : open >= 0 ? open : s.slots.length - 1
  const slots = s.slots.slice()
  slots[index] = gem
  return { stats: build({ ...s, slots }, gem), position: index + 1, equipped: current >= 0 }
}
