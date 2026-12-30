import { spendFreeNudges } from './play.ts'
import { buy, choose, price, spin, spinCost } from '../src/game/prep.ts'
import type { Run } from '../src/game/state.ts'

export function prepare(s: Run, economy: boolean, reserve: number, onFull?: (s: Run) => void) {
  if (s.phase === 'choose') {
    const awards = ['W3', 'W4', 'W6', 'W2', 'W7', 'W1', 'W5', 'W9', 'W10', 'W8']
    const savings = ['E3', 'E1', 'E2', 'E7', 'E8', 'E5', 'E4', 'E6']
    const priority = [...(economy ? savings : awards), 'P4', 'P1', 'P5', 'P6', 'P3', 'P2', ...(economy ? awards : savings)]
    choose(s, priority.find((id) => s.options.includes(id))!)
  }
  if (s.owned.length === 6) onFull?.(s)
  // Default: reserve the cost of three normal draws, then buy at most one relevant item.
  const shelf = s.stock
    .map((id, i) => ({ id, i }))
    .filter(
      ({ id }) =>
        id &&
        price(s, id) + reserve <= s.gold &&
        (!id.startsWith('F') || s.slots.some((g) => g && id === 'F' + (g.t + 1))),
    )
  const item = shelf.find(({ id }) => economy === id!.startsWith('B')) ?? shelf[0]
  if (item && s.owned.length < 6) buy(s, item.i)
  while (spinCost(s) <= s.gold) spin(s)
  spendFreeNudges(s)
}
