import type { Bench } from './inventory.ts'
import { canMerge } from './prep.ts'
import { find, units } from './state.ts'
import type { Gem, Run } from './state.ts'

// Pick the first real, valid recipe. Prefer an existing workbench subject, then
// an equipped element so its upgraded result can stay in the battle lineup.
export function firstFusionRecipe(s: Run, bench: Bench): number[] | undefined {
  const all = [...s.slots, ...s.bag, ...s.tray].filter((g): g is Gem => !!g)
  const preferred = bench[1] ? find(s, bench[1]) : s.slots.find((g): g is Gem => !!g)
  const bases = [preferred, ...all].filter((g, i, list): g is Gem => !!g && list.indexOf(g) === i)
  let best: number[] | undefined
  let bestScore = Number.POSITIVE_INFINITY

  for (const base of bases) {
    if (base.l >= 4) continue
    const existing = base.id === preferred?.id
      ? bench.filter((id) => id && id !== base.id).map((id) => find(s, id))
      : []
    if (existing.some((g) => !g) || existing.length > 2) continue
    const selected = existing.filter((g): g is Gem => !!g)
    const need = 3 - units(base) - selected.reduce((sum, g) => sum + units(g), 0)
    if (need < 0) continue
    const pool = all
      .filter(
        (g) =>
          g.id !== base.id &&
          !selected.some((item) => item.id === g.id) &&
          g.l === base.l &&
          !g.lock,
      )
      .sort((a, b) => units(a) - units(b) || a.id - b.id)
    const complete = (from: number, left: number, parts: Gem[]): Gem[] | undefined => {
      if (left === 0) return canMerge(s, base, parts) ? parts : undefined
      for (let i = from; i < pool.length; i++) {
        const item = pool[i]!
        if (units(item) > left) continue
        const result = complete(i + 1, left - units(item), [...parts, item])
        if (result) return result
      }
      return undefined
    }
    const parts = complete(0, need, selected)
    if (parts) {
      const sacrificedGold = parts.filter((g) => units(g) === 2).length
      const score = sacrificedGold * 100 + (base.id === preferred?.id ? 0 : 1) + (units(base) === 2 ? 0.25 : 0)
      if (score < bestScore) {
        best = [base.id, ...parts.map((g) => g.id)]
        bestScore = score
      }
    }
  }
  return best
}
