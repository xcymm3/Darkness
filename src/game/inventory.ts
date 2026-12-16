import { check, eligible, fill, left } from './prep.ts'
import { find } from './state.ts'
import type { Gem, Run } from './state.ts'

export type Place = 'bag' | 'slots' | 'bench'
export type Bench = [number, number, number]
export const qualityOf = (g: Gem) => Math.max(...g.aff.map((a) => a.q))

// The workbench references stable IDs. Items remain in their original cells until fusion commits.
export function benchWith(s: Run, current: Bench, index: number, id: number): Bench {
  const e = find(s, id)
  check(s.phase === 'prep' && index >= 0 && index < 3 && e && e.l < 4, '满级元素无法合成')
  const next: Bench = [...current]
  const previous = next.indexOf(id)
  if (previous >= 0) next[previous] = next[index]!
  next[index] = id
  const base = find(s, next[1])
  for (const side of [0, 2]) {
    const m = find(s, next[side]!)
    if (!m) continue
    check(s.bag.includes(m) && !m.lock, '出战或已锁定的元素只能作主体')
    check(base ? eligible(s, base, m) : m.l === e.l, '请使用同等级元素')
  }
  return next
}
export function autoFill(s: Run, current: Bench, furnace: boolean): Bench {
  const g = find(s, current[1])
  check(g, '请先放入主体')
  const materials = [current[0], current[2]].filter(Boolean)
  const added = fill(s, g, materials, -1, furnace ? 1 : 2).slice(materials.length)
  return [current[0] || added.shift() || 0, g.id, furnace ? 0 : current[2] || added.shift() || 0]
}
export function ready(s: Run, bench: Bench, furnace: boolean) {
  const [a, b, c] = bench,
    g = find(s, b)
  return (
    !!g &&
    eligible(s, g, find(s, a)) &&
    (furnace ? g.l < 3 && left(s, 'M' + g.l) > 0 && !c : a !== c && eligible(s, g, find(s, c)))
  )
}
export function moveGem(s: Run, id: number, place: 'slots' | 'bag', index: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && e && Number.isInteger(index) && index >= 0 && index < s[place].length)
  const src = s.slots.includes(e) ? s.slots : s.bag
  const dest = s[place]
  src[src.indexOf(e)] = dest[index] ?? null
  dest[index] = e
}
export function canBreak(s: Run, e: Gem) {
  return !e.lock && s.bag.includes(e) && [...s.slots, ...s.bag].filter(Boolean).length > 1
}
export function dismantle(s: Run, id: number) {
  const e = find(s, id)
  check(s.phase === 'prep' && e && canBreak(s, e), '保留已锁定、出战和最后一枚元素')
  s.bag[s.bag.indexOf(e)] = null
}
export function arrange(s: Run, by: 'quality' | 'type') {
  check(s.phase === 'prep')
  s.bag.sort((a, b) => {
    if (!a || !b) return Number(!!b) - Number(!!a)
    const type = a.t - b.t,
      quality = qualityOf(b) - qualityOf(a)
    return (by === 'type' ? type || quality : quality || type) || b.l - a.l || a.id - b.id
  })
}
