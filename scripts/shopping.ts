import { spendFreeNudges } from './play.ts'
import { buy, choose, price, refill, spin, spinCost } from '../src/game/prep.ts'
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

// Full-run regression route. Invest in sustain and mobility before the
// crowded waves, using the free shop refresh and only affordable offers.
export function prepareSurvival(s: Run) {
  if (s.phase === 'choose') {
    const order = ['W2', 'W3', 'W1', 'W7', 'E3', 'E7', 'E8', 'W6', 'W4']
    choose(s, order.find(id => s.options.includes(id)) ?? s.options[0]!)
  }
  const items = ['H2', 'H3', 'B7', 'C3', 'G2', 'H1', 'G4', 'G3', 'B3', 'G1']
  for (let page = 0; page < 2 && s.owned.length < 6; page++) {
    if (page) refill(s)
    const id = items.find((id, i) =>
      s.stock.includes(id) && s.gold >= price(s, id) && (i < 6 || s.owned.length < 3))
    if (id) buy(s, s.stock.indexOf(id))
  }
  const limit = s.done >= 6 ? 2 : 5
  for (let i = 0; i < limit && s.gold >= spinCost(s); i++) spin(s)
  spendFreeNudges(s)
}
